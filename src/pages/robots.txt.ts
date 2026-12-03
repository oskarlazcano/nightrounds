import type { APIContext } from 'astro';

export function GET({ site }: APIContext) {
  // Staging and previews are never indexed (spec page 11).
  const body = import.meta.env.PUBLIC_PREVIEW
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${new URL('/sitemap-index.xml', site)}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
