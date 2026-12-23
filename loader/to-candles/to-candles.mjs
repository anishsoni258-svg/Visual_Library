// Familiar loaders that turn into candlesticks. Each function returns SVG shapes for a time in seconds, in a 96 x 96 box.
const TAN = Math.tan(9.9 * Math.PI / 180), c01 = x => Math.max(0, Math.min(1, x)), lerp = (a, b, k) => a + (b - a) * k, f = x => x.toFixed(3);
const bez = (x1, y1, x2, y2) => { const g = (a, b, t) => ((1 - 3 * b + 3 * a) * t + 3 * b - 6 * a) * t * t + 3 * a * t; return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t; for (let i = 0; i < 26; i++) { t = (lo + hi) / 2; g(x1, x2, t) < x ? lo = t : hi = t; } return g(y1, y2, t); }; };
const EXPO = bez(.16, 1, .3, 1), SHARP = bez(.76, 0, .24, 1), HOP = bez(.6, 0, .3, 1), OPEN = bez(.3, 0, .1, 1), seg = (t, a, b, e) => e(c01((t - a) / (b - a)));
const MID = 48, STEP = 23, DOT = 13, BODY = 12.6, WICK = 2.5;
// a real little chart: every candle opens where the last one closed. Heights above and below the line the dots sit on.
const CANDLES = [{ hi: 5, lo: -26, up: 6, dn: 5 }, { hi: 5, lo: -15, up: 7, dn: 6 }, { hi: 31, lo: -15, up: 5, dn: 6 }];
// one shape from dot to candle. k: how far the body has stretched, w: how far the wicks are out
function candle(x, y, i, k, w, d = DOT) {
  const c = CANDLES[i], top = lerp(y - d / 2, MID - c.hi, k), bot = lerp(y + d / 2, MID - c.lo, k), W = lerp(d, BODY, k), r = Math.min(W, bot - top) / 2 * (1 - k) ** 1.4, q = r * .5523, s = (px, py) => f(px + (MID - py) * TAN * k) + " " + f(py), L = x - W / 2, R = x + W / 2;
  let o = `M${s(L + r, top)}L${s(R - r, top)}C${s(R - r + q, top)} ${s(R, top + r - q)} ${s(R, top + r)}L${s(R, bot - r)}C${s(R, bot - r + q)} ${s(R - r + q, bot)} ${s(R - r, bot)}L${s(L + r, bot)}C${s(L + r - q, bot)} ${s(L, bot - r + q)} ${s(L, bot - r)}L${s(L, top + r)}C${s(L, top + r - q)} ${s(L + r - q, top)} ${s(L + r, top)}Z`;
  if (w > 0) for (const [a, b] of [[top - c.up * w, top + .3], [bot - .3, bot + c.dn * w]]) o += `M${s(x - WICK / 2, a)}L${s(x + WICK / 2, a)}L${s(x + WICK / 2, b)}L${s(x - WICK / 2, b)}Z`;
  return o;
}
const DROP = bez(.5, 0, .55, .95), slot = i => 48 + (i - 1) * STEP, fill = d => `<path fill="currentColor" d="${d}"/>`;
const arcPath = (a, b, k, side, h) => { const A = slot(a), B = slot(b), m = (A + B) / 2, r = Math.abs(B - A) / 2, th = Math.PI * k; return [m + (A - m) * Math.cos(th), MID - side * h * Math.sin(th)]; };

/* 1. Three dots: they leapfrog once, like the reference, then each one opens into a candle. */
export const DOTS = 2.2;
export function dots(t) {
  if (t < .78) { const p = [arcPath(0, 1, seg(t, .02, .44, HOP), 1, 17), arcPath(1, 2, seg(t, .06, .5, HOP), -1, 17), arcPath(2, 0, seg(t, .18, .78, DROP), 1, 24)]; const k = seg(t, .7, 1.08, OPEN); return fill(p.map(([x, y], i) => candle(x, y, (i + 1) % 3, i === 2 ? k : 0, 0)).join("")); }
  return fill([0, 1, 2].map(i => { const a = .7 + i * .09, back = seg(t, 1.86, 2.2, SHARP), w = seg(t, a + .16, a + .46, EXPO) * (1 - seg(t, 1.8, 1.98, SHARP)); return candle(slot(i), MID, i, seg(t, a, a + .38, OPEN) * (1 - back), w); }).join(""));
}

/* 2. Circular loader: the arc runs round, winds in to one dot, and the dot deals out three candles. */
export const RING = 2.7;
export function ring(t) {
  const R = 25, SW = 7.5, WIND = bez(.6, 0, .4, 1), inn = seg(t, .86, 1.24, WIND), out = seg(t, 2.3, 2.64, WIND);
  if (t < 1.24 || t >= 2.3) {
    const k = t < 1.24 ? 1 - inn : out, r = lerp(DOT / 4, R, k), sw = lerp(DOT / 2, SW, k); let head, sweep;
    if (t < 1.24) { head = 250 + 560 * seg(t, 0, 1.2, bez(.35, .15, .6, 1)); sweep = lerp(lerp(262, 62, seg(t, 0, .5, bez(.45, 0, .4, 1))), 359.9, seg(t, .5, .96, bez(.5, 0, .3, 1))); } else { head = 250 - 200 * (RING - t); sweep = lerp(359.9, 262, seg(t, 2.42, 2.7, bez(.4, 0, .4, 1))); }
    if (sweep > 359) return `<circle cx="48" cy="${MID}" r="${f(r)}" fill="none" stroke="currentColor" stroke-width="${f(sw)}"/>`;
    const P = a => [48 + r * Math.cos(a * Math.PI / 180), MID + r * Math.sin(a * Math.PI / 180)].map(f).join(" "), tail = head - sweep; return `<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="${f(sw)}" d="M${P(tail)}A${f(r)} ${f(r)} 0 ${sweep / 2 > 180 ? 1 : 0} 1 ${P(tail + sweep / 2)}A${f(r)} ${f(r)} 0 0 1 ${P(head)}"/>`;
  }
  return fill([0, 1, 2].map(i => { const go = seg(t, 1.2, 1.54, OPEN) * (1 - seg(t, 2.04, 2.3, SHARP)), a = 1.28 + i * .08, k = seg(t, a, a + .38, OPEN) * (1 - seg(t, 1.94, 2.24, SHARP)), w = seg(t, a + .16, a + .44, EXPO) * (1 - seg(t, 1.88, 2.04, SHARP)); return candle(lerp(48, slot(i), go), MID, i, k, w); }).join(""));
}
