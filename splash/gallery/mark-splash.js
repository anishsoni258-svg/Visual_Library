// Nine: six mark-only splash concepts. Each one is a pure function of time in seconds.
// Usage: const s = mount(svgElement, "window"); s.draw(0.6);
// Artboard 360 x 800. The logo polygons are exact copies of the Figma vectors.

export const CYCLE = 3.6;
const W = 360, H = 800, APP = "#060809", INK = "#FFFFFF";
const NS = "http://www.w3.org/2000/svg";

/* ---------- logo geometry ---------- */
const N_LEFT = [[6.49, 28.25], [11.44, 28.25], [16.46, 0], [18.52, 0], [13.52, 28.25], [18.62, 28.25], [12.17, 65.33], [0, 65.33]];
const N_DIAG = [[18.52, 0], [27.75, 0], [57.24, 60], [56.35, 65.33], [46.71, 65.33], [17.45, 6.05]];
const N_RIGHT = [[62.69, 0], [74.86, 0], [68.12, 37.12], [63.13, 37.12], [58.36, 65.33], [56.35, 65.33], [61.06, 37.12], [56, 37.12]];
const PARTS = [N_LEFT, N_DIAG, N_RIGHT];
const NC = [37.43, 32.665];             // centre of the mark, which sits inside the diagonal
const TAN = Math.tan((9.9 * Math.PI) / 180);
const SLOPE = 0.4925, HALF = 6.6;       // the diagonal: dx per dy, and half its horizontal width
const S = 1.5;                          // mark is 112 x 98 on screen, inside Android's 192dp icon circle
const C = [180, 400];                   // splash: screen centre, where iOS and Android place a static logo
const F = [180, 305];                   // login: where the logo sits in the Figma frame

/* ---------- easing: two curves plus one for the camera ---------- */
const c01 = x => Math.max(0, Math.min(1, x));
const lerp = (a, b, k) => a + (b - a) * k;
const bez = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = t => ((ax * t + bx) * t + cx) * t, sy = t => ((ay * t + by) * t + cy) * t;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 22; i++) { t = (lo + hi) / 2; if (sx(t) < x) lo = t; else hi = t; } return sy(t); };
};
const EXPO = bez(0.16, 1, 0.3, 1);      // arrivals
const SHARP = bez(0.76, 0, 0.24, 1);    // moves between two positions
const DIVE = bez(0.6, 0, 0.12, 1);      // breakout
const CAM = bez(0.6, 0, 0.25, 1);       // camera
const DROP = bez(0.6, 0, 0.9, 0.6);     // falling, hard stop
const seg = (t, a, b, ease) => ease(c01((t - a) / (b - a)));

/* ---------- svg helpers ---------- */
let uid = 0;
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const set = (e, attrs) => { for (const k in attrs) e.setAttribute(k, attrs[k]); };
const f3 = n => n.toFixed(3);
const pts = a => a.map(p => f3(p[0]) + "," + f3(p[1])).join(" ");
const at = (x, y, s = S, r = 0) => `translate(${f3(x)} ${f3(y)}) rotate(${f3(r)}) scale(${s.toFixed(5)}) translate(${-NC[0]} ${-NC[1]})`;
const clip = (svg, build) => { const id = "nms" + (++uid); const cp = el("clipPath", { id }, svg); const nodes = build(cp); return { url: `url(#${id})`, nodes }; };
const mark = (parent, fill) => { const g = el("g", { fill }, parent); const parts = PARTS.map(p => el("polygon", { points: pts(p) }, g)); return { g, parts }; };

