/**
 * Reviewer notifications: sending, and the owner-visible retry queue.
 *
 * Env:
 *   REVIEWER_PROJECT, REVIEWER_JIRA, REVIEWER_PARTNER, REVIEWER_ELIJAH  reviewer mailboxes
 *   MAIL_MODE        'graph' (default) | 'log' (staging: record as sent without mailing) | 'fail' (test late failure)
 *   GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET, MAIL_SENDER   Microsoft 365 sender
 */
import { INTENTS } from '../src/lib/intake.js';

const now = () => new Date().toISOString();

const RECIPIENT = {
  project: 'REVIEWER_PROJECT',
  jira: 'REVIEWER_JIRA',
  partner: 'REVIEWER_PARTNER',
  elijah: 'REVIEWER_ELIJAH',
};

/**
 * Claim and send one notification. Only pending or failed rows are claimed, so
 * a row left in 'sending' (outcome unknown) is never resent automatically.
 */
export async function deliver(env, notificationId) {
  const claim = await env.DB.prepare(
    `UPDATE notifications SET status = 'sending', attempts = attempts + 1, updated_at = ?
     WHERE id = ? AND status IN ('pending', 'failed')`,
  )
    .bind(now(), notificationId)
    .run();
  if (!claim.meta.changes) return 'skipped';

  const row = await env.DB.prepare(
    `SELECT n.id, n.reviewer, s.reference, s.intent, s.service, s.source_path, s.routing_reason, s.fields_json, s.received_at, s.is_test
     FROM notifications n JOIN submissions s ON s.id = n.submission_id WHERE n.id = ?`,
  )
    .bind(notificationId)
    .first();

  try {
    const to = env[RECIPIENT[row.reviewer]];
    if (!to) throw new Error(`no recipient configured for ${row.reviewer}`);
    await send(env, to, row);
    await mark(env, notificationId, 'sent', null);
    console.log(JSON.stringify({ ref: row.reference, notification: 'sent', reviewer: row.reviewer }));
    return 'sent';
  } catch (err) {
    const reason = String(err?.message ?? err).slice(0, 200);
    await mark(env, notificationId, 'failed', reason);
    console.log(JSON.stringify({ ref: row.reference, notification: 'failed', reason }));
    return 'failed';
  }
}

function mark(env, id, status, error) {
  return env.DB.prepare('UPDATE notifications SET status = ?, last_error = ?, updated_at = ? WHERE id = ?')
    .bind(status, error, now(), id)
    .run();
}

async function send(env, to, row) {
  const mode = env.MAIL_MODE ?? 'graph';
  if (mode === 'fail') throw new Error('simulated mail failure');
  if (mode === 'log') return; // staging: the saved record is the evidence

  const fields = JSON.parse(row.fields_json);
  // Personal fields stay out of the subject line (spec page 9).
  const subject = `${row.is_test ? '[TEST] ' : ''}NightRounds ${INTENTS[row.intent].label} ${row.reference}`;
  const body = [
    `Reference: ${row.reference}`,
    `Received (UTC): ${row.received_at}`,
    `Request: ${INTENTS[row.intent].label}`,
    `Service: ${row.service}`,
    `Source page: ${row.source_path}`,
    `Routing: ${row.reviewer} (${row.routing_reason})`,
    '',
    ...Object.entries(fields).map(([k, v]) => `${k}: ${v}`),
    '',
    'Reply manually after review. Never forward to an end client without the provider’s written instruction.',
  ].join('\n');

  const tokenRes = await fetch(`https://login.microsoftonline.com/${env.GRAPH_TENANT_ID}/oauth2/v2.0/token`, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: env.GRAPH_CLIENT_ID,
      client_secret: env.GRAPH_CLIENT_SECRET,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    }),
  });
  if (!tokenRes.ok) throw new Error(`token ${tokenRes.status}`);
  const { access_token } = await tokenRes.json();

  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(env.MAIL_SENDER)}/sendMail`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        subject,
        body: { contentType: 'Text', content: body },
        toRecipients: [{ emailAddress: { address: to } }],
      },
      saveToSentItems: true,
    }),
  });
  if (!res.ok) throw new Error(`graph ${res.status}`);
}
