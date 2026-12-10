import {channelId,handle} from './identity.js';
export const empty = () => ({schemaVersion:1,enabled:true,channels:[]});
function identity(c) {
  if (!c || (c.channelId != null && !channelId(c.channelId)) || (c.handle != null && !handle(c.handle))) return null;
  const id = channelId(c.channelId), h = handle(c.handle);
  if (!id && !h) return null;
  return {channelId:id,handle:h,displayName:typeof c.displayName==='string'?c.displayName.trim().slice(0,256):''};
}
function schema(s) {
  if (s?.schemaVersion!==1 || !Array.isArray(s.channels) || typeof s.enabled!=='boolean') throw Error('schema');
  return s;
}
function merge(rows, c, live) {
  const existing = rows.find(r=>c.channelId ? r.channelId===c.channelId : !r.channelId && r.handle===c.handle);
  const temp = c.channelId && c.handle && rows.find(r=>!r.channelId && r.handle===c.handle);
  // A different permanent owner is evidence that this alias has changed hands.
  const promote = temp && live && !rows.some(r=>r.channelId && r.channelId!==c.channelId && r.handle===c.handle);
  if (existing || promote) {
    if (promote) {
      Object.assign(temp,{channelId:c.channelId,displayName:c.displayName||temp.displayName});
      if (existing) {
        if(temp.lookedUpVideos) existing.lookedUpVideos=[...new Set([...(existing.lookedUpVideos||[]),...temp.lookedUpVideos])];
        rows.splice(rows.indexOf(temp),1);
      }
    }
    if (existing && live && c.channelId) {
      existing.handle = c.handle || existing.handle;
      existing.displayName = c.displayName || existing.displayName;
    }
    return null;
  }
  rows.push({...c,token:crypto.randomUUID()});
  return rows.at(-1).token;
}
/** Serialize the entire read/modify/write operation, including failed writes. */
export function repository(storage) {
  let queue = Promise.resolve();
  async function run(m) {
    const raw = (await storage.get('blocklist')).blocklist;
    const state = raw===undefined ? empty() : schema(raw);
    if (m.type==='get') return state;
    if (m.type==='export') return {schemaVersion:state.schemaVersion,enabled:state.enabled,channels:state.channels.map(({token,lookedUpVideos,...c})=>c)};
    const before = JSON.stringify(state);
    let result = {};
    if (m.type==='block' || m.type==='upgrade') {
      const c = identity(m.owner);
      if (!c) throw Error('identity');
      if (!state.enabled) throw Error('paused');
      if (m.type==='block' || (c.channelId && c.handle && state.channels.some(r=>!r.channelId && r.handle===c.handle)
        && !state.channels.some(r=>r.channelId && r.handle===c.handle && r.channelId!==c.channelId))) {
        result.token = merge(state.channels,{...c,blockedAt:new Date().toISOString()},true);
        if(m.type==='block' && typeof m.lookedUpVideo==='string' && /^[A-Za-z0-9_-]{11}$/.test(m.lookedUpVideo)) {
          const row=state.channels.find(r=>c.channelId?r.channelId===c.channelId:!r.channelId && r.handle===c.handle);
          row.lookedUpVideos=[...new Set([...(row.lookedUpVideos||[]),m.lookedUpVideo])];
        }
      }
    } else if (m.type==='language' && ['zh-TW','en'].includes(m.value)) {
      state.language=m.value;
    } else if (m.type==='remove') {
      state.channels = state.channels.filter(r=>r.token!==m.token);
    } else if (m.type==='enable' && typeof m.value==='boolean') {
      state.enabled = m.value;
    } else if (m.type==='import') {
      const input = schema(JSON.parse(m.json));
      result = {added:0,duplicate:0,invalid:0};
      for (const row of input.channels) {
        const c = identity(row);
        if (!c || typeof row.blockedAt!=='string' || !Number.isFinite(Date.parse(row.blockedAt))) { result.invalid++; continue; }
        const token = merge(state.channels,{...c,blockedAt:new Date(row.blockedAt).toISOString()},false);
        result[token?'added':'duplicate']++;
      }
    } else throw Error('operation');
    if (JSON.stringify(state)!==before) await storage.set({blocklist:state});
    return result;
  }
  return m => {const next=queue.then(()=>run(m)); queue=next.catch(()=>{}); return next;};
}