/* ---------- the real Login screen, minus the grid and wordmark ---------- */
const ROWS = [[570, 622], [622, 670], [670, 718], [718, 800]];
const login = (parent, svg) => {
  const g = el("g", {}, parent);
  const rows = ROWS.map(([y0, y1]) => {
    const cp = clip(svg, p => el("rect", { x: 0, y: y0, width: W, height: y1 - y0 }, p));
    const host = el("g", { "clip-path": cp.url }, g);
    return { h: y1 - y0, img: el("image", { href: new URL("./login-actions.webp", import.meta.url).href, x: 0, y: 570, width: W, height: 230, "clip-path": cp.url }, host), host };
  });
  return {
    g, rows,
    // each row rises into its own slot behind a hard edge
    enter(t, t0, gap = 0.05, d = 0.42) { rows.forEach((r, i) => { const k = seg(t, t0 + i * gap, t0 + i * gap + d, EXPO); set(r.img, { transform: `translate(0 ${f3((1 - k) * r.h)})` }); set(r.host, { visibility: k > 0 ? "visible" : "hidden" }); }); }
  };
};
const statusBar = svg => el("image", { href: new URL("./login-status.webp", import.meta.url).href, x: 0, y: 0, width: W, height: 40 }, svg);
const ground = (svg, fill) => el("rect", { x: -2, y: -2, width: W + 4, height: H + 4, fill }, svg);
const SHEET = "var(--sheet, #FFFFFF)";

/* ---------- A. Window: the N is a hole in the sheet, the camera goes through it ---------- */
const windowC = svg => {
  ground(svg, SHEET);
  const cp = clip(svg, p => PARTS.map(q => el("polygon", { points: pts(q) }, p)));
  const app = el("g", { "clip-path": cp.url }, svg);
  ground(app, APP);
  const inner = mark(app, INK);
  const ui = login(svg, svg);
  const s0 = S * 0.88, s1 = 64, ROLL = (Math.atan(SLOPE) * 180) / Math.PI;
  return t => {
    const breath = seg(t, 0.16, 0.4, SHARP), k = seg(t, 0.34, 1.16, CAM);
    const s = k > 0 ? s0 * Math.pow(s1 / s0, k) : lerp(S, s0, breath);
    const r = ROLL * k, y = lerp(C[1], F[1], k);
    cp.nodes.forEach(n => set(n, { transform: at(C[0], y, s, r) }));
    set(inner.g, { transform: at(C[0], y, (s / s1) * S, r - ROLL), visibility: s > 4 ? "visible" : "hidden" }); // the next N, waiting inside the first
    ui.enter(t, 0.92);
  };
};

/* ---------- B. Market open: the diagonal cuts the screen corner to corner, the halves part ---------- */
const openC = svg => {
  ground(svg, APP);
  const app = mark(svg, INK), ui = login(svg, svg);
  const reveal = PARTS.map(() => clip(svg, p => el("rect", { x: 0, y: 0, width: W, height: 0 }, p)));
  app.parts.forEach((p, i) => { const g = el("g", { "clip-path": reveal[i].url }, svg); const h = el("g", { fill: INK }, g); h.appendChild(p); app.parts[i] = h; });
  const L = 470, x = (y, side) => C[0] + SLOPE * (y - C[1]) + side * HALF * S;
  const half = side => {
    const g = el("g", {}, svg), far = side < 0 ? -260 : W + 260;
    el("polygon", { points: pts([[x(-60, side), -60], [x(H + 60, side), H + 60], [far, H + 60], [far, -60]]), fill: SHEET }, g);
    el("polygon", { points: pts(side < 0 ? N_LEFT : N_RIGHT), fill: APP, transform: at(...C) }, g);
    return g;
  };
  const lh = half(-1), rh = half(1);
  // sheet that fills the slit until the cut has travelled through it
  const slitT = el("polygon", { fill: SHEET }, svg), slitB = el("polygon", { fill: SHEET }, svg);
  const diag = el("polygon", { points: pts(N_DIAG), fill: APP, transform: at(...C) }, svg);
  const wickL = el("polygon", { points: pts(N_LEFT), fill: APP, transform: at(...C) }, svg), wickR = el("polygon", { points: pts(N_RIGHT), fill: APP, transform: at(...C) }, svg);
  const n = Math.hypot(1, SLOPE), nx = 1 / n, ny = -SLOPE / n;
  const m = 5; // overlap so no hairline shows
  return t => {
    const cut = seg(t, 0.2, 0.5, SHARP), d = 372 * seg(t, 0.46, 1.18, CAM);
    const reach = lerp(NC[1] * S, L, cut), open = d > 0.01;
    const band = (a, b) => pts([[x(a, -1) - m, a], [x(a, 1) + m, a], [x(b, 1) + m, b], [x(b, -1) - m, b]]);
    set(slitT, { points: band(-60, C[1] - reach), visibility: cut < 1 && !open ? "visible" : "hidden" });
    set(slitB, { points: band(C[1] + reach, H + 60), visibility: cut < 1 && !open ? "visible" : "hidden" });
    [diag, wickL, wickR].forEach(e => set(e, { visibility: open ? "hidden" : "visible" }));
    set(rh, { transform: `translate(${f3(nx * d)} ${f3(ny * d)})` });
    set(lh, { transform: `translate(${f3(-nx * d)} ${f3(-ny * d)})` });
    // the mark re-forms behind: diagonal draws down, left candle rises, right candle drops
    const top = F[1] - NC[1] * S - 1, h = 65.33 * S + 2, base = at(...F);
    const kd = seg(t, 0.82, 1.16, EXPO), kc = seg(t, 0.9, 1.3, EXPO);
    set(reveal[0].nodes, { y: top, height: h }); set(reveal[1].nodes, { y: top, height: h * kd }); set(reveal[2].nodes, { y: top, height: h });
    const off = (1 - kc) * h;
    set(app.parts[0], { transform: `translate(${f3(-off * TAN)} ${f3(off)}) ${base}` });
    set(app.parts[1], { transform: base });
    set(app.parts[2], { transform: `translate(${f3(off * TAN)} ${f3(-off)}) ${base}` });
    ui.enter(t, 0.94);
  };
};

