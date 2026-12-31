// Click/tap movement in logical world coordinates; the existing Amaterasu artwork is retained.
window.setupAmaterasuMovement=function(){
  const map=document.getElementById('map-world'),viewport=document.getElementById('world-map'),data=window.getActiveMapData?window.getActiveMapData():window.ACTIVE_MAP_DATA;
  if(!map||!window.amaterasu)return;
  let position={x:data.spawn.x,y:data.spawn.y},animation=0,pointerStart=null,facing='down',moveCompletion=null,navigationToken=0;
  function setFacing(dx,dy){if(Math.abs(dx)>Math.abs(dy))facing=dx<0?'left':'right';else if(Math.abs(dy)>0)facing=dy<0?'up':'down';amaterasu.dataset.facing=facing}
  function render(){amaterasu.style.left=`${position.x/data.width*100}%`;amaterasu.style.top=`${position.y/data.height*100}%`;amaterasu.style.zIndex=String(100+Math.round(position.y));window.dispatchEvent(new CustomEvent('amaterasu-position',{detail:{position:{...position},moving:amaterasu.classList.contains('is-moving'),facing}}))}
  const walkable=data.walkableMap||{bounds:{x:36,y:70,w:data.width-72,h:data.height-94},blocked:data.collisionRects||[]};
  function inRect(point,r){return point.x>r.x&&point.x<r.x+r.w&&point.y>r.y&&point.y<r.y+r.h}
  function inPolygon(point,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j],crosses=(a[1]>point.y)!==(b[1]>point.y)&&point.x<(b[0]-a[0])*(point.y-a[1])/(b[1]-a[1])+a[0];if(crosses)inside=!inside}return inside}
  function contains(point,shape){if(shape.type==='polygon')return inPolygon(point,shape.points||[]);if(shape.type==='circle')return Math.hypot(point.x-shape.x,point.y-shape.y)<shape.radius;return inRect(point,shape)}
  function blocked(point){if((walkable.passages||[]).some(shape=>contains(point,shape)))return false;return(walkable.blocked||[]).some(shape=>contains(point,shape))}
  function clampBounds(target){const bounds=walkable.bounds||{x:36,y:70,w:data.width-72,h:data.height-94};return{x:Math.max(bounds.x,Math.min(bounds.x+bounds.w,target.x)),y:Math.max(bounds.y,Math.min(bounds.y+bounds.h,target.y))}}
  function reachable(target){const distance=Math.hypot(target.x-position.x,target.y-position.y),steps=Math.max(1,Math.ceil(distance/6));let last={...position};for(let i=1;i<=steps;i++){const point={x:position.x+(target.x-position.x)*i/steps,y:position.y+(target.y-position.y)*i/steps};if(blocked(point))break;last=point}return last}
  function clearLine(a,b){const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2));for(let i=1;i<=steps;i++)if(blocked({x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps}))return false;return true}
  function findPath(rawDestination){
    const destination=clampBounds(rawDestination);
    if(!blocked(destination)&&clearLine(position,destination))return[destination];
    const bounds=walkable.bounds||{x:36,y:70,w:data.width-72,h:data.height-94},step=24,cols=Math.floor(bounds.w/step)+1,rows=Math.floor(bounds.h/step)+1;
    const pointOf=(x,y)=>({x:bounds.x+x*step,y:bounds.y+y*step}),key=(x,y)=>`${x},${y}`,cellOf=p=>({x:Math.max(0,Math.min(cols-1,Math.round((p.x-bounds.x)/step))),y:Math.max(0,Math.min(rows-1,Math.round((p.y-bounds.y)/step)))});
    const nearestCell=(origin,requireClear)=>{
      const base=cellOf(origin),basePt=pointOf(base.x,base.y);
      if(!blocked(basePt)&&(!requireClear||clearLine(origin,basePt)))return base;
      let fallback=null;
      for(let radius=1;radius<12;radius++){
        let best=null,bestDist=Infinity;
        for(let y=Math.max(0,base.y-radius);y<=Math.min(rows-1,base.y+radius);y++){
          for(let x=Math.max(0,base.x-radius);x<=Math.min(cols-1,base.x+radius);x++){
            if(Math.max(Math.abs(x-base.x),Math.abs(y-base.y))!==radius)continue;
            const pt=pointOf(x,y);if(blocked(pt))continue;
            const dist=Math.hypot(pt.x-origin.x,pt.y-origin.y);
            if(requireClear){
              if(clearLine(origin,pt)&&dist<bestDist){best={x,y};bestDist=dist}
              else if(!fallback)fallback={x,y};
            }else if(dist<bestDist){best={x,y};bestDist=dist}
          }
        }
        if(best)return best;
      }
      return fallback;
    };
    const start=nearestCell(position,true),goal=nearestCell(destination,false);
    if(!start||!goal)return blocked(destination)?[reachable(destination)]:[destination];
    const open=[{...start,g:0,f:Math.hypot(goal.x-start.x,goal.y-start.y)}],came=new Map(),cost=new Map([[key(start.x,start.y),0]]),closed=new Set(),directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];let reached=null;
    while(open.length){open.sort((a,b)=>a.f-b.f);const current=open.shift(),currentKey=key(current.x,current.y);if(closed.has(currentKey))continue;closed.add(currentKey);if(current.x===goal.x&&current.y===goal.y){reached=current;break}const currentPoint=pointOf(current.x,current.y);for(const [dx,dy]of directions){const x=current.x+dx,y=current.y+dy;if(x<0||y<0||x>=cols||y>=rows)continue;const point=pointOf(x,y);if(blocked(point))continue;if(dx&&dy&&(blocked(pointOf(current.x+dx,current.y))||blocked(pointOf(current.x,current.y+dy))))continue;if(!clearLine(currentPoint,point))continue;const nextCost=current.g+(dx&&dy?1.414:1),nextKey=key(x,y);if(nextCost>=(cost.get(nextKey)??Infinity))continue;cost.set(nextKey,nextCost);came.set(nextKey,currentKey);open.push({x,y,g:nextCost,f:nextCost+Math.hypot(goal.x-x,goal.y-y)})}}
    if(!reached)return blocked(destination)?[reachable(destination)]:[destination];
    const cells=[];let cursor=key(reached.x,reached.y);while(cursor){const [x,y]=cursor.split(',').map(Number);cells.push(pointOf(x,y));cursor=came.get(cursor)}cells.reverse();
    const raw=[{...position},...cells];if(!blocked(destination))raw.push(destination);
    const simplified=[raw[0]];for(let i=1;i<raw.length;){let next=raw.length-1;while(next>i&&!clearLine(simplified.at(-1),raw[next]))next--;simplified.push(raw[next]);i=next+1}return simplified.slice(1)
  }
  function moveTo(x,y){if(moveCompletion){moveCompletion();moveCompletion=null}return new Promise(resolve=>{const target=reachable(clampBounds({x,y}));if(Math.hypot(target.x-position.x,target.y-position.y)<1){resolve();return}cancelAnimationFrame(animation);moveCompletion=resolve;const complete=()=>{const done=moveCompletion;moveCompletion=null;done?.()};const start={...position};setFacing(target.x-start.x,target.y-start.y);if(matchMedia('(prefers-reduced-motion:reduce)').matches){position=target;render();complete();return}const distance=Math.hypot(target.x-start.x,target.y-start.y),duration=Math.max(180,Math.min(1800,distance/240*1000)),began=performance.now();amaterasu.classList.add('is-moving');function frame(now){const t=Math.min(1,(now-began)/duration),ease=1-Math.pow(1-t,3);position.x=start.x+(target.x-start.x)*ease;position.y=start.y+(target.y-start.y)*ease;render();if(t<1&&!document.hidden)animation=requestAnimationFrame(frame);else{amaterasu.classList.remove('is-moving');render();complete()}}animation=requestAnimationFrame(frame)})}
  function point(event){const rect=map.getBoundingClientRect();return{x:(event.clientX-rect.left)/rect.width*data.width,y:(event.clientY-rect.top)/rect.height*data.height}}
  viewport.addEventListener('pointerdown',event=>{pointerStart={x:event.clientX,y:event.clientY,time:performance.now(),id:event.pointerId}});
  viewport.addEventListener('pointerup',event=>{if(!pointerStart||pointerStart.id!==event.pointerId)return;const moved=Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y),elapsed=performance.now()-pointerStart.time;if(!window.isShrinePraying&&!event.target.closest('button,a')&&moved<12&&elapsed<600){const p=point(event);navigateTo(p.x,p.y)}pointerStart=null});
  viewport.addEventListener('keydown',event=>{if(window.isShrinePraying)return;const d=36,target={...position};if(event.key==='ArrowLeft')target.x-=d;else if(event.key==='ArrowRight')target.x+=d;else if(event.key==='ArrowUp')target.y-=d;else if(event.key==='ArrowDown')target.y+=d;else return;event.preventDefault();moveTo(target.x,target.y)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(animation);amaterasu.classList.remove('is-moving')}});
  async function navigateTo(x,y){const token=++navigationToken;for(const waypoint of findPath({x,y})){if(token!==navigationToken)return;await moveTo(waypoint.x,waypoint.y)}}
  window.applyTransform=function(x){navigationToken++;moveTo(x/map.clientWidth*data.width,position.y)};window.moveAmaterasuToMapPoint=(x,y)=>{navigationToken++;return moveTo(x,y)};window.moveAmaterasuToMapPointNavigated=(x,y)=>navigateTo(x,y);window.moveAmaterasuToFacility=id=>{const target=data.interactionPoints?.[id];return target?navigateTo(target.x,target.y):Promise.resolve()};window.getCurrentPosition=()=>({x:position.x/data.width*map.clientWidth,y:position.y/data.height*map.clientHeight});window.getCurrentMapPosition=()=>({...position});amaterasu.dataset.facing=facing;render();
};
