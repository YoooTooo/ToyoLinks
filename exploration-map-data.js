window.ACTIVE_MAP_DATA = {
  id: 'exploration', theme: 'exploration-v6', version: 8,
  width: 1446, height: 1087, cellSize: 32,
  backgroundAsset: 'runtime/world-v6/world-map.webp',
  spawn: { x: 730, y: 430 },
  characterAsset: 'runtime/world-v4/amaterasu.webp',
  characterDirectionalAsset: 'runtime/world-v4/amaterasu-front-back.webp',
  characterFrames: 5,
  camera: { mobile: true, mobileScale: 0.68 },
  facilities: [
    { id: 'shrine', label: '神社', en: 'Shrine · Return Home', x: 730, y: 245, w: 180, h: 135, labelPoint: { x: 730, y: 390 }, status: 'published', destinationKey: 'home', priority: true },
    { id: 'school', label: '星ヶ峰学園', en: 'School', x: 250, y: 150, w: 175, h: 120, labelPoint: { x: 250, y: 260 }, status: 'soon' },
    { id: 'forest', label: '修練の森', en: 'Training Forest', x: 890, y: 125, w: 235, h: 90, labelPoint: { x: 890, y: 125 }, status: 'soon' },
    { id: 'beach', label: '海岸', en: 'Beach', x: 1190, y: 330, w: 175, h: 145, labelPoint: { x: 1190, y: 425 }, status: 'soon' },
    { id: 'shopping', label: '桜宮商店街', en: 'Shopping Street', x: 1150, y: 745, w: 190, h: 135, labelPoint: { x: 1150, y: 620 }, status: 'soon' },
    { id: 'park', label: '公園', en: 'Park', x: 850, y: 765, w: 175, h: 145, labelPoint: { x: 850, y: 845 }, status: 'soon' },
    { id: 'game-center', label: 'ゲームセンター', en: 'Game Center', x: 510, y: 700, w: 175, h: 165, labelPoint: { x: 510, y: 790 }, status: 'soon' },
    { id: 'station', label: '桜宮駅', en: 'Station', x: 220, y: 735, w: 210, h: 130, labelPoint: { x: 220, y: 810 }, status: 'soon' }
  ],
  items: [
    { id: 'sakura', asset: 'runtime/world-v6/item-marker.webp', x: 610, y: 640, w: 42, kanji: '桜', kana: 'さくら', romaji: 'sakura', meaning: 'cherry blossom' },
    { id: 'kawa', asset: 'runtime/world-v6/item-marker.webp', x: 680, y: 625, w: 42, kanji: '川', kana: 'かわ', romaji: 'kawa', meaning: 'river' },
    { id: 'eki', asset: 'runtime/world-v6/item-marker.webp', x: 300, y: 855, w: 42, kanji: '駅', kana: 'えき', romaji: 'eki', meaning: 'station' }
  ],
  interactionPoints: {
    shrine: { x: 730, y: 405 }, school: { x: 250, y: 260 }, forest: { x: 890, y: 275 }, beach: { x: 1098, y: 474 },
    shopping: { x: 1150, y: 885 }, park: { x: 850, y: 895 }, 'game-center': { x: 510, y: 825 }, station: { x: 220, y: 835 }
  },
  walkableMap: {
    bounds: { x: 18, y: 18, w: 1410, h: 1051 },
    passages: [{ x: 670, y: 465, w: 115, h: 155 }],
    blocked: [
      { x: 0, y: 485, w: 670, h: 115 },
      { x: 785, y: 480, w: 661, h: 120 },
      { type: 'polygon', points: [[1160,0],[1446,0],[1446,495],[1325,495],[1275,460],[1230,405],[1160,350],[1110,260]] },
      { type: 'polygon', points: [[350,0],[1140,0],[1110,75],[1010,105],[900,125],[760,110],[620,130],[500,110],[400,150]] },
      { x: 135, y: 85, w: 235, h: 155 },
      { x: 615, y: 155, w: 245, h: 180 },
      { x: 1035, y: 350, w: 135, h: 110 },
      { x: 0, y: 270, w: 135, h: 210 },
      { x: 155, y: 290, w: 130, h: 105 },
      { x: 305, y: 285, w: 135, h: 115 },
      { x: 25, y: 385, w: 120, h: 95 },
      { x: 170, y: 405, w: 115, h: 75 },
      { x: 320, y: 395, w: 125, h: 85 },
      { type: 'polygon', points: [[440,105],[590,100],[610,175],[555,260],[500,305],[445,255]] },
      { type: 'polygon', points: [[865,100],[1065,85],[1115,180],[1065,255],[985,295],[900,245]] },
      { x: 0, y: 525, w: 435, h: 295 },
      { x: 430, y: 550, w: 205, h: 260 },
      { x: 705, y: 650, w: 305, h: 220 },
      { x: 970, y: 625, w: 400, h: 235 },
      { x: 0, y: 930, w: 575, h: 157 },
      { x: 700, y: 930, w: 445, h: 157 },
      { x: 1190, y: 925, w: 256, h: 162 }
    ]
  }
};
