import {request,t,setLanguage} from './ui.js';
const el=id=>document.getElementById(id);
let state,version=0;
function status(s) {el('status').textContent=s}
function render() {
  if (!state) return;
  const language=state.language==='en'?'en':'zh-TW';
  if(document.documentElement.lang!==language) status('');
  document.documentElement.lang=language;
  setLanguage(language);
  el('languageLabel').textContent=t.language;
  el('coffeeLabel').textContent=t.coffee;
  el('language').value=language;el('language').disabled=false;
  el('enableLabel').textContent=t.enable;
  el('search').placeholder=t.search;el('search').setAttribute('aria-label',t.search);
  for(const action of ['import','export']) el(action).textContent=t[action];
  el('enabled').checked=state.enabled;el('enabled').disabled=false;
  el('count').textContent=t.count(state.channels.length);
  const q=el('search').value.trim().toLowerCase();
  const rows=state.channels.filter(c=>(c.displayName+' '+(c.handle||'')).toLowerCase().includes(q))
    .sort((a,b)=>b.blockedAt.localeCompare(a.blockedAt));
  const list=document.createDocumentFragment();
  for(const c of rows) {
    const li=document.createElement('li'),info=document.createElement('div'),detail=document.createElement('small');
    info.textContent=c.displayName||t.unnamed;
    detail.textContent=[c.handle,new Date(c.blockedAt).toLocaleDateString(language)].filter(Boolean).join(' · ');
    const button=document.createElement('button');button.textContent=t.remove;
    button.addEventListener('click',async()=>{try {await request('remove',{token:c.token})}catch{status(t.failure)}});
    info.append(detail);li.append(info,button);list.append(li);
  }
  el('list').replaceChildren(list);
  el('empty').textContent=rows.length?'':state.channels.length?t.noMatches:t.empty;
}
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local' && changes.blocklist?.newValue) {version++;state=changes.blocklist.newValue;render()}
});
request('get').then(s=>{if(!version){state=s;render()}}).catch(()=>status(t.failure));
el('language').onchange=async()=>{
  el('language').disabled=true;
  try {await request('language',{value:el('language').value})} catch {status(t.failure)} finally {render()}
};
el('search').oninput=render;
el('enabled').onchange=async()=>{const value=el('enabled').checked;el('enabled').disabled=true;
  try{await request('enable',{value})}catch{status(t.failure)}finally{render()}};
el('import').onclick=()=>el('file').click();
el('file').onchange=async()=>{const f=el('file').files[0];if(!f)return;
  try {status(t.imported(await request('import',{json:await f.text()})))}catch {status(t.invalid)}
  el('file').value='';
};
el('export').onclick=async()=>{
  try {
    const data=await request('export');
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='youtube-channel-filter.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  } catch {status(t.failure)}
};
