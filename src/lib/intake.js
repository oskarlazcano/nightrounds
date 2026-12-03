/**
 * Shared intake rules for the three forms (spec pages 8 and 9).
 * Imported by the browser script AND the API, so both validate the same way.
 * Plain JavaScript so Cloudflare Pages Functions can bundle it unchanged.
 */

export const ANSWERS = ['yes', 'no', 'unsure'];

export const INTENTS = {
  project: {
    label: 'Project review',
    fields: {
      service: { required: true, oneOf: ['endpoint', 'identity', 'both'], message: 'Choose a service area.' },
      relationship: { required: true, oneOf: ['internal', 'provider'], message: 'Tell us how you are buying.' },
      incumbent: { required: true, oneOf: ANSWERS, message: 'Tell us whether another IT provider manages the tenant.' },
      review: { required: true, max: 2000, message: 'Tell us what you would like us to review.' },
    },
  },
  jira: {
    label: 'Jira repair',
    fields: {
      role: { required: true, max: 120, message: 'Enter your role.' },
      summary: { required: true, max: 2000, message: 'Summarize the issue.' },
      oneRule: { required: true, oneOf: ANSWERS, message: 'Answer whether the problem is in one automation rule.' },
      adminCanShare: { required: true, oneOf: ANSWERS, message: 'Answer whether a global Jira administrator can help.' },
      deadline: { required: false, pattern: /^\d{4}-\d{2}-\d{2}$/, message: 'Use a valid date.' },
    },
  },
  sample: {
    label: 'Partner sample',
    fields: {
      isProvider: { required: true, oneOf: ANSWERS, message: 'Tell us whether you are an IT provider.' },
      clientWork: { required: false, oneOf: ['on'], message: '' },
      clientProvider: { required: false, oneOf: ANSWERS, message: 'Tell us whether a provider already manages it.' },
    },
  },
};

export const COMMON = {
  name: { required: true, max: 120, message: 'Enter your name.' },
  email: { required: true, max: 200, email: true, message: 'Enter a work email, like name@company.com.' },
  organization: { required: true, max: 160, message: 'Enter your organization.' },
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validate and normalize a submission.
 * Returns { intent, values, errors } where errors maps field name to message.
 */
export function validate(input) {
  const intent = Object.hasOwn(INTENTS, input.intent) ? input.intent : null;
  if (!intent) return { intent: null, values: {}, errors: { intent: 'Unknown request type.' } };

  const rules = { ...COMMON, ...INTENTS[intent].fields };
  const values = {};
  const errors = {};

  for (const [field, rule] of Object.entries(rules)) {
    const raw = input[field];
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!value) {
      if (rule.required) errors[field] = rule.message;
      continue;
    }
    if (rule.max && value.length > rule.max) errors[field] = `Keep this under ${rule.max} characters.`;
    else if (rule.oneOf && !rule.oneOf.includes(value)) errors[field] = rule.message;
    else if (rule.email && !EMAIL.test(value)) errors[field] = rule.message;
    else if (rule.pattern && !rule.pattern.test(value)) errors[field] = rule.message;
    else values[field] = value;
  }

  // Conditional question: only asked when the provider also wants client work.
  if (intent === 'sample') {
    if (values.clientWork && !values.clientProvider) errors.clientProvider = INTENTS.sample.fields.clientProvider.message;
    if (!values.clientWork) delete values.clientProvider;
  }

  return { intent, values, errors };
}

/**
 * Decide who reviews the request privately (spec page 9).
 * `protectedDomains` holds email domains of protected accounts.
 * Returns { reviewer: 'project' | 'jira' | 'partner' | 'elijah', reason }.
 */
export function route(intent, values, protectedDomains = []) {
  const domain = values.email?.split('@')[1]?.toLowerCase();
  if (domain && protectedDomains.includes(domain)) return { reviewer: 'elijah', reason: 'protected-account' };

  if (intent === 'project') {
    if (values.incumbent === 'yes') return { reviewer: 'elijah', reason: 'incumbent-provider' };
    if (values.incumbent === 'unsure') return { reviewer: 'elijah', reason: 'uncertain-authority' };
    return { reviewer: 'project', reason: `service-${values.service}` };
  }
  if (intent === 'jira') return { reviewer: 'jira', reason: 'jira-scope' };

  // sample
  if (values.isProvider !== 'yes') return { reviewer: 'elijah', reason: 'not-confirmed-provider' };
  if (values.clientWork) return { reviewer: 'elijah', reason: 'provider-client-work' };
  return { reviewer: 'partner', reason: 'provider-sample-only' };
}

/** The confirmation the buyer actually earned (spec page 9). */
export function receiptMessage(intent, reviewer, ref) {
  if (reviewer === 'elijah') return `We received your inquiry. Reference ${ref}. We'll review it and reply to your work email.`;
  if (intent === 'jira') return `We received your Jira repair request. Reference ${ref}. We'll email you about scope and price.`;
  if (intent === 'sample') return `We received your sample request. Reference ${ref}. We'll email the fictional example after review.`;
  return `We received your project request. Reference ${ref}. We'll email you about scope and next steps.`;
}

export const REFERENCE = /^NR-\d{6}-[A-Z0-9]{5}$/;
