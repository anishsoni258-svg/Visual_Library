// Builds the editable Rive project in splash/rive/editable from splash/gallery/chart-run.js.
// nine_chart_run.riv is an exact copy of the splash, but it is baked: thousands of keys nobody can edit.
// This is the same story as a rig a designer can work on: named candles, a camera, and a few eased keys per move.
// Run: node build-editable.mjs [out folder]     Then: rive <folder> --verify | rive push <folder>
// Once the file has been edited in Rive, that file is the source. Do not push a rebuild over it.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath, pathToFileURL } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "../gallery/chart-run.js"), OUT = path.resolve(process.argv.slice(2).find(a => !a.startsWith("--")) || path.join(HERE, "editable"));

/* ---------- load the splash, with its internals exposed ---------- */
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "rml-")), "run.mjs");
fs.writeFileSync(tmp, fs.readFileSync(SRC, "utf8") + "\nexport { CANDLES, NOTES, NCW, NC, K, N_DIAG, MID, TAN, camera, projector, printed, lead, priceAt, air, seg, lerp, mix, SOFT, SHARP, AWAY, GLIDE, EXPO, PACE, BUTTONS, BG, D, W, H, BODY, WICK, c01 };");
const { CANDLES, NOTES, NCW, NC, K, N_DIAG, MID, TAN, camera, projector, printed, lead, priceAt, seg, lerp, mix, SOFT, PACE, BUTTONS, BG, D, W, H, BODY, WICK, c01, RUN, MARKET } = await import(pathToFileURL(tmp).href);
fs.rmSync(path.dirname(tmp), { recursive: true });
const FPS = 60, F = t => t * PACE * FPS, at = f => f / FPS / PACE, END = Math.round(F(1.68)), frames = Array.from({ length: END + 1 }, (_, f) => f);

