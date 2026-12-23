// Nine: "Chart run" splash. A blank screen, a price line draws across, the first candle drops from it. The camera
// rides the chart, then the last three candles become the N.
// Canvas 2D with a real perspective camera and accumulated motion blur. draw(t) is a pure function of time in seconds.
// Usage: const s = mount(hostElement); s.draw(0.8);     mount(hostElement, { colors: LIGHT, login: false }) for light mode

const W = 360, H = 800, BG = [6, 8, 9], WHITE = [255, 255, 255];
export const MONO = { up: [255, 255, 255], down: [134, 137, 141], haze: 0.075 };      // alternative: rising white, falling grey
export const MARKET = { up: [18, 214, 107], down: [255, 59, 48], haze: 0.17 };        // default: green and red
// Light mode, the same colours as splash/rive/editable-light: white screen, Nine green and red, grey lines, black N.
const GREEN = [107, 199, 66], RED = [255, 62, 62];
export const LIGHT = {
  up: GREEN, down: RED, sides: new Map([[GREEN, [62, 159, 36]], [RED, [191, 36, 36]]]), wicks: new Map([[GREEN, [72, 185, 40]], [RED, [227, 47, 47]]]),
  bg: [255, 255, 255], ink: [18, 18, 18], line: [110, 117, 120], haze: 0.2, hazeDown: 0.12, fog: 0.55, grid: 0.2, open: 1, close: 0.42, glow: 0.26, grain: 0, near: false // blurred prices close to the camera look like smudges on white
};
// Anything a colour set leaves out falls back to dark mode.
const DARK = { bg: BG, ink: WHITE, line: WHITE, fog: 0.82, grid: 0.075, open: 0.8, close: 0.2, glow: 0.55, grain: 0.032 };
const TAN = Math.tan((9.9 * Math.PI) / 180);          // the logo's italic angle; every candle keeps it

/* ---------- easing ---------- */
const c01 = x => Math.max(0, Math.min(1, x));
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const bez = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = t => ((ax * t + bx) * t + cx) * t, sy = t => ((ay * t + by) * t + cy) * t;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 20; i++) { t = (lo + hi) / 2; if (sx(t) < x) lo = t; else hi = t; } return sy(t); };
};
const EXPO = bez(0.16, 1, 0.3, 1), SHARP = bez(0.76, 0, 0.24, 1), SOFT = bez(0.45, 0, 0.55, 1), LAND = bez(0.5, 0, 0.1, 1);
const AWAY = bez(0.6, 0, 1, 0.7), GLIDE = bez(0.3, 0.2, 0.6, 0.9);
const seg = (t, a, b, ease) => ease(c01((t - a) / (b - a)));

/* ---------- the chart: a fall, a turn, a run ---------- */
const STEP = 52, BODY = 30, WICK = 4.5;
const MOVES = [-96, -128, -108, -36, 58, -20, 96, 128, 196, 310];
const WICKS = [[0, 8], [10, 6], [16, 12], [20, 10], [10, 14], [22, 16], [10, 12], [10, 8], [12, 8], [14, 10]]; // above, below
// Spacing allows for the italic lean, so the gap between neighbours stays even however tall they get.
const CANDLES = []; { let p = 0, x = 0; MOVES.forEach((m, i) => { if (i) x += STEP + ((m + MOVES[i - 1]) / 2) * TAN; CANDLES.push({ x, o: p, c: p + m, up: m > 0, wt: WICKS[i][0], wb: WICKS[i][1] }); p += m; }); }
const LAST = CANDLES[CANDLES.length - 1];

/* ---------- the N, in logo units, placed in the chart right after the last candle ---------- */
const NC = [37.43, 32.665], K = BODY / 12.13;
const OX = LAST.x + ((LAST.c - LAST.o) / 2) * TAN + STEP - 6.08 * K, OY = LAST.c;      // the left candle opens where the run closed
const nw = p => [OX + p[0] * K, OY + (65.33 - p[1]) * K];
const NCW = nw(NC);
const N_DIAG = [[18.52, 0], [27.75, 0], [57.24, 60], [56.35, 65.33], [46.71, 65.33], [17.45, 6.05]];
const MID = [[0, -1], [0, 1], [60, 1], [65.33, 1], [65.33, -1], [6.05, -1]].map(([y, s]) => [NC[0] + (NC[1] - y) * TAN + s * 6.065, y]);

