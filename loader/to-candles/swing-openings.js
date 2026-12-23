// Nine: "Swing the camera" loader. Three dots are three candles seen end on. They leapfrog, then the camera swings round
// and shows their length. It keeps turning the same way until they are dots again, so the loop never rewinds.
// One colour: everything is currentColor, and the sides only differ in strength while the camera turns.

const NS = "http://www.w3.org/2000/svg", TAN = Math.tan((9.9 * Math.PI) / 180), STEP = 23, DOT = 13, WICK = 2.5;
// a real little chart: every candle opens where the last one closed. up and dn are the wicks
const RODS = [{ hi: 5, lo: -26, up: 6.5, dn: 5.5 }, { hi: 5, lo: -15, up: 7, dn: 6.5 }, { hi: 29, lo: -15, up: 6, dn: 6.5 }], TICK = 4;

const c01 = x => Math.max(0, Math.min(1, x)), lerp = (a, b, k) => a + (b - a) * k, smooth = x => { x = c01(x); return x * x * (3 - 2 * x); };
const bez = (x1, y1, x2, y2) => {
  const g = (a, b, t) => ((1 - 3 * b + 3 * a) * t + 3 * b - 6 * a) * t * t + 3 * a * t;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t; for (let i = 0; i < 22; i++) { t = (lo + hi) / 2; g(x1, x2, t) < x ? (lo = t) : (hi = t); } return g(y1, y2, t); };
};
const EXPO = bez(0.16, 1, 0.3, 1), SHARP = bez(0.76, 0, 0.24, 1), HOP = bez(0.55, 0, 0.35, 1), IN = bez(0.6, 0, 0.16, 1), OUT = bez(0.6, 0, 0.3, 1), seg = (t, a, b, e) => e(c01((t - a) / (b - a)));
const slot = i => (i - 1) * STEP, f = x => x.toFixed(2);

export const SWING = { make: swing, dur: 2.4, still: 1.4, wide: true, box: "-58 -58 116 116" };

const hull = pts => { // the outline round two ends of a candle
  pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = s => { const r = []; for (const p of s) { while (r.length > 1 && turn(r.at(-2), r.at(-1), p) <= 0) r.pop(); r.push(p); } r.pop(); return r; };
  return half(pts).concat(half(pts.reverse()));
};
const d = pts => "M" + pts.map(p => f(p[0]) + " " + f(p[1])).join("L") + "Z";
const RING = Array.from({ length: 48 }, (_, i) => [Math.cos((i / 24) * Math.PI), Math.sin((i / 24) * Math.PI)]);
let uid = 0;

