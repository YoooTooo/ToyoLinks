import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.env.CHROME_DEBUG_PORT || 9232);
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4182';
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
  await sleep(180);
}

async function saveShot(name) {
  if (!shotDir) return;
  fs.mkdirSync(shotDir, { recursive: true });
  const { result } = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(shotDir, `${name}.png`), Buffer.from(result.data, 'base64'));
}

function assert(condition, message) {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

await call('Page.enable');
await call('Runtime.enable');
await call('Log.enable');

await setViewport(1440, 900, false);
await call('Page.navigate', { url: `${baseUrl}/` });
await sleep(2200);

// Reset state and enable a local gtag spy to verify analytics events
await evaluate(`
  localStorage.removeItem('kami-nihongo-daily-pet');
  localStorage.removeItem('omikujiResult');
  localStorage.removeItem('lastDrawDate');
  window.__trackedEvents = [];
  window.gtag = function(cmd, name, params) {
    if (cmd === 'event') window.__trackedEvents.push({ name, params });
  };
  I18N.set('ja');
`);
await sleep(200);

// 1. Verify default config is disabled and URL validation rejects bad URLs
const configChecks = await evaluate(`(() => {
  const resolve = window.SupportUI.resolveConfig;
  return {
    defaultState: resolve(),
    configuredProvider: window.SUPPORT_CONFIG.provider,
    configuredUrl: window.SUPPORT_CONFIG.url,
    configuredEnabled: window.SUPPORT_CONFIG.enabled,
    emptyUrl: resolve({ enabled: true, provider: 'buymeacoffee', url: '' }),
    httpUrl: resolve({ enabled: true, provider: 'buymeacoffee', url: 'http://buymeacoffee.com/kami' }),
    jsScheme: resolve({ enabled: true, provider: 'buymeacoffee', url: 'javascript:alert(1)' }),
    wrongHost: resolve({ enabled: true, provider: 'buymeacoffee', url: 'https://evil.example/kami' }),
    rootPath: resolve({ enabled: true, provider: 'buymeacoffee', url: 'https://buymeacoffee.com/' }),
    credsInUrl: resolve({ enabled: true, provider: 'buymeacoffee', url: 'https://user:pass@buymeacoffee.com/kami' }),
    validBmc: resolve({ enabled: true, provider: 'buymeacoffee', url: window.SUPPORT_CONFIG.url }),
    validKofi: resolve({ enabled: true, provider: 'kofi', url: 'https://ko-fi.com/kamixnihongo' }),
    validStripe: resolve({ enabled: true, provider: 'stripe', url: 'https://buy.stripe.com/test_abc123' })
  };
})()`);

assert(!configChecks.defaultState.isAvailable, 'Default config must be disabled');
assert(configChecks.configuredEnabled === false, 'SUPPORT_CONFIG.enabled must remain false until payout confirmation');
assert(configChecks.configuredProvider === 'buymeacoffee', 'SUPPORT_CONFIG.provider must be buymeacoffee');
assert(configChecks.configuredUrl === 'https://buymeacoffee.com/kami_x_nihongo', 'SUPPORT_CONFIG.url must be https://buymeacoffee.com/kami_x_nihongo');
assert(!configChecks.emptyUrl.isAvailable, 'Empty URL must be rejected');
assert(!configChecks.httpUrl.isAvailable, 'HTTP URL must be rejected');
assert(!configChecks.jsScheme.isAvailable, 'javascript: URL must be rejected');
assert(!configChecks.wrongHost.isAvailable, 'Unlisted host must be rejected');
assert(!configChecks.rootPath.isAvailable, 'Root path without creator slug must be rejected');
assert(!configChecks.credsInUrl.isAvailable, 'URL with credentials must be rejected');
assert(configChecks.validBmc.isAvailable && configChecks.validBmc.provider === 'buymeacoffee', 'Valid BMC URL should pass');
assert(configChecks.validKofi.isAvailable && configChecks.validKofi.provider === 'kofi', 'Valid Ko-fi URL should pass');
assert(configChecks.validStripe.isAvailable && configChecks.validStripe.provider === 'stripe', 'Valid Stripe Payment Link should pass');

// 2. Click shrine -> opens Shrine Precinct modal with both cards & images
await evaluate(`document.querySelector('[data-entity="shrine"]').click()`);
await sleep(1600);

const precinctPc = await evaluate(`(() => {
  const modal = document.getElementById('shrine-precinct-modal');
  const fam = document.getElementById('shrine-familiar-card');
  const off = document.getElementById('shrine-offering-card');
  const famImg = fam.querySelector('img');
  const offImg = off.querySelector('img');
  const famRect = fam.getBoundingClientRect();
  const offRect = off.getBoundingClientRect();
  return {
    open: modal.getAttribute('aria-hidden') === 'false',
    focusedId: document.activeElement?.id,
    famTitle: fam.querySelector('.shrine-action-title').textContent,
    famCta: fam.querySelector('.shrine-action-cta').textContent,
    offTitle: off.querySelector('.shrine-action-title').textContent,
    offBadgeHidden: off.querySelector('.shrine-action-badge').hidden,
    offBadgeText: off.querySelector('.shrine-action-badge').textContent,
    offCta: off.querySelector('.shrine-action-cta').textContent,
    famImgSize: [famImg.naturalWidth, famImg.naturalHeight],
    offImgSize: [offImg.naturalWidth, offImg.naturalHeight],
    sideBySide: Math.abs(famRect.top - offRect.top) < 8 && famRect.left < offRect.left,
    overflowX: document.documentElement.scrollWidth > window.innerWidth
  };
})()`);

assert(precinctPc.open, 'Shrine precinct modal must open');
assert(precinctPc.focusedId === 'shrine-familiar-card', 'Focus must move to familiar card');
assert(precinctPc.famTitle === 'お供召喚' && precinctPc.famCta === '召喚する', 'Japanese familiar labels mismatch');
assert(precinctPc.offTitle === 'お賽銭' && !precinctPc.offBadgeHidden && precinctPc.offBadgeText === '準備中', 'Japanese offering Coming Soon state mismatch');
assert(precinctPc.famImgSize[0] === 480 && precinctPc.famImgSize[1] === 360, 'Familiar image must be 480x360');
assert(precinctPc.offImgSize[0] === 480 && precinctPc.offImgSize[1] === 360, 'Offering image must be 480x360');
assert(precinctPc.sideBySide, 'Cards should be side by side on PC');
assert(!precinctPc.overflowX, 'No horizontal overflow on PC');

await saveShot('shrine-precinct-pc-ja');

// 3. Click Offering card -> opens Support Dialog (disabled state)
await evaluate(`document.getElementById('shrine-offering-card').click()`);
await sleep(250);

const supportDisabledState = await evaluate(`(() => {
  const dlg = document.getElementById('support-dialog');
  const link = document.getElementById('support-dialog-cta-link');
  const btn = document.getElementById('support-dialog-cta-disabled');
  return {
    open: dlg.getAttribute('aria-hidden') === 'false',
    title: document.getElementById('support-dialog-title').textContent,
    optional: document.getElementById('support-dialog-optional').textContent,
    linkHidden: link.hidden,
    linkHasHref: link.hasAttribute('href'),
    btnDisabled: btn.disabled && !btn.hidden,
    focusedId: document.activeElement?.id,
    petBeforeClose: localStorage.getItem('kami-nihongo-daily-pet')
  };
})()`);

assert(supportDisabledState.open, 'Support dialog must open');
assert(supportDisabledState.title === '楽しかったですか？ ✨', 'Japanese support title mismatch');
assert(supportDisabledState.optional.includes('任意'), 'Optional notice must state support is optional');
assert(supportDisabledState.linkHidden && !supportDisabledState.linkHasHref, 'External link must be hidden and have no href when disabled');
assert(supportDisabledState.btnDisabled, 'Disabled Coming Soon button must be shown');
assert(supportDisabledState.focusedId === 'support-dialog-close', 'Focus should land on close button when CTA is disabled');
assert(supportDisabledState.petBeforeClose === null, 'Opening support dialog must not alter pet state');

await saveShot('support-dialog-pc-ja');

// Escape closes support dialog and restores focus to offering card, while precinct modal remains open
await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
await sleep(150);
const afterSupportEsc = await evaluate(`({
  supportOpen: document.getElementById('support-dialog').getAttribute('aria-hidden') === 'false',
  precinctOpen: document.getElementById('shrine-precinct-modal').getAttribute('aria-hidden') === 'false',
  focusedId: document.activeElement?.id
})`);
assert(!afterSupportEsc.supportOpen, 'Escape should close support dialog');
assert(afterSupportEsc.precinctOpen, 'Precinct modal should remain open after closing support dialog');
assert(afterSupportEsc.focusedId === 'shrine-offering-card', 'Focus must return to offering card');

// 4. Test mobile & tablet layouts + long locales + Arabic RTL
await setViewport(375, 812, true);
await sleep(250);
await saveShot('shrine-precinct-mobile-ja');

const mobileLayout = await evaluate(`(() => {
  const fam = document.getElementById('shrine-familiar-card').getBoundingClientRect();
  const off = document.getElementById('shrine-offering-card').getBoundingClientRect();
  return {
    stacked: off.top > fam.bottom - 2,
    overflowX: document.documentElement.scrollWidth > window.innerWidth
  };
})()`);
assert(mobileLayout.stacked, 'Cards must stack into 1 column on 375px mobile');
assert(!mobileLayout.overflowX, 'No horizontal overflow on 375px mobile');

await evaluate(`document.getElementById('shrine-offering-card').click()`);
await sleep(200);
await saveShot('support-dialog-mobile-ja');
await evaluate(`window.closeSupportDialog()`);

// Check all 15 locales for non-empty translations & zero horizontal overflow
const allLocales = ['ja-hira', 'ja', 'en', 'es', 'zh-Hans', 'zh-Hant', 'ko', 'id', 'ar', 'pt-BR', 'vi', 'th', 'fr', 'de', 'ru'];
const localeCheck = await evaluate(`((list) => {
  const keys = [
    'shrinePrecinctEyebrow','shrinePrecinctTitle','shrinePrecinctLead',
    'shrineFamiliarTitle','shrineFamiliarCta','shrineOfferingTitle','shrineOfferingCta',
    'supportTitle','supportIntro','supportDescription','supportOptionalNotice',
    'supportExternalNotice','supportCta','supportClose','supportComingSoon',
    'supportUnavailableNotice','supportFooterLink','supportExternalNewTab','closeDialog'
  ];
  const failures = [];
  for (const loc of list) {
    I18N.set(loc);
    for (const k of keys) {
      const val = I18N.t(k);
      if (!val || val === k) failures.push(loc + ':' + k);
    }
    if (document.documentElement.scrollWidth > window.innerWidth) {
      failures.push(loc + ':overflowX');
    }
    if (loc === 'ar' && document.documentElement.dir !== 'rtl') {
      failures.push('ar:not-rtl');
    }
  }
  I18N.set('en');
  return {
    failures,
    enTitle: document.getElementById('shrine-precinct-title').textContent,
    enSupportTitle: I18N.t('supportTitle'),
    enSupportIntro: I18N.t('supportIntro'),
    enSupportDesc: I18N.t('supportDescription'),
    enSupportCta: I18N.t('supportCta'),
    enSupportClose: I18N.t('supportClose'),
    enSupportExternal: I18N.t('supportExternalNotice'),
    jaSupportExternal: (I18N.set('ja'), I18N.t('supportExternalNotice'))
  };
})(${JSON.stringify(allLocales)})`);
await evaluate(`I18N.set('en')`);

assert(localeCheck.failures.length === 0, `Locale check failures: ${localeCheck.failures.join(', ')}`);
assert(localeCheck.enTitle === 'Shrine Precinct', 'English UI must not force Japanese title');
assert(localeCheck.enSupportTitle === 'Had fun? ✨', 'English support title mismatch');
assert(localeCheck.enSupportIntro === 'If you enjoyed our games, consider leaving a small tip!', 'English support intro mismatch');
assert(localeCheck.enSupportDesc === 'Your support helps us create more free games.', 'English support desc mismatch');
assert(localeCheck.enSupportCta === 'Leave a Tip', 'English support CTA mismatch');
assert(localeCheck.enSupportClose === 'Continue Playing', 'English support close mismatch');
assert(!/one-time/i.test(localeCheck.enSupportExternal), 'English external notice must not assert one-time only');
assert(!/1回限り/.test(localeCheck.jaSupportExternal), 'Japanese external notice must not assert one-time only');

await setViewport(1440, 900, false);
await sleep(200);
await saveShot('shrine-precinct-pc-en');

// 5. Image load failure resilience: hide image, trigger onerror, ensure title & CTA remain operable
const fallbackOk = await evaluate(`(() => {
  const media = document.querySelector('#shrine-familiar-card .shrine-action-media');
  const img = media.querySelector('img');
  img.dispatchEvent(new Event('error'));
  const titleRect = document.querySelector('#shrine-familiar-card .shrine-action-title').getBoundingClientRect();
  const ctaRect = document.querySelector('#shrine-familiar-card .shrine-action-cta').getBoundingClientRect();
  const ok = media.classList.contains('is-fallback') && titleRect.height > 0 && ctaRect.height >= 40;
  // restore image
  media.classList.remove('is-fallback');
  img.hidden = false;
  return ok;
})()`);
assert(fallbackOk, 'Broken card image must degrade cleanly with title & CTA still operable');

// 6. Click Familiar Summon card twice rapidly -> must NOT double-fire, must summon companion once
await evaluate(`
  window.__trackedEvents = [];
  document.getElementById('shrine-familiar-card').click();
  document.getElementById('shrine-familiar-card').click();
`);
await sleep(2200);

const afterSummon = await evaluate(`({
  precinctOpen: document.getElementById('shrine-precinct-modal').getAttribute('aria-hidden') === 'false',
  petCount: document.querySelectorAll('#pet-companion').length,
  petStorage: JSON.parse(localStorage.getItem('kami-nihongo-daily-pet') || 'null'),
  familiarClicks: window.__trackedEvents.filter(e => e.name === 'shrine_familiar_click').length,
  petReceived: window.__trackedEvents.filter(e => e.name === 'pet_received').length
})`);

assert(!afterSummon.precinctOpen, 'Precinct modal must close after clicking summon');
assert(afterSummon.petCount === 1 && Boolean(afterSummon.petStorage?.petId), 'Companion must be summoned and saved');
assert(afterSummon.familiarClicks === 1, `Expected 1 shrine_familiar_click, got ${afterSummon.familiarClicks}`);
assert(afterSummon.petReceived === 1, `Expected 1 pet_received, got ${afterSummon.petReceived}`);

// 7. Test enabled Support config (runtime simulation only) + rapid click guard + analytics
const enabledFlow = await evaluate(`(() => {
  const prev = window.SUPPORT_CONFIG;
  window.SUPPORT_CONFIG = {
    enabled: true,
    provider: prev.provider,
    url: prev.url,
    allowedHosts: prev.allowedHosts
  };
  window.__trackedEvents = [];
  document.querySelector('[data-open-support="footer"]').click();
  const link = document.getElementById('support-dialog-cta-link');
  const href = link.getAttribute('href');
  const targetAttr = link.getAttribute('target');
  const relAttr = link.getAttribute('rel');
  const ctaLabel = link.querySelector('.support-cta-label')?.textContent;
  const closeLabel = document.getElementById('support-dialog-close')?.textContent;
  // Prevent actual tab navigation in headless test while letting click listeners run
  let preventedCount = 0;
  const preventNav = (e) => { e.preventDefault(); preventedCount++; };
  link.addEventListener('click', preventNav);
  link.click();
  link.click();
  link.removeEventListener('click', preventNav);
  window.closeSupportDialog();
  window.SUPPORT_CONFIG = prev;
  window.SupportUI.sync();
  return {
    href,
    targetAttr,
    relAttr,
    ctaLabel,
    closeLabel,
    dialogOpens: window.__trackedEvents.filter(e => e.name === 'support_dialog_open'),
    externalClicks: window.__trackedEvents.filter(e => e.name === 'support_external_click'),
    petUnchanged: JSON.parse(localStorage.getItem('kami-nihongo-daily-pet') || 'null')
  };
})()`);

assert(enabledFlow.href === 'https://buymeacoffee.com/kami_x_nihongo', 'Enabled href mismatch');
assert(enabledFlow.ctaLabel === 'Leave a Tip', 'Enabled English CTA label mismatch');
assert(enabledFlow.closeLabel === 'Continue Playing', 'Enabled English close label mismatch');
assert(enabledFlow.targetAttr === '_blank' && enabledFlow.relAttr.includes('noopener') && enabledFlow.relAttr.includes('noreferrer'), 'External link must use target=_blank and rel=noopener noreferrer');
assert(enabledFlow.dialogOpens.length === 1 && enabledFlow.dialogOpens[0].params.source === 'footer', 'Footer support_dialog_open must fire with source=footer');
assert(enabledFlow.externalClicks.length === 1 && enabledFlow.externalClicks[0].params.provider === 'buymeacoffee', 'Rapid clicks must fire support_external_click only once');
assert(enabledFlow.petUnchanged?.petId === afterSummon.petStorage.petId, 'Support flow must not change pet state');

// 8. Check P1 support triggers on games.html and world.html
await call('Page.navigate', { url: `${baseUrl}/games.html` });
await sleep(1200);
const gamesSupport = await evaluate(`(() => {
  const btn = document.querySelector('[data-open-support="games_footer"]');
  if (!btn) return { found: false };
  btn.click();
  const open = document.getElementById('support-dialog')?.getAttribute('aria-hidden') === 'false';
  window.closeSupportDialog();
  return { found: true, open };
})()`);
assert(gamesSupport.found && gamesSupport.open, 'games.html P1 support link must open support dialog');

await call('Page.navigate', { url: `${baseUrl}/world.html` });
await sleep(1800);
const worldSupport = await evaluate(`(() => {
  const btn = document.querySelector('[data-open-support="world_footer"]');
  if (!btn) return { found: false };
  btn.click();
  const open = document.getElementById('support-dialog')?.getAttribute('aria-hidden') === 'false';
  window.closeSupportDialog();
  return { found: true, open };
})()`);
assert(worldSupport.found && worldSupport.open, 'world.html P1 support link must open support dialog');

assert(errors.length === 0, `Runtime/console errors occurred: ${errors.join('; ')}`);

console.log(JSON.stringify({
  status: 'PASS',
  configChecksPassed: true,
  precinctPc,
  mobileLayout,
  localesChecked: allLocales.length,
  afterSummon,
  gamesSupport,
  worldSupport,
  errors
}, null, 2));
ws.close();
