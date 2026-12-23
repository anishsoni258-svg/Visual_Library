// Nine: loading animation ideas, first sketches. Each is a pure function of time in seconds and loops without a seam.
// One colour each: they take the CSS text colour, white on dark and black on light.

const NS = "http://www.w3.org/2000/svg", H = 65.33, C = [37.43, 32.665], TAN = Math.tan((9.9 * Math.PI) / 180);
const BOX = "-10.5 -15.3 96 96"; // the logo, centred, with room around it
const N_LEFT = [[6.49, 28.25], [11.44, 28.25], [16.46, 0], [18.52, 0], [13.52, 28.25], [18.62, 28.25], [12.17, 65.33], [0, 65.33]];
const N_DIAG = [[18.52, 0], [27.75, 0], [57.24, 60], [56.35, 65.33], [46.71, 65.33], [17.45, 6.05]];
const N_RIGHT = [[62.69, 0], [74.86, 0], [68.12, 37.12], [63.13, 37.12], [58.36, 65.33], [56.35, 65.33], [61.06, 37.12], [56, 37.12]];
const L_BODY = [[6.49, 28.25], [18.62, 28.25], [12.17, 65.33], [0, 65.33]], R_BODY = [[62.69, 0], [74.86, 0], [68.12, 37.12], [56, 37.12]];

const c01 = x => Math.max(0, Math.min(1, x)), lerp = (a, b, k) => a + (b - a) * k;
const bez = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = t => ((ax * t + bx) * t + cx) * t, sy = t => ((ay * t + by) * t + cy) * t;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 22; i++) { t = (lo + hi) / 2; if (sx(t) < x) lo = t; else hi = t; } return sy(t); };
};
const EXPO = bez(0.16, 1, 0.3, 1), SHARP = bez(0.76, 0, 0.24, 1), CAM = bez(0.7, 0, 0.15, 1), AWAY = bez(0.6, 0, 1, 0.7);
const seg = (t, a, b, ease) => ease(c01((t - a) / (b - a)));
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return parent.appendChild(e); };
const pts = a => a.map(p => p[0].toFixed(3) + "," + p[1].toFixed(3)).join(" ");
const poly = (parent, fill, p) => el("polygon", { fill, points: p ? pts(p) : "" }, parent);
const put = (e, p) => e.setAttribute("points", p ? pts(p) : "");
const blend = (a, b, k) => a.map((p, i) => [lerp(p[0], b[i][0], k), lerp(p[1], b[i][1], k)]);
const sl = (u, y) => [u + (H - y) * TAN, y];                                        // u: position along the baseline, before the italic lean
const block = (u0, u1, y0, y1) => [sl(u0, y0), sl(u1, y0), sl(u1, y1), sl(u0, y1)];
// the logo's two wicks at any length, 0 to 1, growing out of their candles
const lWick = g => { if (g <= 0) return null; const y = lerp(28.6, 0, g), f = (28.25 - y) / 28.25; return [[lerp(11.44, 16.46, f), y], [lerp(13.52, 18.52, f), y], [13.46, 28.6], [11.38, 28.6]]; };
const rWick = g => { if (g <= 0) return null; const y = lerp(36.8, H, g), f = (y - 37.12) / 28.21; return [[61.11, 36.8], [63.18, 36.8], [lerp(63.13, 58.36, f), y], [lerp(61.06, 56.35, f), y]]; };
const INK = "currentColor";
const path = shapes => shapes.filter(Boolean).map(a => "M" + pts(a).replaceAll(" ", "L") + "Z").join(""); // several shapes as one path, so no joins show
let uid = 0;

/* Count to nine: three candles up, three down, three up. Nine candles draw the N. */
const NINE = 2.1;
const nine = svg => {
  const W = 6.4, P = 9.1, X0 = C[0] - (P * 8 + W + H * TAN) / 2, y = p => H - (p * H) / 3;
  const cs = Array.from({ length: 9 }, (_, i) => { const d = i > 2 && i < 6, o = i < 3 ? i : d ? 6 - i : i - 6, c = d ? o - 1 : o + 1; return { o, c, u: X0 + i * P, w: poly(svg, INK), b: poly(svg, INK) }; });
  return t => cs.forEach(({ o, c, u, w, b }, i) => {
    const q = (((t - i * 0.1) % NINE) + NINE) % NINE, out = 1.6 - i * 0.055; // each candle keeps its own clock, so the next count starts as the last one clears
    const k = seg(q, 0, 0.28, EXPO), g = seg(q, 0.06, 0.36, EXPO), away = seg(q, out, out + 0.22, AWAY);
    const close = lerp(o, c, k), open = lerp(o, close, away), m = u + W / 2, s = c > o ? 1 : -1, tail = 0.15 * g * (1 - away);
    put(b, k > 0 && away < 1 ? block(u, u + W, y(Math.max(open, close)), y(Math.min(open, close))) : null);
    put(w, g > 0 && away < 1 ? block(m - 0.8, m + 0.8, y(Math.max(open - s * tail, close + s * tail)), y(Math.min(open - s * tail, close + s * tail))) : null);
  });
};

