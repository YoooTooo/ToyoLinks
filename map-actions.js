(function(){
  let actionToken=0;
  function walkTo(key){const point=(window.getActiveMapData?.()||window.ACTIVE_MAP_DATA)?.interactionPoints?.[key];return point?window.moveAmaterasuToMapPoint?.(point.x,point.y)||Promise.resolve():Promise.resolve()}
  function walkToPrayerPoint(){const data=window.getActiveMapData?.()||window.ACTIVE_MAP_DATA,point=data?.prayerPoint||{x:(data?.width||960)/2,y:(data?.height||720)*.35};return window.moveAmaterasuToMapPointNavigated?.(point.x,point.y)||window.moveAmaterasuToMapPoint?.(point.x,point.y)||Promise.resolve()}
  const approached=new Set();
  async function approachOnce(key){if(approached.has(key))return false;approached.add(key);await walkTo(key);return true}
  async function approachPrayerOnce(){if(approached.has('pray'))return false;approached.add('pray');await walkToPrayerPoint();return true}
  let precinctTriggerEl=null;
  let familiarSummonPending=false;
  const destinations={
    instagram:{url:'https://www.instagram.com/kami_x_nihongo/',external:true,event:'social_click',params:{platform:'instagram'}},
    youtube:{url:'https://www.youtube.com/@kamixnihongo',external:true,event:'social_click',params:{platform:'youtube'}},
    tiktok:{url:'https://www.tiktok.com/@kami.nihongo',external:true,event:'social_click',params:{platform:'tiktok'}},
    games:{event:'game_list_open',action:async function(context){await approachOnce('games');if(context.actionToken!==actionToken)return;openModal(document.getElementById('game-select-modal'),'.game-modal-option.is-live')}},world:{event:'world_enter',action:async function(context){await approachOnce('world');if(context.actionToken!==actionToken)return;window.location.href=window.I18N?.pageUrl?.('world')||'/world.html'}},home:{event:'home_open',action:function(){window.location.href=window.I18N?.pageUrl?.('home')||'/'}},
    pray:{event:'shrine_pray',params:{object_id:'shrine_pray'},action:async function(context){
      const precinctModal=document.getElementById('shrine-precinct-modal');
      if(precinctModal){
        precinctTriggerEl=document.querySelector('[data-entity="shrine"]')||(document.activeElement instanceof HTMLElement?document.activeElement:null);
        await approachPrayerOnce();
        if(context.actionToken!==actionToken)return;
        window.SupportUI?.sync?.();
        openModal(precinctModal,'#shrine-familiar-card');
        return;
      }
      const first=!approached.has('pray');approached.add('pray');await window.handleShrinePray?.({move:first});if(context.actionToken!==actionToken)return;showNotice('参拝(さんぱい)','Prayer','今日もいいことがありますように。')
    }},
    discoverBell:{event:'object_interact',params:{object_id:'suzu'},action:function(){showNotice('鈴（すず）','Bell','A bell used at a shrine.') }},
    discoverOmamori:{event:'object_interact',params:{object_id:'omamori'},action:function(){showNotice('お守り（おまもり）','Lucky charm','A charm for protection and good fortune.') }},
    discoverTarget:{event:'object_interact',params:{object_id:'kyudo_target'},action:function(){showNotice('的（まと）','Target','A target used in Japanese archery.') }},
    openOmikujiModal:{event:'omikuji_open',action:async function(context){const modal=document.getElementById('shrine-omikuji-modal');if(!modal)return;await approachOnce('omikuji');if(context.actionToken!==actionToken)return;modal.style.display='flex';modal.setAttribute('aria-hidden','false');setTimeout(()=>document.getElementById('map-omikuji-trigger')?.focus(),80)}},
    omikuji:{event:'omikuji_open',action:function(){document.getElementById('omikuji-box')?.click()}},
    comingSoon:{event:'facility_soon_click',action:function(context){showNotice(context.facility_name||window.I18N?.t('coming')||'準備中',context.facility_name_en||'Coming Soon',window.I18N?.t('soon')||'Coming Soon · この場所は今後の日本語エピソードで開きます。')}}};
  function track(name,params={}){if(typeof window.gtag==='function')window.gtag('event',name,params)}
  function openModal(modal,focusSelector){if(!modal)return;modal.style.display='flex';modal.setAttribute('aria-hidden','false');setTimeout(()=>modal.querySelector(focusSelector)?.focus(),80)}
  function getModalFocusables(modal){return Array.from(modal.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(el=>!el.hidden&&!el.closest('[hidden]'))}
  let noticeTimer;
  function showNotice(japanese,english,description){let notice=document.getElementById('map-vocabulary-notice');if(!notice){notice=document.createElement('div');notice.id='map-vocabulary-notice';notice.className='map-vocabulary-notice';notice.setAttribute('role','status');document.body.appendChild(notice)}notice.innerHTML=`<strong>${japanese}</strong><span>${english}</span><small>${description}</small>`;notice.classList.add('is-visible');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.classList.remove('is-visible'),3200)}
  window.MAP_DESTINATIONS=destinations;
  window.activateMapDestination=function(key,source='map',context={}){const item=destinations[key];if(!item)return false;const actionContext={...context,actionToken:++actionToken};track(item.event,{...item.params,...context,source,entry_point:source,map_id:window.ACTIVE_MAP_DATA?.id});if(key==='world'){const pet=window.getActivePet?.();if(pet)track('pet_world_enter',{pet_id:pet.id,rarity:pet.rarity,map_id:window.ACTIVE_MAP_DATA?.id})}if(item.action){item.action(actionContext);return true}if(item.external)window.open(item.url,'_blank','noopener,noreferrer');else window.location.href=item.url;return true};
  const modal=document.getElementById('shrine-omikuji-modal');
  const gameModal=document.getElementById('game-select-modal');
  const precinctModal=document.getElementById('shrine-precinct-modal');
  function closeShrineModal(){if(!modal)return;modal.style.display='none';modal.setAttribute('aria-hidden','true')}
  function closePrecinctModal(restoreFocus=true){if(!precinctModal||precinctModal.getAttribute('aria-hidden')==='true')return;precinctModal.style.display='none';precinctModal.setAttribute('aria-hidden','true');const target=precinctTriggerEl;precinctTriggerEl=null;if(restoreFocus&&target&&typeof target.focus==='function'&&target.isConnected)target.focus()}
  document.querySelector('.close-shrine-precinct')?.addEventListener('click',()=>closePrecinctModal(true));
  precinctModal?.addEventListener('click',event=>{if(event.target===precinctModal)closePrecinctModal(true)});
  document.getElementById('shrine-familiar-card')?.addEventListener('click',async()=>{
    if(familiarSummonPending||window.isShrinePraying)return;
    familiarSummonPending=true;
    track('shrine_familiar_click',{source:'shrine',locale:window.I18N?.locale||document.documentElement.lang||'en'});
    closePrecinctModal(false);
    try{
      await window.handleShrinePray?.({move:false});
      showNotice('参拝(さんぱい)','Prayer','今日もいいことがありますように。');
    }finally{
      familiarSummonPending=false;
    }
  });
  document.getElementById('shrine-offering-card')?.addEventListener('click',event=>{
    window.openSupportDialog?.({source:'shrine',triggerEl:event.currentTarget});
  });
  document.getElementById('map-omikuji-trigger')?.addEventListener('click',()=>{track('omikuji_draw',{entry_point:'map',map_id:window.ACTIVE_MAP_DATA?.id});closeShrineModal();document.getElementById('omikuji-box')?.click()});
  document.querySelector('.close-shrine-omikuji')?.addEventListener('click',closeShrineModal);
  modal?.addEventListener('click',event=>{if(event.target===modal)closeShrineModal()});
  function closeGameModal(){if(!gameModal)return;gameModal.style.display='none';gameModal.setAttribute('aria-hidden','true')}
  document.querySelector('.close-game-select')?.addEventListener('click',closeGameModal);
  gameModal?.addEventListener('click',event=>{
    if(event.target===gameModal){closeGameModal();return}
    const option=event.target.closest('[data-game-id]');
    if(option)track('game_launch',{game_id:option.dataset.gameId,source:'dojo',entry_point:'dojo',map_id:window.ACTIVE_MAP_DATA?.id});
  });
  document.querySelector('.game-modal-all')?.addEventListener('click',()=>track('game_list_open',{source:'dojo_modal',entry_point:'dojo_modal',map_id:window.ACTIVE_MAP_DATA?.id}));
  document.querySelectorAll('.quick-actions [data-map-destination]').forEach(control=>control.addEventListener('click',event=>{const key=control.dataset.mapDestination;event.preventDefault();document.querySelectorAll('.quick-actions [data-map-destination]').forEach(item=>item.classList.toggle('is-selected',item===control));if(['instagram','youtube','tiktok'].includes(key))walkTo(key);window.activateMapDestination(key,'quick_action');setTimeout(()=>control.classList.remove('is-selected'),1400)}));
  document.addEventListener('keydown',event=>{
    if(window.SupportUI?.isOpen?.())return;
    if(event.key==='Tab'&&precinctModal?.getAttribute('aria-hidden')==='false'){
      const focusables=getModalFocusables(precinctModal);
      if(focusables.length){
        const first=focusables[0],last=focusables[focusables.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
      }
      return;
    }
    if(event.key!=='Escape')return;
    if(precinctModal?.getAttribute('aria-hidden')==='false'){closePrecinctModal(true);return}
    if(modal?.style.display==='flex')closeShrineModal();
    if(gameModal?.style.display==='flex')closeGameModal();
  });
})();
