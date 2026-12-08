import fs from 'node:fs';

const port = Number(process.env.CHROME_DEBUG_PORT || 9229);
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
  const shot = await call('Page.captureScreenshot', {format: 'png', captureBeyondViewport: false, fromSurface: true});
  fs.writeFileSync(`docs/screenshots/${name}.png`, Buffer.from(shot.result.data, 'base64'));
};
async function navigate(width, height, mobile, debug = false) {
  await call('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile});
  await call('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
  await call('Page.navigate', {url: `http://127.0.0.1:4173/world.html${debug ? '?mapDebug=1' : ''}`});
  await sleep(1800);
  await evaluate(`window.mapReady`);
  await evaluate(`Promise.all([...document.images].map(image => image.complete ? true : new Promise(resolve => { image.addEventListener('load', resolve, {once:true}); image.addEventListener('error', resolve, {once:true}); })))`);
}

await call('Page.enable');
await call('Network.enable');
await navigate(1440, 1050, false);
await screenshot('world-v6-pc');
const facilities = await evaluate(`(async () => {
  const results = {};
  for (const facility of getActiveMapData().facilities) {
    await moveAmaterasuToMapPoint(getActiveMapData().spawn.x, getActiveMapData().spawn.y);
    await moveAmaterasuToFacility(facility.id);
    const actual = getCurrentMapPosition();
    const target = getActiveMapData().interactionPoints[facility.id];
    results[facility.id] = {...actual, target, distance: Math.round(Math.hypot(actual.x-target.x, actual.y-target.y))};
  }
  return results;
})()`);
const desktop = await evaluate(`(() => {
  const background = document.getElementById('world-background');
  return {
    background: {src: background?.src, width: background?.naturalWidth, height: background?.naturalHeight},
    failedImages: [...document.images].filter(image => image.src && !image.naturalWidth).map(image => image.src),
    labels: [...document.querySelectorAll('.facility-label')].map(label => ({text: label.innerText, rect: (() => { const r=label.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; })()}))
  };
})()`);
await navigate(1440, 1050, false, true);
await screenshot('world-v6-collision-debug');
await navigate(390, 844, true);
await screenshot('world-v6-mobile');
const mobile = await evaluate(`(() => ({position:getCurrentMapPosition(), transform:document.getElementById('map-world').style.transform, failedImages:[...document.images].filter(image=>image.src&&!image.naturalWidth).map(image=>image.src)}))()`);
const report = {measuredAt: new Date().toISOString(), desktop, facilities, mobile};
fs.writeFileSync('docs/performance/world-v6-browser-report.json', `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
socket.close();
