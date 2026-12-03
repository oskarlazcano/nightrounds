# NightRounds website

Astro static site plus Cloudflare Pages Functions for NightRounds Technology Group LLC,
built to the *NightRounds Final Website Build Specification*.

## Run it

```bash
npm install
npm run dev       # pages only, http://localhost:4321 (forms cannot submit)
npm run build     # outputs to dist/
npm run dev:cf    # build first; full site with forms and routes on the Cloudflare runtime, http://localhost:8788
```

For `dev:cf`, create a gitignored `.dev.vars` with local values, for example:

```
MAIL_MODE=log
REVIEWER_PROJECT=project@test.invalid
REVIEWER_JIRA=jira@test.invalid
REVIEWER_PARTNER=partner@test.invalid
REVIEWER_ELIJAH=elijah@test.invalid
ADMIN_TOKEN=local-test-token
PROTECTED_DOMAINS=protected-client.test
```

and apply the schema once: `npx wrangler d1 migrations apply nightrounds-intake --local`.

## Editing content

| What | Where |
| --- | --- |
| Site facts, email, services, navigation, legal dates, form notices | `src/data/site.ts` |
| Form fields, validation, routing rules, receipt wording | `src/lib/intake.js` (shared by browser and API) |
| Colors and type | `src/styles/global.css` |
| Redirects and retired pages | `public/_redirects` (301s), `functions/_middleware.js` (410s) |

Values left as `null` in `site.ts` render as visible draft placeholders, never invented facts.

## Forms

All three forms post JSON to `functions/api/inquiry.js`:

1. Validate with `src/lib/intake.js` (same rules as the browser).
2. Idempotency: the browser sends a UUID submission key. Same key and payload returns the original
   receipt; same key with a different payload returns 409.
3. Save the record and a pending notification in one D1 batch (`migrations/0001_intake.sql`).
4. Return the receipt (`NR-YYMMDD-XXXXX`), then email the reviewer in the background via Microsoft Graph.

Routing: incumbent or unsure answers, protected client domains, unconfirmed providers and sample
requests that also ask about client work go to Elijah; everything else to the project, Jira or partner reviewer.
Values containing `NRTEST` are flagged as tests.

**Owner outbox.** A failed email stays queued. With `Authorization: Bearer <ADMIN_TOKEN>`:

- `GET /api/admin/outbox` lists unsent notifications.
- `POST /api/admin/outbox {"action":"retry"}` resends failed ones.
- `POST /api/admin/outbox {"action":"resolve","id":N,"as":"sent"|"failed"}` settles one whose outcome is unknown.

## Deploying to Cloudflare Pages (Owner account)

1. `npx wrangler d1 create nightrounds-intake`, put the id in `wrangler.toml`, then
   `npx wrangler d1 migrations apply nightrounds-intake --remote`.
2. Register a Microsoft Entra app with the `Mail.Send` application permission (scoped to the sender mailbox).
3. Set secrets with `npx wrangler pages secret put NAME`: `REVIEWER_PROJECT`, `REVIEWER_JIRA`,
   `REVIEWER_PARTNER`, `REVIEWER_ELIJAH`, `MAIL_SENDER`, `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`,
   `GRAPH_CLIENT_SECRET`, `ADMIN_TOKEN`, optionally `TURNSTILE_SECRET` and `PROTECTED_DOMAINS`.
4. Build with `npm run build` and deploy `dist/` (Git integration or `npx wrangler pages deploy dist`).
   Use a preview branch as staging before production.

## Design preview (GitHub Pages)

Review link: https://oskarlazcano.github.io/nightrounds/ (noindexed). It is a design and keyboard preview only:
forms show a preview notice instead of sending, and 301/410 routes and security headers do not apply there.
It serves the `gh-pages` branch. To refresh it, from Git Bash:

```bash
PUBLIC_PREVIEW=true npx astro build
MSYS_NO_PATHCONV=1 node scripts/rebase.mjs /nightrounds
touch dist/.nojekyll
cd dist && git init -b gh-pages && git add -A && git commit -m "Preview build" && git push -f https://github.com/oskarlazcano/nightrounds.git gh-pages; rm -rf .git
```

## Before launch (Owner)

- Domain: replace `nightrounds.example` in `astro.config.mjs` and `src/data/site.ts`.
- Business email, seller name, legal effective date and accessibility test date in `src/data/site.ts`.
- Reviewer inboxes and the data map for the privacy page.
- `public/og.png` (1200×630 social image), then re-enable og:image in `src/layouts/Base.astro`.
- Turnstile site key in `site.ts` if bot checks are wanted.
