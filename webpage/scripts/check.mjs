// Checks the built site (run `npm run build` first) and the Worker's language choice. Exits 1 on any failure.
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pickLanguage } from '../worker/language.ts';
import { withRange } from '../worker/range.ts';
import { policyFromApp, termsFromApp } from './make-legal.mjs';

const dist = fileURLToPath(new URL('../dist/client/', import.meta.url));
const privacy = JSON.parse(await readFile(new URL('../src/data/privacy.json', import.meta.url), 'utf8'));
const terms = JSON.parse(await readFile(new URL('../src/data/terms.json', import.meta.url), 'utf8'));
const failures = [];
const expect = (ok, what) => {
  if (!ok) failures.push(what);
};

// Language at the edge.
const cases = [
  [null, 'tr', 'tr'],
  [null, 'tr-TR,en;q=0.8', 'tr'],
  [null, 'en-US', 'en'],
  [null, 'de', 'en'],
  [null, null, 'en'],
  [null, '', 'en'],
  [null, 'de,tr;q=0.5', 'tr'],
  [null, 'en,tr;q=0.9', 'en'],
  [null, 'tr;q=0,en', 'en'],
  [null, 'fr;q=0.9,tr-CY;q=0.95', 'tr'],
  ['lang=en', 'tr', 'en'],
  ['a=1; lang=tr', 'en-GB', 'tr'],
  ['lang=de', 'tr', 'tr'],
];
for (const [cookie, header, want] of cases) {
  const got = pickLanguage(cookie, header);
  expect(got === want, `pickLanguage(${JSON.stringify(cookie)}, ${JSON.stringify(header)}) = ${got}, want ${want}`);
}

// Byte ranges for the films (WEB-21): Safari plays video only with 206 answers.
{
  const file = () => new Response(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), { headers: { 'Content-Type': 'video/mp4' } });
  const ask = (range, method = 'GET') => withRange(new Request('https://x/video/a.mp4', { method, headers: range ? { Range: range } : {} }), file());
  const bytes = async (r) => Array.from(new Uint8Array(await r.arrayBuffer()));
  let r = await ask('bytes=0-1');
  expect(r.status === 206 && r.headers.get('Content-Range') === 'bytes 0-1/10' && (await bytes(r)).join() === '0,1', 'range bytes=0-1');
  r = await ask('bytes=8-');
  expect(r.status === 206 && (await bytes(r)).join() === '8,9', 'range bytes=8-');
  r = await ask('bytes=-3');
  expect(r.status === 206 && r.headers.get('Content-Range') === 'bytes 7-9/10', 'range bytes=-3');
  r = await ask('bytes=5-100');
  expect(r.status === 206 && r.headers.get('Content-Range') === 'bytes 5-9/10', 'range past the end is cut');
  r = await ask('bytes=10-');
  expect(r.status === 416 && r.headers.get('Content-Range') === 'bytes */10', 'range from the end gets 416');
  r = await ask(null);
  expect(r.status === 200 && r.headers.get('Accept-Ranges') === 'bytes' && (await bytes(r)).length === 10, 'no range: whole file');
  r = await ask('bytes=0-1,4-5');
  expect(r.status === 200, 'several ranges: whole file');
  const wrangler = await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  expect(wrangler.includes('"/video/*"'), 'wrangler run_worker_first has /video/*');
}

