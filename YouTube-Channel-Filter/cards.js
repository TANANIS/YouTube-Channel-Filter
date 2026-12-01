import {channelLink,resolve,index,matches} from './identity.js';
import {request,t,setLanguage} from './ui.js';

const rich='ytd-rich-item-renderer';
const renderer='yt-lockup-view-model,ytd-compact-video-renderer,ytd-video-renderer,ytd-rich-grid-media,ytd-grid-video-renderer,ytd-reel-item-renderer,ytm-shorts-lockup-view-model,ytm-shorts-lockup-view-model-v2';
const selector=rich+','+renderer;
const known=new Map(), pending=new Set(), upgrading=new Set();
let idx=index([]), enabled=false, frame=0, notice,timer;
let translateNotice;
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
function supported(card) {
  const path=location.pathname;
  if (card.closest('ytd-comments,ytd-live-chat-frame,ytd-playlist-renderer,ytd-radio-renderer')) return false;
  if (path==='/watch') return !!card.closest('#related,ytd-watch-next-secondary-results-renderer');
  return path==='/' || path==='/results' || path==='/feed/subscriptions';
}
function adapter(card) {
  const el=card.matches(rich)?card.querySelector(renderer):card;
  if (!el || !supported(card)) return null;
  const thumb=el.querySelector('ytd-thumbnail,a.ytLockupViewModelContentImage,a[href^="/shorts/"]');
  const link=thumb?.matches('a')?thumb:thumb?.querySelector('a[href]');
  if (!link || !thumb.parentElement || thumb.parentElement.closest('a')) return null;
  const u=new URL(link.href,location.href);
  const video=u.origin===location.origin && (u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/shorts\/([^/]+)$/)?.[1]);
  if (!video) return null;
  return {el,thumb,video};
}
const previousOwner=new WeakMap();
function ownerOf({el,video}) {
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
  el.dispatchEvent(new Event('ycf-read-owner',{bubbles:true}));
  el.removeEventListener('ycf-owner',read);
  if (stale) return null;
  for (const a of el.querySelectorAll('ytd-channel-name a[href],a#avatar-link[href],.yt-content-metadata-view-model__metadata-row:first-child a[href],a.yt-simple-endpoint[href^="/@"][id="channel-thumbnail"]')) {
    const ref=channelLink(a.href);
    if (ref.handle || ref.channelId) sources.push({...ref,displayName:a.textContent.trim()});
  }
  const owner=resolve(sources);
  if(!owner) return null;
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
  if (!link || location.pathname!=='/' || !stack.getClientRects().length) return null;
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
  const stack=enabled && location.pathname==='/' && document.querySelector(stackSelector);
  const card=stack && previewCard(stack);
  if(mounted && (mounted.card!==card || mounted.stack!==stack)) {
    const item=known.get(mounted.card);
    if(item){item.button.classList.remove('ycf-native');item.thumb.after(item.button)}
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
  if(!previewTimer && (mounted || location.pathname==='/')) previewTimer=setTimeout(updatePreview,16);
}
function remove(card) {
  if(mounted?.card===card) mounted=null;
  const item=known.get(card);
  item?.button.remove();item?.thumb.classList.remove('ycf-thumb');item?.parent.classList.remove('ycf-frame');
  card.classList.remove('ycf-card','ycf-hidden');known.delete(card);
}
function inspect(card) {
  const view=card.isConnected && adapter(card);
  if (!view || !enabled) {if(known.has(card)) remove(card);return}
  const {thumb}=view;
  let item=known.get(card);
  if (!item || item.thumb!==thumb || (item.button.parentElement!==thumb.parentElement && mounted?.card!==card)) {
    if(item) remove(card);
    const button=document.createElement('button');
    button.type='button';button.className='ycf-block';button.title=t.block;button.setAttribute('aria-label',t.block);
    for(const name of ['pointerdown','mousedown','pointerup','mouseup','keydown','keyup']) button.addEventListener(name,e=>e.stopPropagation());
    button.addEventListener('click',async e=>{
      e.preventDefault();e.stopImmediatePropagation();
      if (!e.isTrusted || button.disabled) return;
      if(button.classList.contains('ycf-native') && previewCard(button.parentElement)!==card) {show('unknown');schedulePreview();return}
      const live=adapter(card), owner=live && ownerOf(live);
      if (!owner) {show('unknown');return}
      button.disabled=true;
      try {const r=await request('block',{owner});show('blocked',r.token,owner.displayName||owner.handle)}
      catch {show('failure')} finally {button.disabled=false}
    });
    thumb.classList.add('ycf-thumb');thumb.parentElement.classList.add('ycf-frame');
    thumb.after(button);card.classList.add('ycf-card');
    item={button,thumb,parent:thumb.parentElement};known.set(card,item);schedulePreview();
  }
  item.button.title=t.block;item.button.setAttribute('aria-label',t.block);
  item.button.classList.toggle('ycf-home',location.pathname==='/');
  const owner=ownerOf(view);
  card.classList.toggle('ycf-hidden',matches(idx,owner));
  if(owner?.channelId && idx.temporary.has(owner.handle)) {
    const key=owner.channelId+' '+owner.handle;
    if(!upgrading.has(key)) {
      upgrading.add(key);request('upgrade',{owner}).catch(()=>upgrading.delete(key));
    }
  }
}
function root(el) {return el?.closest(rich) || el?.closest(renderer)}
function enqueue(card) {
  if (!card) return;
  pending.add(card);
  if(!frame) frame=setTimeout(()=>{frame=0;for(const c of pending) inspect(c);pending.clear()},16);
}
function discover(node) {
  if (!(node instanceof Element || node instanceof Document)) return;
  if(node.matches?.(selector)) enqueue(root(node));
  for(const el of node.querySelectorAll(selector)) enqueue(root(el));
}
function refresh() {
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
    if(location.pathname==='/' && (
      target?.matches(controlsClass+',a.ytdVideoPreviewMediaContainerLink') ||
      (target?.closest('ytd-video-preview-loader,#video-preview') && m.type==='childList' &&
        [...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1 && (n.matches(controlsClass) || n.querySelector(controlsClass))))
    )) schedulePreview();
    enqueue(root(target));
    for(const node of m.addedNodes) if(node.nodeType===1 && !node.matches('.ycf-block,.ycf-notice')) discover(node);
    for(const node of m.removedNodes) if(node.nodeType===1 && !node.isConnected) {
      if(known.has(node)) enqueue(node);
      for(const c of node.querySelectorAll('.ycf-card')) enqueue(c);
    }
  }
});
observer.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['href'],characterData:true});
for(const event of ['yt-navigate-finish','yt-page-data-updated','popstate','pageshow']) window.addEventListener(event,refresh,true);
function apply(state) {setLanguage(state.language);translateNotice?.();enabled=state.enabled;idx=index(state.channels);upgrading.clear();refresh()}
let changed=false;
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local' && changes.blocklist?.newValue) {changed=true;apply(changes.blocklist.newValue)}
});
request('get').then(s=>{if(!changed) apply(s)}).catch(()=>show('failure'));
