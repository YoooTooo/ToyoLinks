(function () {
  const data = window.GAMES_PORTAL_DATA;
  if (!data) return;

  const state = {
    players: 'all',
    skill: 'all'
  };

  function tr(key, vars) {
    if (window.I18N && typeof window.I18N.t === 'function') {
      return window.I18N.t(key, vars);
    }
    return key;
  }

  function getTitle(game) {
    return game.titleKey ? tr(game.titleKey) : game.title;
  }

  function formatPlayers(game) {
    const sorted = [...new Set(game.playerCounts)].sort((a, b) => a - b);
    const key = data.getPlayerCountKey(sorted);
    if (key === 'playersRange') {
      return tr(key, { min: sorted[0], max: sorted[sorted.length - 1] });
    }
    return tr(key);
  }

  function trackLaunch(game, source) {
    if (typeof window.gtag !== 'function') return;
    window.gtag('event', 'game_launch', {
      game_id: game.id,
      source,
      entry_point: source,
      active_players_filter: state.players,
      active_skill_filter: state.skill
    });
  }

  function createFilterGroup(groupKey, legendKey, options, activeValue, onSelect) {
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'filter-group';
    fieldset.dataset.filterGroup = groupKey;

    const legend = document.createElement('legend');
    legend.className = 'filter-legend';
    legend.textContent = tr(legendKey);
    fieldset.appendChild(legend);

    const row = document.createElement('div');
    row.className = 'filter-chips';

    for (const option of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'filter-chip';
      button.dataset.filterGroup = groupKey;
      button.dataset.filterValue = option.id;
      const isSelected = option.id === activeValue;
      button.setAttribute('aria-pressed', String(isSelected));
      if (isSelected) button.classList.add('is-active');
      button.textContent = tr(option.labelKey);
      button.addEventListener('click', () => {
        if (activeValue === option.id) return;
        onSelect(option.id);
      });
      row.appendChild(button);
    }

    fieldset.appendChild(row);
    return fieldset;
  }

  function createGameCard(game, index) {
    const title = getTitle(game);
    const playersText = formatPlayers(game);
    const genreText = tr(game.genreKey);
    const descText = tr(game.descriptionKey);
    const levelText = game.levelKey ? tr(game.levelKey) : '';

    const article = document.createElement('article');
    article.className = 'game-card is-live';
    article.dataset.gameId = game.id;
    article.dataset.portalManaged = 'true';

    // Thumbnail media container (16:9 fixed aspect ratio to avoid CLS)
    const media = document.createElement('div');
    media.className = 'game-card-media';

    const img = document.createElement('img');
    img.src = game.thumbnail;
    img.width = 640;
    img.height = 360;
    img.alt = game.thumbnailAltKey ? tr(game.thumbnailAltKey) : '';
    img.decoding = 'async';
    img.loading = index < 3 ? 'eager' : 'lazy';
    if (index === 0) img.fetchPriority = 'high';
    if (game.thumbnailPosition) {
      img.style.objectPosition = game.thumbnailPosition;
    }

    const fallback = document.createElement('div');
    fallback.className = 'game-card-fallback';
    fallback.setAttribute('aria-hidden', 'true');
    const fbGenre = document.createElement('span');
    fbGenre.textContent = genreText;
    const fbTitle = document.createElement('strong');
    fbTitle.textContent = title;
    fallback.append(fbGenre, fbTitle);

    img.addEventListener('error', () => {
      img.hidden = true;
      media.classList.add('is-fallback');
    });

    media.append(img, fallback);
    article.appendChild(media);

    // Card body
    const body = document.createElement('div');
    body.className = 'game-card-body';

    const heading = document.createElement('h2');
    heading.className = 'game-card-title';
    heading.textContent = title;
    body.appendChild(heading);

    // Players + genre (+ optional backed level)
    const meta = document.createElement('div');
    meta.className = 'game-card-meta';

    const playersEl = document.createElement('span');
    playersEl.className = 'game-meta-players';
    playersEl.textContent = playersText;

    const sep = document.createElement('span');
    sep.className = 'game-meta-sep';
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '·';

    const genreEl = document.createElement('span');
    genreEl.className = 'game-meta-genre';
    genreEl.textContent = genreText;

    meta.append(playersEl, sep, genreEl);

    if (levelText) {
      const levelEl = document.createElement('span');
      levelEl.className = 'game-meta-level';
      levelEl.textContent = levelText;
      meta.appendChild(levelEl);
    }
    body.appendChild(meta);

    // Short description (what the player does)
    const desc = document.createElement('p');
    desc.className = 'game-card-desc';
    desc.textContent = descText;
    body.appendChild(desc);

    // Learning skills (subtle tags — "90% fun, 10% study")
    const skillsWrap = document.createElement('div');
    skillsWrap.className = 'game-card-skills';
    skillsWrap.setAttribute('aria-label', tr('learnLabel'));

    const skillsLabel = document.createElement('span');
    skillsLabel.className = 'game-skills-label';
    skillsLabel.textContent = `${tr('learnLabel')}:`;
    skillsWrap.appendChild(skillsLabel);

    const skillList = document.createElement('ul');
    skillList.className = 'game-skill-tags';
    for (const skillId of game.learningSkills) {
      const li = document.createElement('li');
      li.className = 'game-skill-tag';
      li.dataset.skill = skillId;
      li.textContent = tr(data.skillLabelKeys[skillId] || skillId);
      skillList.appendChild(li);
    }
    skillsWrap.appendChild(skillList);
    body.appendChild(skillsWrap);

    // Footer CTA with stretched-link pattern (no nested links, single focus target)
    const footer = document.createElement('div');
    footer.className = 'game-card-footer';

    const link = document.createElement('a');
    link.className = 'game-card-cta';
    link.href = game.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.dataset.gameId = game.id;
    link.setAttribute('aria-label', tr('playGameAria', { title }));

    const playIcon = document.createElement('span');
    playIcon.className = 'game-cta-icon';
    playIcon.setAttribute('aria-hidden', 'true');
    playIcon.textContent = '▶';

    const playLabel = document.createElement('span');
    playLabel.className = 'game-cta-text';
    playLabel.textContent = tr('playNow');

    link.append(playIcon, playLabel);
    link.addEventListener('click', () => trackLaunch(game, 'games_portal'));

    footer.appendChild(link);
    body.appendChild(footer);

    article.appendChild(body);
    return article;
  }

  function renderPortal() {
    const filtersEl = document.getElementById('games-filters');
    const gridEl = document.getElementById('games-grid');
    const statusEl = document.getElementById('games-status');
    const emptyEl = document.getElementById('games-empty');
    if (!filtersEl || !gridEl) return;

    // Render filters
    filtersEl.textContent = '';
    const availableSkills = data.getAvailableSkillFilters();

    const playersGroup = createFilterGroup(
      'players',
      'filterPlayers',
      data.playerFilters,
      state.players,
      (next) => {
        state.players = next;
        renderPortal();
        filtersEl.querySelector(`[data-filter-group="players"][data-filter-value="${next}"]`)?.focus();
      }
    );
    const skillsGroup = createFilterGroup(
      'skill',
      'filterLearn',
      availableSkills,
      state.skill,
      (next) => {
        state.skill = next;
        renderPortal();
        filtersEl.querySelector(`[data-filter-group="skill"][data-filter-value="${next}"]`)?.focus();
      }
    );
    filtersEl.append(playersGroup, skillsGroup);

    // Filter games preserving original catalog order
    const matches = data.filterGames(state.players, state.skill);
    const total = data.catalog.length;
    const isFiltered = state.players !== 'all' || state.skill !== 'all';

    // Update live count status
    if (statusEl) {
      statusEl.textContent = isFiltered
        ? tr('gamesCountFiltered', { shown: matches.length, total })
        : tr('gamesCountAll', { total });
    }

    // Render grid or empty state
    gridEl.textContent = '';
    if (matches.length === 0) {
      gridEl.hidden = true;
      if (emptyEl) {
        emptyEl.hidden = false;
        const msg = emptyEl.querySelector('.games-empty-message');
        const resetBtn = emptyEl.querySelector('.games-reset-btn');
        if (msg) msg.textContent = tr('emptyGames');
        if (resetBtn) {
          resetBtn.textContent = tr('resetFilters');
          resetBtn.onclick = () => {
            state.players = 'all';
            state.skill = 'all';
            renderPortal();
            filtersEl.querySelector('[data-filter-group="players"][data-filter-value="all"]')?.focus();
          };
        }
      }
    } else {
      gridEl.hidden = false;
      if (emptyEl) emptyEl.hidden = true;
      const frag = document.createDocumentFragment();
      matches.forEach((game, idx) => {
        frag.appendChild(createGameCard(game, idx));
      });
      gridEl.appendChild(frag);
    }
  }

  const modalState = {
    players: 'all',
    skill: 'all'
  };

  function createModalCard(game) {
    const title = getTitle(game);
    const playersText = formatPlayers(game);
    const genreText = tr(game.genreKey);
    const descText = tr(game.descriptionKey);
    const levelText = game.levelKey ? tr(game.levelKey) : '';

    const link = document.createElement('a');
    link.className = 'game-modal-option is-live';
    link.dataset.gameId = game.id;
    link.dataset.portalManaged = 'true';
    link.href = game.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';

    const media = document.createElement('div');
    media.className = 'game-modal-media';

    const img = document.createElement('img');
    img.src = game.thumbnail;
    img.width = 640;
    img.height = 360;
    img.alt = game.thumbnailAltKey ? tr(game.thumbnailAltKey) : '';
    img.loading = 'lazy';
    img.decoding = 'async';
    if (game.thumbnailPosition) {
      img.style.objectPosition = game.thumbnailPosition;
    }

    const fallback = document.createElement('div');
    fallback.className = 'game-card-fallback';
    fallback.setAttribute('aria-hidden', 'true');
    const fbGenre = document.createElement('span');
    fbGenre.textContent = genreText;
    const fbTitle = document.createElement('strong');
    fbTitle.textContent = title;
    fallback.append(fbGenre, fbTitle);

    img.addEventListener('error', () => {
      img.hidden = true;
      media.classList.add('is-fallback');
    });
    media.append(img, fallback);

    const body = document.createElement('div');
    body.className = 'game-modal-body';

    const titleEl = document.createElement('strong');
    titleEl.className = 'game-modal-title';
    titleEl.textContent = title;

    const meta = document.createElement('div');
    meta.className = 'game-modal-meta-row';

    const playersEl = document.createElement('span');
    playersEl.className = 'game-modal-meta';
    playersEl.textContent = playersText;

    const sep = document.createElement('span');
    sep.className = 'game-meta-sep';
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '·';

    const genreEl = document.createElement('span');
    genreEl.className = 'game-modal-genre';
    genreEl.textContent = genreText;

    meta.append(playersEl, sep, genreEl);
    if (levelText) {
      const levelEl = document.createElement('span');
      levelEl.className = 'game-meta-level';
      levelEl.textContent = levelText;
      meta.appendChild(levelEl);
    }

    const desc = document.createElement('small');
    desc.className = 'game-modal-desc';
    desc.textContent = descText;

    const tags = document.createElement('div');
    tags.className = 'game-modal-skills';
    for (const skillId of game.learningSkills) {
      const tag = document.createElement('span');
      tag.className = 'game-skill-tag';
      tag.textContent = tr(data.skillLabelKeys[skillId] || skillId);
      tags.appendChild(tag);
    }

    const cta = document.createElement('span');
    cta.className = 'game-modal-cta';
    const icon = document.createElement('span');
    icon.className = 'game-cta-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '▶';
    const label = document.createElement('span');
    label.textContent = tr('playNow');
    cta.append(icon, label);

    body.append(titleEl, meta, desc, tags, cta);
    link.append(media, body);
    return link;
  }

  function renderHomeModal() {
    const modal = document.getElementById('game-select-modal');
    const container = modal?.querySelector('.game-modal-options');
    if (!modal || !container) return;

    let filtersWrap = modal.querySelector('.game-modal-filters');
    if (!filtersWrap) {
      filtersWrap = document.createElement('div');
      filtersWrap.className = 'game-modal-filters';
      container.before(filtersWrap);
    }
    filtersWrap.textContent = '';

    const availableSkills = data.getAvailableSkillFilters();
    filtersWrap.append(
      createFilterGroup('modal-players', 'filterPlayers', data.playerFilters, modalState.players, (next) => {
        modalState.players = next;
        renderHomeModal();
        filtersWrap.querySelector(`[data-filter-group="modal-players"][data-filter-value="${next}"]`)?.focus();
      }),
      createFilterGroup('modal-skill', 'filterLearn', availableSkills, modalState.skill, (next) => {
        modalState.skill = next;
        renderHomeModal();
        filtersWrap.querySelector(`[data-filter-group="modal-skill"][data-filter-value="${next}"]`)?.focus();
      })
    );

    const matches = data.filterGames(modalState.players, modalState.skill);
    container.textContent = '';

    if (matches.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'game-modal-empty';
      const msg = document.createElement('p');
      msg.textContent = tr('emptyGames');
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'games-reset-btn';
      reset.textContent = tr('resetFilters');
      reset.addEventListener('click', () => {
        modalState.players = 'all';
        modalState.skill = 'all';
        renderHomeModal();
        filtersWrap.querySelector('[data-filter-group="modal-players"][data-filter-value="all"]')?.focus();
      });
      empty.append(msg, reset);
      container.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const game of matches) {
      frag.appendChild(createModalCard(game));
    }
    container.appendChild(frag);
  }

  function renderAll() {
    renderPortal();
    renderHomeModal();
  }

  window.GAMES_PORTAL = {
    render: renderAll,
    getState: () => ({ ...state }),
    setFilters: (players = 'all', skill = 'all') => {
      state.players = players;
      state.skill = skill;
      renderPortal();
    }
  };

  document.addEventListener('DOMContentLoaded', renderAll);
  window.addEventListener('languagechange', renderAll);
})();