/* ---------- RML writer ---------- */
let nextId = 10; const newId = () => `0:${nextId++}`;
const num = v => (typeof v === "number" ? String(+v.toFixed(4)) : v), hex = (c, a = 1) => [a * 255, ...c].map(v => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
const el = (tag, props = {}, kids = []) => ({ tag, props, kids: kids.flat().filter(Boolean) });
const xml = (n, d = 1) => { const p = "    ".repeat(d), a = Object.entries(n.props).filter(([, v]) => v !== undefined).map(([k, v]) => ` ${k}="${num(v)}"`).join(""); return n.kids.length ? `${p}<${n.tag}${a}>\n${n.kids.map(k => xml(k, d + 1)).join("\n")}\n${p}</${n.tag}>` : `${p}<${n.tag}${a}/>`; };
const node = (name, props, kids) => el("Node", { ...props, name, id: props.id || newId() }, kids);
const fill = c => el("Fill", { name: "Fill" }, [el("SolidColor", { colorValue: c, name: "Colour" })]);
const rect = (name, x0, y0, x1, y1, color, props = {}) => el("Shape", { x: (x0 + x1) / 2, y: (y0 + y1) / 2, ...props, name, id: props.id || newId() }, [el("Rectangle", { width: x1 - x0, height: y1 - y0, name: "Size" }), color && fill(color)]);
const poly = (name, pts, color, props = {}, ids = []) => el("Shape", { ...props, name, id: props.id || newId() }, [el("PointsPath", { isClosed: "true", isClockwise: String(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0), name: "Path" }, pts.map((p, i) => el("StraightVertex", { x: p[0], y: p[1], id: ids[i], name: ids[i] && `${name} corner ${i + 1}` }))), fill(color)]);

/* ---------- keys ---------- */
const PROP = { x: 13, y: 14, rotation: 15, scaleX: 16, scaleY: 17, opacity: 18, width: 20, vx: 24, trigger: 395 }, keyed = new Map(); let keyCount = 0;
const key = (id, prop, ks) => { if (!keyed.has(id)) keyed.set(id, []); keyed.get(id).push([prop, ks]); keyCount += ks.length; return ks[0][1]; }; // ks: [frame, value, ease]; ease is [x1,y1,x2,y2], "linear" or "hold"
const LINEAR = [1 / 3, 1 / 3, 2 / 3, 2 / 3];
const E = { soft: [0.45, 0, 0.55, 1], sharp: [0.76, 0, 0.24, 1], away: [0.6, 0, 1, 0.7], expo: [0.16, 1, 0.3, 1], glide: [0.3, 0.2, 0.6, 0.9] };
const move = (t0, t1, a, b, ease) => [[Math.round(F(t0)), a, ease], [Math.round(F(t1)), b, "hold"]];

// The best ease for one stretch: x1 and x2 from a grid, y1 and y2 by least squares, or set so the speed runs on through the key.
const GRID = [0.02, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.98], TABLE = new Map();
const table = n => { // Bernstein weights at each frame for every x1, x2
  if (!TABLE.has(n)) TABLE.set(n, GRID.flatMap(x1 => GRID.map(x2 => { const w = []; for (let i = 1; i < n; i++) { let lo = 0, hi = 1, s = i / n; for (let k = 0; k < 18; k++) { s = (lo + hi) / 2; const x = 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s ** 3; if (x < i / n) lo = s; else hi = s; } w.push([3 * (1 - s) ** 2 * s, 3 * (1 - s) * s * s, s ** 3]); } return { x1, x2, w }; })));
  return TABLE.get(n);
};
const SMOOTH = 2.2, speed = (v, f) => { const p = v[f - 1], q = v[f + 1]; return p === undefined || p === null ? q - v[f] : q === undefined || q === null ? v[f] - p : (q - p) / 2; };
const fitEase = (v, a, b, wt) => { // -> { ease, err }: err is the worst weighted miss, plus a price for a jump in speed at either key
  const n = b - a, from = v[a], d = v[b] - from, m0 = speed(v, a), m1 = speed(v, b), flat = Math.abs(d) * Math.max(...wt.slice(a, b + 1)) < 0.4, kink = (s0, s1) => SMOOTH * (Math.abs((s0 * d) / n - m0) * wt[a] + Math.abs((s1 * d) / n - m1) * wt[b]);
  let best = { ease: LINEAR, err: kink(1, 1) }; { let e = 0; for (let i = 1; i < n; i++) e = Math.max(e, Math.abs(from + (d * i) / n - v[a + i]) * wt[a + i]); best.err += e; }
  if (flat || n < 3 || best.err < 0.3) return best;
  const clamp = y => Math.max(-0.6, Math.min(1.6, y));
  for (const { x1, x2, w } of table(n)) {
    let A = 1e-6, B = 0, C = 1e-6, p = 0, q = 0; w.forEach((r, i) => { const z = (v[a + i + 1] - from) / d - r[2]; A += r[0] * r[0]; B += r[0] * r[1]; C += r[1] * r[1]; p += r[0] * z; q += r[1] * z; });
    const det = A * C - B * B, tries = [[clamp((x1 * m0 * n) / d), clamp(1 - ((1 - x2) * m1 * n) / d)]]; if (Math.abs(det) > 1e-9) tries.push([clamp((p * C - q * B) / det), clamp((q * A - p * B) / det)]);
    for (const [y1, y2] of tries) { const k = kink(y1 / x1, (1 - y2) / (1 - x2)); let err = 0; for (let i = 0; i < w.length && err + k < best.err; i++) err = Math.max(err, Math.abs(from + d * (w[i][0] * y1 + w[i][1] * y2 + w[i][2]) - v[a + i + 1]) * wt[a + i + 1]); if (err + k < best.err) best = { ease: [x1, y1, x2, y2].map(z => +z.toFixed(3)), err: err + k }; }
  }
  return best;
};
// Fewest shared key frames for a set of tracks, so their diamonds line up in the timeline. tracks: { prop: [values, weights in px] }
const fit = (id, tracks, a, b, tol, must = []) => {
  const T = Object.entries(tracks).filter(([, [v, w]]) => { let lo = 1e9, hi = -1e9, m = 0; for (let f = a; f <= b; f++) { lo = Math.min(lo, v[f]); hi = Math.max(hi, v[f]); m = Math.max(m, w[f]); } return (hi - lo) * m > tol * 0.8; });
  const cost = Array(b + 1).fill(Infinity), prev = Array(b + 1).fill(a); cost[a] = 0;
  for (let j = a + 1; j <= b; j++) for (let i = j - 1; i >= a; i--) {
    if (must.some(m => m > i && m < j)) break; let c = 0; for (const [, [v, w]] of T) { const e = fitEase(v, i, j, w).err; if (e > tol) { c = Infinity; break; } c = Math.max(c, e); }
    if (c === Infinity && j - i > 24) break; const total = cost[i] + 1 + (c / tol) * 0.3 + (j - i < 4 ? 0.6 : 0); if (total < cost[j]) { cost[j] = total; prev[j] = i; }
  }
  const knots = [b]; while (knots[0] > a) knots.unshift(prev[knots[0]]);
  const out = {}; for (const [prop, [v]] of Object.entries(tracks)) out[prop] = v[a];
  T.forEach(([prop, [v, w]]) => { key(id, prop, knots.map((f, i) => [f, v[f], i < knots.length - 1 ? fitEase(v, f, knots[i + 1], w).ease : "hold"])); });
  return out;
};
const sample = (ks, f) => { // read a fitted track back, so what hangs off the camera corrects for the camera we actually keyed
  if (f <= ks[0][0]) return ks[0][1]; for (let i = 0; i < ks.length - 1; i++) { const [a, v, e] = ks[i], [b, u] = ks[i + 1]; if (f <= b) { const x = (f - a) / (b - a); let lo = 0, hi = 1, s = x; for (let k = 0; k < 24; k++) { s = (lo + hi) / 2; if (3 * (1 - s) ** 2 * s * e[0] + 3 * (1 - s) * s * s * e[2] + s ** 3 < x) lo = s; else hi = s; } return v + (u - v) * (3 * (1 - s) ** 2 * s * e[1] + 3 * (1 - s) * s * s * e[3] + s ** 3); } } return ks.at(-1)[1];
};
const solve = (rows, rhs) => { // least squares by normal equations
  const n = rows[0].length, M = Array.from({ length: n }, (_, i) => [...Array(n).fill(0).map((_, j) => rows.reduce((s, r) => s + r[i] * r[j], i === j ? 1e-7 : 0)), rows.reduce((s, r, k) => s + r[i] * rhs[k], 0)]);
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; for (let k = 0; k < n; k++) if (k !== i) { const q = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= q * M[i][j]; } }
  return M.map((r, i) => r[n] / r[i]);
};

