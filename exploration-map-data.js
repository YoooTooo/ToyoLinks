window.ACTIVE_MAP_DATA = {
  id: 'exploration', theme: 'exploration',
  version: 2, width: 1536, height: 1152, cellSize: 48,
  spawn: { x: 760, y: 930 },
  facilities: [
    {id:'shrine',label:'神社',en:'Return to Shrine Home',asset:'buildings/shrine.png',x:765,y:245,w:288,h:170,status:'published',destinationKey:'home'},
    {id:'school',label:'星ヶ峰学園',en:'Japanese School',asset:'buildings/school.png',x:455,y:505,w:320,h:160,status:'soon'},
    {id:'forest',label:'修練の森',en:'Training Forest',asset:'nature/tree-large.png',x:220,y:380,w:175,h:190,status:'soon'},
    {id:'arena',label:'競技場',en:'Battle Arena',asset:'buildings/arena.png',x:1090,y:535,w:240,h:170,status:'soon'},
    {id:'library',label:'図書館',en:'Library',asset:'buildings/library.png',x:760,y:780,w:235,h:165,status:'soon'},
    {id:'station',label:'桜宮駅',en:'Station',asset:'buildings/station.png',x:1160,y:870,w:300,h:165,status:'soon'},
  ],
  scenery: [
    {asset:'buildings/shop.png',x:235,y:790,w:210,h:135},{asset:'buildings/house.png',x:360,y:970,w:190,h:135},
    {asset:'buildings/farmhouse.png',x:1010,y:1010,w:190,h:135},{asset:'buildings/storehouse.png',x:1350,y:1040,w:165,h:130},
    {asset:'nature/sakura-medium.png',x:280,y:270,w:120,h:135},{asset:'nature/sakura-small.png',x:480,y:245,w:85,h:100},
    {asset:'nature/tree-medium.png',x:120,y:500,w:110,h:125},{asset:'nature/tree-large.png',x:1400,y:310,w:135,h:150},
    {asset:'nature/pine.png',x:140,y:880,w:95,h:120},{asset:'nature/tree-small.png',x:1370,y:720,w:75,h:85},
    {asset:'objects/bridge.png',x:900,y:685,w:145,h:78,fixed:true},{asset:'objects/direction-sign.png',x:705,y:625,w:55,h:70,fixed:true},
    {asset:'objects/stone-lantern.png',x:650,y:365,w:45,h:65},{asset:'objects/stone-lantern.png',x:875,y:365,w:45,h:65},
    {asset:'objects/banner.png',x:560,y:570,w:70,h:72},{asset:'objects/bench.png',x:600,y:850,w:72,h:48},
    {asset:'objects/water-basin.png',x:940,y:390,w:85,h:60},{asset:'objects/bamboo.png',x:1490,y:600,w:55,h:80},
  ],
  decorationSlots: [
    {id:'northwest',x:95,y:220,pool:['nature/flower-pink.png','nature/flower-white.png','nature/hydrangea.png']},
    {id:'school-garden',x:300,y:600,pool:['objects/flower-box.png','nature/hydrangea.png']},
    {id:'south-field',x:680,y:1040,pool:['nature/flower-pink.png','nature/flower-white.png','nature/rock-small.png']},
    {id:'east-field',x:1290,y:700,pool:['nature/rock-large.png','objects/rock-group.png','nature/hydrangea.png']}
  ],
  collisionRects: [
    {x:621,y:160,w:288,h:150},{x:295,y:400,w:320,h:145},{x:970,y:430,w:240,h:150},
    {x:643,y:675,w:235,h:145},{x:1010,y:770,w:300,h:145},{x:880,y:0,w:175,h:650},{x:880,y:760,w:175,h:392}
  ]
};
