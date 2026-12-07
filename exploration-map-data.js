window.ACTIVE_MAP_DATA = {
  id: 'exploration', theme: 'exploration-v5', version: 7,
  width: 1448, height: 1086, cellSize: 32,
  backgroundAsset: 'runtime/world-v5/world-map.webp',
  spawn: { x: 730, y: 425 },
  characterAsset: 'runtime/world-v4/amaterasu.webp',
  characterDirectionalAsset: 'runtime/world-v4/amaterasu-front-back.webp',
  characterFrames: 5,
  camera: { mobile: true, mobileScale: 0.68 },
  facilities: [
    { id: 'shrine', label: '神社', en: 'Shrine · Return Home', x: 730, y: 235, w: 180, h: 135, labelPoint: { x: 730, y: 365 }, status: 'published', destinationKey: 'home', priority: true },
    { id: 'school', label: '星ヶ峰学園', en: 'School', x: 250, y: 155, w: 175, h: 125, labelPoint: { x: 250, y: 265 }, status: 'soon' },
    { id: 'forest', label: '修練の森', en: 'Training Forest', x: 900, y: 115, w: 240, h: 90, labelPoint: { x: 900, y: 115 }, status: 'soon' },
    { id: 'beach', label: '海岸', en: 'Beach', x: 1190, y: 390, w: 170, h: 145, labelPoint: { x: 1190, y: 410 }, status: 'soon' },
    { id: 'shopping', label: '桜宮商店街', en: 'Shopping Street', x: 285, y: 705, w: 190, h: 135, labelPoint: { x: 285, y: 525 }, status: 'soon' },
    { id: 'park', label: '公園', en: 'Park', x: 610, y: 790, w: 170, h: 145, labelPoint: { x: 610, y: 850 }, status: 'soon' },
    { id: 'game-center', label: 'ゲームセンター', en: 'Game Center', x: 950, y: 715, w: 175, h: 170, labelPoint: { x: 950, y: 800 }, status: 'soon' },
    { id: 'station', label: '桜宮駅', en: 'Station', x: 1215, y: 750, w: 210, h: 130, labelPoint: { x: 1215, y: 835 }, status: 'soon' }
  ],
  items: [
    { id: 'sakura', asset: 'runtime/world-v5/item-marker.webp', x: 445, y: 615, w: 42, kanji: '桜', kana: 'さくら', romaji: 'sakura', meaning: 'cherry blossom' },
    { id: 'kawa', asset: 'runtime/world-v5/item-marker.webp', x: 670, y: 875, w: 42, kanji: '川', kana: 'かわ', romaji: 'kawa', meaning: 'river' },
    { id: 'eki', asset: 'runtime/world-v5/item-marker.webp', x: 1090, y: 910, w: 42, kanji: '駅', kana: 'えき', romaji: 'eki', meaning: 'station' }
  ],
  interactionPoints: {
    shrine: { x: 730, y: 365 }, school: { x: 250, y: 270 }, forest: { x: 786, y: 330 }, beach: { x: 1110, y: 455 },
    shopping: { x: 285, y: 600 }, park: { x: 610, y: 625 }, 'game-center': { x: 950, y: 820 }, station: { x: 1215, y: 850 }
  },
  walkableMap: {
    bounds: { x: 18, y: 18, w: 1412, h: 1050 },
    passages: [{ x: 675, y: 475, w: 110, h: 145 }],
    blocked: [
      { x: 0, y: 485, w: 675, h: 88 },
      { x: 785, y: 470, w: 663, h: 100 },
      { type: 'polygon', points: [[1160,0],[1448,0],[1448,485],[1335,485],[1290,445],[1255,390],[1190,330],[1125,250]] },
      { type: 'polygon', points: [[350,0],[1135,0],[1110,75],[1010,100],[900,120],[760,105],[620,125],[500,105],[400,145]] },
      { x: 135, y: 85, w: 235, h: 165 },
      { x: 615, y: 145, w: 245, h: 175 },
      { x: 1035, y: 300, w: 130, h: 145 },
      { x: 0, y: 280, w: 135, h: 205 },
      { x: 155, y: 290, w: 130, h: 95 },
      { x: 305, y: 285, w: 135, h: 105 },
      { x: 25, y: 385, w: 120, h: 100 },
      { x: 170, y: 400, w: 115, h: 85 },
      { x: 320, y: 395, w: 125, h: 90 },
      { type: 'polygon', points: [[440,105],[590,100],[610,170],[555,255],[500,300],[445,250]] },
      { type: 'polygon', points: [[865,100],[1065,85],[1115,180],[1065,255],[985,290],[900,240]] },
      { x: 0, y: 625, w: 210, h: 260 },
      { x: 340, y: 625, w: 160, h: 240 },
      { x: 155, y: 610, w: 205, h: 160 },
      { x: 500, y: 695, w: 65, h: 60 },
      { x: 620, y: 690, w: 105, h: 70 },
      { type: 'circle', x: 600, y: 790, radius: 52 },
      { x: 510, y: 660, w: 170, h: 55 },
      { x: 795, y: 510, w: 250, h: 270 },
      { x: 1050, y: 520, w: 398, h: 95 },
      { x: 1060, y: 625, w: 350, h: 180 },
      { x: 920, y: 920, w: 155, h: 166 },
      { x: 1160, y: 900, w: 288, h: 186 }
    ]
  }
};