/* ---------- camera: Zoom sits on the screen, Pan moves the chart under it ---------- */
const cams = frames.map(f => camera(at(f))), P = cams.map(projector), first = frames.findIndex(f => at(f) >= RUN.line), landed = Math.round(F(RUN.lock)), col = f => frames.map(f), one = col(() => 1);
const zoomId = newId(), panId = newId(), px = cams.map(c => c.zoom);
const zoom0 = fit(zoomId, { y: [cams.map(c => c.sy), one], scaleX: [cams.map(c => c.zoom * Math.cos(c.yaw)), col(() => 150)], scaleY: [cams.map(c => c.zoom * Math.cos(c.pitch)), col(() => 220)], rotation: [cams.map(c => c.roll), col(() => 220)] }, first, landed, 6);
const pan0 = fit(panId, { x: [cams.map(c => -c.x), px], y: [cams.map(c => c.y), px] }, first, landed, 5);
const track = (id, prop, base) => { const k = keyed.get(id)?.find(e => e[0] === prop); return frames.map(f => (k ? sample(k[1], f) : base)); };
const Z = Object.fromEntries(["y", "scaleX", "scaleY", "rotation"].map(p => [p, track(zoomId, p, zoom0[p])])), PX = track(panId, "x", pan0.x), PY = track(panId, "y", pan0.y);
const lin = (f, u, v) => { const c = Math.cos(Z.rotation[f]), s = Math.sin(Z.rotation[f]), a = u * Z.scaleX[f], b = v * Z.scaleY[f]; return [a * c - b * s, a * s + b * c]; }; // a direction in the chart, on screen
const org = f => { const o = lin(f, PX[f], PY[f]); return [W / 2 + o[0], Z.y[f] + o[1]]; }; // the chart's origin, on screen

// Italic: the logo's lean, held once for the whole chart. Everything inside it is upright rectangles.
const lean = -TAN; // [[1, lean], [0, 1]] = R(a) S R(b)
const svd = (() => { const a = 0.5 * Math.atan2(2 * lean, lean * lean), sx = Math.sqrt(1 + (lean * lean) / 2 + Math.abs(lean) * Math.sqrt(1 + (lean * lean) / 4)), sy = 1 / sx, ca = Math.cos(a), sa = Math.sin(a), r = [[ca / sx, (lean * ca + sa) / sx], [-sa / sy, (-lean * sa + ca) / sy]]; return { a, sx, sy, b: Math.atan2(r[1][0], r[0][0]) }; })();
const it = (x, y) => [x - y * TAN, -y]; // chart units to italic space
const slin = (f, u, v) => lin(f, u - v * TAN, v), depthOf = (f, pts, target) => { // x, y, scaleX, scaleY that put these points on their true projection
  const o = org(f), ex = slin(f, 1, 0), ey = slin(f, 0, 1), rows = [], rhs = []; pts.forEach(([p, q], i) => { [0, 1].forEach(k => { rows.push([ex[k], ey[k], ex[k] * p, ey[k] * q]); rhs.push(target[i][k] - o[k]); }); }); return solve(rows, rhs);
};

