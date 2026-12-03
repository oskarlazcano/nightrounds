/**
 * Returns HTTP 410 Gone, with recovery links, for deliberately withdrawn URLs
 * (spec page 11). public/_routes.json limits this to the listed paths and /api/.
 */
const GONE = [
  /^\/services\/(after-hours-help-desk|managed-it-security|hipaa-security-program)\/?$/,
  /^\/blog(\/.*)?$/,
  /^\/rss\.xml$/,
  /^\/checklist\/?$/,
  /^\/downloads(\/.*)?$/,
];

export async function onRequest({ request, next, env }) {
  const { pathname } = new URL(request.url);
  if (!GONE.some((re) => re.test(pathname))) return next();

  const page = await env.ASSETS.fetch(new URL('/gone/', request.url));
  return new Response(page.body, {
    status: 410,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'public, max-age=3600' },
  });
}
