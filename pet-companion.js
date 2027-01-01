(function(){
  const config=window.PET_CONFIG;if(!config)return;
  let current=null,element=null,labelTimer=0,praying=false,history=[];
  let currentDate=null;
  function jstDate(){const parts=new Intl.DateTimeFormat('en',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=type=>parts.find(item=>item.type===type)?.value;return `${part('year')}-${part('month')}-${part('day')}`}
  function read(){try{const value=JSON.parse(localStorage.getItem(config.storageKey));if(value?.version===config.version&&value.date===jstDate()&&config.pets.some(p=>p.id===value.petId))return value}catch(error){}return null}
  function save(pet){currentDate=jstDate();try{localStorage.setItem(config.storageKey,JSON.stringify({version:config.version,date:currentDate,petId:pet.id}))}catch(error){}}
  function track(name,params){if(typeof window.gtag==='function')window.gtag('event',name,params)}
  function choose(){let roll=Math.random()*config.pets.reduce((sum,pet)=>sum+pet.weight,0);for(const pet of config.pets){roll-=pet.weight;if(roll<0)return pet}return config.pets[0]}
  function showLabel(sound=false){if(!element||!current)return;const label=element.querySelector('.pet-name');label.innerHTML=`<strong>${current.name}（${current.reading}）</strong><small>${current.english}${sound?` · ${current.sound}`:''}</small>`;label.classList.add('is-visible');clearTimeout(labelTimer);labelTimer=setTimeout(()=>label.classList.remove('is-visible'),sound?2200:4000)}
  function mount(pet,reveal=false){current=pet;const map=document.getElementById('map-world');if(!map)return;element?.remove();element=document.createElement('button');element.id='pet-companion';element.type='button';element.className=`pet-companion pet-${pet.motion}${reveal?' is-arriving':''}`;element.setAttribute('aria-label',`${pet.name} ${pet.english}`);element.style.setProperty('--pet-size',`${pet.size}px`);element.innerHTML=`<span class="pet-sprite" style="background-image:url('/assets/world-map/runtime/pets/${pet.id}.webp')"></span><span class="pet-name"></span>`;element.addEventListener('click',event=>{event.stopPropagation();element.classList.remove('is-petted');void element.offsetWidth;element.classList.add('is-petted');showLabel(true);track('pet_interact',{pet_id:pet.id,rarity:pet.rarity,map_id:window.ACTIVE_MAP_DATA?.id})});map.appendChild(element);const d=window.getActiveMapData?.()||window.ACTIVE_MAP_DATA,origin=window.getCurrentMapPosition?.()||d.spawn;history=[{...origin}];place({x:origin.x-28,y:origin.y+16},false);if(reveal)showLabel()}
  function place(point,moving){if(!element)return;const d=window.getActiveMapData?.()||window.ACTIVE_MAP_DATA;element.style.left=`${point.x/d.width*100}%`;element.style.top=`${point.y/d.height*100}%`;element.style.zIndex=String(100+Math.round(point.y));element.classList.toggle('is-moving',moving)}
  function follow(event){if(!element)return;const point=event.detail.position,last=history.at(-1);if(!last||Math.hypot(point.x-last.x,point.y-last.y)>2)history.push({...point});if(history.length>70)history.shift();let target=history[0]||point,distance=0;for(let index=history.length-1;index>0;index--){distance+=Math.hypot(history[index].x-history[index-1].x,history[index].y-history[index-1].y);if(distance>=28){target=history[index-1];break}}place(target,event.detail.moving);if(event.detail.facing==='left'||event.detail.facing==='right')element.dataset.facing=event.detail.facing}
  function light(pet){const map=document.getElementById('map-world'),character=document.getElementById('amaterasu-char');if(!map||!character)return;const glow=document.createElement('span');glow.className=`pet-blessing-light rarity-${pet.rarity}`;glow.style.left=character.style.left;glow.style.top=character.style.top;map.appendChild(glow);setTimeout(()=>glow.remove(),1800)}
  let prayerNoticeTimer;
  function showPrayerNotice() {
    const map = document.getElementById('world-map');
    if (!map) return;
    let notice = map.querySelector('.prayer-notice');
    if (!notice) {
      notice = document.createElement('p');
      notice.className = 'prayer-notice';
      notice.setAttribute('role', 'status');
      map.append(notice);
    }
    notice.hidden = false;
    notice.textContent = document.documentElement.lang === 'ja'
      ? '参拝で仲間を迎えられるのは1日1回。明日は、どんな仲間に出会えるかな？'
      : 'Meet one companion per day at the shrine. Come back tomorrow to see who greets you!';
    clearTimeout(prayerNoticeTimer);
    prayerNoticeTimer = setTimeout(() => { notice.hidden = true; }, 7000);
  }
  window.handleShrinePray=async function(options={move:true}){if(praying)return;praying=true;window.isShrinePraying=true;const data=window.getActiveMapData?.()||window.ACTIVE_MAP_DATA,point=data.prayerPoint||{x:data.width/2,y:data.height*.35},character=document.getElementById('amaterasu-char');if(options.move)await (window.moveAmaterasuToMapPointNavigated?.(point.x,point.y)||window.moveAmaterasuToMapPoint?.(point.x,point.y));character.dataset.facing='up';character.classList.add('is-praying');const stored=read(),existing=stored||(current&&currentDate===jstDate()?{petId:current.id}:null),pet=existing?config.pets.find(item=>item.id===existing.petId):choose();setTimeout(()=>light(pet),600);if(!existing)setTimeout(()=>{save(pet);mount(pet,true);showPrayerNotice();track('pet_received',{pet_id:pet.id,rarity:pet.rarity,map_id:window.ACTIVE_MAP_DATA?.id,first_pray:true})},1000);else setTimeout(()=>{const origin=window.getCurrentMapPosition?.()||point;history=[{...origin}];place({x:origin.x-28,y:origin.y+16},false);showLabel();showPrayerNotice()},1000);setTimeout(()=>{character.classList.remove('is-praying');praying=false;window.isShrinePraying=false},1800)};
  window.getActivePet=()=>current;
  window.setupPetCompanion=function(){const stored=read();if(stored){currentDate=stored.date;const pet=config.pets.find(item=>item.id===stored.petId);if(pet)mount(pet)}window.addEventListener('amaterasu-position',follow)};
})();
