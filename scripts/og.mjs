/**
 * Generates the 1200 × 630 share images (public/og/*.png) and app icons.
 * Run after changing page headings: `npm run og`. Outputs are committed.
 */
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import satori from 'satori';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const font = (w) => readFileSync(require.resolve(`@fontsource/manrope/files/manrope-latin-${w}-normal.woff`));
const fonts = [
  { name: 'Manrope', data: font(500), weight: 500, style: 'normal' },
  { name: 'Manrope', data: font(700), weight: 700, style: 'normal' },
  { name: 'Manrope', data: font(800), weight: 800, style: 'normal' },
];

const pages = {
  home: ['Microsoft 365 · Windows · Entra ID', 'Secure your Microsoft 365 accounts and devices.'],
  services: ['Services', 'Find the right service for your team.'],
  endpoint: ['Endpoint management & security', 'Get your Windows devices under control.'],
  identity: ['Identity & access', 'Give the right people the right access.'],
  jira: ['Jira workflow automation', 'Repair one Jira Cloud automation rule without giving us a login.'],
  partners: ['For IT providers', 'Microsoft 365 delivery under your brand.'],
  healthcare: ['Healthcare', 'Keep the next IT handoff clear.'],
  about: ['About', 'A written handoff your IT team can verify.'],
  contact: ['Contact', 'Tell us what you need help with.'],
};

const h = (type, style, children) => ({ type, props: { style, children } });
const mark = `data:image/svg+xml;base64,${readFileSync(join(root, 'public/favicon.svg')).toString('base64')}`;

function card(label, title) {
  return h(
    'div',
    { width: 1200 - 144, height: 630 - 128, boxSizing: 'content-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px', fontFamily: 'Manrope', color: '#12151b' },
    [
      h('div', { display: 'flex', alignItems: 'center', gap: 16 }, [
        { type: 'img', props: { src: mark, width: 52, height: 52 } },
        h('div', { fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em' }, 'NightRounds'),
      ]),
      h('div', { display: 'flex', flexDirection: 'column', gap: 22 }, [
        h('div', { display: 'flex', alignItems: 'center', gap: 14, fontSize: 24, fontWeight: 700, color: '#4b525e', textTransform: 'uppercase', letterSpacing: '0.05em' }, [
          h('div', { width: 28, height: 4, background: '#f03b4d' }, []),
          h('div', {}, label),
        ]),
        h('div', { fontSize: title.length > 48 ? 64 : 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.045em', maxWidth: 1000 }, title),
      ]),
      h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 24, fontWeight: 500, color: '#4b525e' }, [
        h('div', {}, 'Microsoft 365 device and access projects for IT teams'),
        h('div', { display: 'flex', background: '#f03b4d', color: '#0b0d12', fontWeight: 800, padding: '14px 24px', borderRadius: 12 }, 'Request a project review'),
      ]),
    ],
  );
}

// Satori drops children painted over a CSS background pattern, so the ruled grid is composed underneath here.
const withGrid = (svg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><pattern id="g" width="72" height="72" patternUnits="userSpaceOnUse"><path d="M72 0H0V72" fill="none" stroke="#e6e4dd" stroke-width="2"/></pattern><linearGradient id="f" x1="0" x2="1"><stop offset="0.35" stop-color="#f6f5f1"/><stop offset="1" stop-color="#f6f5f1" stop-opacity="0.4"/></linearGradient></defs><rect width="1200" height="630" fill="#f6f5f1"/><rect width="1200" height="630" fill="url(#g)"/><rect width="1200" height="630" fill="url(#f)"/>${svg}</svg>`;
const png = (svg, width) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();

mkdirSync(join(root, 'public/og'), { recursive: true });
for (const [name, [label, title]] of Object.entries(pages)) {
  const svg = await satori(card(label, title), { width: 1200, height: 630, fonts });
  writeFileSync(join(root, `public/og/${name}.png`), png(withGrid(svg), 1200));
}

// App icons: the crescent mark on an ink tile.
const iconSvg = (size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32"><rect width="32" height="32" fill="#0b0d12"/><g transform="translate(4 4) scale(0.75)">${readFileSync(join(root, 'public/favicon.svg'), 'utf8').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}</g></svg>`;
writeFileSync(join(root, 'public/apple-touch-icon.png'), png(iconSvg(180), 180));
writeFileSync(join(root, 'public/icon-192.png'), png(iconSvg(192), 192));
writeFileSync(join(root, 'public/icon-512.png'), png(iconSvg(512), 512));
console.log(`Wrote ${Object.keys(pages).length} share images and 3 icons.`);
