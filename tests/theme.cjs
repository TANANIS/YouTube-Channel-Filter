const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const path=require('node:path');
const extension=path.resolve(__dirname,'../YouTube-Channel-Filter');
const channel='UC'+'a'.repeat(22),video='abcdefghijk';
const html=`<!doctype html><style>ytd-video-renderer,ytd-thumbnail,ytd-channel-name,ytd-watch-metadata{display:block}ytd-thumbnail{width:220px;height:80px}</style>
<script>window.ytInitialPlayerResponse={videoDetails:{videoId:'${video}',channelId:'${channel}',author:'Sample'}};</script>
<ytd-watch-metadata><div id="actions"><div id="top-level-buttons-computed"></div></div></ytd-watch-metadata>
<ytd-video-renderer id="card"><ytd-thumbnail><a href="/watch?v=${video}">Video</a></ytd-thumbnail><ytd-channel-name><a href="/channel/${channel}">Sample</a></ytd-channel-name><div id="menu"><button>Menu</button></div></ytd-video-renderer>
<div id="movie_player"><a class="ytp-videowall-still" href="/watch?v=ABCDEFGHIJK">End screen</a></div>`;
const color=(locator,property)=>locator.evaluate((e,p)=>getComputedStyle(e)[p],property);
const expectColor=async(l,p,v)=>assert.equal(await color(l,p),v);
(async()=>{
  const c=await chromium.launchPersistentContext('',{channel:'msedge',headless:true,ignoreDefaultArgs:['--disable-extensions'],args:['--load-extension='+extension,'--disable-extensions-except='+extension]});
  try {
    const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');
    const popup=await c.newPage();
    await popup.goto(worker.url().replace(/worker\.js$/,'popup.html'));
    await popup.locator('#enabled:enabled').waitFor();
    const page=await c.newPage();
    await c.route('https://www.youtube.com/**',r=>r.fulfill({contentType:'text/html',body:html}));
    await page.goto('https://www.youtube.com/watch?v='+video);
    const watch=page.locator('ytd-watch-metadata .ycf-block'),card=page.locator('#card #menu .ycf-block'),overlay=page.locator('#movie_player .ycf-block');
    await watch.waitFor();await card.waitFor();await overlay.waitFor({state:'attached'});
    for(const dark of [false,true,false]){
      // Site theme is deliberately opposite to the OS/browser theme.
      await page.emulateMedia({colorScheme:dark?'light':'dark'});
      await page.evaluate(d=>document.documentElement.toggleAttribute('dark',d),dark);
      const fg=dark?'rgb(241, 241, 241)':'rgb(15, 15, 15)';
      await expectColor(watch,'color',fg);await expectColor(card,'color',fg);
      await expectColor(overlay,'color','rgb(255, 255, 255)');
      await watch.click();
      const dialog=page.locator('dialog[open]');
      await dialog.waitFor();
      await expectColor(dialog,'color',fg);
      await expectColor(dialog,'backgroundColor',dark?'rgb(33, 33, 33)':'rgb(255, 255, 255)');
      await expectColor(dialog.locator('button:last-child'),'backgroundColor',fg);
      await expectColor(dialog.locator('button:last-child'),'color',dark?'rgb(15, 15, 15)':'rgb(255, 255, 255)');
      await dialog.locator('button:first-child').click();
      await dialog.waitFor({state:'detached'});
      await popup.emulateMedia({colorScheme:dark?'dark':'light'});
      await expectColor(popup.locator('body'),'backgroundColor',dark?'rgb(32, 33, 36)':'rgb(255, 255, 255)');
      for(const sel of ['#search','#language','#import','#export']) {
        await expectColor(popup.locator(sel),'color',dark?'rgb(241, 243, 244)':'rgb(23, 23, 23)');
        await expectColor(popup.locator(sel),'backgroundColor',dark?'rgb(32, 33, 36)':'rgb(255, 255, 255)');
      }
    }
    console.log('PASS light/dark site controls, confirmation contrast, overlay, live theme changes, independent browser popup theme');
  } finally {await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
