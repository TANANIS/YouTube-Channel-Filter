/** @typedef {{channelId:string|null,handle:string|null,displayName:string}} Identity */
export const channelId = value => typeof value === 'string' && /^UC[A-Za-z0-9_-]{22}$/.test(value) ? value : null;
export function handle(value) {
  if (typeof value !== 'string') return null;
  const s = value.normalize('NFC').toLowerCase();
  return /^@[\p{L}\p{M}\p{N}_.·-]{1,75}$/u.test(s) ? s : null;
}
export function channelLink(value) {
  if (!value) return {};
  try {
    const u = new URL(value, 'https://www.youtube.com');
    if (u.origin !== 'https://www.youtube.com') return {};
    const path = decodeURIComponent(u.pathname).replace(/\/$/, '');
    return {channelId: channelId(path.match(/^\/channel\/([^/]+)$/)?.[1]), handle: handle(path.slice(1))};
  } catch { return {}; }
}
/** Only combine owner evidence from the same card. Conflicts fail closed. */
export function resolve(sources) {
  const ids = new Set(sources.map(s => channelId(s.channelId)).filter(Boolean));
  const handles = new Set(sources.map(s => handle(s.handle)).filter(Boolean));
  if (ids.size > 1 || handles.size > 1 || !(ids.size || handles.size)) return null;
  return {channelId:[...ids][0] || null, handle:[...handles][0] || null,
    displayName:sources.find(s => typeof s.displayName === 'string' && s.displayName.trim())?.displayName.trim().slice(0,256) || ''};
}
export function index(channels) {
  return {ids:new Set(channels.map(c=>c.channelId).filter(Boolean)), temporary:new Set(channels.filter(c=>!c.channelId).map(c=>c.handle))};
}
export function matches(idx, owner) {
  return !!owner && (owner.channelId ? idx.ids.has(owner.channelId) : idx.temporary.has(owner.handle));
}