/* ---------- candles ---------- */
const up = MARKET.up, down = MARKET.down, dark = (c, k) => mix(c, BG, k), hull = pts => { const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = a => { const h = []; a.forEach(p => { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); }); return h.slice(0, -1); }; return [...half(s), ...half([...s].reverse())]; };
const birth = i => { if (!i) return RUN.first; let lo = 0, hi = 1.2; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (printed(m) < i) lo = m; else hi = m; } return lo; };
const sideOffset = (f, x, y) => { const a = P[f](x, y, 0), b = P[f](x, y, 13); if (!a || !b) return null; const ex = slin(f, 1, 0), ey = slin(f, 0, 1); return solve([[ex[0], ey[0]], [ex[1], ey[1]]], [b[0] - a[0], b[1] - a[1]]); };
const flat = f => c01(cams[f].depth / 13);
const candles = CANDLES.map((c, i) => {
  const mid = (c.o + c.c) / 2, h = Math.abs(c.c - c.o), [u, v] = it(c.x, mid), hw = BODY / 2, t0 = birth(i), a = Math.max(first, Math.round(F(t0))), b = Math.round(F(1.2 + i * 0.012)), id = newId(), grow = newId(), sideId = newId();
  const pts = [[-hw, -h / 2], [hw, -h / 2], [hw, h / 2], [-hw, h / 2]], world = pts.map(([p, q]) => [c.x + p - q * TAN, mid - q]), wide = Math.max(hw * 2, h / 2);
  const S = frames.map(f => (f < a - 1 || f > b ? [u, v, 1, 1] : depthOf(f, pts, world.map(p => P[f](p[0], p[1]) || [0, 0])))), vis = frames.map(f => { const q = P[f](c.x, mid); return q && q[0] > -90 && q[0] < W + 90 ? 1 : 0.25; });
  const at0 = fit(id, { x: [S.map(s => s[0]), col(f => vis[f] * Z.scaleX[f])], y: [S.map(s => s[1]), col(f => vis[f] * Z.scaleY[f])], scaleX: [S.map(s => s[2]), col(f => vis[f] * 20 * Z.scaleX[f])], scaleY: [S.map(s => s[3]), col(f => (vis[f] * h * Z.scaleY[f]) / 2)] }, a, b, 4.5);
  // Grow: from the open price out, and at the end up into the close. One scale and one position.
  const dir = c.up ? -1 : 1, open = (-dir * h) / 2, close = (dir * h) / 2, grown = frames.map(f => c01((printed(at(f)) - i) * 1.2)), full = grown.findIndex(g => g >= 1), g0 = Math.floor(F(t0)), g = fitEase(grown, g0, full, col(() => 100)).ease;
  const e0 = Math.max(full, Math.round(F(1.05 + i * 0.012))); key(grow, "scaleY", [[g0, 0, g], [full, 1, full === e0 ? E.away : "hold"], ...(full === e0 ? [] : [[e0, 1, E.away]]), [b, 0, "hold"]]); key(grow, "y", [[e0, open, E.away], [b, close, "hold"]]);
  // Side: the darker edge that shows the camera angle
  const off = frames.map(f => (f < a || f > e0 ? null : sideOffset(f, c.x, mid))).map((o, f) => o && [o[0] / S[f][2], o[1] / S[f][3]]), inView = f => { const q = P[f](c.x, mid); return q && q[0] > 20 && q[0] < W - 20; }, solid = off.filter((o, f) => o && flat(f) > 0.85 && inView(f)), avg = [0, 1].map(k => solid.reduce((s, o) => s + o[k], 0) / solid.length), top = Math.min(0, dir * h), body = [[-hw, top], [hw, top], [hw, top + h], [-hw, top + h]];
  const colour = c.up ? up : down, wide1 = BODY + Math.abs(avg[0]), left = avg[0] < 0 ? hw : -hw, sideX = frames.map(f => (BODY + Math.abs(avg[0]) * flat(f)) / wide1), full3 = Math.round(F(0.62)), side0 = a < full3 - 2 ? key(sideId, "scaleX", [[a, sideX[a], "linear"], [full3, 1, "hold"]]) : 1;
  const wt = c.wt, wb = c.wb, name = `Candle ${i + 1}`;
  return node(name, { id, ...at0 }, [node(`${name} grow`, { id: grow, x: 0, y: open, scaleY: 0 }, [
    rect("Body", -hw, top, hw, top + h, hex(colour)),
    poly(`${name} side`, hull([...body, ...body.map(p => [p[0] + avg[0], p[1] + avg[1]])]).map(p => [p[0] - left, p[1]]), hex(dark(colour, 0.58)), { id: sideId, x: left, y: 0, scaleX: side0 }),
    rect("Wick", -WICK / 2, top - wt, WICK / 2, top + h + wb, hex(dark(colour, 0.35)))
  ])]);
}).reverse();

