// Three dots into candlesticks: three directions. Each returns SVG for a time in seconds, in a 120 x 120 box centred on 0,0.
const TAN = Math.tan(9.9 * Math.PI / 180), c01 = x => Math.max(0, Math.min(1, x)), lerp = (a, b, k) => a + (b - a) * k, f = x => x.toFixed(3);
const bez = (x1, y1, x2, y2) => { const g = (a, b, t) => ((1 - 3 * b + 3 * a) * t + 3 * b - 6 * a) * t * t + 3 * a * t; return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t; for (let i = 0; i < 26; i++) { t = (lo + hi) / 2; g(x1, x2, t) < x ? lo = t : hi = t; } return g(y1, y2, t); }; };
const EXPO = bez(.16, 1, .3, 1), SHARP = bez(.76, 0, .24, 1), SOFT = bez(.45, 0, .2, 1), RUN = bez(.6, 0, .3, 1), SINE = bez(.37, 0, .63, 1), smooth = x => { x = c01(x); return x * x * (3 - 2 * x); }, seg = (t, a, b, e) => e(c01((t - a) / (b - a)));
const STEP = 23, W = 12.6, D = 13, WICK = 2.5, slot = i => (i - 1) * STEP;
const BG = [6, 8, 9], INK = [242, 245, 247], tone = v => `rgb(${BG.map((b, i) => Math.round(lerp(b, INK[i], v))).join(",")})`;
// a block with its own rounding at top and bottom. Levels go up; map turns (across, level) into screen points
const block = (x, lo, hi, w, rT, rB, map) => { const L = x - w / 2, R = x + w / 2, q = .4477, p = (a, b) => { const [u, v] = map(a, b); return f(u) + " " + f(v); }; return `M${p(L + rT, hi)}L${p(R - rT, hi)}C${p(R - rT * q, hi)} ${p(R, hi - rT * q)} ${p(R, hi - rT)}L${p(R, lo + rB)}C${p(R, lo + rB * q)} ${p(R - rB * q, lo)} ${p(R - rB, lo)}L${p(L + rB, lo)}C${p(L + rB * q, lo)} ${p(L, lo + rB * q)} ${p(L, lo + rB)}L${p(L, hi - rT)}C${p(L, hi - rT * q)} ${p(L + rT * q, hi)} ${p(L + rT, hi)}Z`; };
const ink = d => `<path fill="${tone(1)}" d="${d}"/>`;

/* 1. Follow the price. The dots are the live price. As it runs, each dot in turn leaves its candle behind. */
export const PRICE = 2.5;
const LEGS = [[.24, .35, 0, -5, SINE], [.35, .6, -5, 25, RUN], [.6, .72, 25, 18, SINE], [.72, .79, 18, 23, SINE], [.79, .97, 23, 1, RUN], [.97, 1.07, 1, 7, SINE], [1.07, 1.16, 7, 1, SINE], [1.16, 1.54, 1, 58, RUN], [1.54, 1.68, 58, 50, SINE]], TURN = [[.24, .72], [.72, 1.07], [1.07, 1.68]], TOP = 50;
const P = t => { if (t <= LEGS[0][0]) return 0; for (const [a, b, p, q, e] of LEGS) if (t <= b) return lerp(p, q, seg(t, a, b, e)); return TOP; };
export function price(t) {
  const run = seg(t, .28, 1.65, bez(.45, 0, .25, 1)), end = seg(t, 2.04, 2.46, SHARP), z = lerp(lerp(1.55, 1.12, run), 1.55, end), cl = lerp(lerp(0, 25, run), TOP, end), back = seg(t, 2.02, 2.4, SHARP);
  const at = (lc, sh) => (x, l) => [(x + (lc - cl + (l - lc) * sh) * TAN) * z, -(l - cl) * z], h = D / 2; let d = "";
  TURN.forEach(([s, e], i) => {
    if (t < s) { const l = P(t - .07 * c01((s - t) / .22) * (1 + .5 * (i - 1))); d += block(slot(i), l - h, l + h, D, h, h, at(l, 0)); return; }
    const O = P(s), cur = P(Math.min(t, e)), up = cur >= O, gone = smooth((Math.abs(cur - O) - 2) / 11), po = h * (1 - gone), ph = h * (1 - seg(t, e - .1, e + .06, SOFT)); let lo = Math.min(O, cur) - (up ? po : ph), hi = Math.max(O, cur) + (up ? ph : po), rT = up ? ph : po, rB = up ? po : ph, wl = 1e9, wh = -1e9;
    for (let q = s; q <= Math.min(t, e) + 1e-6; q += .004) { const v = P(q); wl = Math.min(wl, v); wh = Math.max(wh, v); }
    lo = lerp(lo, TOP - h, back); hi = lerp(hi, TOP + h, back); rT = lerp(rT, h, back ** 2); rB = lerp(rB, h, back ** 2); const wb = 1 - seg(t, 1.98, 2.14, SHARP), map = at((lo + hi) / 2, Math.max(gone, t > e ? 1 : 0) * (1 - back));
    d += block(slot(i), lo, hi, lerp(D, W, gone * (1 - back)), rT, rB, map); if (wb > 0) { const a = lerp(lo + 2, Math.min(wl, lo + 2), wb), b = lerp(hi - 2, Math.max(wh, hi - 2), wb); d += block(slot(i), a, b, WICK, 0, 0, map); }
  });
  return ink(d);
}

