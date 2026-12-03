/**
 * Owner-visible notification queue (spec page 9). Requires `Authorization: Bearer <ADMIN_TOKEN>`.
 *
 * GET  /api/admin/outbox                          list notifications that are not sent
 * POST /api/admin/outbox {"action":"retry"}       resend every 'failed' row; flag stale 'sending' rows
 * POST /api/admin/outbox {"action":"resolve","id":N,"as":"sent"|"failed"}
 *      after checking the reviewer's inbox, settle a 'needs_reconcile' row
 *      ('failed' makes it eligible for the next retry; 'sent' closes it)
 */
import { deliver } from '../../../server/notify.js';

const STALE_MS = 5 * 60 * 1000;

const json = (status, body) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function authorized(request, env) {
  const given = (request.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  if (!env.ADMIN_TOKEN || !given) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(given)), crypto.subtle.digest('SHA-256', enc.encode(env.ADMIN_TOKEN))]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function onRequest({ request, env }) {
  if (!(await authorized(request, env))) return json(401, { ok: false });

  if (request.method === 'GET') {
    const { results } = await env.DB.prepare(
      `SELECT n.id, s.reference, n.reviewer, n.status, n.attempts, n.last_error, n.updated_at
       FROM notifications n JOIN submissions s ON s.id = n.submission_id
       WHERE n.status != 'sent' ORDER BY n.id`,
    ).all();
    return json(200, { ok: true, queue: results });
  }

  if (request.method !== 'POST') return json(405, { ok: false });
  const body = await request.json().catch(() => ({}));

  if (body.action === 'retry') {
    // A send whose outcome is unknown must be reconciled against the inbox, never blindly resent.
    const cutoff = new Date(Date.now() - STALE_MS).toISOString();
    await env.DB.prepare(`UPDATE notifications SET status = 'needs_reconcile' WHERE status = 'sending' AND updated_at < ?`).bind(cutoff).run();
    const { results } = await env.DB.prepare(`SELECT id FROM notifications WHERE status = 'failed' ORDER BY id`).all();
    const outcomes = {};
    for (const { id } of results) outcomes[id] = await deliver(env, id);
    return json(200, { ok: true, retried: outcomes });
  }

  if (body.action === 'resolve' && Number.isInteger(body.id) && ['sent', 'failed'].includes(body.as)) {
    const r = await env.DB.prepare(`UPDATE notifications SET status = ?, updated_at = ? WHERE id = ? AND status = 'needs_reconcile'`)
      .bind(body.as, new Date().toISOString(), body.id)
      .run();
    return json(200, { ok: true, changed: r.meta.changes });
  }

  return json(400, { ok: false, message: 'Unknown action.' });
}