/* ---------- the N: the last three candles ---------- */
const nId = newId(), [nu, nv] = it(...NCW), n0 = Math.round(F(1.06)), L = p => { const w = [(p[0] - NC[0]) * K, (NC[1] - p[1]) * K]; return it(w[0], w[1]); }; // logo units to the N's own space
const box = [[0, 0], [74.86, 0], [74.86, 65.33], [0, 65.33]], nPts = box.map(L), SN = frames.map(f => (f < n0 ? null : f >= landed ? [nu, nv, 1, 1] : depthOf(f, nPts, box.map(p => P[f](NCW[0] + (p[0] - NC[0]) * K, NCW[1] + (NC[1] - p[1]) * K)))));
const nAt = fit(nId, { x: [SN.map(s => s?.[0]), col(f => Z.scaleX[f])], y: [SN.map(s => s?.[1]), col(f => Z.scaleY[f])], scaleX: [SN.map(s => s?.[2]), col(f => 90 * Z.scaleX[f])], scaleY: [SN.map(s => s?.[3]), col(f => 80 * Z.scaleY[f])] }, n0, landed, 3);
const LOGO = { // exact outlines, front to back, with the edge each one grows from, and when
  "Right candle": { p: [[62.69, 0], [74.86, 0], [68.12, 37.12], [56, 37.12]], from: 37.12, t: [1.22, 1.43], c: up, solid: 1 }, "Right wick": { p: [[61.11, 36.8], [63.18, 36.8], [58.36, 65.33], [56.35, 65.33]], from: 36.8, t: [1.26, 1.48], c: up },
  "Left candle": { p: [[6.49, 28.25], [18.62, 28.25], [12.17, 65.33], [0, 65.33]], from: 65.33, t: [1.06, 1.22], c: up, solid: 1 }, "Left wick": { p: [[16.46, 0], [18.52, 0], [13.46, 28.6], [11.38, 28.6]], from: 28.6, t: [1.12, 1.33], c: up },
  "Diagonal": { p: N_DIAG, start: MID, from: 0, t: [1.14, 1.33], c: down, solid: 1 }
};
const mark = white => Object.entries(LOGO).flatMap(([name, d]) => {
  const y0 = L([0, d.from])[1], local = q => { const p = L(q); return [p[0], p[1] - y0]; }, end = d.p.map(local); if (white) return [poly(name, end, "FFFFFFFF", { x: 0, y: y0 })];
  const g = newId(), sideId = newId(), ids = d.start ? end.map(() => newId()) : [], begin = d.start ? d.start.map(local) : end; key(g, "scaleY", move(...d.t, 0, 1, E.expo));
  if (d.start) end.forEach((p, i) => key(ids[i], "vx", move(1.27, 1.52, begin[i][0], p[0], E.sharp)));
  const xs = begin.map(p => p[0]), x0 = Math.min(...xs), w = Math.max(...xs) - x0, o = sideOffset(n0 + 4, ...NCW), f1 = Math.round(F(1.5));
  const side = d.solid && !d.start && poly(`N ${name.toLowerCase()} side`, hull([...begin, ...begin.map(p => [p[0] + o[0], p[1]])]).map(p => [p[0] - x0, p[1]]), hex(dark(d.c, 0.58)), { id: sideId, x: x0, y: 0, scaleX: 1 });
  if (side) { key(sideId, "scaleX", [[Math.round(F(d.t[0])), 1, E.soft], [f1, w / (w + o[0]) - 0.02, "hold"]]); key(sideId, "opacity", [[Math.round(F(d.t[0])), 1, "hold"], [f1, 0, "hold"]]); side.props.opacity = 1; }
  return [node(`N ${name.toLowerCase()} grow`, { id: g, x: 0, y: y0, scaleY: 0 }, [poly(name === "Diagonal" ? "Diagonal" : "Shape", begin, hex(d.c), {}, ids), side])];
});
const colourId = newId(), wipeId = newId(), wipeEdge = L([0, 65.33 + 2])[1], wipeTall = 69.33 * K; key(wipeId, "scaleY", move(1.52, 1.68, 0, 1, E.sharp)); key(colourId, "opacity", [[n0, 1, "hold"], [END, 0, "hold"]]);
const theN = node("N", { id: nId, ...nAt }, [
  node("White N", {}, [el("ClippingShape", { sourceId: wipeId, name: "Wipe clip" }), ...mark(true)]),
  el("Shape", { x: 0, y: wipeEdge, scaleY: 0, name: "White wipe", id: wipeId }, [el("Rectangle", { width: 120 * K, height: wipeTall, originY: 1, name: "Size" })]),
  node("Colour N", { id: colourId, opacity: 1 }, mark(false))
]);

/* ---------- lines ---------- */
const slope = (f, y, z = 0) => { const a = P[f](cams[f].x - 160, y, z), b = P[f](cams[f].x + 160, y, z), h = lin(f, 1, 0); return a && b ? Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(h[1], h[0]) : 0; };
const inv = (f, s) => { const o = org(f), a = lin(f, 1, 0), b = lin(f, 0, 1); return solve([[a[0], b[0]], [a[1], b[1]]], [s[0] - o[0], s[1] - o[1]]); }; // screen to chart
const hair = (name, id, props, x0, x1, thick, alpha) => el("Shape", { ...props, name, id }, [el("Rectangle", { x: x0, width: x1 - x0, height: thick, originX: 0, name: "Line" }), fill(hex([255, 255, 255], alpha))]);
const openId = newId(), openLen = newId(), lightId = newId(), lineEnd = Math.round(F(0.6)), f0 = Math.round(F(0.36));
key(openLen, "width", [[first, 316, E.glide], [f0, 550, E.soft], [lineEnd, 900, "hold"]]); key(openId, "opacity", [[0, 0, "hold"], [first, 1, "hold"], [Math.round(F(0.32)), 1, E.soft], [lineEnd, 0, "hold"]]);
const openRot = fit(openId, { rotation: [frames.map(f => slope(f, 0)), col(() => 260)] }, first, lineEnd, 6);
const opening = el("Shape", { x: CANDLES[0].x, y: 0, ...openRot, opacity: 0, name: "Opening line", id: openId }, [el("Rectangle", { x: -420, width: 316, height: 0.75, originX: 0, name: "Length", id: openLen }), fill(hex([255, 255, 255], 0.8))]);
key(lightId, "x", [[first, CANDLES[0].x - 104, E.glide], [f0, CANDLES[0].x + 130, "hold"]]); key(lightId, "opacity", [[0, 0, "hold"], [first, 1, "hold"], [f0, 0, "hold"]]);
const light = node("Light", { id: lightId, x: CANDLES[0].x - 104, y: 0, opacity: 0 }, [
  el("Shape", { name: "Core" }, [el("Ellipse", { width: 2.8, height: 2.8, name: "Size" }), fill("FFFFFFFF")]),
  el("Shape", { name: "Glow" }, [el("Ellipse", { width: 32, height: 32, name: "Size" }), el("Fill", { name: "Fill" }, [el("RadialGradient", { startX: 0, startY: 0, endX: 16, endY: 0, name: "Gradient" }, [[0, 0.55], [0.35, 0.14], [1, 0]].map(([p, a]) => el("GradientStop", { colorValue: hex([255, 255, 255], a), position: p })))])])
]);
const newId2 = newId(), l0 = Math.round(F(0.4)), l1 = Math.round(F(1.23)), LN = frames.map(f => { const q = P[f](cams[f].x, priceAt(lead(at(f)))); return q ? inv(f, q) : [0, 0]; });
const lineAt = fit(newId2, { x: [LN.map(p => p[0]), col(() => 0.2)], y: [LN.map(p => p[1]), px], rotation: [frames.map(f => slope(f, priceAt(lead(at(f))))), col(() => 200)] }, l0, l1, 14);
key(newId2, "opacity", [[l0, 0, E.soft], [Math.round(F(0.62)), 1, "hold"], [Math.round(F(1.05)), 1, E.soft], [l1, 0, "hold"]]);
const newest = hair("Newest close line", newId2, { ...lineAt, opacity: 0 }, -520, 520, 0.6, 0.13);