/* ---------- timing ---------- */
// PACE stretches the whole story: 1 is the original cut, higher is slower. The Login buttons keep their own speed.
const PACE = 1.25, BUTTONS = 1.5 * PACE;
export const RUN = { line: 0.12, first: 0.24, end: 1.07, lock: 1.63 }; // story time, before PACE. Blank until `line`
const RUN_END = 1.68 * PACE; // the N is finished, in seconds
const printed = t => { const d = Math.max(0, t - RUN.first); return 8.8 * d + 3.91 * d * d; };   // candles printed so far; speeds up
const lead = t => Math.min(CANDLES.length, printed(t));
const grown = (i, n) => c01((n - i) * 1.2);
const xAt = n => { const i = Math.max(0, Math.min(CANDLES.length - 2, Math.floor(n))); return lerp(CANDLES[i].x, CANDLES[i + 1].x, n - i); };
const priceAt = n => { const i = Math.min(CANDLES.length - 1, Math.floor(n)), c = CANDLES[i]; return n >= CANDLES.length ? LAST.c : lerp(c.o, c.c, grown(i, n)); };

// The camera is a damped follower, so it lags the price a little. Simulated once, then read back by time.
const DT = 1 / 240, PRE = 0.5, TRACK = [];
{ let y = priceAt(0), v = 0; const w = 15;
  for (let t = -PRE; t <= 2.6; t += DT) { const target = priceAt(lead(Math.max(0, t))); v += (w * w * (target - y) - 2 * w * v) * DT; y += v * DT; TRACK.push(y); } }
const followY = t => { const f = Math.max(0, Math.min(TRACK.length - 1.001, (t + PRE) / DT)), i = Math.floor(f); return lerp(TRACK[i], TRACK[i + 1], f - i); };

const camera = t => {
  const n = printed(Math.min(t, 1.15));
  const wake = seg(t, 0.17, 0.62, SOFT); // from a flat line to a 3D chart
  const turn = seg(t, 0.4, 0.76, SOFT), rise = seg(t, 0.7, 1.05, SOFT), land = seg(t, 1.06, RUN.lock, LAND), flat = (1 - land) * wake;
  const three = (a, b, c) => lerp(lerp(a, b, turn), c, rise); // falling, turning, running
  return {
    x: lerp(lerp(CANDLES[0].x, xAt(n - 1) + three(-14, -8, -6), wake), NCW[0], land), y: lerp(followY(t) + three(16, -6, 46) * wake, NCW[1], land),
    yaw: three(0.78, 0.46, 0.62) * flat, pitch: three(-0.2, 0.04, 0.42) * flat, roll: three(0.08, 0, -0.07) * flat,
    zoom: lerp(lerp(1.9, three(1.34, 1.86, 1.3), wake), 1.5 / K, land), sy: lerp(three(400, 430, 360), 305, land), depth: 13 * flat
  };
};

const D = 460; // camera distance from the look-at point
const projector = cam => {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  return (x, y, z = 0) => {
    const X = x - cam.x, Y = y - cam.y, X1 = X * cy + z * sy, Z1 = z * cy - X * sy, Y2 = Y * cp - Z1 * sp, Z2 = Y * sp + Z1 * cp, d = D + Z2;
    if (d < 70) return null;
    const p = (D / d) * cam.zoom, a = X1 * p, b = -Y2 * p;
    return [W / 2 + a * cr - b * sr, cam.sy + a * sr + b * cr, d];
  };
};

