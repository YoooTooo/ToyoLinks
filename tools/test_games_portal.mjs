import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.env.CHROME_DEBUG_PORT || 9231);
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4181';
const shotDir = process.env.SHOT_DIR || '';

const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
let seq = 0;
const pending = new Map();
const errors = [];

ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(`RuntimeException: ${msg.params.exceptionDetails.text}`);
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    errors.push(`ConsoleError: ${msg.params.entry.text}`);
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
  if (res.result?.exceptionDetails) {
    throw new Error(`Eval failed: ${res.result.exceptionDetails.text}`);
  }
  return res.result?.result?.value;
};

async function setViewport(width, height, mobile = false) {
  await call('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: mobile ? 2 : 1,
    mobile
  });
  await sleep(150);
}

async function saveShot(name) {
  if (!shotDir) return;
  fs.mkdirSync(shotDir, { recursive: true });
  const { result } = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync(path.join(shotDir, `${name}.png`), Buffer.from(result.data, 'base64'));
}

await call('Page.enable');
await call('Runtime.enable');
await call('Log.enable');

// 1. Test /games.html at 1440px desktop
await setViewport(1440, 900, false);
await call('Page.navigate', { url: `${baseUrl}/games.html` });
await sleep(1200);
await evaluate(`I18N.set('en')`);
await sleep(250);

const expectedUrls = {
  'amaterasu-runner': 'https://yoootooo.github.io/kami-nihongo-games/',
  'one-question-one-kill': 'https://yoootooo.github.io/kami-nihongo-games/apps/one-question-one-kill/dist/',
  'cursed-home-run': 'https://yoootooo.github.io/kami-nihongo-games/apps/cursed-home-run/dist/',
  'kana-drop': 'https://yoootooo.github.io/kami-nihongo-games/apps/kana-drop/dist/',
  'kotodama-adventure': 'https://yoootooo.github.io/kami-nihongo-games/apps/kotodama-adventure/',
  'nihongo-maou': 'https://yoootooo.github.io/kami-nihongo-games/apps/nihongo-maou/dist/'
};

const initialCheck = await evaluate(`(async () => {
  const cards = [...document.querySelectorAll('.game-card')];
  // Scroll briefly so lazy images load for naturalWidth check
  window.scrollTo(0, document.body.scrollHeight);
  await new Promise(r => setTimeout(r, 350));
  window.scrollTo(0, 0);
  return {
    count: cards.length,
    ids: cards.map(c => c.dataset.gameId),
    links: cards.map(c => {
      const a = c.querySelector('a.game-card-cta');
      return {
        id: c.dataset.gameId,
        href: a?.href,
        target: a?.target,
        rel: a?.rel,
        aria: a?.getAttribute('aria-label'),
        height: Math.round(a?.getBoundingClientRect().height || 0),
        nestedLinks: c.querySelectorAll('a').length
      };
    }),
    images: cards.map(c => {
      const img = c.querySelector('img');
      return {
        id: c.dataset.gameId,
        loading: img?.getAttribute('loading'),
        complete: img?.complete,
        w: img?.naturalWidth,
        h: img?.naturalHeight,
        altLen: img?.alt?.length || 0
      };
    }),
    uniqueDescs: new Set(cards.map(c => c.querySelector('.game-card-desc')?.textContent?.trim())).size,
    statusText: document.getElementById('games-status')?.textContent,
    langPickers: document.querySelectorAll('.language-picker').length
  };
})()`);

// Verify exact order and URLs
const expectedOrder = Object.keys(expectedUrls);
const assertions = [];
function assert(cond, msg) {
  if (!cond) assertions.push(`FAIL: ${msg}`);
}

assert(initialCheck.count === 6, `Expected 6 cards, got ${initialCheck.count}`);
assert(JSON.stringify(initialCheck.ids) === JSON.stringify(expectedOrder), `Order mismatch: ${initialCheck.ids}`);
assert(initialCheck.uniqueDescs === 6, `Expected 6 distinct descriptions, got ${initialCheck.uniqueDescs}`);
assert(initialCheck.langPickers === 1, `Expected 1 language picker, got ${initialCheck.langPickers}`);
for (const l of initialCheck.links) {
  assert(l.href === expectedUrls[l.id], `URL mismatch for ${l.id}: ${l.href}`);
  assert(l.target === '_blank', `Target mismatch for ${l.id}`);
  assert(l.rel === 'noopener noreferrer', `Rel mismatch for ${l.id}`);
  assert(l.nestedLinks === 1, `Nested/duplicate links inside card ${l.id}: ${l.nestedLinks}`);
  assert(l.height >= 44, `CTA tap height < 44px for ${l.id}: ${l.height}`);
}
initialCheck.images.forEach((im, i) => {
  assert(im.complete && im.w === 640 && im.h === 360, `Image load/size issue for ${im.id}: ${JSON.stringify(im)}`);
  assert(im.loading === (i < 3 ? 'eager' : 'lazy'), `Loading attr mismatch for ${im.id}: ${im.loading}`);
  assert(im.altLen > 10, `Alt text too short for ${im.id}`);
});