/* ---------- depth layers: prices and grid. Each layer moves as one, slower or faster than the chart ---------- */
const air = { in: [Math.round(F(0.2)), Math.round(F(0.56))], out: [Math.round(F(1.09)), Math.round(F(1.47))] }, fade = id => key(id, "opacity", [[air.in[0], 0, E.soft], [air.in[1], 1, "hold"], [air.out[0], 1, E.soft], [air.out[1], 0, "hold"]]);
const SHARPNESS = 1.5, used = [], placed = [], assets = new Map(), assetOf = o => { if (!assets.has(o)) assets.set(o, newId()); return assets.get(o); }; // soft images: Rive does not draw blurred text reliably
const layer = (name, list, tol) => {
  // Prices always face the viewer, so a layer has one size on screen. Its scale undoes the camera's squash and the text keeps its shape.
  const id = newId(), span = frames.filter(f => f >= air.in[0] && f <= air.out[1]), q = list.map(o => [o.x, -o.y]);
  const T = frames.map(f => (f < span[0] || f > span.at(-1) ? null : list.map(o => { const s = P[f](o.x, o.y, o.z); return s && s[0] > -110 && s[0] < W + 110 && s[1] > -80 && s[1] < H + 80 ? { s, k: (D / s[2]) * cams[f].zoom } : null; }))); let M = [];
  for (let r = 0; r < 20; r++) { // settle the layer's path and each price's place in it together
    let last = [W / 2, H / 2, 1]; M = T.map(row => { if (!row) return null; const live = row.map((s, j) => [s, q[j]]).filter(e => e[0]); if (live.length < 2) return last; return (last = solve([...live.flatMap(e => [[1, 0, e[1][0]], [0, 1, e[1][1]]]), [0.3, 0, 0], [0, 0.3, 0], [0, 0, 300]], [...live.flatMap(e => [e[0].s[0], e[0].s[1]]), 0.3 * last[0], 0.3 * last[1], 300 * last[2]])); });
    list.forEach((_, j) => [0, 1].forEach(k => { let a = 0, b = 0; span.forEach(f => { const e = T[f][j]; if (!e) return; a += M[f][2] * (e.s[k] - M[f][k]); b += M[f][2] ** 2; }); if (b) q[j][k] = a / b; }));
  }
  const at0 = f => M[f] || M[span[0]], pos = frames.map(f => inv(f, at0(f))), base = fit(id, { x: [pos.map(e => e[0]), px], y: [pos.map(e => e[1]), px], scaleX: [frames.map(f => at0(f)[2] / Z.scaleX[f]), col(f => 150 * Z.scaleX[f])], scaleY: [frames.map(f => at0(f)[2] / Z.scaleY[f]), col(f => 150 * Z.scaleY[f])] }, span[0], span.at(-1), tol); fade(id);
  const kids = list.map((o, j) => { const on = span.filter(f => T[f][j]); if (!on.length) return null; const size = on.reduce((s, f) => s + T[f][j].k / M[f][2], 0) / on.length, half = [o.text.length * o.size * 0.29 * size, o.size * 0.5 * size]; return { o, q: q[j], size, box: span.map(f => [M[f][0] + M[f][2] * q[j][0], M[f][1] + M[f][2] * q[j][1], M[f][2] * half[0], M[f][2] * half[1]]) }; }).filter(Boolean);
  return node(name, { id, ...base, opacity: 0 }, kids.filter(k => { // where two would touch, keep the one placed first
    const seen = b => b[0] > -b[2] && b[0] < W + b[2] && b[1] > -b[3] && b[1] < H + b[3], clash = placed.some(p => p.some((b, i) => seen(b) && Math.abs(b[0] - k.box[i][0]) < b[2] + k.box[i][2] + 4 && Math.abs(b[1] - k.box[i][1]) < b[3] + k.box[i][3] + 3)); if (!clash) placed.push(k.box); return !clash;
  }).map(({ o, q, size }) => { used.push(o); return el("Image", { x: q[0], y: q[1], scaleX: size / SHARPNESS, scaleY: size / SHARPNESS, opacity: o.a, assetId: assetOf(o), name: `Price ${o.text}`, id: newId() }); }));
};
const midL = layer("Prices middle", NOTES.filter(o => !o.near && o.z < 400), 10), farL = layer("Prices far", NOTES.filter(o => !o.near && o.z >= 400), 10);
const gridId = newId(), GR = frames.map(f => { const c = cams[f], y = c.y, a = P[f](c.x, y, 60), b = P[f](c.x, y + 90, 60), p = inv(f, a), q = inv(f, b); return [p[0], p[1] - (-y) * ((p[1] - q[1]) / 90), (p[1] - q[1]) / 90]; });
const gridAt = fit(gridId, { y: [GR.map(g => g[1]), px], scaleY: [GR.map(g => g[2]), col(() => 300)] }, air.in[0], air.out[1], 10); fade(gridId);
const gridRot = newId(), rot = fit(gridRot, { rotation: [frames.map(f => slope(f, cams[f].y, 60)), col(() => 240)], x: [cams.map(c => c.x), col(() => 0.1)], y: [frames.map(f => -cams[f].y), px] }, air.in[0], air.out[1], 9); // turns about the point the camera looks at
const gridIn = newId(); { const ks = keyed.get(gridRot); ["x", "y"].forEach(p => { const k = ks.find(e => e[0] === p); if (k) key(gridIn, p, k[1].map(([f, v, e]) => [f, -v, e])); }); }
const grid = node("Grid tilt", { id: gridRot, ...rot }, [node("Grid", { id: gridIn, x: -rot.x, y: -rot.y }, [node("Grid lines", { id: gridId, ...gridAt, opacity: 0 }, Array.from({ length: 17 }, (_, i) => hair(`Line ${i + 1}`, newId(), { x: 250, y: (i - 6) * -90 }, -1000, 1000, 0.55, 0.05)))])]);

