// Run with playwright-core available to Node. Uses a disposable Edge profile.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const extension=path.resolve(__dirname,'../YouTube-Channel-Filter');
const A='UC'+'a'.repeat(22),B='UC'+'b'.repeat(22);
const card=(id,author,video=id)=>`<ytd-rich-item-renderer id="${id}"><ytd-rich-grid-media><ytd-thumbnail><a href="/watch?v=${video}">Video</a></ytd-thumbnail><ytd-channel-name><a href="/channel/${author}">同名頻道</a></ytd-channel-name></ytd-rich-grid-media></ytd-rich-item-renderer>`;
const html='<style>main{display:grid;grid-template-columns:repeat(3,250px)}ytd-rich-item-renderer,ytd-thumbnail,ytd-channel-name,ytd-rich-grid-media{display:block}ytd-thumbnail{height:100px;background:#ddd}</style><main>'+card('one',A)+card('two',A)+card('other',B)+'</main>';
const until=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:7000});
async function hidden(p,id,value){await until(p,([id,v])=>document.getElementById(id)?.classList.contains('ycf-hidden')===v,[id,value])}
async function click(p,id){await p.locator('#'+id).hover();await p.locator('#'+id+' .ycf-block').click()}
(async()=>{const profile=await fs.mkdtemp(path.join(os.tmpdir(),'ycf-test-'));let c;
async function launch(){
  c=await chromium.launchPersistentContext(profile,{channel:'msedge',headless:true,ignoreDefaultArgs:['--disable-extensions'],args:['--load-extension='+extension,'--disable-extensions-except='+extension]});
  await c.route('https://www.youtube.com/**',r=>r.fulfill({contentType:'text/html',body:html}));
  return c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');
}
try{
  const w=await launch(),base=w.url().replace(/worker\.js$/,'');
  const p=await c.newPage(),q=await c.newPage(),popup=await c.newPage();
  await Promise.all([p.goto('https://www.youtube.com/'),q.goto('https://www.youtube.com/'),popup.goto(base+'popup.html')]);
  await p.locator('#one .ycf-block').focus();await p.keyboard.press('Enter');await hidden(p,'one',true);await hidden(p,'two',true);await hidden(p,'other',false);await hidden(q,'one',true);
  assert.equal(p.url(),'https://www.youtube.com/');
  await p.locator('.ycf-notice button').click();await hidden(q,'one',false);
  await click(p,'one');await hidden(q,'one',true);await p.reload();await hidden(p,'one',true);
  await p.evaluate(markup=>document.querySelector('main').insertAdjacentHTML('beforeend',markup),card('late',A));
  await hidden(p,'late',true);
  assert.equal(await p.locator('#other').evaluate(e=>e.offsetLeft),await p.locator('main').evaluate(e=>e.offsetLeft));
  await p.evaluate(()=>{history.pushState({},'','/feed/subscriptions');window.dispatchEvent(new Event('yt-navigate-finish'))});await hidden(p,'late',true);
  await p.evaluate(()=>{history.back()});await p.waitForURL('https://www.youtube.com/');await hidden(p,'late',true);
  await p.locator('#late ytd-thumbnail a').evaluate(e=>e.href='/watch?v=changedFirst');
  await hidden(p,'late',false);await click(p,'late');await p.getByText('無法辨識這張卡片的頻道').waitFor();
  await p.locator('#late').evaluate((e,b)=>{e.querySelector('ytd-thumbnail a').href='/watch?v=new';e.querySelector('ytd-channel-name a').href='/channel/'+b;
    for(let i=0;i<20;i++) e.append(document.createElement('span'))},B);
  await hidden(p,'late',false);assert.equal(await p.locator('#late .ycf-block').count(),1);
  await popup.locator('#enabled').uncheck();await hidden(q,'one',false);await popup.locator('#enabled').check();await hidden(q,'one',true);
  await popup.locator('#search').fill('absent');await popup.getByText('找不到符合的頻道').waitFor();await popup.locator('#search').fill('');
  const download=popup.waitForEvent('download');await popup.locator('#export').click();
  const backup=JSON.parse(await fs.readFile(await (await download).path(),'utf8'));assert.equal(backup.channels[0].channelId,A);
  await popup.locator('li button').click();await hidden(q,'one',false);
  await popup.locator('#file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await popup.getByText('新增 1 · 重複 0 · 無效 0').waitFor();await hidden(q,'one',true);
  await popup.locator('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{')});
  await popup.getByText('匯入失敗，請檢查 JSON 格式與版本').waitFor();await hidden(q,'one',true);
  await p.locator('#other ytd-channel-name a').evaluate(e=>e.removeAttribute('href'));await click(p,'other');await p.getByText('無法辨識這張卡片的頻道').waitFor();
  await q.evaluate(markup=>{document.querySelector('main').insertAdjacentHTML('beforeend',markup)},'<ytd-reel-item-renderer id="short"><a href="/shorts/video">Short</a><ytd-channel-name><a href="/@sample">Sample</a></ytd-channel-name></ytd-reel-item-renderer>');
  await click(q,'short');await hidden(q,'short',true);
  await q.locator('#short').evaluate((e,b)=>{
    e.data={videoId:'video',ownerText:{runs:[{text:'Sample',navigationEndpoint:{browseEndpoint:{browseId:b,canonicalBaseUrl:'/@sample'}}}]}};
    e.append(document.createElement('span'));
  },B);
  await until(popup,()=>document.querySelectorAll('li').length===2);
  await hidden(q,'other',true);
  await q.locator('.ycf-notice button').click();await hidden(q,'other',false);
  await q.locator('#short').evaluate(e=>e.remove());
  // Fill real local storage to prove a rejected commit never hides a card.
  await w.evaluate(async()=>{
    const space=chrome.storage.local.QUOTA_BYTES-await chrome.storage.local.getBytesInUse(null);
    await chrome.storage.local.set({padding:'x'.repeat(space-20)});
  });
  await click(q,'other');await q.getByText('操作失敗，請再試一次').waitFor();await hidden(q,'other',false);
  assert.equal(await q.locator('.ycf-notice button').count(),0);
  await w.evaluate(()=>chrome.storage.local.remove('padding'));
  await popup.locator('#language').selectOption('en');
  await popup.getByText('1 blocked channel',{exact:true}).waitFor();
  await q.locator('#other button[aria-label="Block this channel"]').waitFor({state:'attached'});
  await click(q,'other');await q.getByRole('button',{name:'Undo',exact:true}).waitFor();
  await q.getByRole('button',{name:'Undo',exact:true}).click();await hidden(q,'other',false);
  await popup.reload();await popup.getByLabel('Language',{exact:true}).waitFor();
  assert.equal(await popup.locator('#language').inputValue(),'en');
  await c.route('https://buymeacoffee.com/tananis',r=>r.fulfill({body:'test destination'}));
  const opened=c.waitForEvent('page');await popup.getByRole('link',{name:'Buy me a coffee'}).click();
  const coffee=await opened;await coffee.waitForURL('https://buymeacoffee.com/tananis');await coffee.close();
  await popup.locator('#language').selectOption('zh-TW');await popup.getByRole('link',{name:'請我喝杯咖啡'}).waitFor();
  const cdp=await c.newCDPSession(popup);await cdp.send('ServiceWorker.enable');await cdp.send('ServiceWorker.stopAllWorkers');
  await popup.reload();await popup.getByText('已封鎖 1 個頻道').waitFor();
  await c.close();await launch();const reopened=await c.newPage();await reopened.goto('https://www.youtube.com/');await hidden(reopened,'one',true);
  console.log('PASS Chromium fixture: grid, undo, two tabs, reload, appended/reused cards, SPA/back, switch, popup, import/export, unknown identity, worker/browser restart');
}finally{await c?.close();await fs.rm(profile,{recursive:true,force:true,maxRetries:4})}
})().catch(e=>{console.error(e);process.exitCode=1});
