// Read only the author endpoint of the requested video renderer, in its own JS world.
(() => {
const indexes=new WeakMap();
function indexedModel(data,video) {
  if(!data || typeof data!=='object') return null;
  if(!indexes.has(data)) {
    const index=new Map(),seen=new WeakSet(),pending=[data];
    while(pending.length) {
      const node=pending.pop();
      if(!node || typeof node!=='object' || seen.has(node)) continue;
      seen.add(node);
      const model=node.lockupViewModel || node.videoRenderer || node.compactVideoRenderer ||
        node.playlistVideoRenderer || node.playlistPanelVideoRenderer || node.endScreenVideoRenderer;
      if(model) {index.set(model.contentId || model.videoId,model);continue}
      for(const child of Object.values(node)) if(child && typeof child==='object') pending.push(child);
    }
    indexes.set(data,index);
  }
  return indexes.get(data).get(video);
}
document.addEventListener('ycf-read-player',e=>{
  const player=e.target;
  if(!player.matches?.('.html5-video-player,#movie_player')) return;
  const video=player.getVideoData?.()?.video_id || player.getPlayerResponse?.()?.videoDetails?.videoId;
  if(video) player.dispatchEvent(new CustomEvent('ycf-player-video',{detail:video}));
},true);
document.addEventListener('ycf-read-owner',event=>{
  const el=event.target;
  if (!(el instanceof HTMLElement)) return;
  if(el.matches('#movie_player,ytd-watch-metadata,ytd-reel-video-renderer,ytd-reel-video-renderer-cow')) {
    const player=el.matches('ytd-reel-video-renderer,ytd-reel-video-renderer-cow')?el.querySelector('#shorts-player,.html5-video-player'):document.querySelector('#movie_player');
    const video=event.detail;
    const info=[player?.getPlayerResponse?.()?.videoDetails,window.ytInitialPlayerResponse?.videoDetails].find(d=>d?.videoId===video && d.channelId);
    if(info) el.dispatchEvent(new CustomEvent('ycf-owner',{detail:JSON.stringify({video,owners:[{channelId:info.channelId,displayName:info.author}]})}));
    return;
  }
  // Only these channel tabs consist of the channel's own uploads. Featured shelves can mix authors.
  const tab=location.pathname.match(/^\/(channel\/[^/]+|@[^/]+)\/(videos|shorts|streams)\/?$/);
  if(tab && el.closest('ytd-rich-grid-renderer')) {
    const meta=el.closest('ytd-browse')?.data?.metadata?.channelMetadataRenderer;
    const matchesPath=[meta?.channelUrl,meta?.vanityChannelUrl,...(meta?.ownerUrls||[])].some(url=>{
      if (!url) return false;
      try {const u=new URL(url);return u.hostname==='www.youtube.com' && decodeURIComponent(u.pathname).toLowerCase()==='/'+decodeURIComponent(tab[1]).toLowerCase()} catch{return false}
    });
    const link=el.querySelector('a[href^="/watch?"],a[href^="/shorts/"]');
    if(meta?.externalId && matchesPath && link) {
      const u=new URL(link.href),video=u.searchParams.get('v')||u.pathname.split('/')[2];
      const url=meta.vanityChannelUrl && new URL(meta.vanityChannelUrl).pathname;
      el.dispatchEvent(new CustomEvent('ycf-owner',{detail:JSON.stringify({video,owners:[{channelId:meta.externalId,url,displayName:meta.title}]})}));
      return;
    }
  }
  let d;
  try {
    const model=el.componentProps?.data;
    d=(typeof model==='function'?model():model) || el.data;
  } catch {return}
  if (!d || !(d.contentId || d.videoId)) {
    const data=el.closest('ytd-browse,ytd-search,ytd-watch-flexy')?.data;
    d=indexedModel(data?.contents || data?.response?.contents,event.detail) || indexedModel(window.ytInitialData?.contents,event.detail);
  }
  if(!d) return;
  const meta=d.metadata?.lockupMetadataViewModel;
  let endpoints=[];
  if (meta) {
    const cmd=meta.image?.decoratedAvatarViewModel?.rendererContext?.commandContext?.onTap?.innertubeCommand;
    const text=meta.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text;
    for(const run of text?.commandRuns || []) {
      const endpoint=run.onTap?.innertubeCommand;
      if(endpoint?.browseEndpoint?.browseId?.startsWith('UC')) endpoints.push({endpoint,name:text.content});
    }
    if (cmd) endpoints.push({endpoint:cmd,name:meta.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content});
  } else {
    const runs=(d.ownerText || d.longBylineText || d.shortBylineText)?.runs || [];
    endpoints=runs.filter(r=>r.navigationEndpoint?.browseEndpoint).map(r=>({endpoint:r.navigationEndpoint,name:r.text}));
  }
  const owners=endpoints.map(({endpoint,name})=>({channelId:endpoint.browseEndpoint?.browseId,
    url:endpoint.browseEndpoint?.canonicalBaseUrl || endpoint.commandMetadata?.webCommandMetadata?.url,displayName:name}));
  el.dispatchEvent(new CustomEvent('ycf-owner',{detail:JSON.stringify({video:d.contentId||d.videoId,owners})}));
},true);

})();
