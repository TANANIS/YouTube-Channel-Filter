const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright-core');
const extension=path.resolve(__dirname,'../YouTube-Channel-Filter');
const launch=()=>chromium.launchPersistentContext('',{channel:'msedge',ignoreDefaultArgs:['--disable-extensions'],args:['--load-extension='+extension,'--disable-extensions-except='+extension]});
const worker=c=>c.serviceWorkers()[0]||c.waitForEvent('serviceworker');
const screenshots=process.argv[2];
(async()=>{const c=await launch('');try{let w=await worker(c);for(const [r,sel,file,active] of [
['watch?v=sdqmf-ZuWJ4','ytd-watch-metadata .ycf-playing','01-watch',true],
['shorts/k5Z7sFwFF7Q','reel-action-bar-view-model .ycf-short','02-shorts',true],
['playlist?list=UULA_DiR1FfKNvjuUpBHmylQ','yt-lockup-view-model .ycf-action','03-playlist',false],
['@NASA/videos','ytd-rich-grid-renderer .ycf-action','',false]]){
let p=await c.newPage();try{
await p.setViewportSize({width:1280,height:800});
await p.goto('https://www.youtube.com/'+r,{waitUntil:'domcontentloaded',timeout:35000});
let btn=p.locator(sel).first();await btn.waitFor({timeout:12000});await btn.scrollIntoViewIfNeeded();
if(r.startsWith('watch')) await p.evaluate(()=>window.scrollBy(0,150));
if(active) {
  await p.evaluate(()=>{const v=document.querySelector('video');if(v && Number.isFinite(v.duration) && v.duration>12)v.currentTime=v.duration>120?v.duration*.45:Math.min(v.duration*.32,18)});
  await p.waitForTimeout(950);
}
await btn.hover();await p.waitForTimeout(450);
if(file && screenshots) await p.screenshot({path:path.join(screenshots,file+'.png')});
await btn.click();
if(active) {
  const dialog=p.getByRole('dialog');await dialog.waitFor();
  if(file==='01-watch') {
    assert(await btn.evaluate(b=>!!b.closest('ytd-watch-metadata #actions')));
    assert.equal(await p.locator('ytd-watch-metadata #owner .ycf-block').count(),0);
    if(screenshots) await p.screenshot({path:path.join(screenshots,'04-confirm.png')});
  }
  assert.equal(await w.evaluate(async()=>(await chrome.storage.local.get('blocklist')).blocklist?.channels.length||0),0);
  await dialog.getByRole('button',{name:'取消'}).click();
  assert.equal(await w.evaluate(async()=>(await chrome.storage.local.get('blocklist')).blocklist?.channels.length||0),0);
  await btn.click();await dialog.getByRole('button',{name:'封鎖頻道',exact:true}).click();
}
await p.locator('.ycf-notice button').waitFor({timeout:7000});
let rows=await w.evaluate(async()=>(await chrome.storage.local.get('blocklist')).blocklist.channels);
assert.equal(rows.length,1);console.log(r,rows.map(c=>[c.displayName,c.channelId,c.handle]));
if(active) {await btn.waitFor();assert.equal(await p.locator('video:visible').count()>0,true)}
else await btn.waitFor({state:'hidden',timeout:4000});
await p.locator('.ycf-notice button').click();await btn.waitFor();
if(file==='01-watch'){
  await p.locator('#movie_player .ytp-fullscreen-button').click({force:true});
  const full=p.locator('.ytp-right-controls .ycf-player');
  await full.waitFor();await full.focus();await p.keyboard.press('Enter');await p.getByRole('dialog').waitFor();
  await p.keyboard.press('Escape');await p.getByRole('dialog').waitFor({state:'detached'});
  assert.equal(await w.evaluate(async()=>(await chrome.storage.local.get('blocklist')).blocklist?.channels.length||0),0);
}
} catch(e){console.error('FAILED',r,e.message);process.exitCode=1}finally{await p.close()}}}finally{await c.close()}})().catch(e=>{console.error(e);process.exitCode=1})