/* ---------- haze ---------- */
const haze = (name, c, x, y, ks) => { const id = newId(); key(id, "opacity", ks); return el("Shape", { x: W / 2, y: H / 2, opacity: 0, name, id }, [el("Rectangle", { width: W, height: H, name: "Size" }), el("Fill", { name: "Fill" }, [el("RadialGradient", { startX: x - W / 2, startY: y - H / 2, endX: x - W / 2 + 520, endY: y - H / 2, name: "Gradient" }, [el("GradientStop", { colorValue: hex(c, MARKET.haze), position: 0 }), el("GradientStop", { colorValue: hex(c, 0), position: 1 })])])]); };
const turn = [Math.round(F(0.56)), Math.round(F(0.88))], red = haze("Red haze", down, 330, 180, [[air.in[0], 0, E.soft], [turn[0], 1, E.soft], [turn[1], 0, "hold"]]), green = haze("Green haze", up, 300, 620, [[turn[0], 0, E.soft], [turn[1], 1, "hold"], [air.out[0], 1, E.soft], [air.out[1], 0, "hold"]]);

/* ---------- assemble, front to back ---------- */
const event = newId(); key(event, "trigger", [[Math.round(BUTTONS * FPS), null]]);
const italic = node("Italic", { rotation: svd.a, scaleX: svd.sx, scaleY: svd.sy, locked: "true" }, [node("Italic inner", { rotation: svd.b, locked: "true" }, [theN, ...candles])]);
const zoomN = node("Camera zoom", { id: zoomId, x: W / 2, ...zoom0 }, [node("Camera pan", { id: panId, ...pan0 }, [light, opening, newest, italic, midL, farL, grid])]);
const names = new Map(), kids = [zoomN, green, red]; const visit = n => { if (n.props.id) names.set(n.props.id, n.props.name || "Corner"); n.kids.forEach(visit); }; kids.forEach(visit);
const animation = el("LinearAnimation", { fps: FPS, duration: END, loopValue: "oneShot", name: "Run", id: "0:6" }, [...keyed].map(([id, props]) => el("KeyedObject", { objectId: id }, props.map(([prop, ks]) => el("KeyedProperty", { propertyKey: PROP[prop] }, prop === "trigger" ? ks.map(([frame]) => el("KeyFrameCallback", { frame })) : ks.map(([frame, value, e]) => { const linear = e === "linear" || e === LINEAR; return el("KeyFrameDouble", { value, frame, interpolationType: e === "hold" ? "hold" : linear ? "linear" : "cubic" }, e === "hold" || linear ? [] : [el("CubicEaseInterpolator", { x1: e[0], y1: e[1], x2: e[2], y2: e[3] })]); }))))));
const board = el("Artboard", { defaultStateMachineId: "0:7", styleId: "0:5", width: W, height: H, clip: "true", name: "Nine Chart Run", id: "0:2" }, [
  el("LayoutComponentStyle", { name: "Artboard Style", id: "0:5" }), el("Fill", { name: "Background" }, [el("SolidColor", { colorValue: hex(BG), name: "Colour" })]), ...kids, el("Event", { name: "Show Login", id: event }),
  el("StateMachine", { name: "Splash", id: "0:7" }, [el("StateMachineLayer", { name: "Main", id: "0:8" }, [el("AnyState", { x: 200, y: -120 }), el("ExitState", { x: 400, y: -120 }), el("EntryState", {}, [el("StateTransition", { stateToId: "0:9" })]), el("AnimationState", { x: 200, animationId: "0:6", id: "0:9" })])]), animation
]);
fs.rmSync(path.join(OUT, "prices"), { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, "prices"), { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright"), browser = await chromium.launch(), page = await browser.newPage(); // only to draw the blurred prices
const pngs = await page.evaluate(async ({ list, s, font }) => {
  const f = new FontFace("Geist", `url(data:font/ttf;base64,${font})`, { weight: "500" }); document.fonts.add(await f.load());
  return list.map(n => { const c = document.createElement("canvas"), w = n.text.length * n.size * 0.62 + n.blur * 6, h = n.size * 1.4 + n.blur * 6; c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); const g = c.getContext("2d"); g.font = `500 ${n.size * s}px Geist`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#fff"; g.shadowBlur = n.blur * s * 2; g.shadowOffsetX = 10000; g.fillStyle = "#fff"; g.fillText(n.text, c.width / 2 - 10000, c.height / 2); return c.toDataURL("image/png").split(",")[1]; });
}, { list: used, s: SHARPNESS, font: fs.readFileSync(path.join(HERE, "fonts/Geist-Medium.ttf")).toString("base64") });
await browser.close(); used.forEach((o, i) => fs.writeFileSync(path.join(OUT, "prices", `${o.text}.png`), Buffer.from(pngs[i], "base64")));
fs.writeFileSync(path.join(OUT, "scene.rml"), `<Rive version="1" kind="fragment">\n${xml(board)}\n${used.map(o => xml(el("ImageAsset", { file: `prices/${o.text}.png`, name: `price ${o.text}`, id: assets.get(o) }))).join("\n")}\n</Rive>\n`);
if (!fs.existsSync(path.join(OUT, "rive.yaml"))) fs.writeFileSync(path.join(OUT, "rive.yaml"), `name: Nine Chart Run\nmain: Nine Chart Run\n`);
const dump = process.argv.includes("--keys") ? [...keyed].map(([id, p]) => `${(names.get(id) || "Show Login").padEnd(20)} ${p.map(([n, k]) => `${n}:${k.map(q => q[0]).join(",")}`).join("  ")}`).join("\n") : "";
console.log(`${keyed.size} animated objects, ${keyCount} keys, ${END} frames`); if (dump) console.log(dump);
if (process.argv.includes("--check")) { // distance from the true projection, and hitches: where speed changes more sharply than in the original
  const read = (id, p, d) => { const k = keyed.get(id)?.find(e => e[0] === p); return f => (k ? sample(k[1].map(([a, v, e]) => [a, v, Array.isArray(e) ? e : LINEAR]), f) : d); }; let worst = 0, sum = 0, n = 0; const hitch = [];
  [...candles].reverse().forEach((c, i) => {
    const g = ["x", "y", "scaleX", "scaleY"].map(p => read(c.props.id, p, c.props[p])), h = Math.abs(CANDLES[i].c - CANDLES[i].o) / 2, mid = (CANDLES[i].c + CANDLES[i].o) / 2, a = Math.max(first, Math.ceil(F(birth(i)))), A = [], B = [];
    for (let f = a; f <= F(1.2 + i * 0.012); f++) { const q = P[f](CANDLES[i].x, mid); if (!q || q[0] < -10 || q[0] > W + 10 || q[1] < -h || q[1] > H + h) { A.push(null); B.push(null); continue; } const o = org(f), v = g.map(e => e(f)), at = (x, y) => { const d = slin(f, v[0] + x * v[2], v[1] + y * v[3]); return [o[0] + d[0], o[1] + d[1]]; };
      [[-BODY / 2, -h], [BODY / 2, -h], [BODY / 2, h], [-BODY / 2, h]].forEach(([x, y]) => { const e = P[f](CANDLES[i].x + x - y * TAN, mid - y), r = at(x, y), d = Math.hypot(e[0] - r[0], e[1] - r[1]); worst = Math.max(worst, d); sum += d; n++; }); A.push(at(0, 0)); B.push(q); }
    for (let j = 1; j < A.length - 1; j++) if (A[j - 1] && A[j] && A[j + 1]) { const acc = S => [0, 1].map(k => S[j + 1][k] - 2 * S[j][k] + S[j - 1][k]), x = acc(A), y = acc(B); hitch.push([Math.hypot(...x) - Math.hypot(...y), `candle ${i + 1} frame ${a + j}`]); }
  }); hitch.sort((a, b) => b[0] - a[0]);
  console.log(`candle corners: ${(sum / n).toFixed(1)} px off on average, ${worst.toFixed(1)} px at worst (screen is ${W} px wide)`); console.log("largest hitches, px per frame per frame:", hitch.slice(0, 8).map(h => `${h[0].toFixed(1)} ${h[1]}`).join(" | "));
}
