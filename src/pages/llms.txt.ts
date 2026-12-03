import type { APIContext } from 'astro';
import { faqs } from '../data/faq';
import { services, site } from '../data/site';

/** Plain-text site summary for AI answer engines (llmstxt.org). Built from the same data as the pages. */
export function GET({ site: origin }: APIContext) {
  const abs = (p: string) => new URL(p, origin).href;
  const body = [
    `# ${site.name}`,
    '',
    `> ${site.description}`,
    '',
    'Every project starts with a written scope and price, pilots changes only with the client administrator’s approval, and ends with a handoff: configuration, results, exceptions and rollback steps.',
    '',
    '## Services',
    ...services.map((s) => `- [${s.name}](${abs(s.href)}): ${s.problem}`),
    '',
    '## Audiences',
    `- [For IT providers](${abs('/partners/')}): white-label Microsoft 365 projects; the provider keeps the client relationship.`,
    `- [Healthcare](${abs('/industries/healthcare/')}): shared workstations, staff changes and request workflows.`,
    '',
    '## Contact',
    `- [Request a project review](${abs('/contact/')})`,
    '',
    '## FAQ',
    ...faqs.home.map((f) => `- ${f.q} ${f.a}`),
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
