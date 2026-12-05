(function(){
  const base='assets/world-map/';
  function data(){const source=window.ACTIVE_MAP_DATA;if(source.mobile&&matchMedia('(max-width:768px)').matches)return{...source,...source.mobile};return source}
  window.getActiveMapData=data;
  function segmentDistance(point,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;if(!length)return Math.hypot(point.x-a[0],point.y-a[1]);const t=Math.max(0,Math.min(1,((point.x-a[0])*dx+(point.y-a[1])*dy)/length));return Math.hypot(point.x-(a[0]+t*dx),point.y-(a[1]+t*dy))}
  window.getMapZoneAt=function(point){const zones=data().zoneMap||[];return zones.find(zone=>zone.shape==='rect'?point.x>=zone.x&&point.x<=zone.x+zone.w&&point.y>=zone.y&&point.y<=zone.y+zone.h:zone.shape==='corridor'&&zone.points.some((current,index)=>index&&segmentDistance(point,zone.points[index-1],current)<=zone.width/2))||null};
  function jstKey(){const d=data();return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())+`-${d.id}-v${d.version}`}
  function hash(text){let h=2166136261;for(const c of String(text)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
  function path(asset){return asset.startsWith('assets/')?asset:base+asset}
  function load(asset){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=path(asset)})}
  function seamlessPattern(ctx,image,size=72){const tile=document.createElement('canvas');tile.width=tile.height=size;const t=tile.getContext('2d');t.imageSmoothingEnabled=false;const sx=Math.round(image.width*.18),sy=Math.round(image.height*.18),sw=image.width-sx*2,sh=image.height-sy*2;t.drawImage(image,sx,sy,sw,sh,0,0,size,size);return ctx.createPattern(tile,'repeat')}
  function scaledPattern(ctx,image,scale=1){const pattern=ctx.createPattern(image,'repeat');if(pattern?.setTransform)pattern.setTransform(new DOMMatrix().scale(scale));return pattern}
  async function drawTerrain(){
    const d=data(),canvas=document.getElementById('terrain-canvas'),ctx=canvas.getContext('2d');canvas.width=d.width;canvas.height=d.height;ctx.imageSmoothingEnabled=false;
    const runtime=d.runtimeTerrain||{};
    if(d.theme==='shrine-home'){
      const [groundGrass,groundGravel,groundStone]=await Promise.all([
        runtime.groundGrass||runtime.grass||'terrain/grass-plain.png',
        runtime.groundGravel||runtime.path||'terrain/path-vertical.png',
        runtime.groundStone||runtime.stone||'terrain/stone-horizontal.png'
      ].map(load));
      const groundStyles={
        grass:scaledPattern(ctx,groundGrass,.7),
        shrine_precinct:scaledPattern(ctx,groundGravel,.55),
        main_path:scaledPattern(ctx,groundStone,.34),
        branch_path:scaledPattern(ctx,groundGravel,.55),
        world_exit_path:scaledPattern(ctx,groundStone,.34)
      };
      function trace(points){ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(point=>ctx.lineTo(...point))}
      for(const ground of d.visualGround||[]){
        const pattern=groundStyles[ground.category];if(!pattern)continue;
        ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
        ctx.fillStyle=pattern;ctx.strokeStyle=pattern;
        if(ground.shape==='fill')ctx.fillRect(0,0,d.width,d.height);
        else if(ground.shape==='rect')ctx.fillRect(ground.x,ground.y,ground.w,ground.h);
        else if(ground.shape==='roundRect'){
          ctx.beginPath();ctx.roundRect(ground.x,ground.y,ground.w,ground.h,ground.radius||0);ctx.fill();
        }else if(ground.shape==='polygon'){
          trace(ground.points);ctx.closePath();ctx.fill();
        }else if(ground.shape==='path'){
          trace(ground.points);ctx.lineWidth=ground.width;ctx.stroke();
        }
        ctx.restore();
      }
    }else{
      const [grass,pathV,water]=await Promise.all([
        runtime.grass||'terrain/grass-plain.png',
        runtime.path||'terrain/path-vertical.png',
        runtime.water||'terrain/water-plain.png'
      ].map(load));
      ctx.fillStyle=seamlessPattern(ctx,grass,64);ctx.fillRect(0,0,d.width,d.height);
      const river=new Path2D();river.moveTo(890,0);river.bezierCurveTo(850,250,970,400,900,610);river.bezierCurveTo(850,800,980,940,940,d.height);river.lineTo(1080,d.height);river.bezierCurveTo(1120,920,995,800,1050,610);river.bezierCurveTo(1120,380,1010,230,1055,0);river.closePath();ctx.fillStyle=ctx.createPattern(water,'repeat');ctx.fill(river);ctx.strokeStyle='#d7e59b';ctx.lineWidth=13;ctx.stroke(river);ctx.strokeStyle='#557d35';ctx.lineWidth=5;ctx.stroke(river);
      function road(points,width=60){ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=ctx.createPattern(pathV,'repeat');ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.stroke();ctx.restore()}road([[765,350],[760,620],[900,720]],64);road([[295,610],[520,610],[760,620]],58);road([[1090,640],[990,715]],58);road([[760,620],[760,930]],58);road([[760,930],[1160,970]],58);
    }
  }
  function addEntity(entry){
    const d=data(),position=matchMedia('(max-width:768px)').matches?(entry.mobile||entry):entry,layer=document.getElementById('map-object-layer'),interactive=['action','exit','facility','discovery'].includes(entry.kind),el=document.createElement(interactive?'button':'div');el.className=`map-object ${entry.kind||'scenery'}${entry.priority?' priority-action':''}${entry.hidden?' is-hidden revealable':''}`;el.style.cssText=`left:${position.x/d.width*100}%;top:${position.y/d.height*100}%;width:${position.w/d.width*100}%`;el.style.zIndex=String(100+Math.round(position.y));
    if(interactive){el.type='button';el.dataset.entity=entry.id;el.setAttribute('aria-label',entry.ariaLabel||`${entry.label||''} ${entry.en||''}`.trim());if(entry.hidden)el.setAttribute('aria-hidden','true')}
    if(entry.asset){const img=document.createElement('img');img.src=path(entry.asset);img.alt=interactive?entry.label||'':'';img.draggable=false;el.appendChild(img)}
    if(entry.kind==='placeholder'){const token=document.createElement('span');token.className='placeholder-token';token.textContent=entry.symbol||'仮';el.appendChild(token)}
    if(entry.label&&(interactive||entry.kind==='placeholder')){const label=document.createElement('span');label.className='facility-label';label.innerHTML=`<b>${entry.label}</b><small>${entry.ja||entry.en||''}</small>`;el.appendChild(label)}
    if(interactive&&entry.destinationKey)el.addEventListener('click',()=>window.activateMapDestination(entry.destinationKey,'map'));
    layer.appendChild(el);return el;
  }
  function populate(){const d=data();if(d.entities)d.entities.forEach(addEntity);else{(d.scenery||[]).forEach(e=>addEntity({...e,kind:'scenery'}));(d.facilities||[]).forEach(e=>addEntity({...e,kind:'facility'}));const key=jstKey();(d.decorationSlots||[]).forEach(slot=>addEntity({kind:'scenery',asset:slot.pool[hash(key+slot.id)%slot.pool.length],x:slot.x,y:slot.y,w:58}))}}
  window.initWorldMap=async function(){const d=data(),canvas=document.getElementById('terrain-canvas'),map=document.getElementById('map-world'),viewport=document.getElementById('world-map');canvas.width=d.width;canvas.height=d.height;if(map)map.style.aspectRatio=`${d.width}/${d.height}`;if(viewport)viewport.style.aspectRatio=`${d.width}/${d.height}`;const character=document.getElementById('amaterasu-char');if(character){character.style.setProperty('--character-sprite',`url('${path(d.characterAsset||'characters/amaterasu-strip.png')}')`);if(d.characterDirectionalAsset)character.style.setProperty('--character-directional-sprite',`url('${path(d.characterDirectionalAsset)}')`);character.style.setProperty('--character-frames',String(d.characterFrames||14))}populate();try{await drawTerrain()}catch(error){console.error('Map terrain failed to load',error)}};
})();
