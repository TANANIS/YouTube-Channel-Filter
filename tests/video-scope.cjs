const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const path=require('node:path');
const extension=path.resolve(__dirname,'../YouTube-Channel-Filter');
const channel='UC'+'a'.repeat(22);
const video='abcdefghijk';
const href='/watch?v='+video;
const row=(id)=>`<ytd-video-renderer id="${id}"><ytd-thumbnail><a href="${href}">Video</a></ytd-thumbnail><ytd-channel-name><a href="/channel/${channel}">Sample</a></ytd-channel-name><div id="menu"><button>Menu</button></div></ytd-video-renderer>`;
const comment=`<ytd-comment-thread-renderer><ytd-comment-view-model><a href="/channel/${channel}">Commenter</a><a href="${href}&t=15s">0:15</a><a href="/shorts/ABCDEFGHIJK">Shorts link</a>${row('nested-comment-card')}</ytd-comment-view-model></ytd-comment-thread-renderer>`;
const html=`<!doctype html><style>ytd-video-renderer,ytd-thumbnail,ytd-channel-name,ytd-item-section-renderer,ytd-comments,ytd-text-inline-expander,ytd-backstage-post-renderer,ytd-live-chat-frame{display:block}ytd-thumbnail{width:220px;height:80px}</style>
<ytd-item-section-renderer id="feed">${row('real-card')}<a id="movable" href="/watch?v=0123456789a">Standalone video</a></ytd-item-section-renderer>
<ytd-comments id="comments">${comment}</ytd-comments>
<ytd-text-inline-expander id="description"><a href="${href}">Description link</a></ytd-text-inline-expander>
<ytd-live-chat-frame id="chat"><a href="${href}">Chat link</a></ytd-live-chat-frame>
<ytd-item-section-renderer><ytd-backstage-post-renderer id="post"><a href="${href}">Post prose link</a></ytd-backstage-post-renderer></ytd-item-section-renderer>
<div id="outside"><a href="${href}">Unrelated prose link</a></div>
<div id="movie_player"><a class="ytp-videowall-still" id="end-card" href="/watch?v=ABCDEFGHIJK">End screen</a></div>`;
(async()=>{
  const c=await chromium.launchPersistentContext('',{channel:'msedge',headless:true,ignoreDefaultArgs:['--disable-extensions'],args:['--load-extension='+extension,'--disable-extensions-except='+extension]});
  try {
    const p=await c.newPage();let requests=0;
    await c.route('https://www.youtube.com/**',r=>{
      if(new URL(r.request().url()).pathname==='/oembed'){requests++;return r.fulfill({json:{author_url:'https://www.youtube.com/channel/'+channel,author_name:'Sample'}})}
      return r.fulfill({contentType:'text/html',body:html});
    });
    await p.goto('https://www.youtube.com/watch?v='+video);
    const real=p.locator('#real-card #menu .ycf-block');
    await real.waitFor();
    await p.locator('#movable + .ycf-block').waitFor();
    await p.locator('#end-card + .ycf-block').waitFor({state:'attached'});
    const excluded='#comments,#description,#chat,#post,#outside';
    const untouched=async()=>{
      assert.equal(await p.locator(excluded).evaluateAll(nodes=>nodes.reduce((n,e)=>n+e.querySelectorAll('.ycf-block,.ycf-card,.ycf-hidden,.ycf-thumb,.ycf-frame').length,0)),0);
      assert.equal(requests,0);
    };
    await untouched();
    await real.click();await p.locator('#real-card.ycf-hidden').waitFor({state:'attached'});
    await untouched();
    await p.locator('.ycf-notice button').click();
    await real.waitFor();
    // Dynamically appended comments and relocated candidates must remain unmodified.
    await p.evaluate(({comment})=>{
      document.querySelector('#comments').insertAdjacentHTML('beforeend',comment.replace('nested-comment-card','late-comment-card'));
      document.querySelector('#comments').append(document.querySelector('#movable'));
    },{comment});
    await p.locator('#movable.ycf-card').waitFor({state:'detached'});
    await p.waitForFunction(()=>!document.querySelector('#feed .ycf-text-link'));
    await untouched();
    await p.evaluate(()=>document.querySelector('#feed').append(document.querySelector('#movable')));
    await p.locator('#movable + .ycf-block').waitFor();
    await untouched();
    console.log('PASS video scope: comments, timestamps, descriptions, chat, community prose, unrelated links, dynamic insertion/reparenting; real cards and end-screen recommendations remain supported');
  }finally{await c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