/* ---------- C. Alignment: loose candles at different depths; one camera position turns them into the N ---------- */
const cutPoly = (poly, u0, u1) => { // keep the part of poly between two lines at the italic angle
  const u = p => p[0] + p[1] * TAN, half = (P, c, sgn) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], da = sgn * (u(a) - c), db = sgn * (u(b) - c); if (da >= 0) o.push(a); if (da * db < 0) { const k = da / (da - db); o.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]); } }); return o; };
  return half(half(poly, u0, 1), u1, -1);
};
const candleIn = (cx, cy, w, h, wick) => { const q = (x, y) => [x + (cy - y) * TAN, y], ww = 1.1; return [q(cx - w / 2, cy - h / 2), q(cx - ww, cy - h / 2), q(cx - ww, cy - h / 2 - wick), q(cx + ww, cy - h / 2 - wick), q(cx + ww, cy - h / 2), q(cx + w / 2, cy - h / 2), q(cx + w / 2, cy + h / 2), q(cx - w / 2, cy + h / 2)]; };
// every piece starts as a plain candle body and only becomes its slice of the logo as it locks
const asCandle = poly => {
  const us = poly.map(p => p[0] + p[1] * TAN), u0 = Math.min(...us), u1 = Math.max(...us), side = us.map(u => u < (u0 + u1) / 2);
  const ys = left => poly.filter((p, i) => side[i] === left).map(p => p[1]), l = ys(true), r = ys(false);
  const top = (Math.min(...l) + Math.min(...r)) / 2, bot = (Math.max(...l) + Math.max(...r)) / 2;
  return poly.map((p, i) => { const own = side[i] ? l : r, y = p[1] === Math.max(...own) ? bot : top; return [(side[i] ? u0 : u1) - y * TAN, y]; });
};
const LOCK = bez(0.7, 0, 0.1, 1);
const SHARDS = [
  [[[6.49, 28.25], [18.62, 28.25], [12.17, 65.33], [0, 65.33]], 0.62],
  [[[11.44, 28.6], [16.46, 0], [18.52, 0], [13.52, 28.6]], 1.7],
  [cutPoly(N_DIAG, 18, 28.6), 1.95], [cutPoly(N_DIAG, 28.2, 38.4), 0.86], [cutPoly(N_DIAG, 38, 48.2), 1.4], [cutPoly(N_DIAG, 47.8, 58.2), 0.7], [cutPoly(N_DIAG, 57.8, 69), 1.8],
  [[[62.69, 0], [74.86, 0], [68.12, 37.12], [56, 37.12]], 0.74],
  [[[63.13, 36.7], [58.36, 65.33], [56.35, 65.33], [61.06, 36.7]], 1.55],
  // extra candles that end up exactly behind the two bodies
  [candleIn(9.6, 50, 7, 14, 6), 0.55], [candleIn(8.4, 54, 6, 12, 7), 1.15], [candleIn(65.6, 20, 7, 14, 8), 0.58], [candleIn(66.4, 15, 6, 12, 5), 1.05], [candleIn(64.6, 25, 6, 10, 8), 0.95], [candleIn(10.4, 44, 6, 10, 6), 0.8]
].sort((a, b) => b[1] - a[1]);
const alignC = svg => {
  ground(svg, APP);
  const g = el("g", {}, svg);
  const shards = SHARDS.map(([poly, z]) => ({ poly, z, raw: poly.length < 8 ? asCandle(poly) : poly, e: el("polygon", {}, g) }));
  const solid = mark(svg, INK), ui = login(svg, svg);
  return t => {
    // a slow drift while the candles read as scattered, then one decisive move into place
    const k = lerp(0.16 * seg(t, 0, 0.42, x => x), 1, seg(t, 0.3, 0.92, LOCK)), left = 1 - k;
    const cam = { x: 112 * left, y: -168 * left, z: 0.33 * left };
    const y = lerp(C[1], F[1], seg(t, 1.02, 1.38, SHARP)), far = 1 / (1 - cam.z);
    shards.forEach(({ poly, raw, z, e }) => {
      const p = z / (z - cam.z), par = 1 / (z - cam.z) - far, dx = cam.x * par, dy = cam.y * par; // the camera orbits the logo plane
      const v = Math.round(lerp(255 * c01(1.12 - z * 0.42), 255, c01(k * 1.02)));
      set(e, { points: pts(poly.map((q, i) => [C[0] + (lerp(raw[i][0], q[0], k) - NC[0]) * S * p + dx, y + (lerp(raw[i][1], q[1], k) - NC[1]) * S * p + dy])), fill: `rgb(${v},${v},${v})` });
    });
    set(g, { visibility: k > 0.999 ? "hidden" : "visible" });
    set(solid.g, { transform: at(C[0], y), visibility: k > 0.999 ? "visible" : "hidden" });
    ui.enter(t, 1.1);
  };
};

