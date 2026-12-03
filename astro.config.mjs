// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://nightrounds.example', // TBD: owner-controlled production domain (also in src/data/site.ts)
  trailingSlash: 'always',
  // Serve fonts as files, not data: URLs, so the CSP can keep font-src 'self'.
  vite: { build: { assetsInlineLimit: 0 } },
  integrations: [
    sitemap({
      // Error and recovery pages stay out of the sitemap.
      filter: (page) => !/\/(gone|404)\/?$/.test(page),
    }),
  ],
});