/* ---------- floating prices at different depths ---------- */
const rnd = (() => { let s = 9; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();
const SPREAD = Array.from({ length: 46 }, (_, i) => {
  const x = -260 + (i / 46) * (LAST.x + 500) + rnd() * 90, near = i % 6 === 0, z = near ? -190 - rnd() * 90 : 120 + rnd() * 620;
  const at = priceAt(Math.max(0, Math.min(CANDLES.length - 0.1, x / STEP)));
  return { x, y: at + (rnd() - 0.45) * 760, z, near, size: near ? 26 : 15 + rnd() * 9, blur: near ? 7 : 0.6 + Math.min(4, z / 170), a: near ? 0.2 : 0.42 - z / 2400, text: (900 + rnd() * 98).toFixed(2) };
});
// where two prices would overlap as the camera rides past, keep the nearer, brighter one
const NOTES = []; {
  const VIEWS = Array.from({ length: 26 }, (_, i) => { const cam = camera(0.3 + i * 0.04); return [cam, projector(cam)]; });
  const boxes = o => VIEWS.map(([cam, P]) => { const p = P(o.x, o.y, o.z); if (!p || p[0] < -60 || p[0] > W + 60 || p[1] < -40 || p[1] > H + 40) return null; const k = (D / p[2]) * cam.zoom; return [p[0], p[1], o.text.length * o.size * 0.28 * k, o.size * 0.45 * k]; });
  const kept = [];
  [...SPREAD].sort((a, b) => a.z - b.z).forEach(o => {
    const mine = boxes(o), clash = !o.near && kept.some(k => k.some((b, i) => b && mine[i] && Math.abs(b[0] - mine[i][0]) < b[2] + mine[i][2] && Math.abs(b[1] - mine[i][1]) < b[3] + mine[i][3]));
    if (!clash) { NOTES.push(o); if (!o.near) kept.push(mine); }
  });
}
const sprites = new Map();
const sprite = (n, ink) => { // blurred text through a shadow, which every browser supports
  if (!sprites.has(ink)) sprites.set(ink, new Map());
  const done = sprites.get(ink); if (done.has(n)) return done.get(n);
  const c = document.createElement("canvas"), s = 2, w = n.text.length * n.size * 0.62 + n.blur * 6, h = n.size * 1.4 + n.blur * 6;
  c.width = Math.ceil(w * s); c.height = Math.ceil(h * s);
  const g = c.getContext("2d"); g.font = `500 ${n.size * s}px Geist, system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.shadowColor = ink; g.shadowBlur = n.blur * s * 2; g.shadowOffsetX = 10000; g.fillStyle = ink; g.fillText(n.text, c.width / 2 - 10000, c.height / 2);
  const out = { c, w, h }; done.set(n, out); return out;
};

/* ---------- drawing ---------- */
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const poly = (g, P, fill) => { if (P.some(p => !p)) return; g.fillStyle = fill; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
const slab = (g, P, shape, color, depth, th = DARK) => { // a flat face with a darker side, so the camera angle reads
  const F = shape.map(p => P(p[0], p[1], 0)); if (F.some(p => !p)) return;
  const dist = F.reduce((a, p) => a + p[2], 0) / F.length, fog = c01((dist - D * 1.02) / 560) * th.fog, face = mix(color, th.bg, fog), own = th.sides?.get(color);
  if (depth > 0.2) { const B = shape.map(p => P(p[0], p[1], depth)); const side = rgb(own ? mix(own, th.bg, fog) : mix(face, BG, 0.58)); F.forEach((p, i) => { const j = (i + 1) % F.length; poly(g, [p, F[j], B[j], B[i]], side); }); }
  poly(g, F, rgb(face));
};
const bodyAt = (x, y0, y1, w, mid) => [[x + (y1 - mid) * TAN - w / 2, y1], [x + (y1 - mid) * TAN + w / 2, y1], [x + (y0 - mid) * TAN + w / 2, y0], [x + (y0 - mid) * TAN - w / 2, y0]];

const air = t => seg(t, 0.2, 0.56, SOFT) * (1 - seg(t, 1.09, 1.47, SOFT)); // haze, grid and prices: none on the blank screen, none behind the N
const scene = (g, t, set, now = t) => { // now: the frame time, for edges that must stay sharp
  const colors = { ...DARK, ...set }, LINE = colors.line, INK = colors.ink;
  const cam = camera(t), P = projector(cam), n = lead(t), calm = air(t);
  g.fillStyle = rgb(colors.bg); g.fillRect(-4, -4, W + 8, H + 8);
  // haze follows the mood: red on the way down, green on the way up, gone when the N lands
  if (calm > 0.01) {
    const mood = seg(t, 0.56, 0.88, SOFT), glow = (c, x, y, a) => { const r = g.createRadialGradient(x, y, 0, x, y, 520); r.addColorStop(0, rgb(c, a * calm)); r.addColorStop(1, rgb(c, 0)); g.fillStyle = r; g.fillRect(0, 0, W, H); };
    if (colors.hazeDown) { glow(colors.down, 330, 180, colors.hazeDown * (1 - mood)); glow(colors.up, 300, 620, colors.haze * mood); } // on white a red and green mix turns beige, so cross-fade
    else glow(mix(colors.down, colors.up, mood), lerp(330, 300, mood), lerp(180, 620, mood), colors.haze);
    // price lines behind the chart give the camera something to move against
    g.lineWidth = 1; const y0 = Math.floor((cam.y - 700) / 90) * 90;
    for (let i = 0; i < 17; i++) { const y = y0 + i * 90, a = P(cam.x - 620, y, 60), b = P(cam.x + 420, y, 60); if (a && b) { g.strokeStyle = rgb(LINE, colors.grid * calm); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
  }
  const notes = near => NOTES.forEach(o => { if (o.near !== near || calm < 0.01) return; const p = P(o.x, o.y, o.z); if (!p || p[0] < -120 || p[0] > W + 120 || p[1] < -60 || p[1] > H + 60) return; const s = sprite(o, rgb(LINE)), k = (D / p[2]) * cam.zoom; g.globalAlpha = o.a * calm; g.drawImage(s.c, p[0] - (s.w * k) / 2, p[1] - (s.h * k) / 2, s.w * k, s.h * k); g.globalAlpha = 1; });
  notes(false);

  // the run. When the N lands every candle is pulled up into its own close and disappears.
  CANDLES.forEach((c, i) => {
    const k = grown(i, n); if (k <= 0) return;
    const gone = seg(t, 1.05 + i * 0.012, 1.2 + i * 0.012, AWAY); if (gone >= 1) return;
    const close = lerp(c.o, c.c, k), open = lerp(c.o, close, gone), lo = Math.min(open, close), hi = Math.max(open, close), mid = (c.o + c.c) / 2, w = k * (1 - gone), col = c.up ? colors.up : colors.down;
    slab(g, P, bodyAt(c.x, lo - c.wb * w, hi + c.wt * w, WICK, mid), colors.wicks?.get(col) || mix(col, BG, 0.35), 0, colors);
    slab(g, P, bodyAt(c.x, lo, gone > 0 ? hi : Math.max(hi, lo + 3), BODY, mid), col, cam.depth, colors);
  });

  // the opening line. A point of light draws it across the blank screen; the first candle hangs from it.
  if (t > RUN.line && t < 0.62) {
    const sweep = seg(t, RUN.line, 0.36, GLIDE), a = P(cam.x - 420, 0, 0), tip = P(CANDLES[0].x + (sweep < 1 ? lerp(-104, 130, sweep) : 420), 0, 0);
    if (a && tip) {
      g.strokeStyle = rgb(LINE, colors.open * (1 - seg(t, 0.32, 0.6, SOFT))); g.lineWidth = 1.25; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(tip[0], tip[1]); g.stroke();
      if (sweep < 1) { const r = g.createRadialGradient(tip[0], tip[1], 0, tip[0], tip[1], 30); r.addColorStop(0, rgb(LINE, colors.glow)); r.addColorStop(0.35, rgb(LINE, colors.glow * 0.2546)); r.addColorStop(1, rgb(LINE, 0)); g.fillStyle = r; g.fillRect(tip[0] - 30, tip[1] - 30, 60, 60); g.fillStyle = rgb(INK); g.beginPath(); g.arc(tip[0], tip[1], 2.6, 0, 7); g.fill(); }
    }
  }
  // then a fainter line rides the newest close
  if (t > 0.4 && t < 1.23) { const y = priceAt(n), a = P(cam.x - 500, y, 0), b = P(cam.x + 420, y, 0); if (a && b) { g.strokeStyle = rgb(LINE, colors.close * seg(t, 0.4, 0.62, SOFT) * (1 - seg(t, 1.05, 1.23, SOFT))); g.lineWidth = 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }

  // the last three candles are the N: up, down, up
  mark(g, P, t, cam.depth, colors.up, colors.down, colors);
  // locked: the logo colour wipes up through it and the colour is gone
  const wipe = seg(now, 1.52, 1.68, SHARP);
  if (wipe > 0) { const y = lerp(306 + 52, 306 - 52, wipe); g.save(); g.beginPath(); g.rect(0, y, W, H); g.clip(); mark(g, P, t, 0, INK, INK, colors); g.restore(); }
  if (colors.near !== false) notes(true);
};

const mark = (g, P, t, depth, up, down, th) => {
  const l = seg(t, 1.06, 1.22, EXPO), d = seg(t, 1.14, 1.33, EXPO), r = seg(t, 1.22, 1.43, EXPO), lean = seg(t, 1.27, 1.52, SHARP), N = a => a.map(nw);
  if (d > 0) slab(g, P, N(MID.map((m, i) => { const y = m[1] * d; const q = [NC[0] + (NC[1] - y) * TAN + (m[0] - (NC[0] + (NC[1] - m[1]) * TAN)), y]; return [lerp(q[0], N_DIAG[i][0], lean), lerp(q[1], N_DIAG[i][1], lean)]; })), down, depth, th);
  if (l > 0) {
    const y = lerp(65.33, 28.25, l), e = (65.33 - y) / 37.08, wk = seg(t, 1.12, 1.33, EXPO), yw = lerp(28.6, 0, wk), f = (28.25 - yw) / 28.25;
    if (wk > 0) slab(g, P, N([[lerp(11.44, 16.46, f), yw], [lerp(13.52, 18.52, f), yw], [13.46, 28.6], [11.38, 28.6]]), up, 0, th);
    slab(g, P, N([[6.49 * e, y], [lerp(12.17, 18.62, e), y], [12.17, 65.33], [0, 65.33]]), up, depth, th);
  }
  if (r > 0) {
    const y = lerp(37.12, 0, r), e = (37.12 - y) / 37.12, wk = seg(t, 1.26, 1.48, EXPO), yw = lerp(36.8, 65.33, wk), f = (yw - 37.12) / 28.21;
    if (wk > 0) slab(g, P, N([[61.11, 36.8], [63.18, 36.8], [lerp(63.13, 58.36, f), yw], [lerp(61.06, 56.35, f), yw]]), up, 0, th);
    slab(g, P, N([[lerp(56, 62.69, e), y], [lerp(68.12, 74.86, e), y], [68.12, 37.12], [56, 37.12]]), up, depth, th);
  }
};

let noise = null;
const grain = g => {
  if (!noise) { noise = document.createElement("canvas"); noise.width = noise.height = 256; const n = noise.getContext("2d"), d = n.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd() * 255; d.data[i + 3] = 255; } n.putImageData(d, 0, 0); }
  return g.createPattern(noise, "repeat");
};

/* ---------- login hand-off: the real Figma buttons ---------- */
const ROWS = [[570, 622], [622, 670], [670, 718], [718, 800]];
const load = (name, done) => { const i = new Image(); i.onload = done; i.src = new URL("./" + name, import.meta.url).href; return i; };

export function mount(host, opts = {}) {
  const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); Object.assign(canvas.style, { display: "block", width: "100%", height: "100%" }); host.prepend(canvas);
  const ctx = canvas.getContext("2d", { alpha: false });
  const pool = [], sheet = () => { const c = pool.pop() || document.createElement("canvas"); if (c.width !== canvas.width) { c.width = canvas.width; c.height = canvas.height; } return c; };
  const login = opts.login !== false; // the Login buttons and status bar exist for dark mode only
  let lastT = 0, colors = opts.colors || MARKET, limit = 16, prev = 0, slow = 0;
  const again = () => draw(lastT), actions = login && load("login-actions.webp", again), status = login && load("login-status.webp", again);
  const draw = time => {
    lastT = time; const t = time / PACE;
    const px = opts.pixelWidth || Math.min(1080, Math.round((canvas.clientWidth || W) * Math.min(2, devicePixelRatio || 1)));
    const ph = Math.round((px * H) / W); if (canvas.width !== px) { canvas.width = px; canvas.height = ph; }
    const s = px / W;
    // if a device can't keep up, spend less on blur rather than dropping frames
    const now = performance.now(), gap = now - prev; prev = now; slow = gap > 24 && gap < 80 ? slow + 1 : 0; if (slow > 6) { limit = Math.max(4, limit - 3); slow = 0; }
    // motion blur: average several moments inside one shutter. Fast frames get more samples, still frames get one.
    const shutter = 0.011 / PACE, a = camera(t), b = camera(t + shutter), moved = t > 1.68 || t + shutter < RUN.line ? 0 : Math.hypot((b.x - a.x) * a.zoom, (b.y - a.y) * a.zoom) + Math.abs(b.zoom - a.zoom) * 300 + Math.abs(priceAt(lead(t + shutter)) - priceAt(lead(t))) * a.zoom + (t < 0.4 || (t > 1.05 && t < 1.52) ? 16 : 6);
    const want = Math.min(opts.samples || limit, moved / (opts.samples ? 0.7 : 1.8)), count = 2 ** Math.max(0, Math.round(Math.log2(want)));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (count === 1) { ctx.setTransform(s, 0, 0, s, 0, 0); scene(ctx, t, colors); }
    else { // average in pairs, then pairs of pairs: stacking many faint layers would lose the dark tones
      const levels = [];
      for (let i = 0; i < count; i++) {
        const c = sheet(), g = c.getContext("2d", { alpha: false }); g.setTransform(s, 0, 0, s, 0, 0); scene(g, t + (shutter * i) / count, colors, t); g.setTransform(1, 0, 0, 1, 0, 0);
        let l = 0; while ((i >> l) & 1) { g.globalAlpha = 0.5; g.drawImage(levels[l], 0, 0); g.globalAlpha = 1; pool.push(levels[l]); l++; }
        levels[l] = c; if (i === count - 1) { ctx.drawImage(c, 0, 0); pool.push(c); }
      }
    }
    const haze = air(t) * (colors.grain ?? DARK.grain);
    if (haze > 0.0003) { ctx.globalAlpha = haze; ctx.fillStyle = grain(ctx); ctx.fillRect(0, 0, px, ph); ctx.globalAlpha = 1; } // hides banding in the dark gradient
    ctx.setTransform(s, 0, 0, s, 0, 0);
    if (login && actions.complete && actions.naturalWidth) ROWS.forEach(([y0, y1], i) => {
      const k = seg(time, BUTTONS + i * 0.05, BUTTONS + 0.42 + i * 0.05, EXPO), h = y1 - y0; if (k <= 0) return;
      const vis = h * k; ctx.drawImage(actions, 0, (y0 - 570) * 3, 1080, vis * 3, 0, y1 - vis, W, vis);
    });
    if (login && status.complete && status.naturalWidth) ctx.drawImage(status, 0, 0, W, 40);
  };
  return { el: canvas, draw, ready: BUTTONS + 0.46, landed: RUN_END, setColors(c) { colors = c || MARKET; draw(lastT); } };
}
