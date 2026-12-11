import {channelLink,resolve,index,matches} from './identity.js';
import {request,t,setLanguage} from './ui.js';

const rich='ytd-rich-item-renderer';
const renderer='yt-lockup-view-model,ytd-compact-video-renderer,ytd-video-renderer,ytd-rich-grid-media,ytd-grid-video-renderer,ytd-reel-item-renderer,ytm-shorts-lockup-view-model,ytm-shorts-lockup-view-model-v2,ytd-playlist-video-renderer,ytd-playlist-panel-video-renderer,ytd-watch-card-compact-video-renderer,ytd-watch-metadata,ytd-reel-video-renderer,ytd-reel-video-renderer-cow';
const loose='a[href^="/watch?"],a[href^="/shorts/"],a[href^="/live/"],a[href^="https://www.youtube.com/watch?"],a[href^="https://www.youtube.com/shorts/"]';
const selector=rich+','+renderer+','+loose+',#movie_player';
// Comments, chat and descriptive prose are not video browsing surfaces.
const nonVideo='ytd-comments,#comments,ytd-comment-thread-renderer,ytd-comment-renderer,ytd-comment-view-model,yt-comment-view-model,yt-comment-thread-view-model,ytd-comment-replies-renderer,yt-comment-replies-renderer,ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"],ytd-live-chat-frame,yt-live-chat-renderer,ytd-video-preview,#masthead-container,ytd-text-inline-expander,#description-inline-expander,#description,ytd-structured-description-content-renderer,ytd-video-description-transcript-section-renderer,ytd-transcript-renderer';
const postProse='ytd-backstage-post-renderer,ytd-backstage-post-thread-renderer,yt-post-view-model,ytd-post-renderer';
const videoLists='ytd-rich-grid-renderer,ytd-grid-renderer,ytd-playlist-video-list-renderer,ytd-playlist-panel-renderer,ytd-expanded-shelf-contents-renderer,ytd-horizontal-card-list-renderer,ytd-reel-shelf-renderer,ytd-watch-next-secondary-results-renderer,#related,ytd-item-section-renderer';
const videoLinks='a#thumbnail,a#video-title,a#video-title-link,a.ytLockupViewModelContentImage,a.ytp-videowall-still,a.ytp-modern-videowall-still,a.ytp-ce-covering-overlay,a.ytp-suggestion-link';
function isVideoLink(el) {
  if(el.closest(postProse)) return false;
  return el.matches(videoLinks) || !!el.closest(videoLists);
}
let anchorNumber=0;
let clickedOwners=new Map();
function videoKey(link) {
  if (!link) return null;
  const u=new URL(link,location.href);
  if (u.origin!==location.origin) return null;
  return u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live)\/([^/]+)$/)?.[1];
}
async function lookup(video) {
  if(!/^[A-Za-z0-9_-]{11}$/.test(video)) return null;
  const u=new URL('/oembed',location.origin);
  u.searchParams.set('url',location.origin+'/watch?v='+video);u.searchParams.set('format','json');
  try {
    const r=await fetch(u,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(5000)});
    if(!r.ok) return null;
    const data=await r.json();
    return resolve([{...channelLink(data.author_url),displayName:data.author_name}]);
  } catch {return null}
}
const known=new Map(), pending=new Set(), upgrading=new Set();
let idx=index([]), enabled=false, frame=0, notice,timer;
let translateNotice,confirmation;
function confirmPlaying(owner) {
  confirmation?.close();
  const dialog=document.createElement('dialog');
  confirmation=dialog;dialog.className='ycf-confirm';dialog.setAttribute('aria-labelledby','ycf-confirm-heading');
  const title=document.createElement('h2');title.id='ycf-confirm-heading';
  title.textContent=t.confirmTitle(owner.displayName||owner.handle||t.unnamed);
  const detail=document.createElement('p');detail.textContent=t.confirmDetail;
  const actions=document.createElement('div');
  const cancel=document.createElement('button'),confirm=document.createElement('button');
  cancel.textContent=t.cancel;cancel.autofocus=true;confirm.textContent=t.shortBlock;
  cancel.onclick=()=>dialog.close();confirm.onclick=()=>dialog.close('confirm');
  actions.append(cancel,confirm);dialog.append(title,detail,actions);
  (document.fullscreenElement||document.body).append(dialog);
  return new Promise(resolve=>{
    dialog.addEventListener('close',()=>{
      if(confirmation===dialog) confirmation=null;
      dialog.remove();resolve(dialog.returnValue==='confirm');
    },{once:true});
    dialog.showModal();cancel.focus();
  });
}
function show(key,undo,name) {
  notice?.remove();clearTimeout(timer);
  notice=document.createElement('div');notice.className='ycf-notice';notice.setAttribute('role','status');
  const label=document.createTextNode('');
  notice.append(label);
  translateNotice=()=>{
    label.textContent=key==='blocked'?t.blocked(name||t.unnamed):t[key];
    const button=notice.querySelector('button');
    if(button) button.textContent=t.undo;
  };
  translateNotice();
  if (undo) {
    const button=document.createElement('button');button.textContent=t.undo;
    button.onclick=async()=>{try {await request('remove',{token:undo});notice.remove()} catch {show('failure')}};
    notice.append(button);
  }
  document.body.append(notice);timer=setTimeout(()=>notice.remove(),5000);
}
function playerVideo(el) {
  let video=null;
  const receive=e=>{if(typeof e.detail==='string' && /^[\w-]{11}$/.test(e.detail)) video=e.detail};
  el.addEventListener('ycf-player-video',receive,{once:true});
  el.dispatchEvent(new Event('ycf-read-player',{bubbles:true}));el.removeEventListener('ycf-player-video',receive);
  return video;
}
function adapter(card) {
  if(card.closest(nonVideo)) return null;
  const el=card.matches(rich)?card.querySelector(renderer):card;
  if(!el || el.closest(nonVideo)) return null;
  if(el.id==='movie_player') {
    const compact=el.closest('ytd-miniplayer[active]') || location.pathname.startsWith('/embed/');
    if(!compact && !(document.fullscreenElement && el.closest('ytd-watch-flexy'))) return null;
    const host=el.querySelector('.ytp-right-controls');
    const video=playerVideo(el);
    return host && video?{el,video,host,active:true,player:true}:null;
  }
  if(el.matches('ytd-watch-metadata,ytd-reel-video-renderer,ytd-reel-video-renderer-cow')) {
    const short=el.matches('ytd-reel-video-renderer,ytd-reel-video-renderer-cow');
    if(short && (!location.pathname.startsWith('/shorts/') || !(el.matches('[is-active],[active]') || el.querySelector('.html5-video-player')))) return null;
    if(!short && location.pathname!=='/watch' && !location.pathname.startsWith('/live/')) return null;
    const video=videoKey(location.href);
    const shortPlayer=short && el.querySelector('.html5-video-player');
    if(shortPlayer && playerVideo(shortPlayer)!==video) return null;
    const bound=short?el.getAttribute('video-id'):el.closest('ytd-watch-flexy')?.getAttribute('video-id');
    if(bound && bound!==video) return null;
    const host=short?el.querySelector('reel-action-bar-view-model,#actions'):
      el.querySelector('#actions #top-level-buttons-computed') || el.querySelector('#actions');
    return host && video?{el,video,host,active:true,short}:null;
  }
  const looseLink=el.matches('a');
  if(looseLink && !isVideoLink(el)) return null;
  if(looseLink && el.closest('nav,ytd-guide-renderer,#movie_player .ytp-chrome-controls,ytd-playlist-header-renderer,yt-page-header-renderer,yt-page-header-view-model,ytd-playlist-sidebar-renderer,ytd-playlist-sidebar-primary-info-renderer,yt-collection-thumbnail-view-model,ytd-playlist-renderer,ytd-radio-renderer,yt-button-view-model,button-view-model,yt-button-shape')) return null;
  if(looseLink && (el.closest('a[aria-hidden="true"]') && !el.matches('.ytp-videowall-still')) ) return null;
  const thumb=looseLink?el:el.querySelector('ytd-thumbnail,a.ytLockupViewModelContentImage,a[href^="/shorts/"],#wc-endpoint,#thumbnail-container,a[href^="/watch?"]');
  const link=thumb?.matches('a')?thumb:thumb?.querySelector('a[href]') || thumb?.closest('a[href]');
  const video=videoKey(link?.href);
  if(!video || !thumb?.parentElement) return null;
  const menu=el.querySelector('.ytLockupMetadataViewModelMenuButton,.shortsLockupViewModelHostOutsideMetadataMenu,#menu,#menu-container');
  const host=location.pathname!=='/' && menu && !menu.closest('a')?menu:null;
  const anchor=thumb.closest('a') || thumb;
  return {el,video,thumb:anchor,host,looseLink};
}
const previousOwner=new WeakMap();
function ownerOf({el,video,active}) {
  const sources=[];
  let stale=false, verifiedPair=null, modelOwner=false;
  const read=event=>{
    try {
      const d=JSON.parse(event.detail);
      if (d.video!==video) {stale=true;return}
      for (const o of d.owners) {
        const ref=channelLink(o.url);
        const pair=resolve([{channelId:o.channelId,displayName:o.displayName},ref]);
        if (!pair) {stale=true;continue}
        modelOwner=true;
        if(pair.channelId && pair.handle) verifiedPair=pair;
        sources.push(pair);
      }
    } catch {stale=true}
  };
  el.addEventListener('ycf-owner',read,{once:true});
  el.dispatchEvent(new CustomEvent('ycf-read-owner',{bubbles:true,detail:video}));
  el.removeEventListener('ycf-owner',read);
  if (stale) return null;
  if(active) return resolve(sources) || clickedOwners.get(video) || null;
  for (const a of el.querySelectorAll('ytd-channel-name a[href],a#avatar-link[href],.yt-content-metadata-view-model__metadata-row:first-child a[href],.ytContentMetadataViewModelMetadataRow:first-child a[href],a.yt-simple-endpoint[href^="/@"][id="channel-thumbnail"]')) {
    const ref=channelLink(a.href);
    if (ref.handle || ref.channelId) sources.push({...ref,displayName:a.textContent.trim()});
  }
  const owner=resolve(sources);
  if(!owner) return sources.length?null:clickedOwners.get(video) || null;
  if(owner.channelId && !verifiedPair) owner.handle=null;
  const key=owner.channelId || owner.handle;
  const prior=previousOwner.get(el);
  // A changed thumbnail can arrive before the old byline is replaced.
  if (!modelOwner && prior && prior.video!==video && prior.key===key) return null;
  previousOwner.set(el,{video,key});
  return owner;
}
const controlsClass='.ytInlinePlayerControlsTopRightControls';
const stackSelector='ytd-video-preview '+controlsClass;
let mounted=null,previewTimer=0;
const previewObserver=new MutationObserver(schedulePreview);
function previewCard(stack) {
  const preview=stack.closest('ytd-video-preview');
  const link=preview?.querySelector('a.ytdVideoPreviewMediaContainerLink[href]');
  if (!link || !stack.getClientRects().length) return null;
  const url=new URL(link.href);
  if(url.origin!==location.origin || url.pathname!=='/watch') return null;
  const rect=link.getBoundingClientRect();
  const x=rect.left+rect.width/2, y=rect.top+rect.height/2;
  for(const el of document.elementsFromPoint(x,y)) {
    const card=root(el);
    if(card && known.has(card) && adapter(card)?.video===url.searchParams.get('v')) return card;
  }
  return null;
}
function updatePreview() {
  previewTimer=0;
  const stack=enabled && document.querySelector(stackSelector);
  const candidate=stack && previewCard(stack);
  const card=candidate && !known.get(candidate)?.host?candidate:null;
  if(mounted && (mounted.card!==card || mounted.stack!==stack)) {
    const item=known.get(mounted.card);
    if(item){item.button.classList.remove('ycf-native');place(item)}
    mounted=null;
  }
  previewObserver.disconnect();
  if(stack) previewObserver.observe(stack.closest('ytd-video-preview'),{attributes:true,attributeFilter:['class','hidden','style']});
  if(card) {
    const button=known.get(card).button;
    mounted={card,stack};
    button.classList.add('ycf-native');
    if(button.parentElement!==stack || button!==stack.lastElementChild) stack.append(button);
  }
}
function schedulePreview() {
  if(!previewTimer) previewTimer=setTimeout(updatePreview,16);
}
function remove(card) {
  if(mounted?.card===card) mounted=null;
  const item=known.get(card);
  item?.thumb?.style.removeProperty('--ycf-anchor');item?.button.remove();item?.thumb?.classList.remove('ycf-thumb');item?.parent?.classList.remove('ycf-frame');
  card.classList.remove('ycf-card','ycf-hidden');known.delete(card);
}
function place(item) {
  if(item.host) item.host.append(item.button);
  else item.thumb.after(item.button);
}
function inspect(card) {
  const view=card.isConnected && adapter(card);
  if (!view || !enabled) {if(known.has(card)) remove(card);return}
  const {thumb,host}=view;
  let item=known.get(card);
  if (!item || item.thumb!==thumb || item.host!==host || (item.button.parentElement!==(host || thumb?.parentElement) && mounted?.card!==card)) {
    if(item) remove(card);
    const button=document.createElement('button');
    button.type='button';button.className='ycf-block';button.title=t.block;button.setAttribute('aria-label',t.block);
    for(const name of ['pointerdown','mousedown','pointerup','mouseup','keydown','keyup']) button.addEventListener(name,e=>e.stopPropagation());
    button.addEventListener('click',async e=>{
      e.preventDefault();e.stopImmediatePropagation();
      if (!e.isTrusted || button.disabled) return;
      if(button.classList.contains('ycf-native') && previewCard(button.parentElement)!==card) {show('unknown');schedulePreview();return}
      const live=adapter(card);
      if(!live) return;
      let owner=ownerOf(live);
      const needsLookup=!owner;
      if(!owner) {
        button.disabled=true;
        try {owner=await lookup(live.video)} finally {button.disabled=false}
        if(!enabled || !card.isConnected || adapter(card)?.video!==live.video) return;

      }
      if (!owner) {show('unknown');return}
      if(live.active) {
        if(!await confirmPlaying(owner)) return;
        if(!enabled || !card.isConnected || adapter(card)?.video!==live.video) return;
        const current=ownerOf(live) || (needsLookup?owner:null);
        if(!current || (owner.channelId?current.channelId!==owner.channelId:current.handle!==owner.handle)) return;
      }
      button.disabled=true;
      try {const r=await request('block',{owner,lookedUpVideo:needsLookup?live.video:null});show('blocked',r.token,owner.displayName||owner.handle)}
      catch {show('failure')} finally {button.disabled=false}
    });
    if(thumb){const anchor='--ycf-video-'+(++anchorNumber);thumb.style.setProperty('--ycf-anchor',anchor);button.style.setProperty('--ycf-anchor',anchor)}
    thumb?.classList.add('ycf-thumb');thumb?.parentElement.classList.add('ycf-frame');
    card.classList.add('ycf-card');
    item={button,thumb,host,parent:thumb?.parentElement};
    button.classList.toggle('ycf-action',!!host);
    button.classList.toggle('ycf-playing',!!view.active && !view.short && !view.player);
    button.classList.toggle('ycf-short',!!view.short);button.classList.toggle('ycf-player',!!view.player);
    button.classList.toggle('ycf-link',!!view.looseLink);
    if(view.looseLink && !thumb.matches('.ytp-videowall-still,.ytp-modern-videowall-still,.ytp-ce-covering-overlay,.ytp-suggestion-link')) button.classList.add('ycf-text-link');

    const tooltip=document.createElement('span');
    tooltip.className='ycf-tip';tooltip.setAttribute('aria-hidden','true');button.append(tooltip);
    place(item);known.set(card,item);schedulePreview();
  }
  item.button.title=t.block;item.button.setAttribute('aria-label',t.block);
  item.button.classList.toggle('ycf-home',location.pathname==='/');
  const owner=ownerOf(view);
  const blocked=matches(idx,owner);
  card.classList.toggle('ycf-hidden',!view.active && blocked);
  if(view.active) {item.button.disabled=blocked;item.button.title=blocked?t.already:t.block;item.button.setAttribute('aria-label',item.button.title)}
  item.button.lastElementChild.dataset.tip=item.button.title;
  if(view.looseLink) item.button.hidden=blocked;
  if(owner?.channelId && idx.temporary.has(owner.handle)) {
    const key=owner.channelId+' '+owner.handle;
    if(!upgrading.has(key)) {
      upgrading.add(key);request('upgrade',{owner}).catch(()=>upgrading.delete(key));
    }
  }
}
function root(el) {
  if(!el) return null;
  return el.closest(rich) || el.closest(renderer) || el.closest(loose) || (el.id==='movie_player'?el:null);
}
function enqueue(card) {
  if (!card) return;
  pending.add(card);
  if(!frame) frame=setTimeout(()=>{frame=0;for(const c of pending) inspect(c);pending.clear()},16);
}
function discover(node) {
  if (!(node instanceof Element || node instanceof Document)) return;
  if(node.matches?.(selector)) {if(known.has(node)) enqueue(node);enqueue(root(node))}
  for(const el of node.querySelectorAll(selector)) {if(known.has(el)) enqueue(el);enqueue(root(el))}
}
function refresh() {
  if(confirmation && !enabled) confirmation.close();
  schedulePreview();
  for(const card of known.keys()) enqueue(card);
  if(enabled) discover(document);
}
const observer=new MutationObserver(changes=>{
  if(!enabled) return;
  if(mounted && !mounted.stack.isConnected) schedulePreview();
  for(const m of changes) {
    const target=m.target.nodeType===1?m.target:m.target.parentElement;
    if(target?.closest('.ycf-block,.ycf-notice')) continue;
    if((
      target?.matches(controlsClass+',a.ytdVideoPreviewMediaContainerLink') ||
      (target?.closest('ytd-video-preview-loader,#video-preview') && m.type==='childList' &&
        [...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1 && (n.matches(controlsClass) || n.querySelector(controlsClass))))
    )) schedulePreview();
    if(target?.matches('ytd-miniplayer')) enqueue(target.querySelector('#movie_player'));
    if(known.has(target)) enqueue(target);
    enqueue(root(target));
    for(const node of m.addedNodes) if(node.nodeType===1 && !node.matches('.ycf-block,.ycf-notice')) discover(node);
    for(const node of m.removedNodes) if(node.nodeType===1 && !node.isConnected) {
      if(known.has(node)) enqueue(node);
      for(const c of node.querySelectorAll('.ycf-card')) enqueue(c);
    }
  }
});
observer.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['href','video-id','is-active','active'],characterData:true});
for(const event of ['yt-navigate-finish','yt-page-data-updated','popstate','pageshow','fullscreenchange']) window.addEventListener(event,refresh,true);
window.addEventListener('yt-navigate-start',()=>confirmation?.close(),true);
function apply(state) {
  clickedOwners=new Map();
  for(const row of state.channels) for(const id of row.lookedUpVideos||[]) clickedOwners.set(id,row);
  setLanguage(state.language);translateNotice?.();enabled=state.enabled;idx=index(state.channels);upgrading.clear();refresh()}
let changed=false;
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local' && changes.blocklist?.newValue) {changed=true;apply(changes.blocklist.newValue)}
});
request('get').then(s=>{if(!changed) apply(s)}).catch(()=>show('failure'));
