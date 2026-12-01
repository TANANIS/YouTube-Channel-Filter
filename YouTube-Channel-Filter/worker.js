import {repository} from './repo.js';
const dispatch = repository(chrome.storage.local);
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if (sender.id !== chrome.runtime.id) return;
  dispatch(message).then(value=>reply({ok:true,value}),()=>reply({ok:false}));
  return true;
});
