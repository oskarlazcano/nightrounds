/**
 * Visible FAQs, also emitted as FAQPage structured data.
 * Every answer restates commitments already made in the spec copy; no new
 * prices, timelines or guarantees. Edit here, and both the page and the schema update.
 */
export type Faq = { q: string; a: string };

const pricing: Faq = {
  q: 'How is a project priced?',
  a: 'We agree the scope, price and responsibilities in writing before work starts. Every quote is private and written for your project, so we do not publish a price list.',
};

export const faqs: Record<'home' | 'endpoint' | 'identity' | 'jira' | 'partners', Faq[]> = {
  home: [
    {
      q: 'Who does NightRounds work with?',
      a: 'IT teams and IT service providers that run Microsoft 365. We help manage Windows devices with Intune, tighten Microsoft 365 access in Entra ID, automate employee onboarding and offboarding, and repair Jira Cloud automation rules.',
    },
    {
      q: 'What happens after I request a project review?',
      a: 'A reviewer reads your request and starts a scope conversation. We quote the paid work in writing after discovery. Nothing changes in your environment until your administrator approves it.',
    },
    {
      q: 'Who approves changes in our tenant?',
      a: 'Your administrator. They approve the test group and change window before anything moves, and authorize every production change.',
    },
    pricing,
  ],
  endpoint: [
    {
      q: 'What does a device management review cover?',
      a: 'We agree on one group of Windows devices and the policies to examine, then review enrollment, device configuration and update settings in Microsoft Intune. You receive a gap list, priorities and a proposed pilot.',
    },
    {
      q: 'Who approves the pilot?',
      a: 'Your admin approves the test group and change window. We document the configuration, pilot results, exceptions and rollback steps before a broader rollout.',
    },
    {
      q: 'An IT provider manages our tenant. Can you still help?',
      a: 'Yes. If a provider manages your tenant, we work through that provider.',
    },
    pricing,
  ],
  identity: [
    {
      q: 'Which identity workflows can you review?',
      a: 'Entra ID groups, access assignments and sign-in policies, and onboarding or offboarding traced from request to approval and completion.',
    },
    {
      q: 'Can you help with MFA or Conditional Access?',
      a: 'After the review, project work may include a pilot for MFA, Conditional Access or a documented lifecycle automation. Your administrator authorizes production changes.',
    },
    {
      q: 'What do we receive?',
      a: 'A workflow map, a list of gaps with owners, and a test and rollback plan for any proposed change.',
    },
    pricing,
  ],
  jira: [
    {
      q: 'Do you need a login to our Jira site?',
      a: 'No. If we can reproduce the problem from a sanitized copy of the rule, we repair it in our lab. Your global Jira administrator tests and releases the change.',
    },
    {
      q: 'What do we get back?',
      a: 'A corrected rule, three test results, field mapping and rollback notes, delivered after full intake.',
    },
    {
      q: 'When does the repair window start?',
      a: 'Your submission starts scope review. The repair window begins only when complete intake is confirmed.',
    },
    {
      q: 'Can you take on other Jira backlog work?',
      a: 'Additional backlog work is quoted separately, in writing.',
    },
  ],
  partners: [
    {
      q: 'Will you contact or solicit my clients?',
      a: 'No. You own the client relationship. We never solicit your clients, and we contact a client for delivery only on your written instruction.',
    },
    {
      q: 'What can you deliver under our brand?',
      a: 'Intune enrollment and policy pilots, Entra access workflows, or a three-case offboarding evidence check in one tenant.',
    },
    {
      q: 'How do I get the private sample?',
      a: 'Request it with the form on this page. A reviewer sends the one-page fictional example to your work email after review. No mailing list, no onward contact.',
    },
  ],
};

export const faqSchema = (items: Faq[]) => ({
  '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
