// The page's side of the iPhone and iPad app (ios/). In a browser `native` is null and everything here falls back to what a
// browser can do.
const port = typeof window !== 'undefined' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.mutt;
export const native = port ? (msg) => port.postMessage(msg) : null;
export const HOME = 'https://linglab.org/the-mutt/';

// a link that works anywhere: the app's own address means nothing outside it
export const publicLink = () => (native ? HOME + location.hash : location.href);

// Hand over a link. Resolves to what happened: 'shared' (the app's share sheet is up), 'copied', or 'failed'.
export async function giveLink() {
  if (native) { native({ cmd: 'link', url: publicLink() }); return 'shared'; }
  try { await navigator.clipboard.writeText(location.href); return 'copied'; } catch (e) { return 'failed'; }
}

// Save a file: a download in a browser, the share sheet in the app. In pieces, because a song as WAV is tens of megabytes.
export async function giveFile(blob, name) {
  if (!native) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); return;
  }
  native({ cmd: 'file', name });
  const PART = 3 * 2 ** 18;      // a multiple of three, so that the base64 pieces have no padding inside
  for (let i = 0; i < blob.size; i += PART) {
    const b = new Uint8Array(await blob.slice(i, i + PART).arrayBuffer()); let s = '';
    for (let j = 0; j < b.length; j += 32768) s += String.fromCharCode.apply(null, b.subarray(j, j + 32768));
    native({ cmd: 'part', data: btoa(s) });
  }
  native({ cmd: 'done' });
}
let last = 0;
export const tick = () => { if (!native) return; const t = performance.now(); if (t - last > 25) { last = t; native({ cmd: 'tick' }); } };
