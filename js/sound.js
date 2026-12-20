// Which band plays: the 16-bit console sampler (the default) or the studio instruments the project began with.
// `?sound=studio` (or `?sound=16`) in the address wins; otherwise the listener's last choice; otherwise 16-bit.
// The page's Sound switch calls setSound; js/genres.js and the player listen for the change.

function initial() {
  try {
    const q = new URLSearchParams(location.search).get('sound');
    if (q === 'studio' || q === '16') return q;
    return localStorage.getItem('mutt.sound') === 'studio' ? 'studio' : '16';
  } catch (e) { return '16'; }                       // no page (node, the tests) or no storage: the default
}

export let SOUND = typeof location === 'undefined' ? '16' : initial();
const listeners = [];
export function onSound(f) { listeners.push(f); }
export function setSound(mode) {
  SOUND = mode === 'studio' ? 'studio' : '16';
  try { localStorage.setItem('mutt.sound', SOUND); } catch (e) { /* private mode: the choice lasts until reload */ }
  for (const f of listeners) f(SOUND);
}
