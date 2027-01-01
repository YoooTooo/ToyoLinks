(function(){
  const base='/assets/world-map/';
  function data(){const source=window.ACTIVE_MAP_DATA;if(source.mobile&&matchMedia('(max-width:768px)').matches)return{...source,...source.mobile};return source}
  window.getActiveMapData=data;
  function segmentDistance(point,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;if(!length)return Math.hypot(point.x-a[0],point.y-a[1]);const t=Math.max(0,Math.min(1,((point.x-a[0])*dx+(point.y-a[1])*dy)/length));return Math.hypot(point.x-(a[0]+t*dx),point.y-(a[1]+t*dy))}
  window.getMapZoneAt=function(point){const zones=data().zoneMap||[];return zones.find(zone=>zone.shape==='rect'?point.x>=zone.x&&point.x<=zone.x+zone.w&&point.y>=zone.y&&point.y<=zone.y+zone.h:zone.shape==='corridor'&&zone.points.some((current,index)=>index&&segmentDistance(point,zone.points[index-1],current)<=zone.width/2))||null};
  function jstKey(){const d=data();return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())+`-${d.id}-v${d.version}`}
  function hash(text){let h=2166136261;for(const c of String(text)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
  function path(asset){if(asset.startsWith('/'))return asset;return asset.startsWith('assets/')?'/'+asset:base+asset}
  function load(asset){return new Promise((resolve,reject)=>{const image=new Image();let retried=false;image.onload=()=>resolve(image);image.onerror=()=>{if(retried){reject(new Error(`Unable to load map asset: ${asset}`));return}retried=true;const url=new URL(path(asset),location.href);url.searchParams.set('v',String(data().version||1));image.src=url};image.src=path(asset)})}
  function seamlessPattern(ctx,image,size=72){const tile=document.createElement('canvas');tile.width=tile.height=size;const t=tile.getContext('2d');t.imageSmoothingEnabled=false;const sx=Math.round(image.width*.18),sy=Math.round(image.height*.18),sw=image.width-sx*2,sh=image.height-sy*2;t.drawImage(image,sx,sy,sw,sh,0,0,size,size);return ctx.createPattern(tile,'repeat')}
  function scaledPattern(ctx,image,scale=1){const pattern=ctx.createPattern(image,'repeat');if(pattern?.setTransform)pattern.setTransform(new DOMMatrix().scale(scale));return pattern}
  function trace(ctx,points){ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(point=>ctx.lineTo(...point))}
  function traceCollision(ctx,shape){ctx.beginPath();if(shape.type==='polygon'){ctx.moveTo(...shape.points[0]);shape.points.slice(1).forEach(point=>ctx.lineTo(...point));ctx.closePath()}else if(shape.type==='circle')ctx.arc(shape.x,shape.y,shape.radius,0,Math.PI*2);else ctx.rect(shape.x,shape.y,shape.w,shape.h)}
  function paintShape(ctx,ground,d,style){ctx.save();ctx.lineCap=ground.lineCap||'butt';ctx.lineJoin=ground.lineJoin||'round';ctx.fillStyle=style;ctx.strokeStyle=style;if(ground.shape==='fill')ctx.fillRect(0,0,d.width,d.height);else if(ground.shape==='rect')ctx.fillRect(ground.x,ground.y,ground.w,ground.h);else if(ground.shape==='roundRect'){ctx.beginPath();ctx.roundRect(ground.x,ground.y,ground.w,ground.h,ground.radius||0);ctx.fill()}else if(ground.shape==='polygon'){trace(ctx,ground.points);ctx.closePath();ctx.fill()}else if(ground.shape==='path'){trace(ctx,ground.points);ctx.lineWidth=ground.width;ctx.stroke()}ctx.restore()}
  async function drawExplorationTerrain(ctx,d,runtime){
    const [grass,gravel,stone,sand,water,ocean,asphalt,sidewalk]=await Promise.all([
      runtime.grass||'runtime/world-v4/terrain-grass.webp',runtime.gravel||'runtime/world-v4/terrain-gravel.webp',runtime.stone||'runtime/world-v4/terrain-stone.webp',
      runtime.sand||'runtime/world-v4/terrain-sand.webp',runtime.water||'runtime/world-v4/terrain-water.webp',runtime.ocean||'runtime/world-v4/terrain-ocean.webp',runtime.asphalt||'runtime/world-v4/terrain-asphalt.webp',runtime.sidewalk||'runtime/world-v4/terrain-sidewalk.webp'
    ].map(load));
    const styles={
      grass:scaledPattern(ctx,grass,.58),forest:scaledPattern(ctx,grass,.48),residential:scaledPattern(ctx,stone,.46),
      schoolyard:scaledPattern(ctx,gravel,.45),sand:scaledPattern(ctx,sand,.7),sea:scaledPattern(ctx,ocean,.72),
      suburb:scaledPattern(ctx,stone,.5),park:scaledPattern(ctx,grass,.52),urban:scaledPattern(ctx,sidewalk,.62),
      plaza:scaledPattern(ctx,stone,.42),river:scaledPattern(ctx,water,.68),stone:scaledPattern(ctx,stone,.42),gravel:scaledPattern(ctx,gravel,.48)
    };
    for(const ground of d.visualGround||[]){
      if(ground.category==='river'){
        ctx.save();ctx.lineCap=ground.lineCap||'butt';ctx.lineJoin='round';trace(ctx,ground.points);ctx.strokeStyle=styles[ground.bank||'stone'];ctx.lineWidth=ground.width+(ground.bankWidth||24);ctx.stroke();ctx.restore();
      }
      paintShape(ctx,ground,d,styles[ground.category]||styles.grass);
    }
    for(const field of d.sportsFields||[]){
      ctx.save();ctx.fillStyle=styles.schoolyard;ctx.fillRect(field.x,field.y,field.w,field.h);ctx.strokeStyle='#f7f3dc';ctx.lineWidth=4;ctx.strokeRect(field.x+8,field.y+8,field.w-16,field.h-16);ctx.beginPath();ctx.moveTo(field.x+field.w/2,field.y+8);ctx.lineTo(field.x+field.w/2,field.y+field.h-8);ctx.stroke();ctx.beginPath();ctx.arc(field.x+field.w/2,field.y+field.h/2,Math.min(field.w,field.h)*.14,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    const pavedRoads=(d.roads||[]).filter(road=>road.category==='urban'||road.category==='town');
    for(const road of pavedRoads){
      ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';trace(ctx,road.points);ctx.strokeStyle=road.category==='town'?styles.stone:scaledPattern(ctx,sidewalk,.55);ctx.lineWidth=road.width+28;ctx.stroke();ctx.restore();
    }
    for(const road of d.roads||[]){
      ctx.save();ctx.lineCap=road.category==='trail'?'round':'butt';ctx.lineJoin='round';trace(ctx,road.points);
      if(road.category==='urban'||road.category==='town'){
        ctx.strokeStyle=scaledPattern(ctx,asphalt,.55);ctx.lineWidth=road.width;ctx.stroke();
        if(road.category==='urban'){trace(ctx,road.points);ctx.strokeStyle='#f4d96a';ctx.lineWidth=3;ctx.setLineDash([22,20]);ctx.stroke()}
      }else{
        ctx.strokeStyle=road.category==='stone'?scaledPattern(ctx,stone,.42):road.category==='residential'?scaledPattern(ctx,sidewalk,.5):scaledPattern(ctx,gravel,.48);ctx.lineWidth=road.width;ctx.stroke();
      }
      ctx.restore();
    }
    for(const crossing of d.crosswalks||[]){
      ctx.save();ctx.translate(crossing.x,crossing.y);ctx.rotate((crossing.angle||0)*Math.PI/180);ctx.fillStyle='#f1f1ec';for(let i=-4;i<=4;i++)ctx.fillRect(i*10-3,-48,6,96);ctx.restore();
    }
  }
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
      for(const ground of d.visualGround||[]){
        const pattern=groundStyles[ground.category];if(!pattern)continue;
        ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
        ctx.fillStyle=pattern;ctx.strokeStyle=pattern;
        if(ground.shape==='fill')ctx.fillRect(0,0,d.width,d.height);
        else if(ground.shape==='rect')ctx.fillRect(ground.x,ground.y,ground.w,ground.h);
        else if(ground.shape==='roundRect'){
          ctx.beginPath();ctx.roundRect(ground.x,ground.y,ground.w,ground.h,ground.radius||0);ctx.fill();
        }else if(ground.shape==='polygon'){
          trace(ctx,ground.points);ctx.closePath();ctx.fill();
        }else if(ground.shape==='path'){
          trace(ctx,ground.points);ctx.lineWidth=ground.width;ctx.stroke();
        }
        ctx.restore();
      }
    }else if(d.theme==='exploration-v4'){
      await drawExplorationTerrain(ctx,d,runtime);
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
  async function drawCompletedBackground(){
    const d=data(),background=document.getElementById('world-background'),foreground=document.getElementById('world-foreground'),canvas=document.getElementById('terrain-canvas');if(!background)return;
    const waitImage=(img,asset)=>new Promise(resolve=>{
      img.hidden=false;
      let retried=false;
      const done=()=>{img.removeEventListener('load',done);img.removeEventListener('error',onError);resolve()};
      const onError=()=>{if(retried){done();return}retried=true;const url=new URL(path(asset),location.href);url.searchParams.set('v',String(d.version||1));img.src=url};
      img.addEventListener('load',done);img.addEventListener('error',onError);
      img.src=path(asset);
      if(img.complete&&img.naturalWidth)done();
    });
    const pending=[waitImage(background,d.backgroundAsset)];
    if(foreground){
      if(d.foregroundAsset)pending.push(waitImage(foreground,d.foregroundAsset));
      else foreground.hidden=true;
    }
    await Promise.all(pending);
    const debug=new URLSearchParams(location.search).get('mapDebug')==='1';canvas.hidden=!debug;document.getElementById('world-map')?.classList.toggle('map-debug',debug);if(!debug)return;
    const ctx=canvas.getContext('2d');ctx.clearRect(0,0,d.width,d.height);ctx.save();ctx.fillStyle='#e93b3b55';ctx.strokeStyle='#9d0000cc';ctx.lineWidth=3;for(const shape of d.walkableMap?.blocked||[]){traceCollision(ctx,shape);ctx.fill();ctx.stroke()}ctx.fillStyle='#33df7055';ctx.strokeStyle='#087d35cc';for(const shape of d.walkableMap?.passages||[]){traceCollision(ctx,shape);ctx.fill();ctx.stroke()}ctx.strokeStyle='#276cffdd';ctx.fillStyle='#276cff28';for(const facility of d.facilities||[]){ctx.beginPath();ctx.rect(facility.x-facility.w/2,facility.y-facility.h/2,facility.w,facility.h);ctx.fill();ctx.stroke()}ctx.strokeStyle='#00d4ffcc';ctx.lineWidth=2;for(const cutout of d.cutouts||[]){ctx.strokeRect(cutout.x,cutout.y,cutout.w,cutout.h);const sy=cutout.sortY??(cutout.y+cutout.h);ctx.beginPath();ctx.moveTo(cutout.x,sy);ctx.lineTo(cutout.x+cutout.w,sy);ctx.stroke()}ctx.fillStyle='#fff';ctx.strokeStyle='#17281d';ctx.beginPath();ctx.arc(d.spawn.x,d.spawn.y,9,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
  }
  function addEntity(entry){
    const d=data(),position=matchMedia('(max-width:768px)').matches?(entry.mobile||entry):entry,layer=document.getElementById('map-object-layer'),isCutout=entry.kind==='cutout',interactive=['action','exit','facility','discovery'].includes(entry.kind),area=!isCutout&&Boolean(position.h),el=document.createElement(interactive?'button':'div');el.className=`map-object ${entry.kind||'scenery'}${entry.priority?' priority-action':''}${entry.hidden?' is-hidden revealable':''}${area?' background-hotspot':''}`;el.style.cssText=`left:${position.x/d.width*100}%;top:${position.y/d.height*100}%;width:${position.w/d.width*100}%${area||isCutout?`;height:${position.h/d.height*100}%`:''}`;el.style.zIndex=String(isCutout?100+Math.round(entry.sortY??(position.y+position.h)):(entry.kind==='discovery'?5000:area?3000:100)+Math.round(position.y));
    if(isCutout&&entry.id)el.dataset.cutout=entry.id;
    const translated=window.I18N?.entity?.(entry,d.id)||{label:entry.label||'',sub:entry.ja||entry.en||''};
    if(interactive){el.type='button';el.dataset.entity=entry.id;el.setAttribute('aria-label',entry.ariaLabel||`${translated.label} ${translated.sub}`.trim());if(entry.hidden)el.setAttribute('aria-hidden','true')}
    if(entry.asset){const img=document.createElement('img');img.src=path(entry.asset);img.alt=interactive?entry.label||'':'';img.draggable=false;img.decoding='async';img.addEventListener('error',()=>{if(img.dataset.retried)return;img.dataset.retried='true';const url=new URL(img.src,location.href);url.searchParams.set('v',String(d.version||1));img.src=url},{once:false});el.appendChild(img)}
    if(entry.kind==='placeholder'){const token=document.createElement('span');token.className='placeholder-token';token.textContent=entry.symbol||'仮';el.appendChild(token)}
    if(entry.label&&(interactive||entry.kind==='placeholder')){const label=document.createElement('span');label.className='facility-label';label.innerHTML=`<b>${translated.label}</b><small>${translated.sub}</small>`;if(area&&entry.labelPoint){label.style.left=`${(entry.labelPoint.x-(position.x-position.w/2))/position.w*100}%`;label.style.top=`${(entry.labelPoint.y-(position.y-position.h/2))/position.h*100}%`;label.style.bottom='auto'}el.appendChild(label)}
    if(interactive&&(entry.destinationKey||entry.status==='soon'))el.addEventListener('click',()=>{if(entry.kind==='facility')window.moveAmaterasuToFacility?.(entry.id);window.activateMapDestination(entry.destinationKey||'comingSoon','map',{facility_id:entry.id,facility_name:entry.label,facility_name_en:entry.en})});
    if(entry.kind==='discovery'){if(window.isWorldItemCollected?.(entry.id))el.hidden=true;el.addEventListener('click',()=>window.collectWorldItem?.(entry,el))}
    layer.appendChild(el);return el;
  }
  window.addEventListener('languagechange',()=>{const d=data();document.querySelectorAll('#map-object-layer [data-entity]').forEach(el=>{const entry=(d.entities||d.facilities||[]).find(item=>item.id===el.dataset.entity);if(!entry)return;const translated=window.I18N?.entity?.(entry,d.id);if(!translated)return;const label=el.querySelector('.facility-label');if(label){label.querySelector('b').textContent=translated.label;label.querySelector('small').textContent=translated.sub}el.setAttribute('aria-label',`${translated.label} ${translated.sub}`.trim())})});
  function populate(){const d=data();if(d.entities)d.entities.forEach(addEntity);else{(d.scenery||[]).forEach(e=>addEntity({...e,kind:'scenery'}));(d.cutouts||[]).forEach(e=>addEntity({...e,kind:'cutout'}));(d.sceneryGroups||[]).forEach(group=>(group.points||[]).forEach((point,index)=>addEntity({kind:'scenery',asset:group.asset,x:point[0],y:point[1],w:point[2]||group.w,id:`${group.id||'group'}-${index}`})));(d.items||[]).forEach(e=>addEntity({...e,kind:'discovery',ariaLabel:`${e.kanji} ${e.kana} item`}));(d.facilities||[]).forEach(e=>addEntity({...e,kind:'facility'}));const key=jstKey();(d.decorationSlots||[]).forEach(slot=>addEntity({kind:'scenery',asset:slot.pool[hash(key+slot.id)%slot.pool.length],x:slot.x,y:slot.y,w:58}))}}
  function configureMapSize(){const d=data(),map=document.getElementById('map-world'),viewport=document.getElementById('world-map'),mobile=matchMedia('(max-width:768px)').matches&&d.camera?.mobile;if(!map||!viewport)return;if(mobile){const scale=d.camera.mobileScale||.68;map.style.width=`${d.width*scale}px`;map.style.height=`${d.height*scale}px`;map.style.inset='auto';viewport.style.aspectRatio='auto'}else{map.style.width='100%';map.style.height='100%';map.style.inset='0';map.style.transform='translate3d(0,0,0)';viewport.style.aspectRatio=`${d.width}/${d.height}`}map.style.aspectRatio=`${d.width}/${d.height}`}
  window.setupWorldCamera=function(){
    const d=data(),map=document.getElementById('map-world'),viewport=document.getElementById('world-map');if(!map||!viewport||!d.camera?.mobile)return;
    let frame=0,offset={x:0,y:0},drag=null,manual=false,suppressClickUntil=0;
    const isMobile=()=>matchMedia('(max-width:768px)').matches;
    function applyOffset(x,y){const minX=Math.min(0,viewport.clientWidth-map.offsetWidth),minY=Math.min(0,viewport.clientHeight-map.offsetHeight);offset={x:Math.max(minX,Math.min(0,x)),y:Math.max(minY,Math.min(0,y))};map.style.transform=`translate3d(${Math.round(offset.x)}px,${Math.round(offset.y)}px,0)`}
    function update(point=window.getCurrentMapPosition?.()||d.spawn){
      if(!isMobile()){offset={x:0,y:0};map.style.transform='translate3d(0,0,0)';return}
      cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const scale=map.offsetWidth/d.width;applyOffset(viewport.clientWidth/2-point.x*scale,viewport.clientHeight*.56-point.y*scale)});
    }
    viewport.addEventListener('pointerdown',event=>{if(!isMobile()||event.pointerType==='mouse'&&event.button!==0)return;drag={id:event.pointerId,x:event.clientX,y:event.clientY,startX:offset.x,startY:offset.y,moved:false};viewport.setPointerCapture?.(event.pointerId)});
    viewport.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<8)return;drag.moved=true;manual=true;viewport.classList.add('is-camera-dragging');event.preventDefault();applyOffset(drag.startX+dx,drag.startY+dy)});
    function endDrag(event){if(!drag||drag.id!==event.pointerId)return;if(drag.moved)suppressClickUntil=performance.now()+450;viewport.releasePointerCapture?.(event.pointerId);drag=null;viewport.classList.remove('is-camera-dragging')}
    viewport.addEventListener('pointerup',endDrag);viewport.addEventListener('pointercancel',endDrag);
    viewport.addEventListener('click',event=>{if(performance.now()<suppressClickUntil){event.preventDefault();event.stopImmediatePropagation()}},true);
    window.addEventListener('amaterasu-position',event=>{if(event.detail.moving)manual=false;if(!manual)update(event.detail.position)});
    window.addEventListener('resize',()=>{configureMapSize();manual=false;update()});
    update();
  };
  window.initWorldMap=async function(){const d=data(),canvas=document.getElementById('terrain-canvas'),map=document.getElementById('map-world');canvas.width=d.width;canvas.height=d.height;configureMapSize();const character=document.getElementById('amaterasu-char');if(character){character.style.setProperty('--character-sprite',`url('${path(d.characterAsset||'characters/amaterasu-strip.png')}')`);if(d.characterDirectionalAsset)character.style.setProperty('--character-directional-sprite',`url('${path(d.characterDirectionalAsset)}')`);character.style.setProperty('--character-frames',String(d.characterFrames||14))}populate();try{if(d.backgroundAsset)await drawCompletedBackground();else await drawTerrain()}catch(error){console.error('Map background failed to load',error)}};
})();
