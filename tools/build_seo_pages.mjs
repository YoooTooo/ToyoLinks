#!/usr/bin/env node
import { asia } from './seo-games-asia.mjs';
import { west } from './seo-games-west.mjs';
/**
 * Build multilingual SEO pages, sitemap.xml, and robots.txt for Kami x Nihongo.
 *
 * Generates:
 *  - Root English pages (x-default): /index.html, /games.html, /world.html
 *  - 13 localized subdirectories: /<slug>/index.html, /<slug>/games.html, /<slug>/world.html
 *  - Updated /privacy.html head metadata and /games/grammar-battle/index.html noindex
 *  - Six game guides per locale, AI references and the IndexNow key
 *  - /sitemap.xml (with full xhtml:link hreflang clusters) and /robots.txt
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { SEO_LOCALES, SITE_NAME, SITE_ORIGIN, SOCIAL_URLS } from './seo-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const copy = { ...asia, ...west };

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function loadRuntimeData() {
  const listeners = [];
  const makeStubEl = () => ({
    className: '',
    classList: { add: () => {}, remove: () => {}, contains: () => false },
    innerHTML: '',
    textContent: '',
    value: '',
    querySelector: () => makeStubEl(),
    querySelectorAll: () => [],
    setAttribute: () => {},
    appendChild: () => {},
    addEventListener: () => {},
    remove: () => {},
    before: () => {},
    prepend: () => {}
  });
  const sandbox = {
    window: {},
    document: {
      documentElement: { dataset: {}, lang: 'en', dir: 'ltr' },
      addEventListener: (_ev, fn) => listeners.push(fn),
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => makeStubEl(),
      body: makeStubEl()
    },
    location: { pathname: '/', origin: SITE_ORIGIN, href: `${SITE_ORIGIN}/` },
    localStorage: { getItem: () => null, setItem: () => {} },
    navigator: { languages: ['en'], language: 'en' },
    CustomEvent: class CustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init?.detail;
      }
    }
  };
  sandbox.window = sandbox;
  sandbox.window.dispatchEvent = () => {};

  const i18nSrc = fs.readFileSync(path.join(ROOT, 'i18n.js'), 'utf8');
  const gamesSrc = fs.readFileSync(path.join(ROOT, 'games-data.js'), 'utf8');
  vm.runInNewContext(i18nSrc, sandbox, { filename: 'i18n.js' });
  vm.runInNewContext(gamesSrc, sandbox, { filename: 'games-data.js' });

  const tr = (localeCode, key, vars) => {
    sandbox.I18N.set(localeCode);
    return sandbox.I18N.t(key, vars);
  };

  return {
    tr,
    gamesData: sandbox.GAMES_PORTAL_DATA
  };
}

function pagePath(slug, page) {
  const prefix = slug ? `/${slug}` : '';
  if (page === 'games') return `${prefix}/games.html`;
  if (page === 'world') return `${prefix}/world.html`;
  if (page === 'privacy') return '/privacy.html';
  if (page === 'home') return `${prefix}/`;
  return `${prefix}/games/${page}/`;
}

function pageUrl(slug, page) {
  return `${SITE_ORIGIN}${pagePath(slug, page)}`;
}

function buildHreflangLinks(page) {
  const lines = [];
  for (const loc of SEO_LOCALES) {
    lines.push(`  <link rel="alternate" hreflang="${loc.hreflang}" href="${pageUrl(loc.slug, page)}">`);
  }
  lines.push(`  <link rel="alternate" hreflang="x-default" href="${pageUrl('', page)}">`);
  return lines.join('\n');
}

function buildOgLocaleAlternates(currentLocale) {
  return SEO_LOCALES
    .filter((loc) => loc.code !== currentLocale.code)
    .map((loc) => `  <meta property="og:locale:alternate" content="${loc.ogLocale}">`)
    .join('\n');
}

function buildCommonIcons() {
  return [
    '  <link rel="icon" type="image/png" sizes="32x32" href="/assets/seo/favicon-32.png">',
    '  <link rel="icon" type="image/webp" href="/assets/world-map/runtime/home/logo.webp">',
    '  <link rel="apple-touch-icon" sizes="180x180" href="/assets/seo/apple-touch-icon.png">',
    '  <link rel="manifest" href="/site.webmanifest">',
    '  <meta name="theme-color" content="#17281d">'
  ].join('\n');
}

function buildJsonLd(obj) {
  const json = JSON.stringify(obj).replaceAll('</', '<\\/');
  return `  <script type="application/ld+json">${json}</script>`;
}

function buildLangNav(currentLocale, page) {
  const links = SEO_LOCALES.map((loc) => {
    const href = pagePath(loc.slug, page);
    const currentAttr = loc.code === currentLocale.code ? ' aria-current="page"' : '';
    return `<a href="${href}" hreflang="${loc.hreflang}" lang="${loc.hreflang}"${currentAttr}>${esc(loc.nativeName)}</a>`;
  }).join('');
  return `<nav class="seo-lang-nav" aria-label="${esc(currentLocale.langNavLabel)}">${links}</nav>`;
}

function resolveTargetHref(locale, target) {
  if (target === 'games') return pagePath(locale.slug, 'games');
  if (target === 'world') return pagePath(locale.slug, 'world');
  if (target === 'home') return pagePath(locale.slug, 'home');
  if (target === 'shrine') return '#shrine';
  return pagePath(locale.slug, 'home');
}

function buildSeoIntroSection(locale, section, headingTag) {
  const items = section.highlights
    .map(
      (item) =>
        `<li><strong>${esc(item.title)}</strong><p>${esc(item.body)} <a href="${resolveTargetHref(locale, item.target)}">${esc(item.linkText)}</a></p></li>`
    )
    .join('');
  return `<section class="seo-intro" aria-labelledby="seo-intro-heading"><div class="seo-intro-inner"><p class="eyebrow">${esc(section.introEyebrow)}</p><${headingTag} id="seo-intro-heading">${esc(section.introHeading)}</${headingTag}><p class="seo-intro-lead">${esc(section.introLead)}</p><ul class="seo-highlights">${items}</ul></div></section>`;
}

function formatPlayersStatic(tr, gamesData, localeCode, game) {
  const sorted = [...new Set(game.playerCounts)].sort((a, b) => a - b);
  const key = gamesData.getPlayerCountKey(sorted);
  if (key === 'playersRange') {
    return tr(localeCode, key, { min: sorted[0], max: sorted[sorted.length - 1] });
  }
  return tr(localeCode, key);
}

function buildHomeJsonLd(locale) {
  const canonical = pageUrl(locale.slug, 'home');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_ORIGIN}/#organization`,
        name: SITE_NAME,
        url: `${SITE_ORIGIN}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_ORIGIN}/assets/seo/icon-512.png`,
          width: 512,
          height: 512
        },
        sameAs: [SOCIAL_URLS.youtube, SOCIAL_URLS.instagram, SOCIAL_URLS.tiktok]
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_ORIGIN}/#website`,
        name: SITE_NAME,
        url: `${SITE_ORIGIN}/`,
        inLanguage: SEO_LOCALES.map((l) => l.hreflang),
        publisher: { '@id': `${SITE_ORIGIN}/#organization` }
      },
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: locale.home.title,
        description: locale.home.description,
        inLanguage: locale.hreflang,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: `${SITE_ORIGIN}/assets/seo/og-home.png`,
          width: 1200,
          height: 630
        }
      }
    ]
  };
}

function buildGamesJsonLd(locale, tr, gamesData) {
  const canonical = pageUrl(locale.slug, 'games');
  const homeCanonical = pageUrl(locale.slug, 'home');
  const items = gamesData.catalog.map((game, idx) => {
    const title = game.titleKey ? tr(locale.code, game.titleKey) : game.title;
    const desc = tr(locale.code, game.descriptionKey);
    const genre = tr(locale.code, game.genreKey);
    const level = game.levelKey ? tr(locale.code, game.levelKey) : undefined;
    const minP = Math.min(...game.playerCounts);
    const maxP = Math.max(...game.playerCounts);
    const gameNode = {
      '@type': 'VideoGame',
      name: title,
      description: desc,
      url: game.href,
      image: `${SITE_ORIGIN}${game.thumbnail}`,
      genre,
      gamePlatform: 'Web Browser',
      applicationCategory: 'Game',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      inLanguage: ['ja', locale.hreflang],
      numberOfPlayers: {
        '@type': 'QuantitativeValue',
        minValue: minP,
        maxValue: maxP
      },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD'
      },
      publisher: { '@id': `${SITE_ORIGIN}/#organization` }
    };
    if (level) gameNode.educationalLevel = level;
    return {
      '@type': 'ListItem',
      position: idx + 1,
      item: gameNode
    };
  });

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: locale.games.title,
        description: locale.games.description,
        inLanguage: locale.hreflang,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: locale.homeName, item: homeCanonical },
          { '@type': 'ListItem', position: 2, name: locale.games.breadcrumbName, item: canonical }
        ]
      }
    ]
  };
}

function buildWorldJsonLd(locale) {
  const canonical = pageUrl(locale.slug, 'world');
  const homeCanonical = pageUrl(locale.slug, 'home');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: locale.world.title,
        description: locale.world.description,
        inLanguage: locale.hreflang,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: `${SITE_ORIGIN}/assets/seo/og-world.png`,
          width: 1200,
          height: 630
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: locale.homeName, item: homeCanonical },
          { '@type': 'ListItem', position: 2, name: locale.world.breadcrumbName, item: canonical }
        ]
      }
    ]
  };
}

function buildHomeHtml(locale, tr, gamesData) {
  const c = locale.code;
  const canonical = pageUrl(locale.slug, 'home');
  const gamesHref = pagePath(locale.slug, 'games');
  const worldHref = pagePath(locale.slug, 'world');
  const ogImage = `${SITE_ORIGIN}/assets/seo/og-home.png`;
  const seoAttr = ` data-seo-locale="${locale.code}"`;

  const modalOptions = gamesData.catalog
    .map((game) => {
      const title = game.titleKey ? tr(c, game.titleKey) : game.title;
      const desc = tr(c, game.descriptionKey);
      return `<a class="game-modal-option is-live" data-game-id="${esc(game.id)}" href="${esc(game.href)}" target="_blank" rel="noopener noreferrer"><strong>${esc(title)}</strong><small>${esc(desc)}</small></a>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="${locale.hreflang}" dir="${locale.dir}"${seoAttr}>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${esc(locale.home.title)}</title>
  <meta name="description" content="${esc(locale.home.description)}">
  <meta name="robots" content="index,follow,max-image-preview:large">${locale.slug === '' ? '\n  <meta name="naver-site-verification" content="f8265d660b6dd83834d4365be8b22b08cbe4bee3">\n  <meta name="yandex-verification" content="91f64d13fcbd80e8">' : ''}
  <link rel="canonical" href="${canonical}">
${buildHreflangLinks('home')}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="og:title" content="${esc(locale.home.title)}">
  <meta property="og:description" content="${esc(locale.home.description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(locale.home.ogAlt)}">
  <meta property="og:locale" content="${locale.ogLocale}">
${buildOgLocaleAlternates(locale)}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(locale.home.title)}">
  <meta name="twitter:description" content="${esc(locale.home.description)}">
  <meta name="twitter:image" content="${ogImage}">
  <meta name="twitter:image:alt" content="${esc(locale.home.ogAlt)}">
${buildCommonIcons()}
  <link rel="stylesheet" href="/style.css">
${buildJsonLd(buildHomeJsonLd(locale))}
  <script src="/analytics.js"></script>
</head>
<body>
<header class="mobile-header"><a class="mobile-brand" href="#top"><img src="/assets/world-map/runtime/home/logo.webp" alt=""><span>${SITE_NAME}</span></a><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><span class="sr-only">${esc(tr(c, 'open'))}</span><span></span><span></span><span></span></button></header>
<aside class="sidebar" id="site-nav"><a class="brand" href="#top"><img src="/assets/world-map/runtime/home/logo.webp" alt="${SITE_NAME}"><strong>${SITE_NAME}</strong><span>${esc(tr(c, 'shrineHome'))}</span></a><nav aria-label="Main menu"><p class="nav-kicker">${esc(tr(c, 'start'))}</p><a class="nav-item is-active" href="#shrine"><span class="nav-icon">運</span><span><b>${esc(tr(c, 'fortune'))}</b><small>${esc(tr(c, 'omikuji'))}</small></span></a><a class="nav-item" href="${gamesHref}"><span class="nav-icon">遊</span><span><b>${esc(tr(c, 'games'))}</b><small>${esc(tr(c, 'games'))}</small></span></a><a class="nav-item" href="${SOCIAL_URLS.instagram}" target="_blank" rel="noopener noreferrer"><img class="nav-service-logo" src="/assets/world-map/runtime/home/torii-instagram.webp" alt=""><span><b>Instagram</b><small>${esc(tr(c, 'follow'))}</small></span></a><a class="nav-item" href="${SOCIAL_URLS.youtube}" target="_blank" rel="noopener noreferrer"><img class="nav-service-logo" src="/assets/world-map/runtime/home/torii-youtube.webp" alt=""><span><b>YouTube</b><small>${esc(tr(c, 'videos'))}</small></span></a><a class="nav-item" href="${SOCIAL_URLS.tiktok}" target="_blank" rel="noopener noreferrer"><img class="nav-service-logo" src="/assets/world-map/runtime/home/torii-tiktok.webp" alt=""><span><b>TikTok</b><small>${esc(tr(c, 'mini'))}</small></span></a><a class="nav-item" href="${worldHref}"><span class="nav-icon">旅</span><span><b>${esc(tr(c, 'explore'))}</b><small>${esc(tr(c, 'explore'))}</small></span></a></nav><a class="privacy-link" href="/privacy.html">${esc(tr(c, 'privacy'))}</a></aside>
<main class="world-shell home-shell" id="top"><section class="quick-actions" aria-label="Quick access"><a href="${SOCIAL_URLS.instagram}" target="_blank" rel="noopener noreferrer" data-map-destination="instagram"><img src="/assets/world-map/runtime/home/torii-instagram.webp" alt=""><span>Instagram</span></a><a href="${SOCIAL_URLS.youtube}" target="_blank" rel="noopener noreferrer" data-map-destination="youtube"><img src="/assets/world-map/runtime/home/torii-youtube.webp" alt=""><span>YouTube</span></a><a href="${SOCIAL_URLS.tiktok}" target="_blank" rel="noopener noreferrer" data-map-destination="tiktok"><img src="/assets/world-map/runtime/home/torii-tiktok.webp" alt=""><span>TikTok</span></a><a href="#shrine" data-map-destination="openOmikujiModal"><img src="/assets/world-map/runtime/home/omikuji.webp" data-source-asset="/assets/omikuji-box.svg" alt=""><span>${esc(tr(c, 'omikuji'))}</span></a><a href="${gamesHref}" data-map-destination="games"><img src="/assets/world-map/runtime/home/gamepad.webp" alt=""><span>${esc(tr(c, 'games'))}</span></a></section>
<section class="map-card home-map-card" aria-labelledby="map-title"><div class="map-toolbar"><div><span class="live-dot"></span><span id="map-title">${esc(tr(c, 'shrineHome'))}</span></div><span>${esc(tr(c, 'choose'))}</span></div><div class="world-map home-map" id="world-map" tabindex="0" aria-label="${esc(tr(c, 'shrineHome'))}"><div class="map-world" id="map-world"><canvas id="terrain-canvas" width="960" height="720" aria-hidden="true"></canvas><div class="map-object-layer" id="map-object-layer"></div><div id="amaterasu-char" class="amaterasu" role="img" aria-label="Amaterasu"></div></div><div class="map-hint"><span>●</span> ${esc(tr(c, 'tap'))}</div></div></section>
<section class="shrine-panel" id="shrine" aria-labelledby="shrine-title"><div class="shrine-copy"><p class="eyebrow">${esc(tr(c, 'fortuneEye'))}</p><h2 id="shrine-title">${esc(tr(c, 'fortuneHead'))}</h2><p>${esc(tr(c, 'fortuneLead'))}</p></div><button class="omikuji-area" type="button" id="omikuji-box" aria-describedby="omikuji-message"><img src="/assets/world-map/runtime/home/omikuji.webp" alt="" class="omikuji-box"><span class="omikuji-message" id="omikuji-message">${esc(tr(c, 'draw'))}</span></button></section>
${buildSeoIntroSection(locale, locale.home, 'h1')}
<footer><div class="footer-main"><p>${SITE_NAME}</p><div><a href="${gamesHref}">${esc(tr(c, 'games'))}</a> · <a href="${worldHref}">${esc(tr(c, 'explore'))}</a> · <button type="button" class="footer-support-link" data-open-support="footer" data-i18n="supportFooterLink">${esc(tr(c, 'supportFooterLink'))}</button> · <a href="/privacy.html">${esc(tr(c, 'privacy'))}</a></div></div>${buildLangNav(locale, 'home')}</footer></main>
<div id="shrine-precinct-modal" class="shrine-omikuji-modal shrine-precinct-modal" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="shrine-precinct-title"><div class="shrine-omikuji-card shrine-precinct-card"><button class="close-shrine-precinct" type="button" data-i18n-aria="closeDialog" aria-label="${esc(tr(c, 'closeDialog'))}">×</button><p class="eyebrow">KAMI × NIHONGO</p><h2 id="shrine-precinct-title" data-i18n="shrinePrecinctTitle">${esc(tr(c, 'shrinePrecinctTitle'))}</h2><p class="shrine-precinct-lead" data-i18n="shrinePrecinctLead">${esc(tr(c, 'shrinePrecinctLead'))}</p><div class="shrine-action-grid"><button id="shrine-familiar-card" class="shrine-action-card is-familiar" type="button"><span class="shrine-action-media"><img src="/assets/world-map/runtime/home/shrine-familiar-summon.webp" width="480" height="360" loading="lazy" decoding="async" alt="" onerror="this.closest('.shrine-action-media')?.classList.add('is-fallback');this.hidden=true"><span class="shrine-action-fallback" aria-hidden="true">🦊</span></span><span class="shrine-action-body"><strong class="shrine-action-title" data-i18n="shrineFamiliarTitle">${esc(tr(c, 'shrineFamiliarTitle'))}</strong><span class="shrine-action-cta" data-i18n="shrineFamiliarCta">${esc(tr(c, 'shrineFamiliarCta'))}</span></span></button><button id="shrine-offering-card" class="shrine-action-card is-offering" type="button"><span class="shrine-action-media"><img src="/assets/world-map/runtime/home/shrine-offering-box.webp" width="480" height="360" loading="lazy" decoding="async" alt="" onerror="this.closest('.shrine-action-media')?.classList.add('is-fallback');this.hidden=true"><span class="shrine-action-fallback" aria-hidden="true">⛩</span></span><span class="shrine-action-body"><strong class="shrine-action-title" data-i18n="shrineOfferingTitle">${esc(tr(c, 'shrineOfferingTitle'))}</strong><span class="shrine-action-badge" hidden>Coming Soon</span><span class="shrine-action-cta">${esc(tr(c, 'shrineOfferingCta'))}</span></span></button></div></div></div>
<div id="shrine-omikuji-modal" class="shrine-omikuji-modal" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="shrine-omikuji-title"><div class="shrine-omikuji-card"><button class="close-shrine-omikuji" type="button" aria-label="${esc(tr(c, 'closeDialog'))}">×</button><p class="eyebrow">${esc(tr(c, 'shrineFortune'))}</p><h2 id="shrine-omikuji-title">${esc(tr(c, 'drawOmikuji'))}</h2><p>${esc(tr(c, 'omikujiBody'))}</p><button id="map-omikuji-trigger" class="map-omikuji-trigger" type="button"><img src="/assets/world-map/runtime/home/omikuji.webp" alt=""><strong>${esc(tr(c, 'drawYour'))}</strong></button></div></div>
<div id="game-select-modal" class="shrine-omikuji-modal game-select-modal" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="game-select-title"><div class="shrine-omikuji-card game-select-card"><button class="close-game-select" type="button" aria-label="${esc(tr(c, 'closeDialog'))}">×</button><p class="eyebrow">${esc(tr(c, 'learnPlay'))}</p><h2 id="game-select-title">${esc(tr(c, 'games'))}</h2><p>${esc(tr(c, 'gamesBody'))}</p><div class="game-modal-options">${modalOptions}</div><a class="game-modal-all" href="${gamesHref}">${esc(tr(c, 'viewAll'))}</a></div></div>
<div id="omikuji-result" class="omikuji-result-container" role="dialog" aria-modal="true" aria-labelledby="result-omikuji"><div id="omikuji-paper" class="omikuji-paper-design omikuji-paper" tabindex="-1"><p class="omikuji-title">おみくじ</p><h2 id="result-omikuji">???</h2><p>(<span id="result-omikujiyomi">???</span> | <span id="result-omikujimeaning">???</span>)</p><div class="kanji-result"><strong id="result-kanji">?</strong><p>読み: <span id="result-yomi">???</span><br>意味: <span id="result-meaning">???</span></p></div><p id="result-jp">データエラーが発生しました。</p><p class="result-en" id="result-en">Data error occurred.</p><p id="omikuji-reset-message" class="reset-message">本日のおみくじは終了しました。リセットは正午（12時）です。</p><div class="omikuji-share-actions" aria-label="Share fortune"><button id="omikuji-share" type="button"><span aria-hidden="true">↗</span> Share</button><button id="omikuji-download" type="button"><span aria-hidden="true">↓</span> Download</button></div><div id="omikuji-share-fallback" class="omikuji-share-fallback" role="status" hidden><span>Image sharing is unavailable. Download the image or copy this page URL.</span><button id="omikuji-copy-url" type="button">Copy URL</button></div><div class="omikuji-support-row"><button type="button" class="omikuji-support-link" data-open-support="omikuji_result" data-i18n="supportFooterLink">${esc(tr(c, 'supportFooterLink'))}</button></div><button class="close-result" type="button">${esc(tr(c, 'closeDialog'))}</button></div></div>
<script src="/omikuji_data.js" defer></script><script src="/i18n.js" defer></script><script src="/support-config.js" defer></script><script src="/support-ui.js" defer></script><script src="/games-data.js" defer></script><script src="/games-portal.js" defer></script><script src="/shrine-home-data.js" defer></script><script src="/pet-data.js" defer></script><script src="/pet-companion.js" defer></script><script src="/map-actions.js" defer></script><script src="/world-map.js" defer></script><script src="/interactive-elements.js" defer></script><script src="/omikuji-share.js" defer></script><script src="/amaterasu-movement.js" defer></script><script src="/script.js" defer></script>
</body>
</html>
`;
}

function socialMeta(locale, title, description, canonical, ogImage, alt) {
  return `  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(alt)}">
  <meta property="og:locale" content="${locale.ogLocale}">
${buildOgLocaleAlternates(locale)}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${ogImage}">
  <meta name="twitter:image:alt" content="${esc(alt)}">`;
}

function detailCopy(locale, game, tr, data) {
  const c = locale.code;
  const { guides, how, practice, faq, related, free, costQ, costA, levelQ, playersQ,
    solo, coop, versus, games } = copy[c];
  const { keywords, description, steps, audience } = games[game.id];
  const level = tr(c, game.levelKey);
  const skills = game.learningSkills.map(skill => tr(c, data.skillLabelKeys[skill]));
  const lead = tr(c, game.descriptionKey);
  const learning = `${level} · ${skills.join(' · ')} — ${audience}`;
  const multiplayer = game.learningSkills.includes('listening') ? coop : versus;
  const mode = game.playerCounts.length === 1 ? solo : multiplayer;
  const players = formatPlayersStatic(tr, data, c, game);
  return {
    guides, how, practice, faq, related, free, skills, level, lead, learning,
    genre: tr(c, game.genreKey), players,
    title: `${game.title} — ${keywords} | ${SITE_NAME}`,
    description: `${game.title} — ${description}`,
    steps,
    questions: [[costQ, costA], [levelQ, learning], [playersQ, mode]]
  };
}

function gameLinks(locale, catalog, current) {
  return catalog.filter(game => game !== current).map(game => {
    const image = current ? `<img src="${game.thumbnail}" width="640" height="360" alt="">` : '';
    return `<a href="${pagePath(locale.slug, game.id)}">${image}<bdi>${esc(game.title)}</bdi></a>`;
  }).join('\n');
}

function detailSchema(locale, game, info, canonical, image, tr) {
  const crumbs = [
    [tr(locale.code, 'shrineHome'), pageUrl(locale.slug, 'home')],
    [tr(locale.code, 'games'), pageUrl(locale.slug, 'games')],
    [game.title, canonical]
  ];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${SITE_ORIGIN}/#organization`, name: SITE_NAME, url: SITE_ORIGIN },
      {
        '@type': 'VideoGame', name: game.title, description: info.description,
        url: game.href, mainEntityOfPage: canonical, image, genre: info.genre,
        gamePlatform: 'Web Browser', applicationCategory: 'Game', operatingSystem: 'Any',
        isAccessibleForFree: true, inLanguage: locale.hreflang, educationalLevel: info.level,
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: Math.min(...game.playerCounts), maxValue: Math.max(...game.playerCounts) },
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD', url: game.href },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` }
      },
      {
        '@type': 'FAQPage', inLanguage: locale.hreflang,
        mainEntity: info.questions.map(([name, text]) => ({
          '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text }
        }))
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item }))
      }
    ]
  };
}

function buildGameDetail(locale, game, tr, data) {
  const c = locale.code;
  const info = detailCopy(locale, game, tr, data);
  const canonical = pageUrl(locale.slug, game.id);
  const ogImage = `${SITE_ORIGIN}/assets/seo/og-game-${game.id}.png`;
  const gamesHref = pagePath(locale.slug, 'games');
  const chips = [info.players, info.free, ...info.skills];
  return `<!DOCTYPE html>
<html lang="${locale.hreflang}" dir="${locale.dir}" data-seo-locale="${c}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${esc(info.title)}</title>
  <meta name="description" content="${esc(info.description)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${canonical}">
${buildHreflangLinks(game.id)}
${socialMeta(locale, info.title, info.description, canonical, ogImage, game.title)}
${buildCommonIcons()}
  <link rel="stylesheet" href="/style.css">
${buildJsonLd(detailSchema(locale, game, info, canonical, ogImage, tr))}
  <script src="/analytics.js"></script>
  <script src="/i18n.js" defer></script>
  <script src="/support-config.js" defer></script>
  <script src="/support-ui.js" defer></script>
</head>
<body class="games-page game-detail">
  <main class="games-shell">
    <div class="games-topbar">
      <a class="back-home" href="${gamesHref}"><span aria-hidden="true">←</span> ${esc(tr(c,'games'))}</a>
      <div class="games-lang-slot"></div>
    </div>
    <header class="game-detail-hero">
      <img width="640" height="360" src="${game.thumbnail}" alt="${esc(tr(c,game.thumbnailAltKey))}" fetchpriority="high">
      <div>
        <p class="eyebrow">${esc(info.genre)} · ${esc(info.level)}</p>
        <h1>${esc(game.title)}</h1>
        <p>${esc(info.lead)}</p>
        <ul>${chips.map(chip => `<li>${esc(chip)}</li>`).join('')}</ul>
        <a class="game-detail-play" href="${esc(game.href)}" data-game-id="${game.id}" target="_blank" rel="noopener noreferrer">▶ ${esc(tr(c,'playNow'))}</a>
      </div>
    </header>
    <section class="game-detail-instructions">
      <div><h2>${esc(info.how)}</h2><ol>${info.steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol></div>
      <div><h2>${esc(info.practice)}</h2><p>${esc(info.learning)}</p></div>
    </section>
    <section class="game-detail-faq">
      <h2>${esc(info.faq)}</h2>
      ${info.questions.map(([q,a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n      ')}
    </section>
    <section class="game-detail-related">
      <h2>${esc(info.related)}</h2>
      <div>${gameLinks(locale,data.catalog,game)}</div>
    </section>
    <nav class="games-links" aria-label="${esc(tr(c,'portalFooterNav'))}">
      <a href="${pagePath(locale.slug,'home')}">${esc(tr(c,'shrineHome'))}</a>
      <a href="${gamesHref}">${esc(tr(c,'games'))}</a>
      <a href="${pagePath(locale.slug,'world')}">${esc(tr(c,'explore'))}</a>
      <button type="button" class="games-support-link" data-open-support="game_detail">${esc(tr(c,'supportFooterLink'))}</button>
      <a href="/privacy.html">${esc(tr(c,'privacy'))}</a>
    </nav>
    ${buildLangNav(locale, game.id)}
  </main>
  <script>
    const playButton = document.querySelector('.game-detail-play');
    playButton.addEventListener('click', () => {
      window.gtag?.('event', 'game_launch', {
        game_id: playButton.dataset.gameId, source: 'game_detail', entry_point: 'game_detail'
      });
    });
  </script>
</body>
</html>
`;
}

function buildReferences(tr, data) {
  const summary = [
    `# ${SITE_NAME}`,
    '> Free browser-based Japanese learning games, daily omikuji kanji fortunes and the pixel-art town of Sakuramiya. Available in 14 languages without downloads or registration.',
    '## Main Pages',
    [`- [Shrine Home](${SITE_ORIGIN}/)`, `- [Games Portal](${SITE_ORIGIN}/games.html)`,
      `- [Explore Sakuramiya](${SITE_ORIGIN}/world.html)`, `- [Privacy Policy](${SITE_ORIGIN}/privacy.html)`].join('\n'),
    '## Free Japanese Learning Games',
    data.catalog.map(game => {
      const i = detailCopy(SEO_LOCALES[0],game,tr,data);
      return `- [${game.title}](${pageUrl('',game.id)}) · [Play](${game.href}) · ${i.players} · ${i.genre} · ${i.skills.join(', ')} · ${i.level}`;
    }).join('\n'),
    '## Multilingual Editions (14 Languages)',
    SEO_LOCALES.map(loc => `- [${loc.nativeName}](${pageUrl(loc.slug,'home')}) · [Games](${pageUrl(loc.slug,'games')})`).join('\n'),
    '## Official Channels',
    Object.entries(SOCIAL_URLS).map(([key,url]) => `- [${({youtube:'YouTube',instagram:'Instagram',tiktok:'TikTok'})[key]}](${url})`).join('\n')
  ].join('\n\n');
  const sections = data.catalog.map(game => {
    const en = detailCopy(SEO_LOCALES.find(loc => loc.code === 'en'), game, tr, data);
    const ja = detailCopy(SEO_LOCALES.find(loc => loc.code === 'ja'), game, tr, data);
    return [
      `## ${game.title}`, `[Guide](${pageUrl('',game.id)}) · [日本語](${pageUrl('ja',game.id)}) · [Play](${game.href})`,
      en.lead, ja.lead, en.steps.map((step,i) => `${i+1}. ${step}`).join('\n'),
      ja.steps.join(' '), en.learning, ja.learning,
      en.players + ' · ' + en.genre, ja.players + ' · ' + ja.genre,
      en.questions.map(([q,a]) => `- ${q} ${a}`).join('\n'),
      ja.questions.map(([q,a]) => `- ${q} ${a}`).join('\n')
    ].join('\n\n');
  });
  fs.writeFileSync(path.join(ROOT,'llms.txt'), summary + '\n');
  fs.writeFileSync(path.join(ROOT,'llms-full.txt'), [summary,...sections].join('\n\n') + '\n');
}


function buildGamesHtml(locale, tr, gamesData) {
  const c = locale.code;
  const canonical = pageUrl(locale.slug, 'games');
  const homeHref = pagePath(locale.slug, 'home');
  const worldHref = pagePath(locale.slug, 'world');
  const ogImage = `${SITE_ORIGIN}/assets/seo/og-games.png`;
  const seoAttr = ` data-seo-locale="${locale.code}"`;

  const cardsHtml = gamesData.catalog
    .map((game, index) => {
      const title = game.titleKey ? tr(c, game.titleKey) : game.title;
      const players = formatPlayersStatic(tr, gamesData, c, game);
      const genre = tr(c, game.genreKey);
      const desc = tr(c, game.descriptionKey);
      const level = game.levelKey ? tr(c, game.levelKey) : '';
      const alt = game.thumbnailAltKey ? tr(c, game.thumbnailAltKey) : title;
      const loading = index < 3 ? 'eager' : 'lazy';
      const fetchPrio = index === 0 ? ' fetchpriority="high"' : '';
      const skillTags = game.learningSkills
        .map((skillId) => `<span class="game-skill-tag">${esc(tr(c, gamesData.skillLabelKeys[skillId] || skillId))}</span>`)
        .join('');
      const levelHtml = level ? `<span class="game-meta-level">${esc(level)}</span>` : '';
      const playNow = tr(c, 'playNow');
      const ariaPlay = tr(c, 'playGameAria', { title });
      return `      <article class="game-card is-live" data-game-id="${esc(game.id)}">
        <div class="game-card-media"><img src="${esc(game.thumbnail)}" width="640" height="360" alt="${esc(alt)}" loading="${loading}" decoding="async"${fetchPrio}></div>
        <div class="game-card-body">
          <h2 class="game-card-title">${esc(title)}</h2>
          <div class="game-card-meta"><span>${esc(players)}</span><span class="game-meta-sep" aria-hidden="true">·</span><span>${esc(genre)}</span>${levelHtml}</div>
          <p class="game-card-desc">${esc(desc)}</p>
          <div class="game-card-skills">${skillTags}</div>
          <div class="game-card-footer"><a class="game-card-cta" href="${esc(game.href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(ariaPlay)}"><span class="game-cta-icon" aria-hidden="true">▶</span><span class="game-cta-text">${esc(playNow)}</span></a></div>
        </div>
      </article>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="${locale.hreflang}" dir="${locale.dir}"${seoAttr}>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${esc(locale.games.title)}</title>
  <meta name="description" content="${esc(locale.games.description)}">
  <meta name="robots" content="index,follow,max-image-preview:large">${locale.slug === '' ? '\n  <meta name="naver-site-verification" content="f8265d660b6dd83834d4365be8b22b08cbe4bee3">\n  <meta name="yandex-verification" content="91f64d13fcbd80e8">' : ''}
  <link rel="canonical" href="${canonical}">
${buildHreflangLinks('games')}
${socialMeta(locale, locale.games.title, locale.games.description, canonical, ogImage, locale.games.ogAlt)}
${buildCommonIcons()}
  <link rel="stylesheet" href="/style.css">
${buildJsonLd(buildGamesJsonLd(locale, tr, gamesData))}
  <script src="/i18n.js" defer></script>
  <script src="/support-config.js" defer></script>
  <script src="/support-ui.js" defer></script>
  <script src="/games-data.js" defer></script>
  <script src="/games-portal.js" defer></script>
  <script src="/analytics.js"></script>
</head>
<body class="games-page">
  <main class="games-shell">
    <div class="games-topbar">
      <a class="back-home" href="${homeHref}">${esc(tr(c, 'back'))}</a>
      <div class="games-lang-slot"></div>
    </div>

    <header class="games-header">
      <p class="eyebrow">${esc(tr(c, 'learnPlay'))}</p>
      <h1>${esc(tr(c, 'games'))}</h1>
      <p class="games-lead">${esc(tr(c, 'portalLead'))}</p>
    </header>

    <section class="games-controls" aria-label="Game filters">
      <div class="games-filters" id="games-filters"></div>
      <p class="games-status" id="games-status" role="status" aria-live="polite">${esc(tr(c, 'gamesCountAll', { total: gamesData.catalog.length }))}</p>
    </section>

    <div class="game-grid" id="games-grid">
${cardsHtml}
    </div>

    <section class="games-guides">
      <h2>${esc(copy[c].guides)}</h2>
      <div>${gameLinks(locale, gamesData.catalog)}</div>
    </section>

    <section class="games-empty" id="games-empty" role="status" aria-live="polite" hidden>
      <p class="games-empty-message">${esc(tr(c, 'emptyGames'))}</p>
      <button type="button" class="games-reset-btn">${esc(tr(c, 'resetFilters'))}</button>
    </section>

    <nav class="games-links" data-i18n-aria="portalFooterNav" aria-label="${esc(tr(c, 'portalFooterNav'))}">
      <a href="${worldHref}" data-i18n="explore">${esc(tr(c, 'explore'))}</a>
      <a href="${SOCIAL_URLS.youtube}" target="_blank" rel="noopener noreferrer">YouTube</a>
      <button type="button" class="games-support-link" data-open-support="games_footer" data-i18n="supportFooterLink">${esc(tr(c, 'supportFooterLink'))}</button>
      <a href="/privacy.html" data-i18n="privacy">${esc(tr(c, 'privacy'))}</a>
    </nav>
    ${buildLangNav(locale, 'games')}
  </main>
</body>
</html>
`;
}

function buildWorldHtml(locale, tr) {
  const c = locale.code;
  const canonical = pageUrl(locale.slug, 'world');
  const homeHref = pagePath(locale.slug, 'home');
  const gamesHref = pagePath(locale.slug, 'games');
  const ogImage = `${SITE_ORIGIN}/assets/seo/og-world.png`;
  const seoAttr = ` data-seo-locale="${locale.code}"`;

  return `<!DOCTYPE html>
<html lang="${locale.hreflang}" dir="${locale.dir}"${seoAttr}>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0,viewport-fit=cover">
  <title>${esc(locale.world.title)}</title>
  <meta name="description" content="${esc(locale.world.description)}">
  <meta name="robots" content="index,follow,max-image-preview:large">${locale.slug === '' ? '\n  <meta name="naver-site-verification" content="f8265d660b6dd83834d4365be8b22b08cbe4bee3">\n  <meta name="yandex-verification" content="91f64d13fcbd80e8">' : ''}
  <link rel="canonical" href="${canonical}">
${buildHreflangLinks('world')}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="og:title" content="${esc(locale.world.title)}">
  <meta property="og:description" content="${esc(locale.world.description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(locale.world.ogAlt)}">
  <meta property="og:locale" content="${locale.ogLocale}">
${buildOgLocaleAlternates(locale)}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(locale.world.title)}">
  <meta name="twitter:description" content="${esc(locale.world.description)}">
  <meta name="twitter:image" content="${ogImage}">
  <meta name="twitter:image:alt" content="${esc(locale.world.ogAlt)}">
${buildCommonIcons()}
  <link rel="stylesheet" href="/style.css">
${buildJsonLd(buildWorldJsonLd(locale))}
  <script src="/analytics.js"></script>
</head>
<body>
  <header class="mobile-header"><a class="mobile-brand" href="#top"><img src="/assets/world-map/runtime/home/logo.webp" alt=""><span>${SITE_NAME}</span></a><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><span class="sr-only">${esc(tr(c, 'open'))}</span><span></span><span></span><span></span></button></header>
  <aside class="sidebar" id="site-nav">
    <a class="brand" href="${homeHref}"><img src="/assets/world-map/runtime/home/logo.webp" alt="${SITE_NAME}"><strong>${SITE_NAME}</strong><span>${esc(tr(c, 'back'))}</span></a>
    <nav aria-label="World Map"><p class="nav-kicker">WORLD MAP</p><a class="nav-item is-active" href="${homeHref}"><span class="nav-icon">⛩</span><span><b>${esc(tr(c, 'shrine'))}</b><small>${esc(tr(c, 'returnHome'))}</small></span></a><span class="nav-item is-locked"><span class="nav-icon">校</span><span><b>${esc(tr(c, 'school'))}</b><small>${esc(tr(c, 'school'))}</small></span></span><span class="nav-item is-locked"><span class="nav-icon">森</span><span><b>${esc(tr(c, 'forest'))}</b><small>${esc(tr(c, 'forest'))}</small></span></span><span class="nav-item is-locked"><span class="nav-icon">海</span><span><b>${esc(tr(c, 'beach'))}</b><small>${esc(tr(c, 'beach'))}</small></span></span><span class="nav-item is-locked"><span class="nav-icon">街</span><span><b>${esc(tr(c, 'shopping'))}</b><small>${esc(tr(c, 'shopping'))}</small></span></span><span class="nav-item is-locked"><span class="nav-icon">遊</span><span><b>${esc(tr(c, 'park'))}</b><small>${esc(tr(c, 'park'))}</small></span></span><span class="nav-item is-locked"><span class="nav-icon">駅</span><span><b>${esc(tr(c, 'station'))}</b><small>${esc(tr(c, 'station'))}</small></span></span></nav>
    <div class="social-links"><a href="${SOCIAL_URLS.youtube}" target="_blank" rel="noopener noreferrer">YouTube</a><a href="${SOCIAL_URLS.instagram}" target="_blank" rel="noopener noreferrer">Instagram</a><a href="${SOCIAL_URLS.tiktok}" target="_blank" rel="noopener noreferrer">TikTok</a></div><a class="privacy-link" href="/privacy.html">${esc(tr(c, 'privacy'))}</a>
  </aside>
  <main class="world-shell exploration-shell" id="top">
    <section class="map-card" aria-labelledby="map-title">
      <div class="map-toolbar"><div><span class="live-dot"></span><h1 id="map-title">${esc(tr(c, 'worldTitle'))}</h1></div><span>${esc(tr(c, 'worldTag'))}</span></div>
      <div class="world-map exploration-map" id="world-map" tabindex="0" aria-label="${esc(tr(c, 'worldTitle'))}">
        <div class="map-world" id="map-world">
          <img id="world-background" class="world-background" alt="" draggable="false" fetchpriority="high" hidden>
          <canvas id="terrain-canvas" width="1448" height="1086" aria-hidden="true"></canvas>
          <div class="map-object-layer" id="map-object-layer"></div>
          <div id="amaterasu-char" class="amaterasu" role="img" aria-label="Amaterasu"></div>
          <img id="world-foreground" class="world-foreground" alt="" draggable="false" hidden>
        </div>
        <div class="map-hint"><span>●</span> ${esc(tr(c, 'walk'))}</div>
      </div>
    </section>
    <section class="shrine-panel" id="shrine" aria-labelledby="shrine-title"><div class="shrine-copy"><p class="eyebrow">${esc(tr(c, 'fortuneEye'))}</p><h2 id="shrine-title">${esc(tr(c, 'fortuneHead'))}</h2><p>${esc(tr(c, 'fortuneLead'))}</p></div><button class="omikuji-area" type="button" id="omikuji-box" aria-describedby="omikuji-message"><img src="/assets/world-map/runtime/home/omikuji.webp" alt="" class="omikuji-box"><span class="omikuji-message" id="omikuji-message">${esc(tr(c, 'draw'))}</span></button></section>
    ${buildSeoIntroSection(locale, locale.world, 'h2')}
    <footer><div class="footer-main"><p>${SITE_NAME}</p><div><a href="${homeHref}">${esc(tr(c, 'shrineHome'))}</a> · <a href="${gamesHref}">${esc(tr(c, 'games'))}</a> · <button type="button" class="footer-support-link" data-open-support="world_footer" data-i18n="supportFooterLink">${esc(tr(c, 'supportFooterLink'))}</button> · <a href="/privacy.html">${esc(tr(c, 'privacy'))}</a></div></div>${buildLangNav(locale, 'world')}</footer>
  </main>
  <div id="omikuji-result" class="omikuji-result-container" role="dialog" aria-modal="true" aria-labelledby="result-omikuji"><div id="omikuji-paper" class="omikuji-paper-design omikuji-paper" tabindex="-1"><p class="omikuji-title">おみくじ</p><h2 id="result-omikuji">???</h2><p>(<span id="result-omikujiyomi">???</span> | <span id="result-omikujimeaning">???</span>)</p><div class="kanji-result"><strong id="result-kanji">?</strong><p>読み: <span id="result-yomi">???</span><br>意味: <span id="result-meaning">???</span></p></div><p id="result-jp">データエラーが発生しました。</p><p class="result-en" id="result-en">Data error occurred.</p><p id="omikuji-reset-message" class="reset-message">本日のおみくじは終了しました。リセットは正午（12時）です。</p><div class="omikuji-share-actions" aria-label="Share fortune"><button id="omikuji-share" type="button"><span aria-hidden="true">↗</span> Share</button><button id="omikuji-download" type="button"><span aria-hidden="true">↓</span> Download</button></div><div id="omikuji-share-fallback" class="omikuji-share-fallback" role="status" hidden><span>Image sharing is unavailable. Download the image or copy this page URL.</span><button id="omikuji-copy-url" type="button">Copy URL</button></div><div class="omikuji-support-row"><button type="button" class="omikuji-support-link" data-open-support="omikuji_result" data-i18n="supportFooterLink">${esc(tr(c, 'supportFooterLink'))}</button></div><button class="close-result" type="button">${esc(tr(c, 'closeDialog'))}</button></div></div>
  <script src="/omikuji_data.js" defer></script><script src="/i18n.js" defer></script><script src="/support-config.js" defer></script><script src="/support-ui.js" defer></script><script src="/exploration-map-data.js" defer></script><script src="/pet-data.js" defer></script><script src="/pet-companion.js" defer></script><script src="/map-actions.js" defer></script><script src="/world-items.js" defer></script><script src="/world-map.js" defer></script><script src="/interactive-elements.js" defer></script><script src="/omikuji-share.js" defer></script><script src="/amaterasu-movement.js" defer></script><script src="/script.js" defer></script>
</body>
</html>
`;
}

function updatePrivacyHtml() {
  const privacyPath = path.join(ROOT, 'privacy.html');
  let html = fs.readFileSync(privacyPath, 'utf8');
  const canonical = `${SITE_ORIGIN}/privacy.html`;
  const ogImage = `${SITE_ORIGIN}/assets/seo/og-home.png`;
  const jsonLd = buildJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: 'Privacy Policy | Kami × Nihongo',
        description: 'Privacy Policy for Kami × Nihongo and its use of Google and YouTube API Services.',
        inLanguage: 'en',
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Privacy Policy', item: canonical }
        ]
      }
    ]
  });

  const seoHeadBlock = `    <script src="/analytics.js" data-no-tracking></script>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Privacy Policy | Kami × Nihongo</title>
    <meta name="description" content="Privacy Policy for Kami × Nihongo and its use of Google and YouTube API Services.">
    <meta name="robots" content="index,follow">
    <link rel="canonical" href="${canonical}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${SITE_NAME}">
    <meta property="og:title" content="Privacy Policy | Kami × Nihongo">
    <meta property="og:description" content="Privacy Policy for Kami × Nihongo and its use of Google and YouTube API Services.">
    <meta property="og:url" content="${canonical}">
    <meta property="og:image" content="${ogImage}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:locale" content="${SEO_LOCALES[0].ogLocale}">
    <meta name="twitter:card" content="summary_large_image">
${buildCommonIcons().replaceAll(/^  /gm, '    ')}
${jsonLd.replace(/^  /, '    ')}`;

  html = html.replace(/<head>[\s\S]*?<style>/, `<head>\n${seoHeadBlock}\n    <style>`);
  html = html.replace('<script src="i18n.js" defer></script>', '<script src="/i18n.js" defer></script>');
  fs.writeFileSync(privacyPath, html, 'utf8');
}

function updateGrammarBattleNoindex() {
  const targetPath = path.join(ROOT, 'games', 'grammar-battle', 'index.html');
  if (!fs.existsSync(targetPath)) return;
  let html = fs.readFileSync(targetPath, 'utf8');
  if (!html.includes('name="robots"')) {
    html = html.replace(
      '<title>Grammar Battle</title>',
      '<title>Grammar Battle | Kami × Nihongo</title>\n  <meta name="robots" content="noindex,nofollow">'
    );
    fs.writeFileSync(targetPath, html, 'utf8');
  }
}

function buildSitemapXml(catalog) {
  const pages = [
    { page: 'home', priority: '1.0', changefreq: 'weekly' },
    { page: 'games', priority: '0.9', changefreq: 'weekly' },
    { page: 'world', priority: '0.8', changefreq: 'monthly' },
    ...catalog.map(game => ({ page: game.id, priority: '0.8', changefreq: 'monthly' }))
  ];

  const entries = [];
  for (const { page, priority, changefreq } of pages) {
    const alternates = [
      ...SEO_LOCALES.map(
        (loc) => `    <xhtml:link rel="alternate" hreflang="${loc.hreflang}" href="${pageUrl(loc.slug, page)}" />`
      ),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl('', page)}" />`
    ].join('\n');

    for (const loc of SEO_LOCALES) {
      entries.push(`  <url>
    <loc>${pageUrl(loc.slug, page)}</loc>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
${alternates}
  </url>`);
    }
  }

  entries.push(`  <url>
    <loc>${SITE_ORIGIN}/privacy.html</loc>
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
  </url>`);

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;
}

function buildRobotsTxt() {
  return `User-agent: *
Allow: /

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
}

function main() {
  const { tr, gamesData } = loadRuntimeData();
  let written = 0;

  for (const locale of SEO_LOCALES) {
    const dir = locale.slug ? path.join(ROOT, locale.slug) : ROOT;
    fs.mkdirSync(dir, { recursive: true });

    fs.writeFileSync(path.join(dir, 'index.html'), buildHomeHtml(locale, tr, gamesData), 'utf8');
    fs.writeFileSync(path.join(dir, 'games.html'), buildGamesHtml(locale, tr, gamesData), 'utf8');
    fs.writeFileSync(path.join(dir, 'world.html'), buildWorldHtml(locale, tr), 'utf8');
    for (const game of gamesData.catalog) {
      const gameDir = path.join(dir, 'games', game.id);
      fs.mkdirSync(gameDir, { recursive: true });
      fs.writeFileSync(path.join(gameDir, 'index.html'), buildGameDetail(locale, game, tr, gamesData));
    }
    written += 3 + gamesData.catalog.length;
  }

  buildReferences(tr, gamesData);
  const key = fs.readFileSync(path.join(__dirname, 'indexnow-key.txt'), 'utf8').trim();
  if (!/^[a-z0-9]{32}$/i.test(key)) throw new Error('Invalid IndexNow key');
  fs.writeFileSync(path.join(ROOT, key + '.txt'), key);
  updatePrivacyHtml();
  updateGrammarBattleNoindex();

  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), buildSitemapXml(gamesData.catalog), 'utf8');
  fs.writeFileSync(path.join(ROOT, 'robots.txt'), buildRobotsTxt(), 'utf8');

  console.log(`Generated ${written} localized HTML pages across ${SEO_LOCALES.length} languages, plus privacy.html, grammar-battle noindex, sitemap.xml, and robots.txt.`);
}

main();
