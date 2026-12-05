import fs from 'node:fs';
const port=Number(process.env.CHROME_DEBUG_PORT||9224);
const output='assets/world-map/runtime/home';
const jobs=[['omikuji-box.svg','omikuji.png',160],['torii-instagram.svg','torii-instagram.png',144],['torii-youtube.svg','torii-youtube.png',144],['torii-tiktok.svg','torii-tiktok.png',144]];
const target=await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(target.webSocketDebuggerUrl);let id=0;const waiting=new Map();
ws.onmessage=event=>{const message=JSON.parse(event.data);if(message.id&&waiting.has(message.id)){waiting.get(message.id)(message);waiting.delete(message.id)}};
await new Promise(resolve=>ws.onopen=resolve);
const call=(method,params={})=>new Promise(resolve=>{const current=++id;waiting.set(current,resolve);ws.send(JSON.stringify({id:current,method,params}))});
for(const [source,name,size] of jobs){
  await call('Emulation.setDeviceMetricsOverride',{width:size,height:size,deviceScaleFactor:1,mobile:false});
  await call('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
  const url=`http://127.0.0.1:4177/assets/${source}`;
  await call('Page.navigate',{url});await new Promise(resolve=>setTimeout(resolve,350));
  const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true});
  fs.writeFileSync(`${output}/${name}`,Buffer.from(shot.result.data,'base64'));
}
ws.close();
