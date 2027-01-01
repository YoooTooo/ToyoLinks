#!/usr/bin/env node
/**
 * Comprehensive static + live-browser SEO verification for Kami x Nihongo.
 * Run static audit alone:  node tools/test_seo.mjs
 * Run static + browser:    CHROME_DEBUG_PORT=9235 BASE_URL=http://127.0.0.1:4185 node tools/test_seo.mjs --browser
 */

import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEO_LOCALES, SITE_ORIGIN } from './seo-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const browser = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(ROOT,'games-data.js'),'utf8'), browser);
const catalog = browser.window.GAMES_PORTAL_DATA.catalog;
const pages = ['home','games','world', ...catalog.map(game => game.id)];
const read = file => fs.readFileSync(path.join(ROOT,file),'utf8');

function auditResources(robots, sitemap) {
  const key = read('tools/indexnow-key.txt').trim();
  assert(/^[a-z0-9]{32}$/i.test(key) && read(key+'.txt') === key, 'IndexNow verification mismatch');
  assert(!robots.includes(key) && !sitemap.includes(key), 'IndexNow key should stay out of robots/sitemap');
  const home = read('index.html');
  for (const tag of ["<meta name=\"naver-site-verification\" content=\"f8265d660b6dd83834d4365be8b22b08cbe4bee3\">", "<meta name=\"yandex-verification\" content=\"91f64d13fcbd80e8\">"]) assert(home.includes(tag), 'Missing ' + tag);
  assert(read('google8a07fce3a4c90b3c.html').trim() === 'google-site-verification: ' + 'google8a07fce3a4c90b3c.html', 'Google verification mismatch');
  const summary = read('llms.txt');
  const full = read('llms-full.txt');
  assert(full.startsWith(summary) && full.length > summary.length, 'Incomplete full reference');
  for (const loc of SEO_LOCALES) {
    for (const page of ['home','games']) {
      assert(summary.includes('(' + SITE_ORIGIN + pagePath(loc.slug,page) + ')'), 'Missing reference for '+loc.code+'/'+page);
    }
  }
  for (const game of catalog) {
    const guide = SITE_ORIGIN + pagePath('',game.id);
    assert(summary.includes(guide) && summary.includes(game.href), 'Missing game URL: '+game.id);
    assert(full.includes(SITE_ORIGIN + pagePath('ja',game.id)), 'Missing Japanese guide: '+game.id);
  }
  assert(!sitemap.includes('/grammar-battle/'), 'Excluded game in sitemap');
}

