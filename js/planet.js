// The radio's map: the planet as a pin board. Land is a grid of empty holes, every style is a small pin where it is at home,
// and the styles in the matrix now are large ones, as large as their share of it. The line is the way the music came.
import { placeOf } from './mutts.js';
import { PLACES, isLand, ROWS, COLS, STEP, WEST, NORTH } from './atlas.js';

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export class Planet {
  constructor(canvas) { this.el = canvas; this.g = canvas.getContext('2d'); this.w = 0; this.last = null; new ResizeObserver(() => { this.w = 0; if (this.last) this.draw(this.last); }).observe(canvas); }
  xy(id) { const [, lat, lon] = placeOf(id); return [((lon - WEST) / STEP) * this.c, ((NORTH - lat) / STEP) * this.c + this.top]; }
  base() {
    const w = this.el.clientWidth, dpr = Math.min(3, window.devicePixelRatio || 1); if (!w) return false;
    this.w = w; this.c = w / COLS; this.top = this.c * 1.5; this.h = this.c * (ROWS + 1.5);
    this.el.width = Math.round(w * dpr); this.el.height = Math.round(this.h * dpr); this.el.style.height = this.h + 'px';
    const b = this.bg = document.createElement('canvas'); b.width = this.el.width; b.height = this.el.height;
    const g = b.getContext('2d'); g.scale(dpr, dpr); this.dpr = dpr;
    g.fillStyle = css('--hole');
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) if (isLand(r, q)) { g.beginPath(); g.arc((q + 0.5) * this.c, (r + 0.5) * this.c + this.top, this.c * 0.34, 0, 7); g.fill(); }
    return true;
  }
  // state: { homes: [{id, color}], trail: [{id, color}], rows: [{id, share, parts: [{color, share}]}], next: {id, color} | null }
  draw(state) {
    this.last = state;
    if (!this.w && !this.base()) return;
    const g = this.g, c = this.c, small = Math.max(1.3, c * 0.3);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.el.width, this.el.height); g.drawImage(this.bg, 0, 0); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const dot = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    g.globalAlpha = 0.75; for (const s of state.homes) { const [x, y] = this.xy(s.id); dot(x, y, small, s.color); } g.globalAlpha = 1;
    // the way here, the short way round, off one edge and on at the other where it crosses the date line
    g.lineWidth = Math.max(1.2, c * 0.2); g.lineCap = 'round';
    const line = (a, b, alpha, dash) => {
      const [x0, y0] = this.xy(a), [x1, y1] = this.xy(b), W = this.w; let dx = x1 - x0; if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
      g.strokeStyle = css('--sheet'); g.globalAlpha = alpha; g.setLineDash(dash || []);
      const lift = Math.min(c * 9, Math.abs(dx) * 0.16);
      for (const off of x0 + dx > W || x0 + dx < 0 ? [0, dx > 0 ? -W : W] : [0]) { g.beginPath(); g.moveTo(x0 + off, y0); g.quadraticCurveTo(x0 + off + dx / 2, (y0 + y1) / 2 - lift, x0 + off + dx, y1); g.stroke(); }
      g.setLineDash([]); g.globalAlpha = 1;
    };
    const t = state.trail;
    for (let i = 1; i < t.length; i++) line(t[i - 1].id, t[i].id, 0.12 + 0.5 * (i / t.length) ** 2);
    if (state.next && t.length) line(t[t.length - 1].id, state.next.id, 0.5, [c * 0.5, c * 0.9]);
    for (const s of t) { const [x, y] = this.xy(s.id); dot(x, y, small * 1.5, s.color); }
    if (state.next) { const [x, y] = this.xy(state.next.id); g.strokeStyle = state.next.color; g.lineWidth = 2; g.beginPath(); g.arc(x, y, Math.max(4, c * 0.8), 0, 7); g.stroke(); }
    for (const s of state.rows.slice().sort((a, b) => b.share - a.share)) {
      const [x, y] = this.xy(s.id), r = Math.max(3, c * 0.5) + Math.sqrt(s.share) * Math.max(7, c * 1.5);
      dot(x, y, r + 1.5, css('--board')); dot(x, y, r, s.parts[0].color);
      // a mutt is cut like a pie into its parents
      let a = -Math.PI / 2; if (s.parts.length > 1) for (const p of s.parts) { const b = a + p.share * 2 * Math.PI; g.fillStyle = p.color; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, b); g.fill(); a = b; }
    }
  }
  // the style at home nearest a point on the page
  near(clientX, clientY) {
    if (!this.w) return null;
    const b = this.el.getBoundingClientRect(), x = clientX - b.left, y = clientY - b.top; let best = null, d = Infinity;
    for (const id in PLACES) { const [px, py] = this.xy(id), e = (px - x) ** 2 + (py - y) ** 2; if (e < d) { d = e; best = id; } }
    return Math.sqrt(d) < Math.max(28, this.c * 4) ? best : null;
  }
}
