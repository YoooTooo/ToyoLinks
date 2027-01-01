(function(){
  const storageKey='kami-nihongo-world-items-v1';
  function read(){try{return new Set(JSON.parse(localStorage.getItem(storageKey)||'[]'))}catch{return new Set()}}
  function write(items){try{localStorage.setItem(storageKey,JSON.stringify([...items]))}catch{}}
  let collected=read(),modal;
  window.isWorldItemCollected=id=>collected.has(id);
  function ensureModal(){
    if(modal)return modal;
    modal=document.createElement('div');modal.className='world-item-result';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','world-item-kanji');modal.innerHTML='<div class="world-item-card"><img alt=""><h2 id="world-item-kanji"></h2><p class="item-kana"></p><p class="item-romaji"></p><p class="item-meaning"></p><button class="world-item-close" type="button" data-i18n="continue">Continue</button></div>';
    document.body.appendChild(modal);modal.querySelector('.world-item-close').addEventListener('click',close);modal.addEventListener('click',event=>{if(event.target===modal)close()});return modal;
  }
  function close(){if(!modal)return;modal.classList.remove('is-open')}
  window.collectWorldItem=function(item,element){
    if(collected.has(item.id))return;collected.add(item.id);write(collected);element.hidden=true;
    const view=ensureModal();view.querySelector('img').src=`/assets/world-map/${item.asset}`;view.querySelector('#world-item-kanji').textContent=item.kanji;view.querySelector('.item-kana').textContent=item.kana;view.querySelector('.item-romaji').textContent=item.romaji;view.querySelector('.item-meaning').textContent=item.meaning;view.classList.add('is-open');view.querySelector('.world-item-close').focus();
    if(typeof window.gtag==='function')window.gtag('event','world_item_collect',{item_id:item.id,kanji:item.kanji,map_id:window.ACTIVE_MAP_DATA?.id,page_path:location.pathname});
  };
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&modal?.classList.contains('is-open'))close()});
})();
