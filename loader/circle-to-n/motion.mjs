import { flow } from "./flow.mjs";
const c01 = x => Math.max(0, Math.min(1, x));
export const bez = (x1, y1, x2, y2) => { const f = (a, b, t) => ((1 - 3 * b + 3 * a) * t + 3 * b - 6 * a) * t * t + 3 * a * t; return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t; for (let i = 0; i < 30; i++) { t = (lo + hi) / 2; f(x1, x2, t) < x ? lo = t : hi = t; } return f(y1, y2, t); }; };
export const DUR = 2.2;
// Even pace: a table of how far the outline really travels at each stage, so an easing curve controls visible speed and not just a number.
const pts = k => flow(k).split("M").filter(s => (s.match(/L/g) || []).length > 200).flatMap(s => s.replace("Z", "").split("L").map(x => x.split(" ").map(Number)));
const N = 400, S = [0]; { let a = pts(0); for (let i = 1; i <= N; i++) { const b = pts(i / N); let m = 0; for (let j = 0; j < b.length; j++) m += Math.hypot(b[j][0] - a[j][0], b[j][1] - a[j][1]) ** 6; S.push(S[i - 1] + (m / b.length) ** (1 / 6)); a = b; } }
export const travel = S[N];
const stage = u => { const x = c01(u) * S[N]; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; S[m] <= x ? lo = m : hi = m; } return (lo + (x - S[lo]) / (S[hi] - S[lo] || 1)) / N; };
const OUT = bez(.45, 0, .2, 1), BACK = bez(.5, 0, .3, 1), TURN = bez(.55, 0, .25, 1);
// 0.00 circle, 0.03 to 0.90 uncurls, holds the N, 1.45 to 2.17 curls back
export function pose(t, turn = false) {
  const k = stage(t < 1.2 ? OUT(c01((t - .03) / .87)) : 1 - BACK(c01((t - 1.45) / .72)));
  const u = t < 1.2 ? t + DUR : t, r = turn ? 180 * TURN(c01((u - 1.45) / (DUR + .9 - 1.45))) - (t < 1.2 ? 180 : 0) : 0; // one half turn from N to N; it wraps while the shape is a plain circle
  return { k, r, d: flow(k) };
}