/* Zoom in: the camera dives into one candle, and inside it is a whole chart: up, down, up. The N again. */
const zoom = svg => {
  const cam = el("g", {}, svg), far = el("path", { fill: INK }, cam), near = el("path", { fill: INK }, cam);
  const A = 21.13, B = 42.27, E = 63.4, CUT = 0.98;
  return t => {
    const k = seg(t, 0.45, 1.05, CAM), z = 1 + 0.5 * (k - seg(t, CUT, 1.6, CAM));
    cam.setAttribute("transform", `translate(${C[0]} ${C[1]}) scale(${z.toFixed(4)}) translate(${-C[0]} ${-C[1]})`);
    if (t < CUT) { // the dive: the left candle grows until it is all there is
      const sx = Math.pow(E / 12.17, k), sy = Math.pow(H / 37.08, k), dive = p => p.map(([x, y]) => sl((x - (H - y) * TAN) * sx, H - (H - y) * sy)), left = 1 - c01((k - 0.12) / 0.5);
      far.setAttribute("opacity", left.toFixed(3)); far.setAttribute("d", left > 0 ? path([dive(lWick(1)), dive(N_DIAG), dive(N_RIGHT)]) : ""); near.setAttribute("d", path([dive(L_BODY)]));
    } else { // the split: two cuts open first, the outer candles clear out of the way, then the middle one leans across
      const gap = 2.6 * seg(t, CUT, 1.2, EXPO), side = seg(t, CUT, 1.38, SHARP), lean = seg(t, 1.12, 1.52, SHARP);
      const mid = [[A + gap, 0], [B - gap, 0], [B - gap, 60], [B - gap, H], [A + gap, H], [A + gap, 6.05]].map(p => sl(...p));
      far.setAttribute("d", ""); near.setAttribute("d", path([blend(block(0, A - gap, 0, H), L_BODY, side), blend(mid, N_DIAG, lean), blend(block(B + gap, E, 0, H), R_BODY, side), lWick(seg(t, 1.3, 1.6, EXPO)), rWick(seg(t, 1.34, 1.64, EXPO))]));
    }
  };
};

/* Half turn: the N is the same upside down, so half a turn lands on the same N. One colour, drawn as one path so no joins show.
   The logo is a hair off perfect symmetry, so a loop is two half turns: it always restarts on the exact shape. */
const turn = svg => {
  const n = el("path", { fill: INK }, svg);
  return t => {
    const half = Math.floor(t / 1.3) % 2, p = t % 1.3, k = seg(p, 0.36, 0.94, CAM), wick = 1 - seg(p, 0.24, 0.42, SHARP) + seg(p, 0.86, 1.14, EXPO);
    n.setAttribute("transform", `translate(${C[0]} ${C[1]}) rotate(${(180 * (half + k)).toFixed(3)}) scale(${(1 - 0.16 * Math.sin(Math.PI * k)).toFixed(4)}) translate(${-C[0]} ${-C[1]})`);
    n.setAttribute("d", path([lWick(wick), L_BODY, N_DIAG, R_BODY, rWick(wick)]));
  };
};

/* Order fill: an empty N is an open order. It fills in three hits, then clears for the next one. */
const fill = svg => {
  const id = "nli" + ++uid, N = path([N_LEFT, N_DIAG, N_RIGHT]), clip = el("clipPath", { id }, el("defs", {}, svg)), zones = [0, 1, 2].map(() => el("polygon", {}, clip));
  el("path", { d: N, fill: INK, opacity: 0.18 }, svg); el("path", { d: N, fill: INK, "clip-path": `url(#${id})` }, svg);
  // one zone per stroke, a touch wider than the stroke, so neighbours overlap and no joins show
  const shape = [(a, b) => [sl(-4, a), sl(7.4, a), a < 27.9 && b > 27.9 ? sl(7.4, 27.9) : null, b > 27.9 ? sl(13, Math.max(a, 27.9)) : null, b > 27.9 ? sl(13, b) : sl(7.4, b), sl(-4, b)].filter(Boolean),
    (a, b) => { const l = y => (y < 6.05 ? 18.3 - y * 0.177 : 17.25 + (y - 6.05) * 0.4937), r = y => (y > 60 ? 57.4 - (y - 60) * 0.167 : 27.95 + y * 0.4915); return [[l(a), a], [r(a), a], ...(a < 60 && b > 60 ? [[r(60), 60]] : []), [r(b), b], [l(b), b], ...(a < 6.05 && b > 6.05 ? [[l(6.05), 6.05]] : [])]; },
    (a, b) => [sl(50, a), sl(68, a), sl(68, b), a < 37.4 && b > 37.4 ? sl(56.2, b) : sl(a < 37.4 ? 50 : 56.2, b), a < 37.4 && b > 37.4 ? sl(56.2, 37.4) : null, a < 37.4 && b > 37.4 ? sl(50, 37.4) : null].filter(Boolean)];
  return t => zones.forEach((zone, i) => {
    const k = seg(t, 0.18 + i * 0.34, 0.44 + i * 0.34, EXPO), out = seg(t, 1.72, 2.06, SHARP), T = -1, B = H + 1, up = i !== 1;
    const top = up ? lerp(B, T, k) : T, bot = Math.min(up ? B : lerp(T, B, k), lerp(B, T, out));
    put(zone, bot - top > 0.01 ? shape[i](top, bot) : null);
  });
};

export const IDEAS = {
  nine: { make: nine, dur: NINE, still: 1.4, box: BOX },
  zoom: { make: zoom, dur: 1.95, still: 0, box: BOX },
  turn: { make: turn, dur: 2.6, still: 0, box: BOX },
  fill: { make: fill, dur: 2.2, still: 1.4, box: BOX }
};