// The prerendered pages.
for (const lang of ['en', 'tr']) {
  const html = await readFile(`${dist}${lang}/index.html`, 'utf8');
  const has = (s, what) => expect(html.includes(s), `${lang}: ${what}`);
  has(`<html lang="${lang}"`, 'lang attribute');
  has('<title>', 'title');
  has('<meta name="description"', 'meta description');
  has(`rel="canonical" href="`, 'canonical');
  for (const h of ['en', 'tr', 'x-default']) has(`hreflang="${h}"`, `hreflang ${h}`);
  has('property="og:image"', 'og:image');
  has('name="twitter:card"', 'twitter card');
  has('<h1 id="hero-title">', 'h1 rendered into the HTML');
  has('<table class="cmp">', 'comparison table rendered into the HTML');
  expect((html.match(/<th scope="row"/g) ?? []).length >= 12, `${lang}: comparison rows`);
  const ld = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
  try {
    const data = JSON.parse(ld?.[1] ?? '');
    // No rating (there is none to show); the one offer is the free app (WEB-17).
    expect(data['@type'] === 'SoftwareApplication' && !('aggregateRating' in data) && data.offers?.price === '0', `${lang}: JSON-LD fields`);
  } catch {
    failures.push(`${lang}: JSON-LD does not parse`);
  }
  // Nothing the page loads may come from another origin (links the visitor clicks are fine).
  const loaded = [
    ...html.matchAll(/<(?:script|img|source|iframe)\b[^>]*\s(?:src|srcset)="([^"]+)"/g),
    ...html.matchAll(/<link\b(?=[^>]*rel="(?:stylesheet|modulepreload|preload|icon|apple-touch-icon|manifest)")[^>]*href="([^"]+)"/g),
  ].map((m) => m[1]);
  for (const url of loaded) expect(url.startsWith('/') && !url.startsWith('//'), `${lang}: loads ${url} from another origin`);
  expect(!/@import|url\(\s*["']?https?:/i.test(html), `${lang}: inline reference to another origin`);
}

const css = await readFile(new URL(`../dist/client/${(await readFile(`${dist}en/index.html`, 'utf8')).match(/href="\/(assets\/[^"]+\.css)"/)[1]}`, import.meta.url), 'utf8');
expect(!/url\(\s*["']?(https?:)?\/\//i.test(css), 'CSS loads something from another origin');

// The app's privacy policy: a static page per language, and the same text the app has.
for (const lang of ['en', 'tr']) {
  const html = await readFile(`${dist}${lang}/privacy-policy/index.html`, 'utf8').catch(() => '');
  expect(html.includes(`<html lang="${lang}"`), `${lang}/privacy-policy: page with lang attribute`);
  expect(html.includes(`<h1>${privacy[lang].title}</h1>`), `${lang}/privacy-policy: title`);
  expect(html.includes(`rel="canonical" href="`) && html.includes('hreflang="x-default"'), `${lang}/privacy-policy: canonical and hreflang`);
  expect(!/<script\b/.test(html), `${lang}/privacy-policy: no script`);
  expect((html.match(/<h2>/g) ?? []).length === privacy[lang].sections.length, `${lang}/privacy-policy: every section`);
  const home = await readFile(`${dist}${lang}/index.html`, 'utf8');
  expect(home.includes(`href="/${lang}/privacy-policy/"`), `${lang}: footer links to the privacy policy page`);
}
expect(JSON.stringify(privacy) === JSON.stringify(await policyFromApp()), 'src/data/privacy.json differs from the app (src/legal/proDocuments.ts): run npm run legal');
expect((await readFile(`${dist}sitemap.xml`, 'utf8')).includes('/privacy-policy/'), 'sitemap lists the privacy policy');

// The app's terms of use (the pro build's): a static page per language, and the same text the app has.
for (const lang of ['en', 'tr']) {
  const html = await readFile(`${dist}${lang}/terms/index.html`, 'utf8').catch(() => '');
  expect(html.includes(`<html lang="${lang}"`), `${lang}/terms: page with lang attribute`);
  expect(html.includes(`<h1>${terms[lang].title}</h1>`), `${lang}/terms: title`);
  expect(html.includes(`rel="canonical" href="`) && html.includes('hreflang="x-default"'), `${lang}/terms: canonical and hreflang`);
  expect(!/<script\b/.test(html), `${lang}/terms: no script`);
  expect((html.match(/<h2>/g) ?? []).length === terms[lang].sections.length, `${lang}/terms: every section`);
  expect(html.includes('<ul>'), `${lang}/terms: bullets become a list`);
  const home = await readFile(`${dist}${lang}/index.html`, 'utf8');
  expect(home.includes(`href="/${lang}/terms/"`), `${lang}: footer links to the terms page`);
}
expect(JSON.stringify(terms) === JSON.stringify(await termsFromApp()), 'src/data/terms.json differs from the app (src/legal/proDocuments.ts): run npm run legal');
expect((await readFile(`${dist}sitemap.xml`, 'utf8')).includes('/terms/'), 'sitemap lists the terms of use');
const worker = await readFile(new URL('../worker/index.ts', import.meta.url), 'utf8');
expect(worker.includes("url.pathname === '/terms'") && worker.includes("'terms/'"), 'the Worker sends /terms to /<lang>/terms/');

// Deleting an account (Google Play's web deletion link): a static page per language, linked from the footer and the sitemap.
for (const lang of ['en', 'tr']) {
  const html = await readFile(`${dist}${lang}/delete-account/index.html`, 'utf8').catch(() => '');
  expect(html.includes(`<html lang="${lang}"`), `${lang}/delete-account: page with lang attribute`);
  expect(html.includes('<h1>') && html.includes('mailto:'), `${lang}/delete-account: title and the email way`);
  expect(!html.includes('{email}'), `${lang}/delete-account: the address is filled in`);
  expect((html.match(/<h2>/g) ?? []).length === 5, `${lang}/delete-account: every section`);
  expect(!/<script\b/.test(html), `${lang}/delete-account: no script`);
  const home = await readFile(`${dist}${lang}/index.html`, 'utf8');
  expect(home.includes(`href="/${lang}/delete-account/"`), `${lang}: footer links to the account deletion page`);
}
expect((await readFile(`${dist}sitemap.xml`, 'utf8')).includes('/delete-account/'), 'sitemap lists the account deletion page');

// Support (the App Store's Support URL): a static page per language, linked from the footer and the sitemap.
for (const lang of ['en', 'tr']) {
  const html = await readFile(`${dist}${lang}/support/index.html`, 'utf8').catch(() => '');
  expect(html.includes(`<html lang="${lang}"`), `${lang}/support: page with lang attribute`);
  expect(html.includes('<h1>') && html.includes('mailto:'), `${lang}/support: title and the email address`);
  expect(!/\{(email|deleteLink|privacyLink)\}/.test(html), `${lang}/support: the address and links are filled in`);
  expect((html.match(/<h2>/g) ?? []).length === 3 && (html.match(/<h3>/g) ?? []).length === 8, `${lang}/support: every section and question`);
  expect(html.includes(`href="/${lang}/delete-account/"`) && html.includes(`href="/${lang}/privacy-policy/"`), `${lang}/support: links to deletion and privacy`);
  expect(!/<script\b/.test(html), `${lang}/support: no script`);
  const home = await readFile(`${dist}${lang}/index.html`, 'utf8');
  expect(home.includes(`href="/${lang}/support/"`), `${lang}: footer links to the support page`);
}
expect((await readFile(`${dist}sitemap.xml`, 'utf8')).includes('/support/'), 'sitemap lists the support page');

// Every feature: a static page per language with every group, no script, nothing from another origin.
for (const lang of ['en', 'tr']) {
  const html = await readFile(`${dist}${lang}/features/index.html`, 'utf8').catch(() => '');
  expect(html.includes(`<html lang="${lang}"`), `${lang}/features: page with lang attribute`);
  expect(html.includes(`<link rel="canonical" href="`) && html.includes('hreflang="x-default"'), `${lang}/features: canonical and hreflang`);
  expect(!/<script\b/.test(html), `${lang}/features: no script`);
  expect(!/\sstyle="/.test(html), `${lang}/features: no inline style (the CSP forbids it)`);
  expect((html.match(/class="fgroup"/g) ?? []).length === 11, `${lang}/features: eleven groups`);
  const loaded = [...html.matchAll(/\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('#'));
  for (const url of loaded.filter((u) => /^(https?:)?\/\//.test(u) && !/rel="(?:canonical|alternate)"/.test(u))) {
    expect(!html.includes(`<link rel="stylesheet" href="${url}"`) && !html.includes(`src="${url}"`), `${lang}/features: loads ${url}`);
  }
  const home = await readFile(`${dist}${lang}/index.html`, 'utf8');
  expect(home.includes(`href="/${lang}/features/"`), `${lang}: home links to the features page`);
  const pricing = await readFile(`${dist}${lang}/pricing/index.html`, 'utf8').catch(() => '');
  expect(pricing.includes(`<html lang="${lang}"`), `${lang}/pricing: page with lang attribute`);
  expect(pricing.includes(`<link rel="canonical" href="`) && pricing.includes('hreflang="x-default"'), `${lang}/pricing: canonical and hreflang`);
  expect(!/<script\b(?![^>]*application\/ld\+json)/.test(pricing), `${lang}/pricing: no script (structured data only)`);
  expect(!/\sstyle="/.test(pricing), `${lang}/pricing: no inline style (the CSP forbids it)`);
  expect((pricing.match(/class="pack( bonus)?"/g) ?? []).length === 3, `${lang}/pricing: three credit packs`);
  expect(home.includes(`href="/${lang}/pricing/"`), `${lang}: home links to the pricing page`);
  // The short home page and the whole tour behind "More about Qutai" (WEB-19).
  const more = await readFile(`${dist}${lang}/more/index.html`, 'utf8').catch(() => '');
  expect(home.includes(`href="/${lang}/more/"`), `${lang}: home links to the more page`);
  // The promo film in the page's own language, loaded only when played (WEB-21).
  expect(home.includes(`src="/video/qutai-film-${lang}.mp4"`) && home.includes('preload="none"'), `${lang}: home film in its language, preload none`);
  await access(`${dist}video/qutai-film-${lang}.mp4`).catch(() => failures.push(`${lang}: film file missing`));
  expect(more.includes('data-page="more"') && more.includes('id="privacy"') && more.includes('id="status"'), `${lang}/more: the whole tour, hydrated as the more page`);
  expect(more.includes(`rel="canonical" href="${'https://'}`) && more.includes(`/${lang}/more/"`), `${lang}/more: its own canonical`);
  for (const id of ['film', 'assistant', 'blocking', 'planning', 'compare', 'beta']) expect(home.includes(`id="${id}"`), `${lang}: home has #${id}`);
  const guide = await readFile(`${dist}${lang}/agentic-browser/index.html`, 'utf8').catch(() => '');
  expect(guide.includes('"@type":"FAQPage"') && !/<script\b(?![^>]*application\/ld\+json)/.test(guide), `${lang}/agentic-browser: FAQ data, no script`);
  expect(!/\sstyle="/.test(guide), `${lang}/agentic-browser: no inline style`);
  for (const id of ['comet', 'sigma', 'brave', 'edge', 'chrome', 'opera', 'duckduckgo', 'samsung']) {
    const vs = await readFile(`${dist}${lang}/vs/${id}/index.html`, 'utf8').catch(() => '');
    expect(vs.includes('class="vs-row"') && !/<script\b/.test(vs) && !/\sstyle="/.test(vs), `${lang}/vs/${id}: page, no script or inline style`);
    expect(home.includes(`href="/${lang}/vs/${id}/"`), `${lang}: home links to vs/${id}`);
  }
}
expect((await readFile(`${dist}sitemap.xml`, 'utf8')).includes('/features/'), 'sitemap lists the features page');
expect((await readFile(`${dist}sitemap.xml`, 'utf8')).includes('/pricing/'), 'sitemap lists the pricing page');
expect((await readFile(`${dist}sitemap.xml`, 'utf8')).includes('/vs/comet/') && (await readFile(`${dist}sitemap.xml`, 'utf8')).includes('/agentic-browser/'), 'sitemap lists the guide and comparison pages');
// Every short address the Worker redirects (/features, /pricing, …) must reach the Worker first, or the assets answer 404.
{
  const worker = await readFile(new URL('../worker/index.ts', import.meta.url), 'utf8');
  const wrangler = await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  for (const [, path] of worker.matchAll(/url\.pathname === '(\/[a-z-]+)'/g))
    expect(wrangler.includes(`"${path}"`) && wrangler.includes(`"${path}/"`), `wrangler run_worker_first has ${path} and ${path}/`);
}
expect(/\/review\/\*\n\s+X-Robots-Tag: noindex/.test(await readFile(`${dist}_headers`, 'utf8').catch(() => '')), '_headers keeps /review/ out of search results');
expect((await readFile(`${dist}llms.txt`, 'utf8').catch(() => '')).startsWith('# Qutai'), 'llms.txt');

for (const f of ['robots.txt', 'sitemap.xml', '404.html', '_headers', 'og-en.png', 'og-tr.png', 'apple-touch-icon.png']) {
  await access(`${dist}${f}`).catch(() => failures.push(`missing ${f}`));
}
await access(`${dist}index.html`).then(
  () => failures.push('dist/client/index.html exists: it would shadow the language redirect'),
  () => {},
);

if (failures.length) {
  console.error(`✗ ${failures.length} check(s) failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ ${cases.length} language cases, both pages with their features, pricing, privacy policy, terms of use, account deletion and support pages, no third-party loads`);
