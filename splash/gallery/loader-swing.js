// Nine: "Swing the camera" loader. Three dots are three candles seen end on. They run round as a circular loader, straighten
// into a row, and the camera swings round to show their length. It keeps turning the same way until they are dots again,
// so the loop never rewinds.
// One colour: everything is currentColor, and the sides only differ in strength while the camera turns.

const NS = "http://www.w3.org/2000/svg", TAN = Math.tan((9.9 * Math.PI) / 180), STEP = 23, DOT = 13, WICK = 2.5;
// a real little chart: every candle opens where the last one closed. up and dn are the wicks
const RODS = [{ hi: 5, lo: -26, up: 6.5, dn: 5.5 }, { hi: 5, lo: -15, up: 7, dn: 6.5 }, { hi: 29, lo: -15, up: 6, dn: 6.5 }], TICK = 4;

const c01 = x => Math.max(0, Math.min(1, x)), lerp = (a, b, k) => a + (b - a) * k, smooth = x => { x = c01(x); return x * x * (3 - 2 * x); };
const bez = (x1, y1, x2, y2) => {
  const g = (a, b, t) => ((1 - 3 * b + 3 * a) * t + 3 * b - 6 * a) * t * t + 3 * a * t;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t; for (let i = 0; i < 22; i++) { t = (lo + hi) / 2; g(x1, x2, t) < x ? (lo = t) : (hi = t); } return g(y1, y2, t); };
};
const EXPO = bez(0.16, 1, 0.3, 1), SHARP = bez(0.76, 0, 0.24, 1), IN = bez(0.6, 0, 0.16, 1), OUT = bez(0.6, 0, 0.3, 1), seg = (t, a, b, e) => e(c01((t - a) / (b - a)));
const slot = i => (i - 1) * STEP, f = x => x.toFixed(2);

export const SWING = { make: swing, dur: 2.7, still: 1.8, wide: true, box: "-58 -58 116 116" };

const hull = pts => { // the outline round two ends of a candle
  pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = s => { const r = []; for (const p of s) { while (r.length > 1 && turn(r.at(-2), r.at(-1), p) <= 0) r.pop(); r.push(p); } r.pop(); return r; };
  return half(pts).concat(half(pts.reverse()));
};
const d = pts => "M" + pts.map(p => f(p[0]) + " " + f(p[1])).join("L") + "Z";
const RING = Array.from({ length: 48 }, (_, i) => [Math.cos((i / 24) * Math.PI), Math.sin((i / 24) * Math.PI)]);
const RADIUS = 18, AT = [150, 270, 30].map(a => (a * Math.PI) / 180), LEAD = 0.18, SPIN = 1.2; // LEAD: the spin starts while the camera is still settling
const spin = x => { const a = 0.2, b = 0.42, v = 1 / (1 - (a + b) / 2); x = c01(x); return x < a ? (v * x * x) / (2 * a) : x < 1 - b ? v * (x - a / 2) : 1 - (v * (1 - x) ** 2) / (2 * b); }; // quick start, steady run, long glide into the row
let uid = 0;

export function swing(svg) {
  const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return parent.appendChild(e); };
  const id = "nsw" + ++uid, defs = el("defs", {}, svg);
  const parts = RODS.map((_, i) => {
    const grad = el("linearGradient", { id: id + i, gradientUnits: "userSpaceOnUse" }, defs), far = el("stop", { offset: 0, "stop-color": "currentColor" }, grad), near = el("stop", { offset: 1, "stop-color": "currentColor" }, grad);
    return { grad, far, near, wicks: el("path", { fill: "currentColor" }, svg), side: el("path", { fill: `url(#${id + i})` }, svg), cap: el("path", { fill: "currentColor" }, svg) };
  });
  return t => {
    const u = t >= SWING.dur - LEAD ? t - SWING.dur + LEAD : t + LEAD, ring = smooth(u / 0.3) * (1 - smooth((u - 0.76) / 0.44)), an = -2 * Math.PI * spin(u / SPIN), ca = Math.cos(an), sa = Math.sin(an);
    const k1 = seg(t, 0.72, 1.5, IN), k2 = seg(t, 1.96, 2.66, OUT), k = k2 > 0 ? k2 : k1, turn = ((k1 + k2) * Math.PI) / 2, sin = Math.sin(turn), cos = Math.cos(turn), side = Math.abs(sin);
    const arc = Math.sin(Math.PI * k), yaw = (k2 > 0 ? -0.34 : 0.42) * arc ** 1.2, zoom = lerp(1.42, 1.08, smooth(side)) + (k2 > 0 ? 0.02 : 0.08) * arc, depth = (4 * sin * sin * cos * cos) / 110;
    const wick = seg(t, 1.14, 1.46, EXPO) * (1 - seg(t, 1.9, 2.1, SHARP)), tick = TICK * seg(t, 1.6, 1.84, EXPO), light = smooth((side - 0.5) / 0.5);
    const cam = (x, y, a) => { // x across, y up while they are dots, a along the candle
      a -= 2 * side; const up = y * Math.abs(cos) + a * sin, to = a * cos - y * sin * Math.sign(cos), g = zoom / (1 - (to * Math.cos(yaw) - x * Math.sin(yaw)) * depth);
      return [(x * Math.cos(yaw) + to * Math.sin(yaw)) * g, -up * g];
    };
    parts.forEach((P, i) => {
      const r = RODS[i], X = lerp(slot(i), RADIUS * Math.cos(AT[i]), ring), Y = lerp(0, RADIUS * Math.sin(AT[i]), ring), x = X * ca - Y * sa, y = X * sa + Y * ca, hi = r.hi + (i === 2 ? tick : 0);
      const end = (a, rad) => RING.map(([p, q]) => cam(x + (rad * p + a * TAN * side), y + rad * q, a)), top = end(hi, DOT / 2), bot = end(r.lo, DOT / 2), up = cos >= 0;
      const a = cam(x + r.lo * TAN * side, y, r.lo), b = cam(x + hi * TAN * side, y, hi), [F, N] = up ? [a, b] : [b, a], long = Math.hypot(F[0] - N[0], F[1] - N[1]) > 0.5;
      P.cap.setAttribute("d", d(up ? top : bot)); P.side.setAttribute("d", side > 0.004 ? d(hull([...top, ...bot])) : "");
      if (long) { P.grad.setAttribute("x1", f(F[0])); P.grad.setAttribute("y1", f(F[1])); P.grad.setAttribute("x2", f(N[0])); P.grad.setAttribute("y2", f(N[1])); }
      P.far.setAttribute("stop-opacity", f(lerp(0.1, 1, light))); P.near.setAttribute("stop-opacity", f(lerp(0.55, 1, light)));
      P.wicks.setAttribute("d", wick > 0 ? d(hull([...end(hi, WICK / 2), ...end(hi + r.up * wick, WICK / 2)])) + d(hull([...end(r.lo, WICK / 2), ...end(r.lo - r.dn * wick, WICK / 2)])) : "");
    });
  };
}