/* ---------- D. Breakout: the app rises like a price, is rejected at the N, then breaks through ---------- */
const breakC = svg => {
  ground(svg, SHEET);
  const ink = mark(svg, APP);
  const cp = clip(svg, p => el("rect", { x: 0, width: W, height: H + 200 }, p));
  const app = el("g", { "clip-path": cp.url }, svg);
  ground(app, APP);
  const inv = mark(app, INK), ui = login(app, svg);
  ui.enter(9, 0);
  const res = C[1] + NC[1] * S + 2; // resistance sits just under the N
  return t => {
    const edge = t < 0.5 ? lerp(H, res, seg(t, 0.18, 0.48, EXPO)) : t < 0.7 ? lerp(res, res + 46, seg(t, 0.5, 0.7, SHARP)) : lerp(res + 46, -40, seg(t, 0.7, 1.08, DIVE));
    const y = lerp(C[1], F[1], seg(t, 0.82, 1.2, EXPO));
    set(cp.nodes, { y: f3(edge) });
    set(ink.g, { transform: at(C[0], y) }); set(inv.g, { transform: at(C[0], y) });
  };
};

/* ---------- E. After eight: a price counter ticks 1 to 8, and the ninth tick is the N ---------- */
const DIGITS = {
  1: "M16.2 -32.7 5.4 32.7H-7.9L1 -20.9H0.5L-16.2 -10.3L-14.2 -22.5L1.9 -32.7Z",
  2: "M-26.7 32.7 -25.1 23 1.6 1.3Q5.1 -1.6 7.6 -4Q10.1 -6.4 11.6 -8.7Q13.1 -11 13.5 -13.7Q14 -16.6 13.1 -18.6Q12.2 -20.7 10.1 -21.7Q8.1 -22.8 5.2 -22.8Q2.2 -22.8 -0.4 -21.6Q-3 -20.4 -4.7 -18.1Q-6.5 -15.8 -7 -12.6H-19.8Q-18.7 -19 -15.2 -23.7Q-11.7 -28.4 -6.3 -31Q-0.9 -33.5 5.9 -33.5Q12.8 -33.5 17.8 -31.1Q22.7 -28.6 25 -24.2Q27.4 -19.9 26.4 -14.2Q26 -11.5 24.8 -8.8Q23.6 -6.1 21.3 -3.2Q19 -0.3 15.2 3.3Q11.4 6.9 5.7 11.4L-5.8 21.2L-5.9 21.7H21.4L19.6 32.7Z",
  3: "M-4.3 33.5Q-11.3 33.5 -16.5 31.1Q-21.8 28.7 -24.3 24.3Q-26.9 20 -26 14.3H-12.6Q-12.8 16.8 -11.7 18.6Q-10.5 20.4 -8.2 21.4Q-5.8 22.4 -2.8 22.4Q0.4 22.4 3.1 21.3Q5.8 20.2 7.5 18.2Q9.2 16.2 9.7 13.5Q10.2 10.8 9 8.7Q7.9 6.7 5.4 5.5Q2.8 4.3 -1 4.3H-7L-5.4 -5.6H0.7Q3.8 -5.6 6.4 -6.7Q9 -7.8 10.7 -9.8Q12.4 -11.7 12.9 -14.4Q13.3 -16.9 12.4 -18.8Q11.6 -20.7 9.6 -21.8Q7.7 -22.8 4.9 -22.8Q2 -22.8 -0.6 -21.8Q-3.1 -20.8 -4.9 -18.9Q-6.6 -17.1 -7.1 -14.6H-20Q-18.9 -20.2 -15.2 -24.4Q-11.5 -28.7 -5.9 -31.1Q-0.3 -33.5 6.3 -33.5Q13.1 -33.5 17.7 -31.1Q22.4 -28.6 24.7 -24.5Q26.9 -20.3 26 -15.2Q25.1 -9.7 21.1 -6.1Q17.1 -2.4 11.4 -1.3L11.4 -0.8Q16.1 -0.2 19 1.8Q21.9 3.9 23 7.1Q24.1 10.3 23.4 14.4Q22.5 19.9 18.7 24.3Q14.9 28.6 8.9 31.1Q3 33.5 -4.3 33.5Z",
  4: "M-27 21 -25.3 10.5 9.2 -32.7H18.3L15.8 -17.9H10.4L-11.7 9.7L-11.8 10.3H27L25.2 21ZM2.3 32.7 4.8 17.8 5.8 13.1 13.4 -32.7H26L15.1 32.7Z",
  5: "M-5.1 33.5Q-11.9 33.5 -16.8 31.1Q-21.7 28.6 -24.2 24.2Q-26.6 19.9 -25.8 14.3H-12.8Q-13.2 18.2 -10.8 20.5Q-8.4 22.9 -4.2 22.9Q-0.9 22.9 2 21.5Q4.8 20 6.8 17.4Q8.8 14.7 9.3 11.2Q9.9 7.7 9 5Q8 2.4 5.8 0.9Q3.5 -0.6 0.2 -0.6Q-2.7 -0.6 -5.8 0.6Q-8.8 1.8 -10.7 3.7L-22.3 1.6L-13.5 -32.7H26L24.2 -21.6H-4.3L-8.7 -5.1H-8.3Q-6.2 -7.5 -2.7 -9Q0.8 -10.5 5 -10.5Q10.9 -10.5 15.2 -7.8Q19.5 -5 21.4 -0.2Q23.4 4.7 22.3 11Q21.3 17.5 17.5 22.6Q13.7 27.8 7.9 30.6Q2 33.5 -5.1 33.5Z",
  6: "M-4.2 33.5Q-9.1 33.5 -13.6 31.9Q-18.2 30.2 -21.4 26.5Q-24.6 22.8 -25.9 16.7Q-27.1 10.5 -25.7 1.5Q-24.3 -6.7 -21.5 -13.2Q-18.7 -19.7 -14.6 -24.3Q-10.6 -28.8 -5.5 -31.2Q-0.4 -33.5 5.6 -33.5Q12.1 -33.5 16.8 -31Q21.6 -28.5 24.1 -24.2Q26.7 -19.9 26.4 -14.6H13.2Q13 -18.1 10.9 -20.1Q8.7 -22 4.9 -22Q0.7 -22 -2.8 -19.5Q-6.3 -16.9 -8.6 -12.3Q-11 -7.6 -12.1 -1.1H-11.6Q-9.6 -4 -7 -6.1Q-4.4 -8.2 -1.3 -9.2Q1.9 -10.3 5.4 -10.3Q11.2 -10.3 15.5 -7.5Q19.8 -4.8 21.9 -0.1Q23.9 4.7 22.9 10.9Q21.8 17.5 18.1 22.6Q14.4 27.8 8.7 30.6Q3 33.5 -4.2 33.5ZM-3.8 22.9Q-0.6 22.9 2.3 21.4Q5.3 19.9 7.3 17.2Q9.3 14.5 9.8 11.2Q10.4 7.9 9.5 5.3Q8.5 2.6 6.4 1.1Q4.2 -0.5 0.9 -0.5Q-1.6 -0.5 -3.9 0.4Q-6.1 1.4 -8 3Q-9.9 4.6 -11.1 6.7Q-12.4 8.8 -12.8 11.3Q-13.3 14.5 -12.4 17.1Q-11.4 19.8 -9.2 21.4Q-7 22.9 -3.8 22.9Z",
  7: "M-26.2 32.7 9.9 -21.2 10 -21.6H-21.3L-19.4 -32.7H26.2L24.3 -21.4L-11.9 32.7Z",
  8: "M-3.7 33.5Q-11 33.5 -16.5 31.1Q-21.9 28.7 -24.6 24.6Q-27.4 20.4 -26.5 15.1Q-25.8 11 -23.4 7.6Q-21 4.2 -17.4 1.9Q-13.8 -0.4 -9.8 -1.1L-9.7 -1.5Q-14.7 -2.6 -17.3 -6.6Q-19.9 -10.7 -19 -16Q-18.1 -21.1 -14.7 -25Q-11.3 -29 -5.9 -31.3Q-0.6 -33.5 5.9 -33.5Q12.5 -33.5 17.4 -31.3Q22.3 -29 24.8 -25Q27.3 -21 26.5 -16Q25.9 -12.4 23.9 -9.4Q21.9 -6.4 18.9 -4.3Q15.9 -2.2 12.4 -1.5L12.4 -1.1Q16.1 -0.4 18.9 1.9Q21.8 4.2 23.1 7.6Q24.4 11 23.7 15.2Q22.8 20.4 19.1 24.6Q15.3 28.8 9.5 31.2Q3.6 33.5 -3.7 33.5ZM-3 23.6Q0.4 23.6 3.1 22.4Q5.8 21.2 7.7 19.1Q9.5 16.9 10 14Q10.4 11.1 9.4 8.9Q8.3 6.8 6.1 5.5Q3.8 4.2 0.6 4.2Q-2.6 4.2 -5.3 5.4Q-8.1 6.7 -10 8.9Q-11.9 11.1 -12.4 14Q-12.8 16.8 -11.9 19Q-10.9 21.1 -8.6 22.4Q-6.4 23.6 -3 23.6ZM1.9 -5.7Q4.7 -5.7 7.1 -6.8Q9.5 -7.9 11.1 -10Q12.8 -12 13.2 -14.6Q13.6 -17.2 12.7 -19.2Q11.8 -21.1 9.9 -22.2Q7.9 -23.3 5.1 -23.3Q2.3 -23.3 -0.1 -22.3Q-2.5 -21.2 -4.1 -19.2Q-5.7 -17.3 -6.1 -14.6Q-6.6 -12 -5.7 -10Q-4.8 -7.9 -2.9 -6.8Q-0.9 -5.7 1.9 -5.7Z",
};
const TICKS = [0.14, 0.21, 0.28, 0.35, 0.43, 0.53, 0.65, 0.8]; // when each step starts; it speeds in, then slows down
const countC = svg => {
  ground(svg, APP);
  const PITCH = 132, slot = 61;
  const cp = clip(svg, p => el("rect", { x: 0, width: W, height: slot * 2 }, p));
  const win = el("g", { "clip-path": cp.url }, svg);
  const cells = [1, 2, 3, 4, 5, 6, 7, 8].map(d => el("path", { d: DIGITS[d], fill: INK }, win));
  const n = mark(win, INK), ui = login(svg, svg);
  return t => {
    let p = 0; TICKS.forEach((t0, i) => { const next = TICKS[i + 1] ?? 1.1; p += seg(t, t0, Math.min(next, t0 + (i === 7 ? 0.3 : 0.16)), i === 7 ? EXPO : SHARP); });
    const last = seg(t, 1.16, 1.5, SHARP), cy = lerp(C[1], F[1], last);
    set(cp.nodes, { y: f3(cy - slot) });
    const off = i => (i - p) * PITCH;
    cells.forEach((e, i) => { const o = off(i); set(e, { transform: `translate(${f3(C[0] - o * TAN)} ${f3(cy + o)}) scale(${S})`, visibility: Math.abs(o) < slot * 2.1 ? "visible" : "hidden" }); });
    const o = off(8); set(n.g, { transform: at(C[0] - o * TAN, cy + o), visibility: Math.abs(o) < slot * 2.1 ? "visible" : "hidden" });
    ui.enter(t, 1.2);
  };
};

