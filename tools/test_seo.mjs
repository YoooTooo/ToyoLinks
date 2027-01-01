#!/usr/bin/env node
/**
 * Comprehensive static + live-browser SEO verification for Kami x Nihongo.
 * Run static audit alone:  node tools/test_seo.mjs
 * Run static + browser:    CHROME_DEBUG_PORT=9235 BASE_URL=http://127.0.0.1:4185 node tools/test_seo.mjs --browser
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEO_LOCALES, SITE_ORIGIN } from './seo-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const failures = [];
function assert(cond, msg) {
  if (!cond) failures.push(msg);
}

function pagePath(slug, page) {
  const prefix = slug ? `/${slug}` : '';
  if (page === 'games') return `${prefix}/games.html`;
  if (page === 'world') return `${prefix}/world.html`;
  return `${prefix}/`;
}

function runStaticAudit() {
  // 1. robots.txt
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  assert(robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`), 'robots.txt missing Sitemap directive');

  // 2. site.webmanifest
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.webmanifest'), 'utf8'));
  assert(manifest.icons?.length >= 2, 'site.webmanifest missing icons');
  for (const icon of manifest.icons || []) {
    const file = path.join(ROOT, icon.src.replace(/^\//, ''));
    assert(fs.existsSync(file), `Manifest icon missing on disk: ${icon.src}`);
  }

  // 3. sitemap.xml
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert(locs.length === SEO_LOCALES.length * 3 + 1, `Expected ${SEO_LOCALES.length * 3 + 1} sitemap URLs, got ${locs.length}`);
  assert(new Set(locs).size === locs.length, 'Duplicate <loc> in sitemap.xml');
  for (const loc of locs) {
    assert(loc.startsWith(SITE_ORIGIN), `Sitemap URL wrong origin: ${loc}`);
    const rel = loc.slice(SITE_ORIGIN.length);
    const diskPath = rel.endsWith('/') ? path.join(ROOT, rel, 'index.html') : path.join(ROOT, rel);
    assert(fs.existsSync(diskPath), `Sitemap URL missing on disk: ${loc} -> ${diskPath}`);
  }

  // 4. All 42 localized HTML pages
  const seenTitles = new Map();
  const seenDescs = new Map();

  for (const locale of SEO_LOCALES) {
    for (const page of ['home', 'games', 'world']) {
      const relUrl = pagePath(locale.slug, page);
      const expectedCanonical = `${SITE_ORIGIN}${relUrl}`;
      const diskPath = relUrl.endsWith('/')
        ? path.join(ROOT, relUrl, 'index.html')
        : path.join(ROOT, relUrl);
      assert(fs.existsSync(diskPath), `Missing page: ${diskPath}`);
      if (!fs.existsSync(diskPath)) continue;

      const html = fs.readFileSync(diskPath, 'utf8');
      const label = `${locale.code}/${page}`;

      // lang & dir
      assert(html.includes(`lang="${locale.hreflang}"`), `${label}: missing lang="${locale.hreflang}"`);
      assert(html.includes(`dir="${locale.dir}"`), `${label}: missing dir="${locale.dir}"`);

      // canonical
      assert(html.includes(`<link rel="canonical" href="${expectedCanonical}">`), `${label}: canonical mismatch`);

      // hreflang (14 locales + x-default)
      const hreflangs = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)];
      assert(hreflangs.length === SEO_LOCALES.length + 1, `${label}: expected ${SEO_LOCALES.length + 1} hreflang links, got ${hreflangs.length}`);
      assert(hreflangs.some(([, hl]) => hl === 'x-default'), `${label}: missing x-default hreflang`);

      // title & description uniqueness
      const titleMatch = html.match(/<title>(.*?)<\/title>/);
      const descMatch = html.match(/<meta name="description" content="([^"]+)">/);
      assert(Boolean(titleMatch?.[1]), `${label}: missing title`);
      assert(Boolean(descMatch?.[1]), `${label}: missing description`);
      if (titleMatch?.[1]) {
        assert(!seenTitles.has(titleMatch[1]), `Duplicate title between ${seenTitles.get(titleMatch[1])} and ${label}`);
        seenTitles.set(titleMatch[1], label);
      }
      if (descMatch?.[1]) {
        assert(!seenDescs.has(descMatch[1]), `Duplicate description between ${seenDescs.get(descMatch[1])} and ${label}`);
        seenDescs.set(descMatch[1], label);
      }

      // OGP & Twitter
      for (const prop of ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:url', 'og:image', 'og:locale']) {
        assert(html.includes(`property="${prop}"`), `${label}: missing ${prop}`);
      }
      assert(html.includes('name="twitter:card" content="summary_large_image"'), `${label}: missing twitter:card`);

      // JSON-LD parseable
      const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      assert(Boolean(ldMatch), `${label}: missing JSON-LD`);
      if (ldMatch) {
        try {
          const parsed = JSON.parse(ldMatch[1]);
          assert(parsed['@context'] === 'https://schema.org', `${label}: invalid JSON-LD @context`);
          if (page === 'games') {
            const list = parsed['@graph'].find((n) => n['@type'] === 'CollectionPage')?.mainEntity?.itemListElement;
            assert(list?.length === 6, `${label}: games JSON-LD should list 6 games`);
          }
        } catch (err) {
          assert(false, `${label}: JSON-LD parse error: ${err.message}`);
        }
      }

      // Exactly 1 <h1>
      const h1Count = (html.match(/<h1[\s>]/g) || []).length;
      assert(h1Count === 1, `${label}: expected 1 <h1>, got ${h1Count}`);

      // Games page specific checks
      if (page === 'games') {
        assert(!html.includes('data-no-tracking'), `${label}: games page should not have data-no-tracking`);
        const staticCards = (html.match(/<article class="game-card is-live"/g) || []).length;
        assert(staticCards === 6, `${label}: expected 6 pre-rendered static game cards, got ${staticCards}`);
      }

      // All local /assets/ links exist
      for (const m of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
        const assetFile = path.join(ROOT, m[1].replace(/^\//, ''));
        assert(fs.existsSync(assetFile), `${label}: referenced asset missing: ${m[1]}`);
      }
    }
  }

  // 5. privacy.html
  const privacy = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  assert(privacy.includes('data-no-tracking'), 'privacy.html should keep data-no-tracking');
  assert(privacy.includes(`<link rel="canonical" href="${SITE_ORIGIN}/privacy.html">`), 'privacy.html missing canonical');
  assert(privacy.includes('application/ld+json'), 'privacy.html missing JSON-LD');
  assert(!privacy.includes('/assets/favicon.ico'), 'privacy.html still uses legacy heavy favicon.ico');

  // 6. grammar-battle noindex
  const gb = fs.readFileSync(path.join(ROOT, 'games', 'grammar-battle', 'index.html'), 'utf8');
  assert(gb.includes('noindex,nofollow'), 'games/grammar-battle/index.html missing noindex,nofollow');
}

async function runBrowserChecks() {
  const port = Number(process.env.CHROME_DEBUG_PORT || 9235);
  const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4185';
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let seq = 0;
  const pending = new Map();
  const pageErrors = [];
  const failedRequests = [];

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push(msg.params.exceptionDetails.text);
    }
    if (msg.method === 'Network.responseReceived') {
      const { url, status } = msg.params.response;
      if (url.startsWith(baseUrl) && status >= 400) {
        failedRequests.push(`${status} ${url}`);
      }
    }
  };
  await new Promise((resolve) => (ws.onopen = resolve));

  const call = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++seq;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const evaluate = async (expression) => {
    const res = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.result?.exceptionDetails) throw new Error(res.result.exceptionDetails.text);
    return res.result?.result?.value;
  };

  await call('Page.enable');
  await call('Runtime.enable');
  await call('Network.enable');

  const routes = [
    { path: '/', expectedLocale: 'en', expectedDir: 'ltr', checkMap: true },
    { path: '/ja/', expectedLocale: 'ja', expectedDir: 'ltr', checkMap: true },
    { path: '/es/games.html', expectedLocale: 'es', expectedDir: 'ltr', checkGames: true },
    { path: '/id/', expectedLocale: 'id', expectedDir: 'ltr', checkMap: true },
    { path: '/ar/', expectedLocale: 'ar', expectedDir: 'rtl', checkMap: true },
    { path: '/ar/games.html', expectedLocale: 'ar', expectedDir: 'rtl', checkGames: true },
    { path: '/th/world.html', expectedLocale: 'th', expectedDir: 'ltr', checkMap: true },
    { path: '/ko/games.html', expectedLocale: 'ko', expectedDir: 'ltr', checkGames: true }
  ];

  // Test desktop + mobile (390px) overflow and locale lock even when localStorage has a conflicting language
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await call('Page.navigate', { url: `${baseUrl}/` });
  await sleep(600);
  await evaluate(`localStorage.setItem('kami-nihongo-language', 'fr')`);

  for (const r of routes) {
    if (r.path === '/') {
      // Clear localStorage for root English check
      await evaluate(`localStorage.removeItem('kami-nihongo-language')`);
    } else {
      // Keep conflicting localStorage to prove URL locale wins on localized routes
      await evaluate(`localStorage.setItem('kami-nihongo-language', 'fr')`);
    }

    for (const vp of [
      { width: 1440, height: 900, mobile: false },
      { width: 390, height: 844, mobile: true }
    ]) {
      await call('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: vp.mobile ? 2 : 1,
        mobile: vp.mobile
      });
      await call('Page.navigate', { url: `${baseUrl}${r.path}` });
      await sleep(r.checkMap ? 1500 : 700);
      const info = await evaluate(`(async () => {
        if (window.mapReady) await window.mapReady;
        return {
          locale: window.I18N?.locale,
          dir: document.documentElement.dir,
          h1Count: document.querySelectorAll('h1').length,
          h1Text: document.querySelector('h1')?.textContent?.trim(),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
          gameCards: document.querySelectorAll('.game-card').length,
          mapEntities: document.querySelectorAll('[data-entity]').length,
          brokenImgs: [...document.querySelectorAll('img')].filter(im => !im.hidden && im.complete && im.naturalWidth === 0).map(im => im.src)
        };
      })()`);

      if (r.path !== '/') {
        assert(info.locale === r.expectedLocale, `${r.path} (${vp.width}px): expected locale ${r.expectedLocale}, got ${info.locale}`);
      }
      assert(info.dir === r.expectedDir, `${r.path} (${vp.width}px): expected dir ${r.expectedDir}, got ${info.dir}`);
      assert(info.h1Count === 1 && info.h1Text.length > 0, `${r.path} (${vp.width}px): invalid h1 count/text`);
      assert(!info.overflow, `${r.path} (${vp.width}px): horizontal overflow ${info.scrollW} > ${info.innerW}`);
      if (r.checkGames) assert(info.gameCards === 6, `${r.path}: expected 6 game cards, got ${info.gameCards}`);
      if (r.checkMap) assert(info.mapEntities > 0, `${r.path}: map entities did not render`);
      assert(info.brokenImgs.length === 0, `${r.path}: broken images: ${info.brokenImgs.join(', ')}`);
    }
  }

  assert(pageErrors.length === 0, `Browser runtime errors: ${pageErrors.join(' | ')}`);
  assert(failedRequests.length === 0, `Failed local HTTP requests: ${failedRequests.join(' | ')}`);
  ws.close();
}

runStaticAudit();
if (process.argv.includes('--browser')) {
  await runBrowserChecks();
}

console.log(JSON.stringify({ passed: failures.length === 0, failureCount: failures.length, failures }, null, 2));
process.exit(failures.length === 0 ? 0 : 1);
