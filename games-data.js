(function () {
  /**
   * Single source of truth for Kami x Nihongo playable games.
   * Shared by /games.html (full portal) and /index.html (#game-select-modal).
   *
   * @typedef {'hiragana'|'katakana'|'kanji'|'vocabulary'|'grammar'|'listening'|'reading'} LearningSkill
   * @typedef {'all'|'solo'|'multiplayer'} PlayerFilterId
   * @typedef {'all'|'kana'|'kanji'|'vocabulary'|'grammar'|'listening'|'reading'} SkillFilterId
   * @typedef {{
   *   id: string,
   *   title: string,
   *   titleKey?: string,
   *   descriptionKey: string,
   *   genreKey: string,
   *   playerCounts: number[],
   *   learningSkills: LearningSkill[],
   *   levelKey?: string,
   *   thumbnail: string,
   *   thumbnailAltKey: string,
   *   thumbnailPosition?: string,
   *   href: string
   * }} GameListing
   */

  /** @type {GameListing[]} */
  const catalog = [
    {
      id: 'amaterasu-runner',
      title: 'Amaterasu Learning Runner',
      descriptionKey: 'gameRunnerDesc',
      genreKey: 'genreActionRunner',
      playerCounts: [1, 2],
      learningSkills: ['hiragana', 'katakana', 'listening'],
      levelKey: 'levelBeginner',
      thumbnail: '/assets/games/amaterasu-runner.webp',
      thumbnailAltKey: 'gameRunnerAlt',
      thumbnailPosition: 'center center',
      href: 'https://yoootooo.github.io/kami-nihongo-games/'
    },
    {
      id: 'one-question-one-kill',
      title: 'One Question, One Kill',
      descriptionKey: 'gameOqokDesc',
      genreKey: 'genreQuickBattle',
      playerCounts: [1, 2],
      learningSkills: ['grammar', 'kanji'],
      levelKey: 'levelN5N3',
      thumbnail: '/assets/games/one-question-one-kill.webp',
      thumbnailAltKey: 'gameOqokAlt',
      thumbnailPosition: 'center center',
      href: 'https://yoootooo.github.io/kami-nihongo-games/apps/one-question-one-kill/dist/'
    },
    {
      id: 'cursed-home-run',
      title: 'Cursed Home Run',
      descriptionKey: 'gameChrDesc',
      genreKey: 'genreArcadeLaunch',
      playerCounts: [1],
      learningSkills: ['kanji'],
      levelKey: 'levelN5N3',
      thumbnail: '/assets/games/cursed-home-run.webp',
      thumbnailAltKey: 'gameChrAlt',
      thumbnailPosition: 'center center',
      href: 'https://yoootooo.github.io/kami-nihongo-games/apps/cursed-home-run/dist/'
    },
    {
      id: 'kana-drop',
      title: 'Kana Drop',
      descriptionKey: 'gameKanaDropDesc',
      genreKey: 'genreActionPuzzle',
      playerCounts: [1],
      learningSkills: ['hiragana', 'katakana', 'vocabulary', 'kanji'],
      levelKey: 'levelBeginnerN5',
      thumbnail: '/assets/games/kana-drop.webp',
      thumbnailAltKey: 'gameKanaDropAlt',
      thumbnailPosition: 'center center',
      href: 'https://yoootooo.github.io/kami-nihongo-games/apps/kana-drop/dist/'
    },
    {
      id: 'kotodama-adventure',
      title: 'Kotodama Adventure',
      descriptionKey: 'gameKotodamaDesc',
      genreKey: 'genreAdventureAction',
      playerCounts: [1],
      learningSkills: ['kanji', 'vocabulary', 'grammar', 'reading'],
      levelKey: 'levelN5',
      thumbnail: '/assets/games/kotodama-adventure.webp',
      thumbnailAltKey: 'gameKotodamaAlt',
      thumbnailPosition: 'center center',
      href: 'https://yoootooo.github.io/kami-nihongo-games/apps/kotodama-adventure/'
    },
    {
      id: 'nihongo-maou',
      title: '日本語魔王',
      descriptionKey: 'gameMaouDesc',
      genreKey: 'genreBattleRpg',
      playerCounts: [1],
      learningSkills: ['reading'],
      levelKey: 'levelN5N4',
      thumbnail: '/assets/games/nihongo-maou.webp',
      thumbnailAltKey: 'gameMaouAlt',
      thumbnailPosition: 'center center',
      href: 'https://yoootooo.github.io/kami-nihongo-games/apps/nihongo-maou/dist/'
    }
  ];

  const playerFilters = [
    { id: 'all', labelKey: 'filterAll' },
    { id: 'solo', labelKey: 'filterSolo' },
    { id: 'multiplayer', labelKey: 'filterMultiplayer' }
  ];

  const skillFilters = [
    { id: 'all', labelKey: 'filterAll' },
    { id: 'kana', labelKey: 'skillKana' },
    { id: 'kanji', labelKey: 'skillKanji' },
    { id: 'vocabulary', labelKey: 'skillVocabulary' },
    { id: 'grammar', labelKey: 'skillGrammar' },
    { id: 'listening', labelKey: 'skillListening' },
    { id: 'reading', labelKey: 'skillReading' }
  ];

  const skillLabelKeys = {
    hiragana: 'skillHiragana',
    katakana: 'skillKatakana',
    kanji: 'skillKanji',
    vocabulary: 'skillVocabulary',
    grammar: 'skillGrammar',
    listening: 'skillListening',
    reading: 'skillReading'
  };

  function matchesPlayers(game, playerFilter) {
    if (playerFilter === 'all') return true;
    if (playerFilter === 'solo') return game.playerCounts.includes(1);
    if (playerFilter === 'multiplayer') return game.playerCounts.some((n) => n >= 2);
    return true;
  }

  function matchesSkill(game, skillFilter) {
    if (skillFilter === 'all') return true;
    if (skillFilter === 'kana') {
      return game.learningSkills.includes('hiragana') || game.learningSkills.includes('katakana');
    }
    return game.learningSkills.includes(skillFilter);
  }

  function filterGames(playerFilter = 'all', skillFilter = 'all') {
    return catalog.filter((game) => matchesPlayers(game, playerFilter) && matchesSkill(game, skillFilter));
  }

  function getAvailableSkillFilters() {
    return skillFilters.filter((filter) => {
      if (filter.id === 'all') return true;
      return catalog.some((game) => matchesSkill(game, filter.id));
    });
  }

  function getPlayerCountKey(playerCounts) {
    const sorted = [...new Set(playerCounts)].sort((a, b) => a - b);
    if (sorted.length === 1 && sorted[0] === 1) return 'players1';
    if (sorted.length === 1 && sorted[0] === 2) return 'players2';
    if (sorted.length >= 2 && sorted[0] === 1 && sorted[sorted.length - 1] === 2) return 'players1to2';
    return 'playersRange';
  }

  window.GAMES_CATALOG = catalog;
  window.GAMES_PORTAL_DATA = {
    catalog,
    playerFilters,
    skillFilters,
    skillLabelKeys,
    matchesPlayers,
    matchesSkill,
    filterGames,
    getAvailableSkillFilters,
    getPlayerCountKey
  };
})();
