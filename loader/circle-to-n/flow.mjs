// Circle to N as one bend, version 3. An even line uncurls from two openings, its curve gathers into the N's corners, then the edges sharpen into candles.
const H = 65.33, C = [37.43, 32.665], R = 32.665, D = Math.PI / 180, W = 8.28, lerp = (a, b, k) => a + (b - a) * k, lp = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], c01 = x => Math.max(0, Math.min(1, x));
const at = d => [C[0] + R * Math.cos(d * D), C[1] + R * Math.sin(d * D)], on = (L, y) => { for (let i = 1; i < L.length; i++) if (y <= L[i][1] + 1e-9) return lerp(L[i - 1][0], L[i][0], (y - L[i - 1][1]) / (L[i][1] - L[i - 1][1])); return L.at(-1)[0]; };
const DL = [[18.52, 0], [17.45, 6.05], [46.71, H]], DR = [[27.75, 0], [57.24, 60], [56.35, H]];
const HALF = [
  { a: 129.9, tip: [6.085, H], step: 1 - 28.25 / H, y: v => H * (1 - v), yd: v => v * H / 2, body: [[[6.49, 28.25], [0, H]], [[18.62, 28.25], [12.17, H]]], wick: [[[16.46, 0], [11.44, 28.25]], [[18.52, 0], [13.52, 28.25]]], diag: [DR, DL], edge: [[16.46, 0], [27.75, 0]], pin: [18.52, 0], kink: [6.05] },
  { a: 309.9, tip: [68.775, 0], step: 37.12 / H, y: v => H * v, yd: v => H - v * H / 2, body: [[[74.86, 0], [68.12, 37.12]], [[62.69, 0], [56, 37.12]]], wick: [[[63.13, 37.12], [58.36, H]], [[61.06, 37.12], [56.35, H]]], diag: [DL, DR], edge: [[58.36, H], [46.71, H]], pin: [56.35, H], kink: [5.33] }
];
const LA = 66.3, LC = 7.54, LB = 35.62, LN = LA + LC + LB, LR = Math.PI * R, SA = LA / LN, SB = (LA + LC) / LN;
export const lengths = [LR, LN];
const smooth = x => x * x * (3 - 2 * x), tight = k => 1 - (1 - c01(k / .9)) ** 1.35, join = k => 1 - (1 - c01(k / .64)) ** 1.35;
// k: how far it has uncurled. m: how far its edges have sharpened into the logo.
export function half(q, k, m) {
  const h = HALF[q], L = lerp(LR, LN, k), h0 = lerp(h.a + 90, 279.9 + q * 180, k), h1 = lerp(h.a + 270, 426.5 + q * 180, k), G = tight(k), wa = SA * G, wb = 1 - (1 - SB) * G, turn = (h1 - h0) * D, rad = (wb - wa) * L / turn, head = s => lerp(h0, h1, c01((s - wa) / (wb - wa)));
  const S = [], add = (s, part) => S.push([s, part]), st = SA * h.step; for (let i = 0; i <= 40; i++) add(st * i / 40, 0); for (let i = 0; i <= 30; i++) add(lerp(st, SA, i / 30), 1); for (let i = 0; i <= 24; i++) add(lerp(SA, SB, i / 24), 2); for (let i = 0; i <= 40; i++) add(lerp(SB, 1, i / 40), 3); add(SA - SA * h.kink[0] / H * m, 1); add(SB + (1 - SB) * h.kink[0] * 2 / H * m, 3); add(SB + (1 - SB) * h.kink[0] * 2 / H, 3); S.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  // placed by the inner tip, which reaches the centre early: from there on both halves are one unbroken line
  const walk = f => { const p = [0, 0]; let last = 0; for (const x of S) { for (let j = 0; j < 8; j++) { const a = head(last + (x[0] - last) * (j + .5) / 8) * D; p[0] += Math.cos(a) * L * (x[0] - last) / 8; p[1] += Math.sin(a) * L * (x[0] - last) / 8; } last = x[0]; f && f(p, x); } return p; };
  const end = walk(), ap = (56.9 + q * 180) * D, ctl = [C[0] - Math.cos(ap) * 11, C[1] - Math.sin(ap) * 11], J = join(k), goal = lp(lp(at(h.a + 180), ctl, J), lp(ctl, C, J), J) /* the last stretch runs along the line itself, so the tips meet head on */, O = [], I = [], cut = h.kink[0] / H, sA = SA - SA * cut * m, sB = SB + (1 - SB) * cut * 2 * m, near = [];
  walk((p0, [s, part]) => { const p = [p0[0] - end[0] + goal[0], p0[1] - end[1] + goal[1]];
    const a = head(s) * D, n = [Math.sin(a), -Math.cos(a)], inner = s >= wa && s <= wb ? Math.min(W / 2, rad) : W / 2;
    let o, i; if (part === 2) { o = lp(...h.edge, (s - SA) / (SB - SA)); i = h.pin; } else { const y = part < 2 ? h.y(s / SA) : h.yd((s - SB) / (1 - SB)), E = part === 0 ? h.body : part === 1 ? h.wick : h.diag; o = [on(E[0], y), y]; i = [on(E[1], y), y]; }
    if (s >= sA - 1e-9 && s <= sB + 1e-9 && part) near.push(O.length);
    O.push(lp([p[0] + n[0] * W / 2, p[1] + n[1] * W / 2], o, m)); I.push(lp([p[0] - n[0] * inner, p[1] - n[1] * inner], i, m));
  });
  const e = head(1) * D, ext = [Math.cos(e) * .25, Math.sin(e) * .25]; [O, I].forEach(a => a.push([a.at(-1)[0] + ext[0], a.at(-1)[1] + ext[1]])); // a hair of overlap, so no line shows where the tips meet
  const plug = m > 0 ? "M" + near.map(i => O[i]).concat([I[near.at(-1)], I[near[0]]]).map(v => v.map(x => x.toFixed(2)).join(" ")).join("L") + "Z" : ""; // keeps the inside of the corner solid while it closes
  return plug + "M" + O.concat(I.reverse()).map(v => v.map(x => x.toFixed(2)).join(" ")).join("L") + "Z";
}
export const sharpen = k => smooth(c01((k - .68) / .32));
export const flow = (k, m = sharpen(k)) => half(0, k, m) + half(1, k, m);
export const turned = (d, r) => `<path fill="currentColor" transform="rotate(${r} ${C[0]} ${C[1]})" d="${d}"/>`;