function checkDetail(graph, html, game, canonical, label) {
  const video = graph.find(node => node['@type']==='VideoGame');
  const questions = graph.find(node => node['@type']==='FAQPage')?.mainEntity;
  const trail = graph.find(node => node['@type']==='BreadcrumbList')?.itemListElement;
  assert(video?.url === game.href && video.mainEntityOfPage === canonical && video.name === game.title &&
    video.isAccessibleForFree && video.offers?.price === 0 && video.gamePlatform === 'Web Browser' &&
    video.numberOfPlayers?.maxValue === Math.max(...game.playerCounts), label+': invalid game schema');
  assert(trail?.length===3 && trail[2].item===canonical,label+': invalid breadcrumbs');
  assert(questions?.length>=3 && questions.length<=4, label+': missing FAQ');
  for (const q of questions || []) {
    const visible = `<summary>${q.name}</summary><p>${q.acceptedAnswer.text}</p>`;
    assert(html.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').includes(visible), label+': FAQ mismatch');
  }
  assert(html.includes(`class="game-detail-play" href="${game.href}"`) &&
    html.includes('target="_blank" rel="noopener noreferrer"'),label+': wrong play link');
  assert((html.match(/<details>/g)||[]).length===questions?.length,label+': FAQ count mismatch');
  const image = '/assets/seo/og-game-'+game.id+'.png';
  const png = fs.readFileSync(path.join(ROOT,image));
  assert(html.includes(`property="og:image" content="${SITE_ORIGIN}${image}"`) &&
    png.readUInt32BE(16)===1200 && png.readUInt32BE(20)===630, label+': invalid share image');
  assert(html.includes(`src="${game.thumbnail}"`) && html.includes('fetchpriority="high"'), label+': missing thumbnail');
}

const failures = [];
function assert(cond, msg) {
  if (!cond) failures.push(msg);
}

function pagePath(slug, page) {
  const prefix = slug ? `/${slug}` : '';
  if (catalog.some(game => game.id === page)) return `${prefix}/games/${page}/`;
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
  assert(locs.length === SEO_LOCALES.length * pages.length + 1, `Expected ${SEO_LOCALES.length * pages.length + 1} sitemap URLs, got ${locs.length}`);
  assert(new Set(locs).size === locs.length, 'Duplicate <loc> in sitemap.xml');
  for (const loc of locs) {
    assert(loc.startsWith(SITE_ORIGIN), `Sitemap URL wrong origin: ${loc}`);
    const rel = loc.slice(SITE_ORIGIN.length);
    const diskPath = rel.endsWith('/') ? path.join(ROOT, rel, 'index.html') : path.join(ROOT, rel);
    assert(fs.existsSync(diskPath), `Sitemap URL missing on disk: ${loc} -> ${diskPath}`);
  }

  // All localized routes and game guides
  auditResources(robots, sitemap);
  const seenTitles = new Map();
  const seenDescs = new Map();

  for (const locale of SEO_LOCALES) {
    for (const page of pages) {
      const game = catalog.find(item => item.id === page);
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

      const block = sitemap.split('<url>').find(entry => entry.includes(`<loc>${expectedCanonical}</loc>`)) || '';
      const alternates = [...SEO_LOCALES, {slug:'',hreflang:'x-default'}];
      assert((block.match(/<xhtml:link /g)||[]).length === alternates.length,label+': sitemap alternate count');
      for (const alt of alternates) {
        const url = SITE_ORIGIN + pagePath(alt.slug,page);
        assert(hreflangs.some(([,hl,href])=>hl===alt.hreflang && href===url),label+': wrong alternate '+alt.hreflang);
        assert(block.includes(`hreflang="${alt.hreflang}" href="${url}"`),label+': wrong sitemap alternate '+alt.hreflang);
        if (game && alt.hreflang!=='x-default') {
          assert(html.includes(`<a href="${pagePath(alt.slug,page)}" hreflang="${alt.hreflang}"`),label+': language navigation '+alt.hreflang);
        }
      }
      if (game || page==='games') {
        const section = html.match(game ? /<section class="game-detail-related">([\s\S]*?)<\/section>/ : /<section class="games-guides">([\s\S]*?)<\/section>/)?.[1] || '';
        const others = catalog.filter(item => item !== game);
        assert((section.match(/<a href=/g)||[]).length===others.length &&
          others.every(item => section.includes(`href="${pagePath(locale.slug,item.id)}"`)),label+': missing game guides');
      }

      // title & description uniqueness
      const titleMatch = html.match(/<title>(.*?)<\/title>/);
      const descMatch = html.match(/<meta name="description" content="([^"]+)">/);
      assert(Boolean(titleMatch?.[1]), `${label}: missing title`);
      assert(Boolean(descMatch?.[1]), `${label}: missing description`);
      if (titleMatch?.[1]) {
        assert(!seenTitles.has(titleMatch[1]), `Duplicate title between ${seenTitles.get(titleMatch[1])} and ${label}`);
        seenTitles.set(titleMatch[1], label);
      }
      if (game && descMatch?.[1]) {
        const length = [...descMatch[1].replaceAll('&amp;', '&').replaceAll('&quot;', '"')].length;
        assert(length >= 110 && length <= 160, `${label}: description length ${length}`);
        assert(!html.includes('undefined') && !html.includes('[object Object]'), label+': missing translation');
        assert((html.match(/<meta property="og:locale:alternate"/g)||[]).length===13, label+': missing OGP locales');
        assert((html.match(/<li>/g)||[]).length >= 3 && html.includes('<ol>'), label+': missing steps');
        assert(html.includes(`href="${pagePath(locale.slug,'games')}"`),label+': missing games link');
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
          if (game) checkDetail(parsed['@graph'], html, game, expectedCanonical, label);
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
  assert(locs.includes(SITE_ORIGIN+'/privacy.html'), 'Missing privacy URL');
  assert((privacy.match(/<h1[\s>]/g)||[]).length===1,'Privacy h1 count');
  const privacyTitle = privacy.match(/<title>(.*?)<\/title>/)?.[1];
  const privacyDesc = privacy.match(/<meta name="description" content="([^"]+)"/)?.[1];
  assert(privacyTitle && !seenTitles.has(privacyTitle) && privacyDesc && !seenDescs.has(privacyDesc), 'Invalid privacy metadata');
  assert(privacy.includes('property="og:image"') && privacy.includes('property="og:title"'), 'Missing privacy OGP');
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

  ws.onclose = () => {
    for (const { reject } of pending.values()) reject(new Error('Chrome disconnected during SEO checks'));
    pending.clear();
  };
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg);
      pending.delete(msg.id);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      pageErrors.push(msg.params.args.map(arg => arg.value || arg.description).join(' '));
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
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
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
    ...['en','ja','ko','id','ar','ru'].map((code,i) => {
      const loc = SEO_LOCALES.find(entry => entry.code===code);
      const game = catalog[(i+3)%6];
      return {path:pagePath(loc.slug,game.id), expectedLocale:code, expectedDir:loc.dir, game};
    }),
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
    await evaluate(`localStorage.setItem('kami-nihongo-language', 'fr')`);

    for (const vp of [
      { width: 1440, height: 900, mobile: false },
      { width: 390, height: 844, mobile: true },
      { width: 320, height: 700, mobile: true }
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
          ready: [...document.images].every(img => img.complete && img.naturalWidth>0),
          ctaHeight: document.querySelector('.game-detail-play')?.getBoundingClientRect().height,
          gameCards: document.querySelectorAll('.game-card').length,
          mapEntities: document.querySelectorAll('[data-entity]').length,
          brokenImgs: [...document.querySelectorAll('img')].filter(im => !im.hidden && im.complete && im.naturalWidth === 0).map(im => im.src)
        };
      })()`);

      assert(info.locale === r.expectedLocale, `${r.path} (${vp.width}px): expected locale ${r.expectedLocale}, got ${info.locale}`);
      assert(info.dir === r.expectedDir, `${r.path} (${vp.width}px): expected dir ${r.expectedDir}, got ${info.dir}`);
      assert(info.h1Count === 1 && info.h1Text.length > 0, `${r.path} (${vp.width}px): invalid h1 count/text`);
      assert(!info.overflow, `${r.path} (${vp.width}px): horizontal overflow ${info.scrollW} > ${info.innerW}`);
      if (r.game) {
        const launch = await evaluate(`(() => {
          const button = document.querySelector('.game-detail-play');
          const events = [];
          window.gtag = (...args) => events.push(args);
          button.addEventListener('click', e => e.preventDefault(), {once:true});
          button.click();
          return events;
        })()`);
        const [kind, name, params] = launch[0] || [];
        assert(launch.length===1 && kind==='event' && name==='game_launch' &&
          params?.game_id===r.game.id && params.source==='game_detail' && params.entry_point==='game_detail',
          r.path+': incorrect launch analytics');
        assert(info.ready && info.ctaHeight >= 48, r.path+': thumbnail or CTA failed');
        const next = r.expectedLocale==='ko'?'en':'ko';
        const destination = pagePath(SEO_LOCALES.find(loc => loc.code===next).slug,r.game.id);
        await evaluate(`(() => {
          const select=document.querySelector('.games-lang-slot select');
          select.value='${next}';
          select.dispatchEvent(new Event('change',{bubbles:true}));
        })()`);
        await sleep(450);
        assert(await evaluate(`location.pathname==='${destination}' && window.I18N?.locale==='${next}'`),
          r.path+': language picker lost game route');
      }
      if (r.checkGames) assert(info.gameCards === 6, `${r.path}: expected 6 game cards, got ${info.gameCards}`);
      if (r.checkMap) assert(info.mapEntities > 0, `${r.path}: map entities did not render`);
      assert(info.brokenImgs.length === 0, `${r.path}: broken images: ${info.brokenImgs.join(', ')}`);
    }
  }

  assert(pageErrors.length === 0, `Browser runtime errors: ${pageErrors.join(' | ')}`);
  assert(failedRequests.length === 0, `Failed local HTTP requests: ${failedRequests.join(' | ')}`);
  ws.send(JSON.stringify({id:++seq,method:'Page.close'}));
  ws.close();
}

runStaticAudit();
if (process.argv.includes('--browser')) {
  await runBrowserChecks();
}

console.log(JSON.stringify({ passed: failures.length === 0, failureCount: failures.length, failures }, null, 2));
process.exit(failures.length === 0 ? 0 : 1);
