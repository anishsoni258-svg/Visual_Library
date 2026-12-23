// Nine: loading animation ideas, first sketches. Each is a pure function of time in seconds and loops without a seam.
// Colours come from CSS: currentColor for ink, --up and --down for the market colours, --up2 and --down2 for the shaded sides.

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
const UP = "var(--up)", DOWN = "var(--down)", INK = "currentColor";
let uid = 0;

/* Count to nine: three candles up, three down, three up. Nine candles draw the N. */
const NINE = 2.1;
const nine = svg => {
  const W = 6.4, P = 9.1, X0 = C[0] - (P * 8 + W + H * TAN) / 2, y = p => H - (p * H) / 3;
  const cs = Array.from({ length: 9 }, (_, i) => { const d = i > 2 && i < 6, o = i < 3 ? i : d ? 6 - i : i - 6, c = d ? o - 1 : o + 1, fill = d ? DOWN : UP; return { o, c, u: X0 + i * P, w: poly(svg, fill), b: poly(svg, fill) }; });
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
  const cam = el("g", {}, svg), far = el("g", {}, cam), fd = poly(far, DOWN), fr = poly(far, UP), fw = poly(far, UP);
  const midUp = poly(cam, UP), mid = poly(cam, DOWN), lw = poly(cam, UP), rw = poly(cam, UP), l = poly(cam, UP), r = poly(cam, UP);
  const A = 21.13, B = 42.27, E = 63.4, M0 = [[A, 0], [B, 0], [B, 60], [B, H], [A, H], [A, 6.05]].map(p => sl(...p));
  return t => {
    const k = seg(t, 0.45, 1.05, CAM), s = seg(t, 0.98, 1.46, SHARP), split = t >= 0.98, z = 1 + 0.5 * (k - seg(t, 0.98, 1.6, CAM));
    cam.setAttribute("transform", `translate(${C[0]} ${C[1]}) scale(${z.toFixed(4)}) translate(${-C[0]} ${-C[1]})`);
    const sx = Math.pow(E / 12.17, k), sy = Math.pow(H / 37.08, k), dive = p => p.map(([x, y]) => sl((x - (H - y) * TAN) * sx, H - (H - y) * sy));
    far.setAttribute("opacity", split ? 0 : (1 - c01((k - 0.12) / 0.5)).toFixed(3));
    if (!split) { put(fd, dive(N_DIAG)); put(fr, dive(N_RIGHT)); put(fw, dive(lWick(1))); }
    put(l, split ? blend(block(0, A, 0, H), L_BODY, s) : dive(L_BODY)); put(lw, split ? lWick(seg(t, 1.24, 1.56, EXPO)) : null);
    put(r, split ? blend(block(B, E, 0, H), R_BODY, s) : null); put(rw, split ? rWick(seg(t, 1.3, 1.62, EXPO)) : null);
    const m = split ? blend(M0, N_DIAG, s) : null; const red = c01(s * 1.6); put(mid, m); put(midUp, red < 1 ? m : null); mid.setAttribute("opacity", red.toFixed(3)); // red comes in over green, so no edge shows through early
  };
};

/* Half turn: the N is the same upside down. Buy and sell change sides, the N stays the N. */
const turn = svg => {
  const g = el("g", {}, svg), lw = poly(g, UP), rw = poly(g, DOWN); poly(g, INK, N_DIAG); poly(g, UP, L_BODY); poly(g, DOWN, R_BODY);
  return t => {
    const n = Math.floor(t / 1.3) % 2, p = t % 1.3, k = seg(p, 0.36, 0.94, CAM), wick = 1 - seg(p, 0.24, 0.42, SHARP) + seg(p, 0.86, 1.14, EXPO);
    g.setAttribute("transform", `translate(${C[0]} ${C[1]}) rotate(${(180 * (n + k)).toFixed(3)}) scale(${(1 - 0.16 * Math.sin(Math.PI * k)).toFixed(4)}) translate(${-C[0]} ${-C[1]})`);
    put(lw, lWick(wick)); put(rw, rWick(wick));
  };
};

/* Order fill: an empty N is an open order. It fills in three hits, then clears for the next one. */
const fill = svg => {
  const id = "nli" + ++uid, defs = el("defs", {}, svg), parts = [N_LEFT, N_DIAG, N_RIGHT];
  el("g", { fill: INK, opacity: 0.16 }, svg).append(...parts.map(p => { const e = document.createElementNS(NS, "polygon"); e.setAttribute("points", pts(p)); return e; }));
  const clips = parts.map((p, i) => { const r = el("rect", { x: -12, width: 100 }, el("clipPath", { id: id + i }, defs)); poly(svg, UP, p).setAttribute("clip-path", `url(#${id + i})`); return r; });
  return t => clips.forEach((r, i) => {
    const k = seg(t, 0.18 + i * 0.34, 0.44 + i * 0.34, EXPO), out = seg(t, 1.72, 2.06, SHARP), T = -1, B = H + 1, up = i !== 1;
    const top = up ? lerp(B, T, k) : T, bot = Math.min(up ? B : lerp(T, B, k), lerp(B, T, out));
    r.setAttribute("y", top.toFixed(3)); r.setAttribute("height", Math.max(0, bot - top).toFixed(3));
  });
};