/* ---------- F. Deal: the N drops its two candles, and they open into the two sign-in buttons ---------- */
const dealC = svg => {
  ground(svg, APP);
  const ui = login(svg, svg);
  ui.enter(9, 0);
  const n = mark(svg, INK);
  const body = (lx, ly, land, row) => {
    const pill = el("rect", { fill: INK }, svg);
    const cp = clip(svg, p => el("rect", { rx: 20, height: 40, y: land - 20 }, p));
    const back = el("rect", { x: 0, y: land - 20, width: W, height: 40, fill: APP, "clip-path": cp.url }, svg);
    ui.rows[row].host.remove();
    const g = el("g", { "clip-path": cp.url }, svg); g.appendChild(ui.rows[row].host);
    return { pill, cp, back, sx: C[0] + (lx - NC[0]) * S, dy: (ly - NC[1]) * S, land };
  };
  const a = body(9.31, 46.79, 598, 0), b = body(65.43, 18.56, 646, 1);
  const w0 = 12.13 * S, h0 = 37.1 * S;
  return t => {
    const y = lerp(C[1], F[1], seg(t, 0.14, 0.46, SHARP));
    set(n.g, { transform: at(C[0], y) });
    [[a, 0.4], [b, 0.49]].forEach(([o, t0]) => {
      const fall = seg(t, t0, t0 + 0.3, DROP), wide = seg(t, t0 + 0.3, t0 + 0.68, EXPO), clear = seg(t, t0 + 0.42, t0 + 0.86, EXPO);
      const sy = y + o.dy, cy = lerp(sy, o.land, fall), cx = o.sx - (cy - sy) * TAN; // slides along the italic axis
      const x0 = lerp(cx - w0 / 2, 16, wide), x1 = lerp(cx + w0 / 2, 344, wide), h = lerp(h0, 40, wide), skew = -9.9 * (1 - wide);
      set(o.pill, { x: f3(x0), y: f3(cy - h / 2), width: f3(x1 - x0), height: f3(h), rx: f3(20 * wide), transform: `translate(0 ${f3(cy)}) skewX(${f3(skew)}) translate(0 ${f3(-cy)})`, visibility: t >= t0 && clear < 1 ? "visible" : "hidden" });
      const cw = 330 * clear, mid = lerp(cx, 180, clear);
      set(o.cp.nodes, { x: f3(mid - cw / 2), width: f3(cw) });
    });
    [2, 3].forEach(i => { const r = ui.rows[i], k = seg(t, 0.86 + (i - 2) * 0.07, 1.3 + (i - 2) * 0.07, EXPO); set(r.img, { transform: `translate(0 ${f3((1 - k) * r.h)})` }); set(r.host, { visibility: k > 0 ? "visible" : "hidden" }); });
  };
};

/* ---------- catalogue ---------- */
export const CONCEPTS = [
  { key: "window", make: windowC, ready: 1.35 },
  { key: "open", make: openC, ready: 1.38 },
  { key: "align", make: alignC, ready: 1.52 },
  { key: "break", make: breakC, ready: 1.16 },
  { key: "count", make: countC, ready: 1.62 },
  { key: "deal", make: dealC, ready: 1.38 }
];

export function mount(svg, key) {
  const c = CONCEPTS.find(x => x.key === key);
  set(svg, { viewBox: `0 0 ${W} ${H}` });
  const draw = c.make(svg);
  statusBar(svg);
  return { draw, ready: c.ready };
}
