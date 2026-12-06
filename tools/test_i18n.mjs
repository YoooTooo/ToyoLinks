const port=9226;
const target=await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'}).then(r=>r.json());
const socket=new WebSocket(target.webSocketDebuggerUrl);let id=0;const waiting=new Map();
socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&waiting.has(m.id)){waiting.get(m.id)(m);waiting.delete(m.id)}};
await new Promise(resolve=>socket.onopen=resolve);
const call=(method,params={})=>new Promise(resolve=>{const current=++id;waiting.set(current,resolve);socket.send(JSON.stringify({id:current,method,params}))});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(r.result.exceptionDetails.text);return r.result.result.value};
await call('Page.enable');await call('Runtime.enable');
const errors=[];socket.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text)});
await call('Page.navigate',{url:'http://127.0.0.1:4173/'});await sleep(2500);
const locales=['ja-hira','ja','en','es','zh-Hans','zh-Hant','ko','id'];const results=[];
for(const locale of locales){results.push(await evaluate(`(()=>{I18N.set('${locale}');return{locale:I18N.locale,lang:document.documentElement.lang,title:document.querySelector('#shrine-title')?.textContent,map:document.querySelector('[data-entity="dojo"] .facility-label b')?.textContent,options:document.querySelector('.language-picker select')?.options.length,stored:localStorage.getItem('kami-nihongo-language')}})()`))}
await call('Page.navigate',{url:'http://127.0.0.1:4173/world.html'});await sleep(2500);
const world=await evaluate(`(()=>({locale:I18N.locale,title:document.querySelector('#map-title')?.textContent,school:document.querySelector('[data-entity="school"] .facility-label b')?.textContent,selectors:document.querySelectorAll('.language-picker').length}))()`);
await call('Page.navigate',{url:'http://127.0.0.1:4173/games.html'});await sleep(800);
const games=await evaluate(`(()=>({locale:I18N.locale,title:document.querySelector('h1')?.textContent,selectors:document.querySelectorAll('.language-picker').length}))()`);
console.log(JSON.stringify({results,world,games,errors},null,2));socket.close();
