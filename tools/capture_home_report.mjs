import fs from 'node:fs';

const port = Number(process.env.CHROME_DEBUG_PORT || 9224);
const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {method: 'PUT'}).then(r => r.json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
let id = 0;
const waiting = new Map();
ws.onmessage = event => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) {
    waiting.get(message.id)(message);
    waiting.delete(message.id);
  }
};
await new Promise(resolve => ws.onopen = resolve);
const call = (method, params = {}) => new Promise(resolve => {
  const current = ++id;
  waiting.set(current, resolve);
  ws.send(JSON.stringify({id: current, method, params}));
});

async function capture(name, width, height, mobile) {
  await call('Network.clearBrowserCache');
  await call('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile});
  await call('Page.navigate', {url: 'http://127.0.0.1:4177/'});
  await new Promise(resolve => setTimeout(resolve, 5000));
  await call('Runtime.evaluate', {awaitPromise: true, expression: `Promise.all(
    [...document.images].map(image => image.complete ? true : new Promise(resolve => {
      image.addEventListener('load', resolve, {once:true});
      image.addEventListener('error', resolve, {once:true});
    }))
  )`});
  const shot = await call('Page.captureScreenshot', {format: 'png', captureBeyondViewport: false, fromSurface: true});
  fs.writeFileSync(`docs/screenshots/shrine-home-${name}.png`, Buffer.from(shot.result.data, 'base64'));
  const result = await call('Runtime.evaluate', {returnByValue: true, expression: `(() => {
    const navigation = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource').map(entry => ({
      name: entry.name,
      initiatorType: entry.initiatorType,
      transferSize: entry.transferSize,
      encodedBodySize: entry.encodedBodySize
    }));
    return {
      viewport: {width: innerWidth, height: innerHeight},
      document: {transferSize: navigation.transferSize, encodedBodySize: navigation.encodedBodySize},
      resources
    };
  })()`});
  return result.result.result.value;
}

const report = {
  measuredAt: new Date().toISOString(),
  desktop: await capture('pc', 1440, 1050, false),
  mobile: await capture('mobile', 390, 844, true)
};
fs.writeFileSync('docs/performance/shrine-home-browser-report.json', JSON.stringify(report, null, 2));
ws.close();