await saveShot('portal-desktop-en');

// 2. Test all filters & empty state & reset & language preservation
const filterChecks = await evaluate(`(() => {
  const click = (group, value) => {
    const btn = document.querySelector('[data-filter-group="' + group + '"][data-filter-value="' + value + '"]');
    if (!btn) return null;
    btn.click();
    return [...document.querySelectorAll('.game-card')].map(c => c.dataset.gameId);
  };
  const solo = click('players', 'solo');
  const multi = click('players', 'multiplayer');
  const multiKana = click('skill', 'kana');
  const multiKanji = click('skill', 'kanji');
  const multiReading = click('skill', 'reading');
  const emptyVisible = !document.getElementById('games-empty').hidden;
  document.querySelector('.games-reset-btn').click();
  const afterReset = [...document.querySelectorAll('.game-card')].map(c => c.dataset.gameId);
  const afterResetEmptyHidden = document.getElementById('games-empty').hidden;

  // Test individual skills with players=all
  const kana = click('skill', 'kana');
  const kanji = click('skill', 'kanji');
  const vocab = click('skill', 'vocabulary');
  const grammar = click('skill', 'grammar');
  const listening = click('skill', 'listening');
  const reading = click('skill', 'reading');

  // Preserve active filter across language switch
  I18N.set('ja');
  const afterLangSwitchIds = [...document.querySelectorAll('.game-card')].map(c => c.dataset.gameId);
  const activeSkillAfterLang = GAMES_PORTAL.getState().skill;
  click('skill', 'all');
  return {
    solo, multi, multiKana, multiKanji, multiReading, emptyVisible,
    afterReset, afterResetEmptyHidden,
    kana, kanji, vocab, grammar, listening, reading,
    afterLangSwitchIds, activeSkillAfterLang
  };
})()`);

assert(filterChecks.solo.length === 6, `Solo should be 6, got ${filterChecks.solo.length}`);
assert(JSON.stringify(filterChecks.multi) === JSON.stringify(['amaterasu-runner', 'one-question-one-kill']), `Multiplayer mismatch: ${filterChecks.multi}`);
assert(JSON.stringify(filterChecks.multiKana) === JSON.stringify(['amaterasu-runner']), `Multi+Kana mismatch: ${filterChecks.multiKana}`);
assert(JSON.stringify(filterChecks.multiKanji) === JSON.stringify(['one-question-one-kill']), `Multi+Kanji mismatch: ${filterChecks.multiKanji}`);
assert(filterChecks.multiReading.length === 0 && filterChecks.emptyVisible, `Multi+Reading should be empty`);
assert(filterChecks.afterReset.length === 6 && filterChecks.afterResetEmptyHidden, `Reset did not restore 6 cards`);
assert(filterChecks.kana.length === 2, `Kana count mismatch: ${filterChecks.kana}`);
assert(filterChecks.kanji.length === 4, `Kanji count mismatch: ${filterChecks.kanji}`);
assert(filterChecks.vocab.length === 2, `Vocab count mismatch: ${filterChecks.vocab}`);
assert(filterChecks.grammar.length === 2, `Grammar count mismatch: ${filterChecks.grammar}`);
assert(filterChecks.listening.length === 1, `Listening count mismatch: ${filterChecks.listening}`);
assert(filterChecks.reading.length === 2, `Reading count mismatch: ${filterChecks.reading}`);
assert(filterChecks.activeSkillAfterLang === 'reading' && filterChecks.afterLangSwitchIds.length === 2, `Filter not preserved across language switch`);

await saveShot('portal-desktop-ja');

