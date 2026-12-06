import fs from 'node:fs';

const port = Number(process.env.CHROME_DEBUG_PORT || 9225);
const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {method: 'PUT'}).then(response => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
let id = 0;
const waiting = new Map();
socket.onmessage = event => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) {
    waiting.get(message.id)(message);
    waiting.delete(message.id);
  }
};
await new Promise(resolve => socket.onopen = resolve);
const call = (method, params = {}) => new Promise(resolve => {
  const current = ++id;
  waiting.set(current, resolve);
  socket.send(JSON.stringify({id: current, method, params}));
});
const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const evaluate = async expression => {
  const response = await call('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
  if (response.result.exceptionDetails) throw new Error(response.result.exceptionDetails.text);
  return response.result.result.value;
};
const screenshot = async name => {
  const result = await call('Page.captureScreenshot', {format: 'png', captureBeyondViewport: false, fromSurface: true});
  fs.writeFileSync(`docs/screenshots/${name}.png`, Buffer.from(result.result.data, 'base64'));
};
const screenshotClip = async (name, clip) => {
  const result = await call('Page.captureScreenshot', {format:'png',captureBeyondViewport:false,fromSurface:true,clip:{...clip,scale:1}});
  fs.writeFileSync(`docs/screenshots/${name}.png`, Buffer.from(result.result.data,'base64'));
};
async function navigate(width, height, mobile, setPet = false) {
  await call('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile});
  await call('Page.navigate', {url:'about:blank'});
  await sleep(250);
  await call('Network.clearBrowserCache');
  await call('Page.navigate', {url: 'http://127.0.0.1:4177/world.html'});
  await sleep(3500);
  if (setPet) {
    await evaluate(`(() => { const date = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()); localStorage.setItem('kami-nihongo-daily-pet', JSON.stringify({version:1,date,petId:'fox'})); localStorage.removeItem('kami-nihongo-world-items-v1'); })()`);
    await call('Network.clearBrowserCache');
    await call('Page.navigate', {url: 'http://127.0.0.1:4177/world.html'});
    await sleep(3500);
  }
  for (let attempt=0; attempt<24; attempt++) {
    if (await evaluate(`typeof window.getCurrentMapPosition==='function'`)) break;
    await sleep(250);
  }
  await evaluate(`Promise.all([window.mapReady, ...[...document.images].map(image => image.complete ? true : new Promise(resolve => { image.addEventListener('load',resolve,{once:true}); image.addEventListener('error',resolve,{once:true}); }))])`);
  await evaluate(`Promise.all([...document.images].filter(image => !image.naturalWidth&&image.src).map(image => new Promise(resolve => { image.addEventListener('load',resolve,{once:true}); image.addEventListener('error',resolve,{once:true}); const url=new URL(image.src); url.searchParams.set('retry','1'); image.src=url; })))`);
}

await call('Network.enable');
await call('Page.enable');
await navigate(1440, 1050, false, true);
await screenshot('world-v4-pc-full');
const mapRect = await evaluate(`(() => { const rect=document.getElementById('world-map').getBoundingClientRect(); return {x:rect.x,y:rect.y,width:rect.width,height:rect.height}; })()`);
const mapSize = await evaluate(`(() => { const data=getActiveMapData(); return {width:data.width,height:data.height}; })()`);
const regionClip = (x,y,w,h) => ({x:mapRect.x+x/mapSize.width*mapRect.width,y:mapRect.y+y/mapSize.height*mapRect.height,width:w/mapSize.width*mapRect.width,height:h/mapSize.height*mapRect.height});
await screenshotClip('world-v4-district-school',regionClip(0,0,500,550));
await screenshotClip('world-v4-district-nature',regionClip(400,0,700,550));
await screenshotClip('world-v4-district-coast',regionClip(1050,0,398,560));
await screenshotClip('world-v4-district-shopping',regionClip(0,500,750,586));
await screenshotClip('world-v4-district-city',regionClip(720,500,728,586));
const desktop = await evaluate(`(() => {
  const navigation = performance.getEntriesByType('navigation')[0];
  const resources = performance.getEntriesByType('resource').map(entry => ({name:entry.name,initiatorType:entry.initiatorType,transferSize:entry.transferSize,encodedBodySize:entry.encodedBodySize}));
  const map = document.getElementById('map-world');
  const character = document.getElementById('amaterasu-char');
  const background=document.getElementById('world-background');
  return {viewport:{width:innerWidth,height:innerHeight},map:{width:map.offsetWidth,height:map.offsetHeight,transform:map.style.transform},background:{src:background?.src,naturalWidth:background?.naturalWidth,naturalHeight:background?.naturalHeight},spawn:getCurrentMapPosition(),pet:Boolean(document.getElementById('pet-companion')),failedImages:[...document.images].filter(image=>!image.naturalWidth).map(image=>image.src),character:{facing:character.dataset.facing,sprite:getComputedStyle(character).backgroundImage},document:{transferSize:navigation.transferSize,encodedBodySize:navigation.encodedBodySize},resources};
})()`);
await evaluate(`document.querySelector('[data-entity="school"]').click()`);
await sleep(150);
const comingSoon = await evaluate(`(() => { const notice=document.getElementById('map-vocabulary-notice'); return {visible:notice?.classList.contains('is-visible'),text:notice?.textContent}; })()`);
const itemCollection = await evaluate(`(() => { const item=document.querySelector('[data-entity="sakura"]'); const before=!item.hidden; item.click(); const modal=document.querySelector('.world-item-result'); const result={before,modal:modal?.classList.contains('is-open'),kanji:modal?.querySelector('h2')?.textContent,stored:localStorage.getItem('kami-nihongo-world-items-v1')}; modal?.querySelector('.world-item-close')?.click(); return result; })()`);

await call('Page.navigate',{url:'http://127.0.0.1:4177/world.html?mapDebug=1'});
await sleep(2500);
await evaluate(`window.mapReady`);
await screenshot('world-v5-collision-debug');

await navigate(390, 844, true, true);
await screenshot('world-v4-mobile-initial');
const mobileInitial = await evaluate(`(() => { const map=document.getElementById('map-world'); return {viewport:{width:innerWidth,height:innerHeight},map:{width:map.offsetWidth,height:map.offsetHeight,transform:map.style.transform},position:getCurrentMapPosition(),pet:Boolean(document.getElementById('pet-companion')),shrineVisible:Boolean(document.querySelector('[data-entity="shrine"]')?.getBoundingClientRect().bottom>90)}; })()`);
await evaluate(`moveAmaterasuToMapPoint(730,385)`);
await sleep(500);
const directionUp = await evaluate(`document.getElementById('amaterasu-char').dataset.facing`);
await evaluate(`moveAmaterasuToMapPoint(785,385)`);
await sleep(500);
const directionRight = await evaluate(`document.getElementById('amaterasu-char').dataset.facing`);
await evaluate(`moveAmaterasuToMapPoint(730,425)`);
await sleep(500);
await evaluate(`moveAmaterasuToMapPoint(730,620)`);
await sleep(2200);
const bridgePosition = await evaluate(`getCurrentMapPosition()`);
await evaluate(`moveAmaterasuToMapPoint(450,620)`);
await sleep(1500);
await evaluate(`moveAmaterasuToMapPoint(450,440)`);
await sleep(1500);
const blockedAtRiver = await evaluate(`getCurrentMapPosition()`);
await evaluate(`moveAmaterasuToMapPoint(730,620)`);
await sleep(1500);
await evaluate(`moveAmaterasuToMapPoint(830,870)`);
await sleep(2200);
await evaluate(`moveAmaterasuToMapPoint(1080,880)`);
await sleep(1400);
await screenshot('world-v4-mobile-city');
const mobileCity = await evaluate(`(() => ({position:getCurrentMapPosition(),camera:document.getElementById('map-world').style.transform,petRect:(() => { const rect=document.getElementById('pet-companion')?.getBoundingClientRect(); return rect&&{x:rect.x,y:rect.y,width:rect.width,height:rect.height}; })(),characterRect:(() => { const rect=document.getElementById('amaterasu-char').getBoundingClientRect(); return {x:rect.x,y:rect.y,width:rect.width,height:rect.height}; })()}))()`);

const report = {measuredAt:new Date().toISOString(),desktop,comingSoon,itemCollection,mobileInitial,directionChecks:{up:directionUp,right:directionRight},bridgePosition,blockedAtRiver,mobileCity};
fs.writeFileSync('docs/performance/world-v4-browser-report.json', JSON.stringify(report, null, 2));
socket.close();
