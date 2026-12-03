/**
 * POST /api/inquiry — all three intake forms (spec pages 8 and 9).
 *
 * 1. Validate with the same rules as the browser (src/lib/intake.js).
 * 2. Idempotency: the same submission key and payload returns the original
 *    receipt; the same key with a different payload is rejected.
 * 3. Atomically save the record and its pending reviewer notification (D1 batch).
 * 4. Answer with the receipt, then send the notification in the background.
 *    A failed send stays queued for the owner-visible retry in /api/admin/outbox.
 *
 * Bindings: DB (D1). Optional: RATE_LIMITER, TURNSTILE_SECRET,
 * PROTECTED_DOMAINS (comma-separated email domains routed to Elijah),
 * TEST_MARKER (default "NRTEST": records containing it are flagged as tests).
 * Logs carry status and reference only, never message bodies.
 */
import { receiptMessage, route, validate } from '../../src/lib/intake.js';
import { deliver } from '../../server/notify.js';

const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REJECTED = "We couldn't accept this request.";

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });

export async function onRequestPost({ request, env, waitUntil }) {
  const log = (status, extra = {}) => console.log(JSON.stringify({ status, ...extra }));
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';

  if (env.RATE_LIMITER && !(await env.RATE_LIMITER.limit({ key: ip })).success) {
    log('rate_limited');
    return json(429, { ok: false, message: 'Too many requests. Wait a minute, then try again.' });
  }

  let input;
  try {
    input = await request.json();
  } catch {
    log('bad_json');
    return json(400, { ok: false, message: REJECTED });
  }
  if (input.website) {
    log('honeypot');
    return json(400, { ok: false, message: REJECTED });
  }

  const { intent, values, errors } = validate(input);
  if (Object.keys(errors).length) {
    log('invalid', { fields: Object.keys(errors) });
    return json(422, { ok: false, fields: errors });
  }

  const key = String(input.submissionKey ?? '');
  if (!KEY.test(key)) {
    log('bad_key');
    return json(400, { ok: false, message: REJECTED });
  }

  if (env.TURNSTILE_SECRET) {
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET);
    form.append('response', String(input['cf-turnstile-response'] ?? ''));
    form.append('remoteip', ip);
    const outcome = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })).json();
    if (!outcome.success) {
      log('bot_check_failed');
      return json(403, { ok: false, message: REJECTED });
    }
  }

  const hash = await sha256(JSON.stringify({ intent, values }));
  const prior = await findByKey(env, key);
  if (prior) return replay(prior, hash, log);

  const protectedDomains = (env.PROTECTED_DOMAINS ?? '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  const { reviewer, reason } = route(intent, values, protectedDomains);
  const reference = makeReference();
  const message = receiptMessage(intent, reviewer, reference);
  const service = intent === 'project' ? values.service : intent;
  const sourcePath = cleanPath(input.sourcePath);
  const marker = env.TEST_MARKER ?? 'NRTEST';
  const isTest = Object.values(values).some((v) => v.includes(marker)) ? 1 : 0;
  const receivedAt = new Date().toISOString();

  let notificationId;
  try {
    // D1 batches run as one transaction: the record and its notification are saved together or not at all.
    const [, , last] = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO submissions (reference, submission_key, payload_hash, intent, service, source_path, reviewer, routing_reason, fields_json, message, is_test, received_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(reference, key, hash, intent, service, sourcePath, reviewer, reason, JSON.stringify(values), message, isTest, receivedAt),
      env.DB.prepare(
        `INSERT INTO notifications (submission_id, reviewer, status, updated_at)
         VALUES ((SELECT id FROM submissions WHERE reference = ?), ?, 'pending', ?)`,
      ).bind(reference, reviewer, receivedAt),
      env.DB.prepare('SELECT last_insert_rowid() AS id'),
    ]);
    notificationId = last.results[0].id;
  } catch (err) {
    // A concurrent double-submit with the same key lost the race: answer with the winner's receipt.
    const winner = await findByKey(env, key);
    if (winner) return replay(winner, hash, log);
    log('save_failed', { reason: String(err?.message ?? err).slice(0, 120) });
    return json(503, { ok: false, message: "We couldn't confirm receipt." });
  }

  log('saved', { ref: reference, intent, reviewer, reason, test: isTest });
  waitUntil(deliver(env, notificationId));
  return json(200, { ok: true, reference, message });
}

export const onRequest = () => json(405, { ok: false, message: 'Method not allowed.' });

function findByKey(env, key) {
  return env.DB.prepare('SELECT reference, payload_hash, message FROM submissions WHERE submission_key = ?').bind(key).first();
}

function replay(prior, hash, log) {
  if (prior.payload_hash !== hash) {
    log('key_conflict', { ref: prior.reference });
    return json(409, {
      ok: false,
      message: `We already received an earlier version of this request as reference ${prior.reference}. Reload the page to send a new request`,
    });
  }
  log('replayed', { ref: prior.reference });
  return json(200, { ok: true, reference: prior.reference, message: prior.message, replayed: true });
}

function makeReference() {
  const d = new Date();
  const ymd = `${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return `NR-${ymd}-${[...bytes].map((b) => alphabet[b % alphabet.length]).join('')}`;
}

function cleanPath(p) {
  const s = String(p ?? '');
  return /^\/[a-z0-9\-/]*$/i.test(s) ? s.slice(0, 120) : 'unknown';
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