/* Endless run: the splash camera, still riding. One candle every 0.6s, forever. */
const run = svg => {
  const STEP = 52, W = 30, WK = 4.5, D = 460, MOVES = [96, 132, -44, 116], WICKS = [[12, 10], [14, 12], [14, 16], [12, 10]], n4 = MOVES.length, BEAT = 0.6;
  const base = []; { let p = 0, x = 0; MOVES.forEach((m, i) => { if (i) x += STEP + ((m + MOVES[i - 1]) / 2) * TAN; base.push({ x, o: p, c: p + m }); p += m; }); }
  const DX = base[3].x + STEP + ((MOVES[3] + MOVES[0]) / 2) * TAN, DY = MOVES.reduce((a, b) => a + b, 0);
  const at = j => { const i = ((j % n4) + n4) % n4, q = Math.floor(j / n4), b = base[i]; return { x: b.x + q * DX, o: b.o + q * DY, c: b.c + q * DY, up: MOVES[i] > 0, w: WICKS[i] }; };
  const grid = el("g", { stroke: INK, "stroke-opacity": 0.09 }, svg), lines = Array.from({ length: 15 }, () => el("line", {}, grid));
  const cells = Array.from({ length: 10 }, () => ({ w: poly(svg, UP), s: el("path", {}, svg), f: poly(svg, UP) }));
  const yaw = 0.62, pitch = 0.36, roll = -0.07, Z = 1.32, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  return t => {
    const n = t / BEAT + 0.35, cam = { x: ((n - 1.7) / n4) * DX, y: ((n - 0.9) / n4) * DY };
    const P = (x, y, z = 0) => { const X = x - cam.x, Y = y - cam.y, X1 = X * cy + z * sy, Z1 = z * cy - X * sy, Y2 = Y * cp - Z1 * sp, d = Math.max(60, D + Y * sp + Z1 * cp), k = (D / d) * Z, a = X1 * k, b = -Y2 * k; return [180 + a * cr - b * sr, 400 + a * sr + b * cr]; };
    const gap = DY / 3, g0 = Math.floor(cam.y / gap) - 7;
    lines.forEach((l, i) => { const y = (g0 + i) * gap, a = P(cam.x - 420, y, 60), b = P(cam.x + 520, y, 60); l.setAttribute("x1", a[0].toFixed(2)); l.setAttribute("y1", a[1].toFixed(2)); l.setAttribute("x2", b[0].toFixed(2)); l.setAttribute("y2", b[1].toFixed(2)); });
    const head = Math.floor(n);
    cells.forEach((cell, i) => {
      const j = head - cells.length + 1 + i, c = at(j), g = EXPO(c01((n - j) * 1.05)), close = lerp(c.o, c.c, g), lo = Math.min(c.o, close), hi = Math.max(c.o, close), mid = (c.o + c.c) / 2, hue = c.up ? "up" : "down";
      const box = (y0, y1, w) => [[c.x + (y1 - mid) * TAN - w / 2, y1], [c.x + (y1 - mid) * TAN + w / 2, y1], [c.x + (y0 - mid) * TAN + w / 2, y0], [c.x + (y0 - mid) * TAN - w / 2, y0]];
      const face = box(lo, hi, W * Math.min(1, g * 3)), F = face.map(p => P(p[0], p[1])), B = face.map(p => P(p[0], p[1], 13));
      put(cell.w, box(lo - c.w[1] * g, hi + c.w[0] * g, WK * g).map(p => P(p[0], p[1]))); cell.w.setAttribute("fill", `var(--${hue}2)`);
      put(cell.f, F); cell.f.setAttribute("fill", `var(--${hue})`); cell.s.setAttribute("fill", `var(--${hue}2)`);
      cell.s.setAttribute("d", F.map((p, m) => { const q = (m + 1) % 4; return "M" + [p, F[q], B[q], B[m]].map(v => v[0].toFixed(2) + " " + v[1].toFixed(2)).join("L") + "Z"; }).join(""));
    });
  };
};

export const IDEAS = {
  nine: { make: nine, dur: NINE, still: 1.4, box: BOX },
  zoom: { make: zoom, dur: 1.95, still: 0, box: BOX },
  turn: { make: turn, dur: 2.6, still: 0, box: BOX },
  fill: { make: fill, dur: 2.2, still: 1.4, box: BOX },
  run: { make: run, dur: 2.4, still: 1.2, box: "0 0 360 800", full: true }
};