// 3. Test all 15 locales + RTL check
const localeResults = await evaluate(`(() => {
  const locales = ['ja-hira','ja','en','es','zh-Hans','zh-Hant','ko','id','ar','pt-BR','vi','th','fr','de','ru'];
  return locales.map(code => {
    I18N.set(code);
    const descs = [...document.querySelectorAll('.game-card-desc')].map(n => n.textContent.trim());
    return {
      code,
      dir: document.documentElement.dir,
      h1: document.querySelector('h1')?.textContent?.trim(),
      lead: document.querySelector('.games-lead')?.textContent?.trim(),
      uniqueDescs: new Set(descs).size,
      pickers: document.querySelectorAll('.language-picker').length
    };
  });
})()`);

for (const lr of localeResults) {
  assert(lr.uniqueDescs === 6, `Locale ${lr.code} did not have 6 unique descriptions`);
  assert(lr.pickers === 1, `Locale ${lr.code} language picker count: ${lr.pickers}`);
  if (lr.code === 'ar') assert(lr.dir === 'rtl', `Arabic dir should be rtl, got ${lr.dir}`);
  else assert(lr.dir === 'ltr', `${lr.code} dir should be ltr, got ${lr.dir}`);
}

// Capture Arabic RTL desktop screenshot
await evaluate(`I18N.set('ar')`);
await sleep(200);
await saveShot('portal-desktop-ar-rtl');

// 4. Test image error fallback
const fallbackOk = await evaluate(`(() => {
  I18N.set('en');
  const card = document.querySelector('.game-card');
  const img = card.querySelector('img');
  img.dispatchEvent(new Event('error'));
  const media = card.querySelector('.game-card-media');
  const cta = card.querySelector('.game-card-cta');
  return {
    imgHidden: img.hidden,
    fallbackClass: media.classList.contains('is-fallback'),
    ctaHref: cta.href
  };
})()`);
assert(fallbackOk.imgHidden && fallbackOk.fallbackClass && fallbackOk.ctaHref.startsWith('https://'), `Fallback check failed: ${JSON.stringify(fallbackOk)}`);
await evaluate(`GAMES_PORTAL.render()`);

// 5. Responsive layout checks across 320, 390, 768, 1440
const viewports = [
  { w: 320, h: 640, mobile: true, expectedCols: 1 },
  { w: 390, h: 844, mobile: true, expectedCols: 1, shot: 'portal-mobile-390' },
  { w: 768, h: 1024, mobile: true, expectedCols: 1 },
  { w: 900, h: 900, mobile: false, expectedCols: 2 },
  { w: 1440, h: 900, mobile: false, expectedCols: 3 }
];

const layoutChecks = [];
for (const vp of viewports) {
  await setViewport(vp.w, vp.h, vp.mobile);
  const m = await evaluate(`(() => {
    const grid = document.getElementById('games-grid');
    const cols = getComputedStyle(grid).gridTemplateColumns.trim().split(/\\s+/).length;
    const backRect = document.querySelector('.back-home').getBoundingClientRect();
    const pickerRect = document.querySelector('.language-picker').getBoundingClientRect();
    const h1Rect = document.querySelector('h1').getBoundingClientRect();
    const overlap = (a, b) => !(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1);
    const minCtaHeight = Math.min(...[...document.querySelectorAll('.game-card-cta')].map(n => n.getBoundingClientRect().height));
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      cols,
      pickerVisible: pickerRect.width > 0 && pickerRect.height > 0,
      pickerOverlapsBack: overlap(backRect, pickerRect),
      pickerOverlapsH1: overlap(h1Rect, pickerRect),
      minCtaHeight: Math.round(minCtaHeight)
    };
  })()`);
  layoutChecks.push({ viewport: vp.w, ...m });
  assert(m.scrollWidth <= m.innerWidth, `Horizontal overflow at ${vp.w}px: scrollWidth=${m.scrollWidth}`);
  assert(m.cols === vp.expectedCols, `Column count at ${vp.w}px: expected ${vp.expectedCols}, got ${m.cols}`);
  assert(m.pickerVisible, `Language picker hidden at ${vp.w}px`);
  assert(!m.pickerOverlapsBack && !m.pickerOverlapsH1, `Language picker overlaps header at ${vp.w}px`);
  assert(m.minCtaHeight >= 44, `CTA height < 44px at ${vp.w}px: ${m.minCtaHeight}`);
  if (vp.shot) await saveShot(vp.shot);
}

