/**
 * NightRounds site content file.
 *
 * The one place for business facts, service names and URLs. Every page reads
 * from here. Values left as `null` are facts Elijah still has to verify
 * (spec page 13); the site shows a neutral placeholder instead of a guess.
 */

export const site = {
  name: 'NightRounds',
  legalName: 'NightRounds Technology Group LLC', // TBD: confirm seller and trading name
  origin: 'https://nightrounds.example', // TBD: owner-controlled production domain (also in astro.config.mjs)
  title: 'Microsoft 365 security and device management | NightRounds',
  description:
    'NightRounds helps IT teams and service providers manage Windows devices, tighten Microsoft 365 access, and automate employee onboarding and offboarding.',

  /** Topics for Organization schema (search and answer engines). */
  knowsAbout: [
    'Microsoft 365',
    'Microsoft Intune',
    'Microsoft Entra ID',
    'Conditional Access',
    'Windows endpoint management',
    'Employee onboarding and offboarding',
    'Jira Cloud automation',
  ],

  /** Monitored business email. Works independently of the forms (spec pages 7 to 9). */
  email: null as string | null,

  /** Dates Elijah verifies before launch (spec page 10). */
  legal: {
    effectiveDate: null as string | null,
    accessibilityTestDate: null as string | null,
  },

  forms: {
    endpoint: '/api/inquiry',
    turnstileSiteKey: null as string | null,
    privacyNote:
      "Please describe the problem without including sensitive information. We'll arrange private intake after scope review.",
    outageNotice:
      "Production down? Contact your organization's on-call IT team now. This inquiry goes to scope review.",
  },
};

export type ServiceSlug = 'endpoint' | 'identity' | 'jira';

export type Service = {
  slug: ServiceSlug;
  name: string;
  problem: string;
  href: string;
  cta: string;
  icon: 'laptop' | 'key' | 'flow';
};

/** Homepage and catalog order is fixed by the spec: endpoint, identity, Jira. */
export const services: Service[] = [
  {
    slug: 'endpoint',
    name: 'Endpoint management & security',
    problem: 'Enroll and protect Windows devices with Intune.',
    href: '/services/endpoint-management/',
    cta: 'Explore endpoint management',
    icon: 'laptop',
  },
  {
    slug: 'identity',
    name: 'Identity & access',
    problem: 'Manage sign-in, permissions and employee changes.',
    href: '/services/identity-access/',
    cta: 'Explore identity and access',
    icon: 'key',
  },
  {
    slug: 'jira',
    name: 'Jira workflow automation',
    problem: 'Repair approval and routing rules.',
    href: '/jira-repair/',
    cta: 'Explore Jira automation',
    icon: 'flow',
  },
];

export const nav = [
  { label: 'Services', href: '/services/' },
  { label: 'For IT providers', href: '/partners/' },
  { label: 'Healthcare', href: '/industries/healthcare/' },
  { label: 'About', href: '/about/' },
  { label: 'Contact', href: '/contact/' },
];

export const footerGroups = [
  {
    title: 'Services',
    links: [
      { label: 'Endpoint management & security', href: '/services/endpoint-management/' },
      { label: 'Identity & access', href: '/services/identity-access/' },
      { label: 'Jira workflow automation', href: '/jira-repair/' },
      { label: 'All services', href: '/services/' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'For IT providers', href: '/partners/' },
      { label: 'Healthcare', href: '/industries/healthcare/' },
      { label: 'About', href: '/about/' },
      { label: 'Contact', href: '/contact/' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy', href: '/privacy/' },
      { label: 'Terms', href: '/terms/' },
      { label: 'Accessibility', href: '/accessibility/' },
    ],
  },
];

/** Project-review link, optionally preselecting an allowlisted value (no personal data in URLs). */
export function projectReviewHref(opts: { service?: 'endpoint' | 'identity'; relationship?: 'provider' } = {}) {
  const params = new URLSearchParams();
  if (opts.service) params.set('service', opts.service);
  if (opts.relationship) params.set('relationship', opts.relationship);
  const qs = params.toString();
  return `/contact/${qs ? `?${qs}` : ''}#project-request`;
}
