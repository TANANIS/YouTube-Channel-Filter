const {chromium}=require('playwright-core'),path=require('node:path');
const extension=path.resolve(__dirname,'../YouTube-Channel-Filter');
const launch=()=>chromium.launchPersistentContext('',{channel:'msedge',headless:true,ignoreDefaultArgs:['--disable-extensions'],args:['--load-extension='+extension,'--disable-extensions-except='+extension]});
const worker=c=>c.serviceWorkers()[0]||c.waitForEvent('serviceworker');
const assert=require('node:assert/strict');
(async()=>{const c=await launch('');try{let w=await worker(c);
for(const [url,selector] of [['https://www.youtube.com/watch?v=jNQXAC9IVRw','#related .ycf-card'],['https://www.youtube.com/results?search_query=nasa','ytd-video-renderer.ycf-card']]){
const p=await c.newPage();await p.goto(url,{waitUntil:'domcontentloaded'});let card=p.locator(selector).first();await card.waitFor();await card.hover();const button=card.locator('.ycf-block');const thumb=await card.locator('.ycf-thumb').boundingBox(),box=await button.boundingBox();console.log('placement',thumb,box);assert(box.x>=thumb.x-1 && box.x+box.width<=thumb.x+thumb.width-32 && box.y>=thumb.y-1 && box.y+box.height<=thumb.y+thumb.height+1);
const before=p.url();const player=p.locator('#movie_player video').first();
const video=selector.startsWith('#related')?await player.elementHandle():null;
await button.click();await p.locator('.ycf-notice button').waitFor({timeout:5000});assert.equal(p.url(),before);await card.waitFor({state:'hidden',timeout:4000});assert(await card.evaluate(e=>e.classList.contains('ycf-hidden')));if(video){assert(await video.evaluate(e=>e.isConnected && !e.closest('.ycf-hidden')));assert.equal(await p.locator('#movie_player .ycf-block').count(),0)}console.log('stored',await w.evaluate(async()=>(await chrome.storage.local.get('blocklist')).blocklist.channels.map(c=>[c.displayName,c.channelId,c.handle])));
await p.locator('.ycf-notice button').click();await card.waitFor();console.log('PASS live',selector);await p.close()}}finally{await c.close()}})().catch(e=>{console.error(e);process.exitCode=1})
