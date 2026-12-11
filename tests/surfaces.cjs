const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const path=require('node:path');
const extension=path.resolve(__dirname,'../YouTube-Channel-Filter');
const channel='UC'+'a'.repeat(22);
const row=(id,tag)=>`<${tag} id="${id}"><ytd-thumbnail><a href="/watch?v=${id}">Video</a></ytd-thumbnail><ytd-channel-name><a href="/channel/${channel}">Sample</a></ytd-channel-name><div id="menu"><button>Menu</button></div></${tag}>`;
const html='<!doctype html><style>ytd-video-renderer,ytd-playlist-video-renderer,ytd-thumbnail,ytd-channel-name,ytd-watch-metadata{display:block}ytd-thumbnail{width:220px;height:80px}</style>'+row('abcdefghijk','ytd-video-renderer')+row('ABCDEFGHIJK','ytd-playlist-video-renderer')+'<ytd-item-section-renderer><a id="unknown" href="/watch?v=0123456789a">Video link</a></ytd-item-section-renderer>';
(async()=>{
  const c=await chromium.launchPersistentContext('',{channel:'msedge',ignoreDefaultArgs:['--disable-extensions'],args:['--load-extension='+extension,'--disable-extensions-except='+extension]});
  try {
    const p=await c.newPage();let requests=0;
    await c.route('https://www.youtube.com/**',r=>{
      if(new URL(r.request().url()).pathname==='/oembed'){requests++;return r.fulfill({json:{author_url:'https://www.youtube.com/channel/'+channel,author_name:'Sample'}})}
      return r.fulfill({contentType:'text/html',body:html});
    });
    await p.goto('https://www.youtube.com/feed/history');
    const button=p.locator('#abcdefghijk #menu .ycf-block');await button.waitFor();
    assert.equal(requests,0);await button.click();await p.locator('.ycf-notice button').waitFor();
    assert.equal(await p.locator('dialog[open]').count(),0);
    await p.locator('#ABCDEFGHIJK').waitFor({state:'hidden'});await p.locator('.ycf-notice button').click();
    await button.waitFor();await p.locator('#unknown + .ycf-block').click();await p.locator('.ycf-notice button').waitFor();
    await button.waitFor({state:'hidden'});assert.equal(requests,1);
    await p.reload();await p.locator('#unknown.ycf-hidden').waitFor({state:'attached'});assert.equal(requests,1);assert.equal(p.url(),'https://www.youtube.com/feed/history');
    console.log('PASS history rows, native menu placement, undo and click-only resolution of a standalone video link');
  } finally {await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
