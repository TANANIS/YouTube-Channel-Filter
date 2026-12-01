const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright-core');
(async()=>{
  const ext=path.resolve(__dirname,'../YouTube-Channel-Filter');
  const c=await chromium.launchPersistentContext('',{channel:'msedge',ignoreDefaultArgs:['--disable-extensions'],args:['--load-extension='+ext,'--disable-extensions-except='+ext]});
  try {
    const p=await c.newPage();
    await p.goto('https://www.youtube.com/results?search_query=nasa',{waitUntil:'domcontentloaded'});
    const card=p.locator('ytd-video-renderer.ycf-card').first();
    await card.waitFor();
    // Exercise the home-only code with the production inline preview, without a signed-in feed.
    await p.evaluate(()=>{history.replaceState({},'', '/');window.dispatchEvent(new Event('yt-navigate-finish'))});
    const thumb=card.locator('ytd-thumbnail').first();
    await thumb.hover();
    const stack=p.locator('ytd-video-preview .ytInlinePlayerControlsTopRightControls');
    const button=stack.locator('.ycf-native');
    await button.waitFor({timeout:20000});
    const geometry=await button.evaluate(b=>[...b.parentElement.children].map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));
    assert(geometry.length>=3);
    const [x,y,width]=geometry.at(-1);
    for(const [left,top,w,h] of geometry.slice(0,-1)){assert(Math.abs(left-x)<2 && Math.abs(w-width)<2);assert(y>=top+h-1)}
    await button.click();
    await p.locator('.ycf-notice button').waitFor();
    await card.waitFor({state:'hidden'});assert.equal(new URL(p.url()).pathname,'/');
    await p.locator('.ycf-notice button').click();await card.waitFor();
    console.log('PASS production preview, simulated home route:',JSON.stringify(geometry));
  }finally{await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