/* 2. Swing the camera. The dots are candles seen end on. Nothing morphs: the camera swings round and shows their length. */
export const SWING = 2.4;
const ROD = [{ hi: 5, lo: -26, up: 6, dn: 5 }, { hi: 5, lo: -15, up: 7, dn: 6 }, { hi: 31, lo: -15, up: 5, dn: 6 }];
const hull = pts => { pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = s => { const r = []; for (const p of s) { while (r.length > 1 && c(r.at(-2), r.at(-1), p) <= 0) r.pop(); r.push(p); } r.pop(); return r; }; return half(pts).concat(half(pts.reverse())); };
const shape = (pts, v) => `<path fill="${tone(v)}" d="M${pts.map(p => f(p[0]) + " " + f(p[1])).join("L")}Z"/>`;
export function swing(t) {
  const k1 = seg(t, .34, 1.16, bez(.62, 0, .18, 1)), k2 = seg(t, 1.66, 2.4, bez(.62, 0, .3, 1)), th = (k1 + k2) * Math.PI / 2, s = Math.sin(th), c = Math.cos(th), side = Math.abs(s), mid = Math.sin(2 * th) ** 2, yaw = (k2 > 0 ? -1 : 1) * .4 * Math.sin(Math.PI * (k2 > 0 ? k2 : k1)) ** 1.2, z = lerp(1.5, 1.14, smooth(side)), per = mid / 120;
  const hop = [[2, 0, seg(t, .12, .66, RUN), 24], [0, 1, seg(t, 0, .4, RUN), 17], [1, 2, seg(t, .05, .46, RUN), -17]];
  const cam = (x, q, a) => { a -= 2 * side; const up = q * c + a * s, to = a * c - q * s, x2 = x * Math.cos(yaw) + to * Math.sin(yaw), to2 = to * Math.cos(yaw) - x * Math.sin(yaw), g = z / (1 - to2 * per); return [x2 * g, -up * g, to2]; };
  const cyl = (x, q, a, r) => Array.from({ length: 48 }, (_, i) => { const p = i / 48 * 2 * Math.PI; return cam(x + r * Math.cos(p) + a * TAN * side, q + r * Math.sin(p), a); });
  const out = smooth((side - .72) / .28), dark = lerp(.36, 1, smooth((side - .55) / .45)), rods = ROD.map((o, i) => { const [from, to, k, h] = hop[i], A = slot(from), B = slot(to), m = (A + B) / 2, an = Math.PI * k; return { ...o, x: k >= 1 ? B : m + (A - m) * Math.cos(an), q: h * Math.sin(an) }; }).map(o => ({ ...o, depth: cam(o.x, o.q, 0)[2] })).sort((a, b) => a.depth - b.depth);
  return rods.map(o => { const top = cyl(o.x, o.q, o.hi, D / 2), bot = cyl(o.x, o.q, o.lo, D / 2), w1 = hull([...cyl(o.x, o.q, o.hi, WICK / 2), ...cyl(o.x, o.q, o.hi + o.up * out, WICK / 2)]), w2 = hull([...cyl(o.x, o.q, o.lo, WICK / 2), ...cyl(o.x, o.q, o.lo - o.dn * out, WICK / 2)]), near = c >= 0; return (out > 0 ? shape(near ? w2 : w1, dark) : "") + shape(hull([...top, ...bot]), dark) + shape(near ? top : bot, 1) + (out > 0 ? shape(near ? w1 : w2, 1) : ""); }).join("");
}

/* 3. Three make nine. Three dots split into nine, one hops across, and the nine lock together as three candles. */
export const NINE = 2.4;
export function nine(t) {
  const back = seg(t, 1.96, 2.34, SHARP), split = seg(t, .18, .5, SOFT), lock = seg(t, .82, 1.1, SHARP), hop = seg(t, .48, .88, RUN), slide = seg(t, .54, .84, SHARP), wick = seg(t, 1.02, 1.32, EXPO) * (1 - seg(t, 1.88, 2.04, SHARP)), z = lerp(lerp(1.55, 1.1, seg(t, .2, 1.1, bez(.5, 0, .2, 1))), 1.55, back), pitch = lerp(18.5, W, lock), k = lock * (1 - back);
  const map = (x, l) => [(x + l * TAN * k) * z, -(l - 1.6 * k) * z], cells = []; [[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]].forEach((rows, i) => rows.forEach(r => cells.push({ i, r })));
  let d = ""; const col = [[], [], []];
  for (const { i, r } of cells) {
    let x = slot(i), l = r * pitch * split, h = D * .88 / 2; h = lerp(D / 2, h, split);
    if (i === 0) l -= pitch * slide; if (i === 1 && r === 1) { const a = Math.PI * hop; x = slot(1) + STEP * (1 - Math.cos(a)) / 2; l = lerp(pitch * split, 2 * pitch, hop) + 13 * Math.sin(a); }
    const ho = lerp(h, W / 2 + .06, lock), rad = h * (1 - lock) ** 1.2; l = lerp(l, 0, back); const hb = lerp(ho, D / 2, back), rb = lerp(rad, D / 2, back ** 1.6);
    d += block(x, l - hb, l + hb, lerp(2 * lerp(h, W / 2, lock), D, back), rb, rb, map); col[i === 1 && r === 1 ? 2 : i].push(l);
  }
  if (wick > 0) [[6, 5], [7, 6], [5, 6]].forEach(([u, n], i) => { const hi = Math.max(...col[i]) + W / 2, lo = Math.min(...col[i]) - W / 2; d += block(slot(i), hi - 1, hi + u * wick, WICK, 0, 0, map) + block(slot(i), lo - n * wick, lo + 1, WICK, 0, 0, map); });
  return ink(d);
}
