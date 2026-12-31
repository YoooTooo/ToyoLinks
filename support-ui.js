(function () {
  const DEFAULT_ALLOWED_HOSTS = {
    buymeacoffee: ['buymeacoffee.com', 'www.buymeacoffee.com'],
    kofi: ['ko-fi.com', 'www.ko-fi.com'],
    stripe: ['buy.stripe.com']
  };

  const FALLBACK_TEXT = {
    shrinePrecinctEyebrow: 'SHRINE PRECINCT',
    shrinePrecinctTitle: 'Shrine Precinct',
    shrinePrecinctLead: 'Choose what you would like to do at the shrine.',
    shrineFamiliarTitle: 'Summon a Familiar',
    shrineFamiliarCta: 'Summon',
    shrineOfferingTitle: 'Make an Offering',
    shrineOfferingCta: 'Support',
    supportTitle: 'Had fun? ✨',
    supportIntro: 'If you enjoyed our games, consider leaving a small tip!',
    supportDescription: 'Your support helps us create more free games.',
    supportOptionalNotice: 'Support is completely optional. It does not affect gameplay or in-game rewards.',
    supportExternalNotice: 'Continue to an external support page (Buy Me a Coffee), where you can choose an amount.',
    supportCta: 'Leave a Tip',
    supportClose: 'Continue Playing',
    supportComingSoon: 'Coming Soon',
    supportUnavailableNotice: 'Support is currently in preparation. Please check back later.',
    supportFooterLink: 'Support',
    supportExternalNewTab: 'Opens in a new tab',
    closeDialog: 'Close'
  };

  function t(key) {
    if (window.I18N && typeof window.I18N.t === 'function') {
      const value = window.I18N.t(key);
      if (value && value !== key) return value;
    }
    return FALLBACK_TEXT[key] || key;
  }

  function currentLocale() {
    return window.I18N?.locale || document.documentElement.lang || 'en';
  }

  function track(eventName, params) {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
  }

  function resolveSupportConfig(rawConfig) {
    const cfg = rawConfig || window.SUPPORT_CONFIG || {};
    const provider = typeof cfg.provider === 'string' ? cfg.provider.trim().toLowerCase() : '';
    const rawUrl = typeof cfg.url === 'string' ? cfg.url.trim() : '';
    const hostMap = cfg.allowedHosts || DEFAULT_ALLOWED_HOSTS;
    const allowed = Array.isArray(hostMap[provider]) ? hostMap[provider] : [];

    if (cfg.enabled !== true || !provider || !rawUrl || allowed.length === 0) {
      return { isAvailable: false, provider, url: '' };
    }

    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return { isAvailable: false, provider, url: '' };
    }

    if (parsed.protocol !== 'https:') {
      return { isAvailable: false, provider, url: '' };
    }
    if (parsed.username || parsed.password) {
      return { isAvailable: false, provider, url: '' };
    }

    const hostname = parsed.hostname.toLowerCase();
    const isAllowedHost = allowed.some((host) => String(host).toLowerCase() === hostname);
    if (!isAllowedHost) {
      return { isAvailable: false, provider, url: '' };
    }

    const pathTrimmed = parsed.pathname.replace(/\/+$/, '');
    if (!pathTrimmed) {
      return { isAvailable: false, provider, url: '' };
    }

    return { isAvailable: true, provider, url: parsed.href };
  }

  function getFocusable(container) {
    if (!container) return [];
    const selector = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])'
    ].join(',');
    return Array.from(container.querySelectorAll(selector)).filter((el) => {
      if (el.hidden || el.closest('[hidden]')) return false;
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    });
  }

  function createSupportDialogElement() {
    let dialog = document.getElementById('support-dialog');
    if (dialog) return dialog;

    dialog = document.createElement('div');
    dialog.id = 'support-dialog';
    dialog.className = 'shrine-omikuji-modal support-dialog-modal';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-hidden', 'true');
    dialog.setAttribute('aria-labelledby', 'support-dialog-title');
    dialog.setAttribute('aria-describedby', 'support-dialog-desc support-dialog-optional');

    dialog.innerHTML = [
      '<div class="shrine-omikuji-card support-dialog-card">',
      '  <button class="close-support-dialog" type="button" aria-label="Close">×</button>',
      '  <p class="eyebrow" data-support-key="shrineOfferingTitle"></p>',
      '  <h2 id="support-dialog-title" data-support-key="supportTitle"></h2>',
      '  <p class="support-dialog-intro" data-support-key="supportIntro"></p>',
      '  <p class="support-dialog-desc" id="support-dialog-desc" data-support-key="supportDescription"></p>',
      '  <p class="support-dialog-optional" id="support-dialog-optional" data-support-key="supportOptionalNotice"></p>',
      '  <p class="support-dialog-external" id="support-dialog-external" data-support-key="supportExternalNotice"></p>',
      '  <div class="support-dialog-actions">',
      '    <a id="support-dialog-cta-link" class="support-dialog-cta" target="_blank" rel="noopener noreferrer" hidden>',
      '      <span class="support-cta-label" data-support-key="supportCta"></span>',
      '      <span class="support-external-icon" aria-hidden="true">↗</span>',
      '      <span class="sr-only" data-support-key="supportExternalNewTab"></span>',
      '    </a>',
      '    <button id="support-dialog-cta-disabled" class="support-dialog-cta is-disabled" type="button" disabled aria-disabled="true" hidden>',
      '      <span class="support-cta-label" data-support-key="supportComingSoon"></span>',
      '    </button>',
      '    <button id="support-dialog-close" class="support-dialog-close" type="button" data-support-key="supportClose"></button>',
      '  </div>',
      '</div>'
    ].join('');

    document.body.appendChild(dialog);
    return dialog;
  }

  let activeSource = 'shrine';
  let lastTriggerEl = null;
  let externalClickLockUntil = 0;

  function syncSupportDialogState() {
    const dialog = document.getElementById('support-dialog');
    if (!dialog) return;

    const resolved = resolveSupportConfig();
    dialog.querySelectorAll('[data-support-key]').forEach((node) => {
      node.textContent = t(node.dataset.supportKey);
    });

    const closeX = dialog.querySelector('.close-support-dialog');
    if (closeX) closeX.setAttribute('aria-label', t('closeDialog'));

    const externalNotice = dialog.querySelector('#support-dialog-external');
    const ctaLink = dialog.querySelector('#support-dialog-cta-link');
    const ctaDisabled = dialog.querySelector('#support-dialog-cta-disabled');

    if (resolved.isAvailable) {
      if (externalNotice) externalNotice.textContent = t('supportExternalNotice');
      if (ctaLink) {
        ctaLink.href = resolved.url;
        ctaLink.hidden = false;
        ctaLink.dataset.provider = resolved.provider;
      }
      if (ctaDisabled) ctaDisabled.hidden = true;
    } else {
      if (externalNotice) externalNotice.textContent = t('supportUnavailableNotice');
      if (ctaLink) {
        ctaLink.removeAttribute('href');
        ctaLink.hidden = true;
        delete ctaLink.dataset.provider;
      }
      if (ctaDisabled) ctaDisabled.hidden = false;
    }

    syncOfferingCards(resolved);
  }

  function syncOfferingCards(resolved) {
    const state = resolved || resolveSupportConfig();
    const offeringCard = document.getElementById('shrine-offering-card');
    if (!offeringCard) return;

    const badge = offeringCard.querySelector('.shrine-action-badge');
    const cta = offeringCard.querySelector('.shrine-action-cta');
    offeringCard.classList.toggle('is-coming-soon', !state.isAvailable);

    if (badge) {
      badge.hidden = state.isAvailable;
      badge.textContent = t('supportComingSoon');
    }
    if (cta) {
      cta.textContent = t('shrineOfferingCta');
    }
  }

  function isSupportDialogOpen() {
    const dialog = document.getElementById('support-dialog');
    return Boolean(dialog && dialog.getAttribute('aria-hidden') === 'false');
  }

  function openSupportDialog(options = {}) {
    const dialog = createSupportDialogElement();
    activeSource = options.source || 'shrine';
    lastTriggerEl = options.triggerEl || (document.activeElement instanceof HTMLElement ? document.activeElement : null);

    syncSupportDialogState();
    dialog.style.display = 'flex';
    dialog.setAttribute('aria-hidden', 'false');

    track('support_dialog_open', {
      source: activeSource,
      locale: currentLocale()
    });

    const resolved = resolveSupportConfig();
    const focusTarget = resolved.isAvailable
      ? dialog.querySelector('#support-dialog-cta-link')
      : dialog.querySelector('#support-dialog-close');

    setTimeout(() => {
      (focusTarget || dialog.querySelector('.close-support-dialog'))?.focus();
    }, 30);
  }

  function closeSupportDialog() {
    const dialog = document.getElementById('support-dialog');
    if (!dialog || dialog.getAttribute('aria-hidden') === 'true') return;

    dialog.style.display = 'none';
    dialog.setAttribute('aria-hidden', 'true');

    const restoreTarget = lastTriggerEl;
    lastTriggerEl = null;
    if (restoreTarget && typeof restoreTarget.focus === 'function' && restoreTarget.isConnected) {
      const hiddenParent = restoreTarget.closest('[aria-hidden="true"]');
      if (!hiddenParent) {
        restoreTarget.focus();
      }
    }
  }

  function bindSupportDialogEvents() {
    const dialog = createSupportDialogElement();
    if (dialog.dataset.bound === 'true') return;
    dialog.dataset.bound = 'true';

    dialog.querySelector('.close-support-dialog')?.addEventListener('click', closeSupportDialog);
    dialog.querySelector('#support-dialog-close')?.addEventListener('click', closeSupportDialog);

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        closeSupportDialog();
      }
    });

    const ctaLink = dialog.querySelector('#support-dialog-cta-link');
    ctaLink?.addEventListener('click', (event) => {
      const resolved = resolveSupportConfig();
      const now = Date.now();
      if (!resolved.isAvailable || now < externalClickLockUntil) {
        event.preventDefault();
        return;
      }
      externalClickLockUntil = now + 1500;
      ctaLink.href = resolved.url;
      track('support_external_click', {
        source: activeSource,
        locale: currentLocale(),
        provider: resolved.provider
      });
    });

    document.addEventListener('keydown', (event) => {
      if (!isSupportDialogOpen()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeSupportDialog();
        return;
      }
      if (event.key === 'Tab') {
        const focusables = getFocusable(dialog);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }, true);
  }

  function bindTriggerButtons() {
    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-open-support]');
      if (!trigger) return;
      event.preventDefault();
      event.stopPropagation();
      const source = trigger.dataset.openSupport || 'footer';
      openSupportDialog({ source, triggerEl: trigger });
    }, true);
  }

  function init() {
    bindSupportDialogEvents();
    bindTriggerButtons();
    syncSupportDialogState();
    window.addEventListener('languagechange', syncSupportDialogState);
  }

  window.SupportUI = {
    resolveConfig: resolveSupportConfig,
    openDialog: openSupportDialog,
    closeDialog: closeSupportDialog,
    isOpen: isSupportDialogOpen,
    sync: syncSupportDialogState,
    track
  };
  window.openSupportDialog = openSupportDialog;
  window.closeSupportDialog = closeSupportDialog;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
