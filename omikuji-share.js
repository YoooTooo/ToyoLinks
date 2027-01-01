(function(){
  const shareButton=document.getElementById('omikuji-share'),downloadButton=document.getElementById('omikuji-download'),copyButton=document.getElementById('omikuji-copy-url'),fallback=document.getElementById('omikuji-share-fallback');
  if(!shareButton||!downloadButton)return;
  const fortunes = {
    大吉: ['DAIKICHI', 'Show off my luck!', 'The gods love me!'],
    中吉: ['CHUKICHI', 'Share my lucky day!', 'Feeling lucky!'],
    小吉: ['SYOKICHI', 'Share my little win!', 'Hey, luck is luck!'],
    末吉: ['SUEKICHI', 'Share my fortune!', 'My luck is loading...'],
    凶: ['KYO', 'Share my bad luck!', "I've been cursed!"],
    大凶: ['DAIKYO', 'Share this disaster!', 'I demand a refund!']
  };
  const defaultFortune = ['unknown', 'Share my fortune!', 'Can you beat my luck?'];
  let current = defaultFortune, busy = false, imagePromise, readyFile, copyTimer, imageKey;
  let firstShare, firstSave;
  const pageUrl = () => {
    const homePath = window.I18N?.pageUrl?.('home') || '/';
    return new URL(`${homePath}#shrine`, location.origin);
  };
  function shareUrl(channel) {
    const url = pageUrl();
    url.search = new URLSearchParams({
      utm_source: channel === 'native' ? 'native_share' : channel,
      utm_medium: 'share', utm_campaign: 'omikuji'
    });
    return url.href;
  }
  function track(name, params = {}) {
    try {
      window.gtag?.('event', name, {
        fortune_type: current[0], page_path: location.pathname, ui_version: 'omikuji_share_v1',
        share_supported: typeof navigator.share === 'function', ...params
      });
    } catch { /* Sharing still works if analytics is unavailable. */ }
  }
  function result(){return{fortune:document.getElementById('result-omikuji')?.textContent?.trim()||'',fortuneReading:document.getElementById('result-omikujiyomi')?.textContent?.trim()||'',fortuneMeaning:document.getElementById('result-omikujimeaning')?.textContent?.trim()||'',kanji:document.getElementById('result-kanji')?.textContent?.trim()||'',reading:document.getElementById('result-yomi')?.textContent?.trim()||'',meaning:document.getElementById('result-meaning')?.textContent?.trim()||'',jp:document.getElementById('result-jp')?.textContent?.trim()||'',en:document.getElementById('result-en')?.textContent?.trim()||''}}
  function wrap(ctx,text,maxWidth){const chars=[...String(text)],lines=[];let line='';for(const char of chars){const test=line+char;if(line&&ctx.measureText(test).width>maxWidth){lines.push(line);line=char}else line=test}if(line)lines.push(line);return lines}
  function centeredLines(ctx,text,y,maxWidth,lineHeight,maxLines=4){const lines=wrap(ctx,text,maxWidth).slice(0,maxLines);for(const line of lines){ctx.fillText(line,390,y);y+=lineHeight}return y}
  async function renderImage(data,reaction){await document.fonts?.ready;const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;const ctx=canvas.getContext('2d');ctx.scale(1080/780,1080/780);ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,780,1387);ctx.translate(0,150);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,780,1080);ctx.strokeStyle='#8b4513';ctx.lineWidth=8;ctx.strokeRect(24,24,732,1032);ctx.lineWidth=2;ctx.strokeRect(38,38,704,1004);ctx.fillStyle='#a92f28';ctx.font='700 28px serif';ctx.fillText('おみくじ',390,92);ctx.font='700 25px serif';ctx.fillText('KAMI × NIHONGO',390,140);ctx.fillStyle='#a92f28';ctx.font='700 84px serif';ctx.fillText(data.fortune,390,250);ctx.fillStyle='#59665d';ctx.font='28px sans-serif';ctx.fillText(`${data.fortuneReading}  |  ${data.fortuneMeaning}`,390,318);ctx.strokeStyle='#bda880';ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(90,368);ctx.lineTo(690,368);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#d2691e';ctx.font='700 150px serif';ctx.fillText(data.kanji,250,510);ctx.textAlign='left';ctx.fillStyle='#26342b';ctx.font='32px sans-serif';ctx.fillText(`読み: ${data.reading}`,410,472);ctx.fillText(`意味: ${data.meaning}`,410,530);ctx.textAlign='center';ctx.strokeStyle='#bda880';ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(90,625);ctx.lineTo(690,625);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#26342b';ctx.font='30px sans-serif';let y=centeredLines(ctx,data.jp,690,620,45,4)+30;ctx.fillStyle='#59665d';ctx.font='27px sans-serif';centeredLines(ctx,data.en,y,620,41,4);ctx.fillStyle='#7c2722';ctx.font='700 23px sans-serif';ctx.fillText('Kami × Nihongo',390,1030);ctx.fillStyle='#6d746e';ctx.font='20px sans-serif';ctx.fillText(reaction,390,920);ctx.fillText("What’s your luck today?",390,961);ctx.fillText(pageUrl().href,390,1064,650);return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG generation failed')),'image/png'))}
  function dateName(){const parts=new Intl.DateTimeFormat('en',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),get=type=>parts.find(part=>part.type===type)?.value;return `kami-nihongo-omikuji-${get('year')}-${get('month')}-${get('day')}.png`}
  const actions = shareButton.parentElement;
  const platforms = document.createElement('div');
  platforms.className = 'fortune-platforms';
  platforms.innerHTML = '<p>Share via</p><div></div>';
  shareButton.after(platforms);
  const title = document.createElement('strong');
  shareButton.replaceChildren(title, Object.assign(document.createElement('small'), {textContent: 'Share my fortune'}));
  downloadButton.textContent = 'Save Image';
  fallback.replaceChildren();
  const heading = document.createElement('strong');
  const instructions = document.createElement('p');
  const status = Object.assign(document.createElement('p'), {className: 'fortune-share-status'});
  status.setAttribute('role', 'status');
  const manual = document.createElement('input');
  manual.readOnly = true;
  manual.hidden = true;
  manual.setAttribute('aria-label', 'Share URL');
  const close = Object.assign(document.createElement('button'), {type: 'button', textContent: 'Close'});
  fallback.append(heading, instructions, manual, close);
  actions.after(status);
  actions.append(copyButton);
  copyButton.textContent = 'Copy Link';

  function menu(channel, message) {
    menuChannel = channel;
    heading.textContent = channel === 'instagram' ? 'Share to Instagram' : 'Share your fortune';
    instructions.textContent = message;
    manual.hidden = true;
    fallback.hidden = false;
    close.focus();
    track('omikuji_share_fallback', {share_channel: channel, button_type: 'fallback'});
  }
  let menuChannel = 'copy_link';
  close.onclick = () => {
    fallback.hidden = true;
    (menuChannel === 'instagram' ? instagram : shareButton).focus();
    menuChannel = 'copy_link';
  };

  function postText() {
    const data = result();
    const challenge = ['KYO', 'DAIKYO'].includes(current[0]) ? 'Can you beat my bad luck?' : 'Can you beat my luck today?';
    return `I got ${data.fortune} (${data.fortuneMeaning})!\n\n${current[2]}\n${challenge}\nDraw your Japanese Omikuji!`;
  }

  function shareClick(params) {
    track('omikuji_share_click', {...params, first_for_result: firstShare});
    firstShare = false;
  }

  const channels = [
    ['instagram', 'Instagram', '◎'],
    ['x', 'X', '𝕏', 'https://twitter.com/intent/tweet', url => ({url, text: postText(), hashtags: 'KamiNihongo,Omikuji'})],
    ['whatsapp', 'WhatsApp', '☏', 'https://wa.me/', url => ({text: `${postText()}\n\n${url}`})],
    ['facebook', 'Facebook', 'f', 'https://www.facebook.com/sharer/sharer.php', url => ({u: url})],
    ['line', 'LINE', '▰', 'https://social-plugins.line.me/lineit/share', url => ({url})]
  ];
  const brandIcons = {
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    whatsapp: '<path d="M4 19l1-4a9 9 0 1 1 4 5z"/><path d="M9 8c-3 2 3 8 6 7l1-2-3-1-1 1-2-2 1-1-1-3z"/>',
    line: '<path d="M21 10c0 5-4 7-10 11v-4c-5 0-8-3-8-7s4-7 9-7 9 3 9 7z"/><path d="M7 10h.01m5 0h.01m5 0h.01"/>'
  };
  let instagram;
  for (const [channel, name, mark, endpoint, parameters] of channels) {
    const control = document.createElement(endpoint ? 'a' : 'button');
    if (endpoint) {
      control.target = '_blank';
      control.rel = 'noopener noreferrer';
    } else {
      control.type = 'button';
      instagram = control;
    }
    control.setAttribute('aria-label', `Share via ${name}`);
    const icon = Object.assign(document.createElement('b'), {textContent: mark});
    if (brandIcons[channel]) {
      icon.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${brandIcons[channel]}</svg>`;
    }
    icon.setAttribute('aria-hidden', 'true');
    control.append(icon, document.createTextNode(name));
    platforms.lastElementChild.append(control);
    control.addEventListener('click', () => {
      shareClick({share_channel: channel, button_type: 'secondary', button_label: name,
        share_format: ['x', 'whatsapp'].includes(channel) ? 'text_url' : 'url'});
      if (!endpoint) menu(channel, 'Save your fortune image, open Instagram and add it to your Story. Use Copy Link to add a link for friends. You can also try the main share button to open your device’s share menu.');
    });
    window.addEventListener('omikuji-result-view', () => {
      if (!endpoint) return;
      const url = new URL(endpoint);
      url.search = new URLSearchParams(parameters(shareUrl(channel)));
      control.href = url.href;
    });
  }

  async function share() {
    if (busy) return;
    const payload = {title: 'Kami × Nihongo Omikuji', text: postText(), url: shareUrl('native')};
    if (readyFile) {
      const imagePayload = {...payload, files: [readyFile]};
      try {
        if (navigator.canShare?.(imagePayload)) payload.files = imagePayload.files;
      } catch { /* Use text sharing. */ }
    }
    const params = {share_channel: 'native', button_type: 'primary', button_label: current[1],
      share_format: payload.files ? 'image_text_url' : 'text_url'};
    shareClick(params);
    if (!navigator.share) {
      menu('native', 'Choose a service above, save the image, or copy the link.');
      return;
    }
    busy = true;
    shareButton.disabled = true;
    try {
      await navigator.share(payload);
      track('omikuji_share_handoff', params);
    } catch (error) {
      if (error.name === 'AbortError') track('omikuji_share_cancel', params);
      else {
        track('omikuji_share_error', {...params, error_type: error.name});
        menu('native', 'Could not open device sharing. Choose a service above, save the image, or copy the link.');
      }
    } finally {
      busy = false;
      shareButton.disabled = false;
    }
  }

  function generate() {
    if (imagePromise) return imagePromise;
    const data = result(), reaction = current[2];
    const pending = renderImage(data, reaction).catch(error => {
      if (imagePromise === pending) imagePromise = null;
      throw error;
    });
    imagePromise = pending;
    return pending;
  }

  async function download() {
    if (downloadButton.disabled) return;
    downloadButton.disabled = true;
    const params = {share_channel: 'save_image', button_type: 'utility', button_label: 'Save Image'};
    try {
      const blob = await generate();
      const url = URL.createObjectURL(blob);
      const anchor = Object.assign(document.createElement('a'), {href: url, download: dateName()});
      document.body.append(anchor);
      try { anchor.click(); } finally {
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
      track('omikuji_image_save', {...params, first_for_result: firstSave});
      firstSave = false;
      status.textContent = 'Image download started.';
    } catch (error) {
      track('omikuji_download_error', {...params, error_type: error.name});
      status.textContent = 'Could not prepare the image. Please try again.';
    } finally {
      downloadButton.disabled = false;
    }
  }

  async function copyUrl() {
    const channel = fallback.hidden ? 'copy_link' : menuChannel;
    const url = shareUrl(channel === 'native' ? 'copy_link' : channel);
    try {
      await navigator.clipboard.writeText(url);
      track('omikuji_link_copy', {share_channel: channel === 'instagram' ? channel : 'copy_link', button_type: 'utility', button_label: 'Copy Link'});
      copyButton.textContent = 'Copied!';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { copyButton.textContent = 'Copy Link'; }, 2000);
    } catch {
      if (fallback.hidden) menu('copy_link', 'Select and copy the link below.');
      manual.value = url;
      manual.hidden = false;
      manual.focus();
      manual.select();
    }
  }

  shareButton.onclick = share;
  downloadButton.onclick = download;
  copyButton.onclick = copyUrl;
  [actions, fallback].forEach(element => element.addEventListener('click', event => event.stopPropagation()));
  let view = 0;
  window.addEventListener('omikuji-result-view', () => {
    const displayed = result();
    current = fortunes[displayed.fortune] || defaultFortune;
    title.textContent = `↗ ${current[1]}`;
    shareButton.dataset.fortune = current[0];
    shareButton.classList.remove('fortune-reveal');
    void shareButton.offsetWidth;
    shareButton.classList.add('fortune-reveal');
    fallback.hidden = true;
    status.textContent = '';
    clearTimeout(copyTimer);
    copyButton.textContent = 'Copy Link';
    firstShare = firstSave = true;
    const currentView = ++view;
    const nextKey = JSON.stringify(displayed);
    if (nextKey !== imageKey) {
      imageKey = nextKey;
      imagePromise = undefined;
      readyFile = undefined;
    }
    track('omikuji_result_view');
    const prepare = () => {
      if (currentView !== view) return;
      generate().then(blob => {
        if (currentView === view) readyFile = new File([blob], dateName(), {type: 'image/png'});
      }).catch(() => {});
    };
    if (window.requestIdleCallback) window.requestIdleCallback(prepare, {timeout: 1200});
    else setTimeout(prepare, 0);
  });
  const incoming = new URLSearchParams(location.search);
  const source = incoming.get('utm_source');
  if (incoming.get('utm_campaign') === 'omikuji' && incoming.get('utm_medium') === 'share' &&
      ['native_share', 'instagram', 'x', 'whatsapp', 'facebook', 'line', 'copy_link'].includes(source)) {
    track('omikuji_referral_visit', {share_channel: source === 'native_share' ? 'native' : source});
  }
  window.generateOmikujiImageBlob = generate;
})();