// 6. Verify index.html home modal sync & non-regression + world.html
await setViewport(1440, 900, false);
await call('Page.navigate', { url: `${baseUrl}/` });
await sleep(1800);
const homeModalCheck = await evaluate(`(async () => {
  await window.mapReady;
  I18N.set('en');
  const waitUntil = async (fn, ms = 3500) => {
    const start = Date.now();
    while (Date.now() - start < ms) {
      if (fn()) return true;
      await new Promise(r => setTimeout(r, 100));
    }
    return fn();
  };
  document.querySelector('[data-entity="dojo"]')?.click();
  const modalOpen = await waitUntil(() => document.getElementById('game-select-modal')?.getAttribute('aria-hidden') === 'false');
  I18N.set('ja');
  await new Promise(r => setTimeout(r, 250));
  const opts = [...document.querySelectorAll('#game-select-modal .game-modal-option')];
  const modalThumbs = opts.filter(o => {
    const im = o.querySelector('.game-modal-media img');
    return im && im.getBoundingClientRect().height >= 80;
  }).length;
  const modalCtas = opts.filter(o => (o.querySelector('.game-modal-cta')?.getBoundingClientRect().height || 0) >= 36).length;
  document.querySelector('#game-select-modal [data-filter-group="modal-players"][data-filter-value="multiplayer"]')?.click();
  const modalMultiCount = document.querySelectorAll('#game-select-modal .game-modal-option').length;
  document.querySelector('#game-select-modal [data-filter-group="modal-players"][data-filter-value="all"]')?.click();
  return {
    modalOpen,
    modalThumbs,
    modalCtas,
    modalMultiCount,
    count: opts.length,
    ids: opts.map(o => o.dataset.gameId),
    hrefs: opts.map(o => o.href),
    metas: opts.map(o => o.querySelector('.game-modal-meta')?.textContent),
    descs: opts.map(o => o.querySelector('small')?.textContent),
    omikujiExists: !!document.getElementById('omikuji-box'),
    mapExists: !!document.getElementById('world-map')
  };
})()`);

await saveShot('home-modal-ja');
const omikujiOpen = await evaluate(`(async () => {
  document.querySelector('.close-game-select')?.click();
  document.querySelector('[data-entity="omikuji-booth"]')?.click();
  const start = Date.now();
  while (Date.now() - start < 3500) {
    if (document.getElementById('shrine-omikuji-modal')?.getAttribute('aria-hidden') === 'false') break;
    await new Promise(r => setTimeout(r, 100));
  }
  const open = document.getElementById('shrine-omikuji-modal')?.getAttribute('aria-hidden') === 'false';
  document.querySelector('.close-shrine-omikuji')?.click();
  return open;
})()`);

assert(homeModalCheck.modalOpen, `Dojo click did not open game-select-modal`);
assert(homeModalCheck.modalThumbs === 6, `Home modal should have 6 visible thumbnails (>=80px), got ${homeModalCheck.modalThumbs}`);
assert(homeModalCheck.modalCtas === 6, `Home modal should have 6 visible CTA buttons, got ${homeModalCheck.modalCtas}`);
assert(homeModalCheck.modalMultiCount === 2, `Home modal multiplayer filter should show 2, got ${homeModalCheck.modalMultiCount}`);
assert(omikujiOpen, `Omikuji booth click did not open shrine-omikuji-modal`);
assert(homeModalCheck.count === 6, `Home modal should have 6 games, got ${homeModalCheck.count}`);
assert(JSON.stringify(homeModalCheck.ids) === JSON.stringify(expectedOrder), `Home modal order mismatch`);
assert(new Set(homeModalCheck.descs).size === 6, `Home modal should have 6 unique descriptions`);
assert(homeModalCheck.omikujiExists && homeModalCheck.mapExists, `Home page core elements missing`);

await call('Page.navigate', { url: `${baseUrl}/world.html` });
await sleep(1200);
const worldCheck = await evaluate(`(() => ({
  title: document.querySelector('#map-title')?.textContent,
  pickers: document.querySelectorAll('.language-picker').length
}))()`);
assert(Boolean(worldCheck.title) && worldCheck.pickers >= 1, `world.html regression check failed: ${JSON.stringify(worldCheck)}`);
assert(errors.length === 0, `Console/runtime errors: ${errors.join('; ')}`);

console.log(JSON.stringify({
  passed: assertions.length === 0,
  assertions,
  errors,
  initialCheck: { count: initialCheck.count, uniqueDescs: initialCheck.uniqueDescs, statusText: initialCheck.statusText },
  layoutChecks,
  homeModalCount: homeModalCheck.count,
  localesTested: localeResults.length
}, null, 2));

ws.close();
process.exit(assertions.length === 0 ? 0 : 1);
