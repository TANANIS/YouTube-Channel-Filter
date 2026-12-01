// Read only the author endpoint of the requested video renderer, in its own JS world.
document.addEventListener('ycf-read-owner',event=>{
  const el=event.target;
  if (!(el instanceof HTMLElement) || !el.matches('yt-lockup-view-model,ytd-video-renderer,ytd-compact-video-renderer,ytd-rich-grid-media,ytd-grid-video-renderer,ytd-reel-item-renderer')) return;
  let d;
  try {
    const model=el.componentProps?.data;
    d=(typeof model==='function'?model():model) || el.data;
  } catch {return}
  if (!d) return;
  const meta=d.metadata?.lockupMetadataViewModel;
  let endpoints=[];
  if (meta) {
    const cmd=meta.image?.decoratedAvatarViewModel?.rendererContext?.commandContext?.onTap?.innertubeCommand;
    if (cmd) endpoints.push({endpoint:cmd,name:meta.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content});
  } else {
    const runs=(d.ownerText || d.longBylineText || d.shortBylineText)?.runs || [];
    endpoints=runs.filter(r=>r.navigationEndpoint?.browseEndpoint).map(r=>({endpoint:r.navigationEndpoint,name:r.text}));
  }
  const owners=endpoints.map(({endpoint,name})=>({channelId:endpoint.browseEndpoint?.browseId,
    url:endpoint.browseEndpoint?.canonicalBaseUrl || endpoint.commandMetadata?.webCommandMetadata?.url,displayName:name}));
  el.dispatchEvent(new CustomEvent('ycf-owner',{detail:JSON.stringify({video:d.contentId||d.videoId,owners})}));
},true);
