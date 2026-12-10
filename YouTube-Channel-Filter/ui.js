const zh = {
  confirmTitle:n=>'要封鎖「'+n+'」嗎？',confirmDetail:'封鎖後會隱藏這個頻道的影片，目前的影片會繼續播放。',cancel:'取消',shortBlock:'封鎖頻道',already:'已封鎖頻道',language:'語言',coffee:'請我喝杯咖啡',
  block:'封鎖這個頻道',blocked:n=>'已封鎖：'+n,undo:'復原',unknown:'無法辨識這張卡片的頻道',
  failure:'操作失敗，請再試一次', enable:'啟用頻道篩選', search:'搜尋頻道名稱或 Handle', remove:'解除封鎖',
  count:n=>'已封鎖 '+n+' 個頻道',empty:'尚未封鎖任何頻道',noMatches:'找不到符合的頻道',
  import:'匯入 JSON',export:'匯出 JSON',invalid:'匯入失敗，請檢查 JSON 格式與版本',
  imported:r=>'新增 '+r.added+' · 重複 '+r.duplicate+' · 無效 '+r.invalid,
  unnamed:'未提供頻道名稱', title:'YouTube Channel Filter'
};
const en = {
  confirmTitle:n=>'Block '+n+'?',confirmDetail:'Videos from this channel will be hidden. The current video will keep playing.',cancel:'Cancel',shortBlock:'Block channel',already:'Channel blocked',language:'Language',coffee:'Buy me a coffee',block:'Block this channel',blocked:n=>'Blocked: '+n,
  undo:'Undo',unknown:'Could not identify this channel',failure:'Could not save this change. Try again.',
  enable:'Enable channel filtering',search:'Search by channel name or handle',remove:'Unblock',
  count:n=>n+' blocked '+(n===1?'channel':'channels'),empty:'No blocked channels yet',noMatches:'No matching channels',
  import:'Import JSON',export:'Export JSON',invalid:'Import failed. Check the JSON format and version.',
  imported:r=>'Added '+r.added+' · Duplicates '+r.duplicate+' · Invalid '+r.invalid,
  unnamed:'Unnamed channel', title:'YouTube Channel Filter'
};
export let t=zh;
export function setLanguage(language){t=language==='en'?en:zh}
export async function request(type,fields={}) {
  const reply=await chrome.runtime.sendMessage({type,...fields});
  if (!reply?.ok) throw Error(type);
  return reply.value;
}