const mid = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), row = [0, 1, 2].map(slot), SNAP = bez(0.2, 0.9, 0.2, 1), GLIDE = bez(0.4, 0.06, 0.12, 1), GOUT = bez(0.7, 0, 0.5, 0.96), DRIVE = bez(0.4, 0.12, 0.3, 1);
// each opening gives the dots for a time: where they are, how big, how bright, and how close the camera is
export const OPEN = {
  // one dot is three candles standing behind each other. The camera pulls back and slides, and they fan out
  one: { dur: 2.4, a: 0.36, b: 1.12, c: 1.62, d: 2.3, dots: t => { const k = GLIDE(c01(t / 0.6)) * (1 - seg(t, 1.98, 2.4, GOUT)); return { x: row.map(v => v * k), y: [0, 0, 0], s: mid([1.1, 0.94, 0.8], [1, 1, 1], k), o: mid([1, 0.45, 0.22], [1, 1, 1], smooth(k * 1.15)), near: 0.95 * (1 - k) }; } },
  // the dots run as a circular loader, then the spin straightens into a row and carries on into the swing
  orbit: { dur: 2.8, a: 0.74, b: 1.52, c: 2.02, d: 2.72, dots: (t, D = 2.8) => { const u = t > D - 0.16 ? t - D + 0.16 : t + 0.16, an = -2 * Math.PI * DRIVE(c01(u / 1.16)), k = smooth(u / 0.34) * (1 - smooth((u - 0.68) / 0.44)), P = row.map((x, i) => { const g = [150, 270, 30][i] * Math.PI / 180, X = lerp(x, 18 * Math.cos(g), k), Y = lerp(0, 18 * Math.sin(g), k); return [X * Math.cos(an) - Y * Math.sin(an), X * Math.sin(an) + Y * Math.cos(an)]; }); return { x: P.map(p => p[0]), y: P.map(p => p[1]), s: [1, 1, 1], o: [1, 1, 1], near: 0 }; } },
  // the dots are three live prices. They tick to new levels in sharp steps, and the last levels are the ones the candles close on
  ticks: { dur: 2.5, a: 0.66, b: 1.4, c: 1.86, d: 2.5, dots: t => { const L = [[0, 0, 0], [7, -6, 4], [-5, 5, -7], [-3, -3, 0]]; let y = L[0]; [0.04, 0.26, 0.48].forEach((q, i) => { y = mid(y, L[i + 1], SNAP(c01((t - q) / 0.24))); }); return { x: row, y: t > 1.6 ? L[0] : y, s: [1, 1, 1], o: [1, 1, 1], near: 0 }; } }
};
export function swing(svg, key) {
  const V = OPEN[key], E = V.b - 1.16, X = V.c - 1.68;
  const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return parent.appendChild(e); };
  const id = "nsw" + ++uid, defs = el("defs", {}, svg);
  const parts = []; [2, 1, 0].forEach(i => {
    const grad = el("linearGradient", { id: id + i, gradientUnits: "userSpaceOnUse" }, defs), far = el("stop", { offset: 0, "stop-color": "currentColor" }, grad), near = el("stop", { offset: 1, "stop-color": "currentColor" }, grad);
    parts[i] = { grad, far, near, wicks: el("path", { fill: "currentColor" }, svg), side: el("path", { fill: `url(#${id + i})` }, svg), cap: el("path", { fill: "currentColor" }, svg) };
  });
  return t => {
    const Q = V.dots(t);
    const k1 = seg(t, V.a, V.b, IN), k2 = seg(t, V.c, V.d, OUT), k = k2 > 0 ? k2 : k1, turn = ((k1 + k2) * Math.PI) / 2, sin = Math.sin(turn), cos = Math.cos(turn), side = Math.abs(sin);
    const arc = Math.sin(Math.PI * k), yaw = (k2 > 0 ? -0.34 : 0.42) * arc ** 1.2, zoom = lerp(1.42, 1.08, smooth(side)) + Q.near + (k2 > 0 ? 0.02 : 0.08) * arc, depth = (4 * sin * sin * cos * cos) / 110;
    const wick = seg(t, 0.8 + E, 1.12 + E, EXPO) * (1 - seg(t, 1.62 + X, 1.82 + X, SHARP)), tick = TICK * seg(t, 1.32 + (E + X) / 2, 1.56 + (E + X) / 2, EXPO), light = smooth((side - 0.5) / 0.5);
    const cam = (x, y, a) => { // x across, y the way a dot hops, a along the candle
      a -= 2 * side; const up = y * Math.abs(cos) + a * sin, to = a * cos - y * sin * Math.sign(cos), g = zoom / (1 - (to * Math.cos(yaw) - x * Math.sin(yaw)) * depth);
      return [(x * Math.cos(yaw) + to * Math.sin(yaw)) * g, -up * g];
    };
    parts.forEach((P, i) => {
      const r = RODS[i], tall = i === 2, x = Q.x[i], y = Q.y[i], w = (DOT / 2) * Q.s[i], hi = r.hi + (tall ? tick : 0);
      const end = (a, rad) => RING.map(([p, q]) => cam(x + (rad * p + a * TAN * side), y + rad * q, a)), top = end(hi, w), bot = end(r.lo, w), up = cos >= 0;
      const a = cam(x + r.lo * TAN * side, y, r.lo), b = cam(x + hi * TAN * side, y, hi), [F, N] = up ? [a, b] : [b, a], long = Math.hypot(F[0] - N[0], F[1] - N[1]) > 0.5;
      P.cap.setAttribute("fill", `rgb(${[6, 8, 9].map((v, n) => Math.round(lerp(v, [242, 245, 247][n], Q.o[i]))).join(",")})`); P.cap.setAttribute("d", d(up ? top : bot)); P.side.setAttribute("d", side > 0.004 ? d(hull([...top, ...bot])) : "");
      if (long) { P.grad.setAttribute("x1", f(F[0])); P.grad.setAttribute("y1", f(F[1])); P.grad.setAttribute("x2", f(N[0])); P.grad.setAttribute("y2", f(N[1])); }
      P.far.setAttribute("stop-opacity", f(lerp(0.1, 1, light))); P.near.setAttribute("stop-opacity", f(lerp(0.55, 1, light)));
      P.wicks.setAttribute("d", wick > 0 ? d(hull([...end(hi, WICK / 2), ...end(hi + r.up * wick, WICK / 2)])) + d(hull([...end(r.lo, WICK / 2), ...end(r.lo - r.dn * wick, WICK / 2)])) : "");
    });
  };
}
