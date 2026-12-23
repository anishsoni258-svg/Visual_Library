// Builds nine_chart_run.riv from splash/gallery/chart-run.js.
// Rive has no 3D camera and no motion blur, so this bakes them: every face is projected on every frame and written as
// keyframed vertices, and blur becomes nested outlines that step evenly from solid to clear along the path of each edge.
// Run: node build-riv.mjs [out.riv]      Needs Playwright, only to rasterise the blurred background prices.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath, pathToFileURL } from "node:url"; import { gzipSync } from "node:zlib";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "../gallery/chart-run.js"), OUT = path.resolve(process.argv[2] || path.join(HERE, "nine_chart_run.riv"));

/* ---------- load the splash, with its internals exposed ---------- */
const code = fs.readFileSync(SRC, "utf8").replace("const slab = (", "let slab = (") + `
export { CANDLES, NOTES, NCW, camera, projector, lead, priceAt, grown, bodyAt, mark, air, seg, lerp, mix, SOFT, SHARP, AWAY, GLIDE, PACE, BUTTONS, BG, WHITE, D, W, H, BODY, WICK, c01 };
export const setSlab = f => { slab = f; };`;
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "riv-")), "run.mjs"); fs.writeFileSync(tmp, code);
const S = await import(pathToFileURL(tmp).href);
const { CANDLES, NOTES, NCW, camera, projector, lead, priceAt, grown, bodyAt, mark, air, seg, lerp, mix, SOFT, SHARP, AWAY, GLIDE, PACE, BUTTONS, BG, WHITE, D, W, H, BODY, WICK, c01, RUN, MARKET } = S;
const FPS = 60, STORY_END = 1.68, LAST = Math.round(STORY_END * PACE * FPS), SHUTTER = 0.011 / PACE, TAPS = Array.from({ length: 8 }, (_, i) => i / 7), NOTE_TAPS = [0, 1 / 3, 2 / 3, 1], frames = Array.from({ length: LAST + 1 }, (_, f) => f), at = f => f / FPS / PACE;

/* ---------- .riv writer: https://rive.app/docs/runtimes/advanced-topics/format ---------- */
const K = { name: [4, "s"], parentId: [5, "u"], width: [7, "d"], height: [8, "d"], x: [13, "d"], y: [14, "d"], scaleX: [16, "d"], scaleY: [17, "d"], opacity: [18, "d"], pw: [20, "d"], ph: [21, "d"], vx: [24, "d"], vy: [25, "d"], closed: [32, "u"], startX: [42, "d"], startY: [33, "d"], endX: [34, "d"], endY: [35, "d"], gradOpacity: [46, "d"], color: [37, "c"], stopColor: [38, "c"], position: [39, "d"], thickness: [47, "d"], cap: [48, "u"], sourceId: [92, "u"], clip: [196, "u"], defaultSM: [236, "u"], imageAsset: [206, "u"], assetName: [203, "s"], assetId: [204, "u"], assetH: [207, "d"], assetW: [208, "d"], bytes: [212, "y"],
  animName: [55, "s"], fps: [56, "u"], duration: [57, "u"], loop: [59, "u"], objectId: [51, "u"], propertyKey: [53, "u"], frame: [67, "u"], interp: [68, "u"], value: [70, "d"], colorValue: [88, "c"], layerName: [138, "s"], animationId: [149, "u"], stateToId: [151, "u"] };
const out = []; const used = new Map();
const vu = n => { do { let b = n & 127; n = Math.floor(n / 128); out.push(n ? b | 128 : b); } while (n); };
const f32 = v => { const b = Buffer.alloc(4); b.writeFloatLE(v); out.push(...b); }, u32 = v => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); out.push(...b); };
const put = (type, props = {}) => { vu(type); for (const [n, v] of Object.entries(props)) { if (v === undefined) continue; const [k, t] = K[n]; used.set(k, t); vu(k); if (t === "u") vu(v); else if (t === "d") f32(v); else if (t === "c") u32(v); else { const b = Buffer.from(v); vu(b.length); for (const x of b) out.push(x); } } vu(0); };
const argb = (c, a = 1) => ((Math.round(a * 255) << 24) | (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2])) >>> 0;

/* ---------- scene graph: ids are positions in the artboard's list; earlier siblings draw on top ---------- */
const T = { artboard: 1, node: 2, shape: 3, ellipse: 4, vertex: 5, rect: 7, path: 16, radial: 17, solid: 18, stop: 19, fill: 20, stroke: 24, clip: 42, image: 100, event: 128 };
const objs = [], keys = new Map(); // keys: objectId -> [[propertyName, keyframes]]
const add = (type, props) => objs.push([type, props]) - 1;
const key = (id, prop, ks) => { if (!keys.has(id)) keys.set(id, []); keys.get(id).push([prop, ks]); };

// Fewest straight segments that stay within `tol` of the baked curve. `on[f]` marks the frames where the value matters.
const thin = (vals, on, tol) => {
  const ks = []; let f = 0;
  while (f < vals.length) {
    if (!on[f]) { f++; continue; }
    let end = f; while (end + 1 < vals.length && on[end + 1]) end++;
    ks.push([f, vals[f], 1]); let a = f;
    while (a < end) { let b = a + 1; for (let c = a + 2; c <= end; c++) { let ok = true; for (let m = a + 1; m < c; m++) if (Math.abs(lerp(vals[a], vals[c], (m - a) / (c - a)) - vals[m]) > tol) { ok = false; break; } if (!ok) break; b = c; } ks.push([b, vals[b], 1]); a = b; }
    ks[ks.length - 1][2] = 0; f = end + 1; // hold after the last frame of a visible stretch
  }
  return ks;
};
const track = (id, prop, vals, on, tol) => { const ks = thin(vals, on, tol); if (ks.length > 1 && ks.some(k => Math.abs(k[1] - ks[0][1]) > tol * 0.5)) key(id, prop, ks); return ks.length ? ks[0][1] : 0; };
const steps = (id, prop, vals) => { const ks = []; vals.forEach((v, f) => { if (!f || Math.abs(v - vals[f - 1]) > 1e-4) ks.push([f, v, 0]); }); if (ks.length > 1) key(id, prop, ks); return ks[0][1]; };
const tint = (id, prop, cols, on) => { // colours only need a new key when a channel has moved by more than 2 levels
  const ks = []; let last = null; cols.forEach((c, f) => { if (!on[f]) return; if (!last || c.some((v, i) => Math.abs(v - last[i]) > 2)) { ks.push([f, argb(c), 1]); last = c; } });
  if (ks.length > 1) key(id, prop, ks.map(k => k.concat("c"))); return ks.length ? ks[0][1] : 0;
};
const fade = (id, vals, tol = 0.004) => { // opacity that is exactly zero whenever it should be, so the blank screen stays blank
  const on = vals.map(v => v > 0.0015), ks = []; if (!on[0]) ks.push([0, 0, 0]);
  thin(vals, on, tol).forEach(k => { ks.push(k); if (!k[2] && k[0] < LAST) ks.push([k[0] + 1, 0, 0]); }); key(id, "opacity", ks); return ks[0][1];
};
const setProp = (id, p) => Object.assign(objs[id][1], p);

const polygon = (parentId, name, polys, cols, alpha = 1, tol = 0.12) => { // polys[f] is null while hidden
  const on = polys.map(Boolean); if (!on.some(Boolean)) return;
  const shape = add(T.shape, { name, parentId }), n = polys.find(Boolean).length;
  setProp(shape, { opacity: steps(shape, "opacity", on.map(o => (o ? alpha : 0))) });
  const p = add(T.path, { parentId: shape, closed: 1 });
  for (let i = 0; i < n; i++) { const v = add(T.vertex, { parentId: p }); setProp(v, { vx: track(v, "vx", polys.map(q => (q ? q[i][0] : 0)), on, tol), vy: track(v, "vy", polys.map(q => (q ? q[i][1] : 0)), on, tol) }); }
  const fill = add(T.fill, { parentId: shape }), c = add(T.solid, { parentId: fill }); setProp(c, { color: typeof cols === "number" ? cols : tint(c, "color", cols, on) });
};

/* ---------- bake the faces ---------- */
const DIM = 0.58, area = p => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
const facesAt = (u, colors = MARKET) => { // same maths as slab() in chart-run.js, returned instead of painted
  const cam = camera(u), P = projector(cam), n = lead(u), m = new Map(), calls = [];
  const solve = (shape, color, depth) => { const F = shape.map(p => P(p[0], p[1], 0)); if (F.some(p => !p)) return null; const dist = F.reduce((a, p) => a + p[2], 0) / F.length, face = mix(color, BG, c01((dist - D * 1.02) / 560) * 0.82), B = depth > 0.2 ? shape.map(p => P(p[0], p[1], depth)) : null; return { F, B: B && B.every(Boolean) ? B : null, face, side: mix(face, BG, DIM), cx: shape.reduce((a, p) => a + p[0], 0) / shape.length }; };
  CANDLES.forEach((c, i) => {
    const k = grown(i, n); if (k <= 0) return; const gone = seg(u, 1.05 + i * 0.012, 1.2 + i * 0.012, AWAY); if (gone >= 1) return;
    const close = lerp(c.o, c.c, k), open = lerp(c.o, close, gone), lo = Math.min(open, close), hi = Math.max(open, close), mid = (c.o + c.c) / 2, w = k * (1 - gone), col = c.up ? colors.up : colors.down;
    m.set(`c${i} wick`, solve(bodyAt(c.x, lo - c.wb * w, hi + c.wt * w, WICK, mid), mix(col, BG, 0.35), 0)); m.set(`c${i} body`, solve(bodyAt(c.x, lo, gone > 0 ? hi : Math.max(hi, lo + 3), BODY, mid), col, cam.depth));
  });
  S.setSlab((g, P_, shape, color, depth) => calls.push([shape, color, depth])); mark(null, P, u, cam.depth, colors.up, colors.down);
  const left = [], right = []; calls.forEach(a => { if (a[0].length === 6) m.set("n diagonal", solve(...a)); else (a[0].reduce((s, p) => s + p[0], 0) / 4 < NCW[0] ? left : right).push(a); });
  [["left", left], ["right", right]].forEach(([s, a]) => { if (a.length) m.set(`n ${s} body`, solve(...a[a.length - 1])); if (a.length > 1) m.set(`n ${s} wick`, solve(...a[0])); });
  return m;
};
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
// Each edge sweeps an area while the shutter is open. Returns the outline of everything touched and of what stays covered throughout.
const sweepOf = (list, mid) => {
  const n = mid.length, c = [0, 1].map(k => mid.reduce((s, p) => s + p[k], 0) / n), sign = Math.sign(area(mid)) || 1;
  const L = mid.map((_, i) => { const e = list.map(q => { const a = q[i], b = q[(i + 1) % n]; return [a, b, (sign * cross(a, b, c)) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)]; }).sort((x, y) => x[2] - y[2]); return [e[0], e.at(-1)]; }); // innermost, outermost
  const reach = mid.map((p, i) => 0.4 + Math.max(...list.map(q => Math.hypot(q[i][0] - p[0], q[i][1] - p[1])))); // no corner may move further than it really did
  const near = (v, i) => { const d = Math.hypot(v[0] - mid[i][0], v[1] - mid[i][1]), k = d > reach[i] ? reach[i] / d : 1; return [lerp(mid[i][0], v[0], k), lerp(mid[i][1], v[1], k)]; };
  return [1, 0].map(w => mid.map((p, i) => near(corner(L, w, p, i), i)));
  function corner(L, w, p, i) {
    const [a, b] = L[(i + n - 1) % n][w], [d, e] = L[i][w], r = [b[0] - a[0], b[1] - a[1]], s = [e[0] - d[0], e[1] - d[1]], q = r[0] * s[1] - r[1] * s[0], rr = r[0] ** 2 + r[1] ** 2;
    if (Math.abs(q) < 0.06 * Math.sqrt(rr * (s[0] ** 2 + s[1] ** 2)) || !rr) { const t = rr ? ((p[0] - a[0]) * r[0] + (p[1] - a[1]) * r[1]) / rr : 0; return [a[0] + r[0] * t, a[1] + r[1] * t]; } // neighbours in line: slide straight across
    const t = ((d[0] - a[0]) * s[1] - (d[1] - a[1]) * s[0]) / q; return [a[0] + r[0] * t, a[1] + r[1] * t];
  }
};
const seen = p => { const x = p.map(q => q[0]), y = p.map(q => q[1]); return Math.max(...x) > -4 && Math.min(...x) < W + 4 && Math.max(...y) > -4 && Math.min(...y) < H + 4; };
const taps = frames.map(f => [...TAPS.map(s => facesAt(at(f) + SHUTTER * s)), facesAt(at(f) + SHUTTER / 2)]); const MID_TAP = TAPS.length;
const settle = frames.map(f => at(f) >= STORY_END - 1e-6); // the last frame is the exact logo, no shutter
const bake = (id, part, levels) => { // part: "face" or the index of a side. slots[0] is the solid core, each next one sits wider and below it
  const pick = o => { if (!o) return null; if (part === "face") return o.F; if (!o.B) return null; const j = (part + 1) % o.F.length, q = [o.F[part], o.F[j], o.B[j], o.B[part]]; return area(q) * area(o.F) < -0.05 ? q : null; };
  const slots = Array.from({ length: levels }, () => []), col = [];
  frames.forEach(f => {
    const o = taps[f][MID_TAP].get(id), mid = pick(o); col[f] = o ? (part === "face" ? o.face : o.side) : null; slots.forEach(s => (s[f] = null)); if (!mid) return;
    const list = TAPS.map((_, i) => pick(taps[f][i].get(id)) || mid), moved = Math.max(...mid.map((_, i) => Math.hypot(list.at(-1)[i][0] - list[0][i][0], list.at(-1)[i][1] - list[0][i][1])));
    if (moved < 0.9 || settle[f]) { if (seen(mid)) slots[0][f] = mid; return; }
    const [outer, core] = sweepOf(list, mid), n = Math.max(2, Math.min(levels, Math.ceil(moved / 1.6))), sign = Math.sign(area(mid)); // short smears need fewer steps
    for (let k = 0; k < n; k++) { const w = (n - 1 - k + 0.5) / n, q = mid.map((_, i) => [lerp(outer[i][0], core[i][0], w), lerp(outer[i][1], core[i][1], w)]); if (area(q) * sign > 0.3 && seen(q)) slots[k][f] = q; }
  });
  return { slots, col };
};
const put3D = (parentId, id, hideAt = Infinity) => { // on top first: face, then its sides
  const layer = (name, part, levels) => { const b = bake(id, part, levels); b.slots.forEach((s, k) => { s.forEach((_, f) => { if (f >= hideAt) s[f] = null; }); polygon(parentId, k ? `${name} blur ${k}` : name, s, b.col, 1 / (k + 1), k ? 0.45 : 0.12); }); }; // 1/2, 1/3, 1/4... stack into an even ramp
  const wick = id.endsWith("wick"), n = id === "n diagonal" ? 6 : 4; layer("Face", "face", wick ? 3 : 8); if (!wick) for (let j = 0; j < n; j++) layer(`Side ${j + 1}`, j, 3);
};

/* ---------- lines: a few strokes across the shutter, so a line that swings stays sharp at its pivot and fades at its far end ---------- */
const lineAt = (P, a, b) => { const p = P(...a), q = P(...b); if (!p || !q || Math.abs(q[0] - p[0]) < 1) return null; const y = x => p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1]); return { l: y(-10), r: y(W + 10), y, q }; };
const line = (parentId, name, get, alpha, width, n = 4) => { for (let i = 0; i < n; i++) stroke(parentId, i ? `${name} blur ${i}` : name, u => get(u + (SHUTTER * i) / (n - 1)), u => alpha(u) / n, width, n); };
const stroke = (parentId, name, get, alpha, width, n) => { // get(u) -> {l, r, x?}: heights at the left edge and at x
  const on = [], L = [], R = [], X = [], Wd = [], A = [];
  frames.forEach(f => { const u = at(f), a = get(u), b = get(u + SHUTTER), al = alpha(u); on[f] = !!a && al > 0.0008 && Math.max(a.l, a.r) > -20 && Math.min(a.l, a.r) < H + 20; if (!on[f]) { L[f] = R[f] = X[f] = Wd[f] = A[f] = 0; return; } const w = Math.max(width, b ? Math.min(Math.abs(b.l - a.l), Math.abs(b.r - a.r)) / n : 0); const gap = b ? (Math.abs(b.l - a.l) + Math.abs(b.r - a.r)) / 2 / n : 0; L[f] = a.l; R[f] = a.r; X[f] = a.x ?? W + 10; Wd[f] = w; A[f] = al * (width / Math.max(w, gap)); });
  if (!on.some(Boolean)) return; const shape = add(T.shape, { name, parentId }); setProp(shape, { opacity: 0 });
  setProp(shape, { opacity: fade(shape, A.map((x, f) => (on[f] ? x : 0)), 0.002) });
  const p = add(T.path, { parentId: shape, closed: 0 }), a = add(T.vertex, { parentId: p, vx: -10 }), b = add(T.vertex, { parentId: p }); setProp(a, { vy: track(a, "vy", L, on, 0.15) }); setProp(b, { vx: track(b, "vx", X, on, 0.15), vy: track(b, "vy", R, on, 0.15) });
  const st = add(T.stroke, { parentId: shape }); setProp(st, { thickness: track(st, "thickness", Wd, on, 0.15) }); add(T.solid, { parentId: st, color: argb(WHITE) });
};

/* ---------- background prices, rasterised with their blur ---------- */
const { chromium } = createRequire(import.meta.url)("playwright"); const browser = await chromium.launch(), page = await browser.newPage();
const far = NOTES.filter(o => !o.near), near = NOTES.filter(o => o.near), PX = 1.5;
const noteTrack = o => NOTE_TAPS.map(s => frames.map(f => { const u = at(f) + SHUTTER * s, cam = camera(u), p = projector(cam)(o.x, o.y, o.z), a = o.a * air(at(f)); if (!p || a < 0.004) return null; const k = (D / p[2]) * cam.zoom, w = o.text.length * o.size * 0.31 * k + 30, h = o.size * k + 30; return p[0] < -w || p[0] > W + w || p[1] < -h || p[1] > H + h ? null : [p[0], p[1], k / PX, a / NOTE_TAPS.length]; }));
const live = new Map(NOTES.map(o => [o, noteTrack(o)]).filter(([, t]) => t.some(s => s.some(Boolean))));
const raw = await page.evaluate(({ list, PX }) => list.map(n => { const c = document.createElement("canvas"), s = PX, w = n.text.length * n.size * 0.62 + n.blur * 6, h = n.size * 1.4 + n.blur * 6; c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); const g = c.getContext("2d"); g.font = `500 ${n.size * s}px Geist, system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#fff"; g.shadowBlur = n.blur * s * 2; g.shadowOffsetX = 10000; g.fillStyle = "#fff"; g.fillText(n.text, c.width / 2 - 10000, c.height / 2); const d = g.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = Math.round(d.data[i + 3] / 12) * 12; } g.putImageData(d, 0, 0); return { w: c.width, h: c.height, png: c.toDataURL("image/png").split(",")[1] }; }), { list: [...live.keys()], PX });
await browser.close();
const images = [...live.keys()].map((o, i) => ({ o, ...raw[i], png: Buffer.from(raw[i].png, "base64") }));
const price = (parentId, img, idx) => live.get(img.o).forEach((s, i) => {
  const on = s.map(Boolean); if (!on.some(Boolean)) return; const g = j => s.map(v => (v ? v[j] : 0)), id = add(T.image, { name: `${img.o.text}${i ? " blur " + i : ""}`, parentId, imageAsset: idx });
  setProp(id, { x: track(id, "x", g(0), on, 0.2), y: track(id, "y", g(1), on, 0.2), scaleX: track(id, "scaleX", g(2), on, 0.004), scaleY: track(id, "scaleY", g(2), on, 0.004) });
  setProp(id, { opacity: fade(id, g(3), 0.002) });
});

/* ---------- assemble, top layer first ---------- */
add(T.artboard, { name: "Nine Chart Run", width: W, height: H, clip: 1, defaultSM: 0 });
const group = (name, parentId = 0) => add(T.node, { name, parentId });
const always = frames.map(() => true);
const nearG = group("Prices near"); images.forEach((im, i) => im.o.near && price(nearG, im, i));

const wipeY = u => lerp(358, 254, seg(u, 1.52, STORY_END, SHARP)), wiped = frames.findIndex(f => seg(at(f), 1.52, STORY_END, SHARP) >= 1 - 1e-6);
const whiteG = group("N white"); const clip = add(T.clip, { parentId: whiteG });
["n right body", "n right wick", "n left body", "n left wick", "n diagonal"].forEach(id => { const F = frames.map(f => (at(f) >= 1.52 ? facesAt(at(f), { up: WHITE, down: WHITE }).get(id)?.F || null : null)); polygon(whiteG, id.replace("n ", ""), F, argb(WHITE)); });
const maskS = add(T.shape, { name: "N white mask", parentId: 0 }), maskP = add(T.path, { parentId: maskS, closed: 1 }); setProp(clip, { sourceId: maskS });
[[0, 1], [W, 1], [W, 0], [0, 0]].forEach(([x, top]) => { const v = add(T.vertex, { parentId: maskP, vx: x, vy: 500 }); if (top) setProp(v, { vy: track(v, "vy", frames.map(f => wipeY(at(f))), always, 0.1) }); });

const nG = group("N in market colours"); // hidden once white has covered it, so no colour shows at the edges
["n right body", "n right wick", "n left body", "n left wick", "n diagonal"].forEach(id => put3D(group(id.replace("n ", ""), nG), id, wiped));

const lineG = group("Price lines");
line(lineG, "Newest close", u => { if (u <= 0.4 || u >= 1.23) return null; const cam = camera(u), y = priceAt(lead(u)); return lineAt(projector(cam), [cam.x - 500, y, 0], [cam.x + 420, y, 0]); }, u => 0.2 * seg(u, 0.4, 0.62, SOFT) * (1 - seg(u, 1.05, 1.23, SOFT)), 1, 5);
const sweep = u => seg(u, RUN.line, 0.36, GLIDE), tip = u => { const cam = camera(u); return projector(cam)(CANDLES[0].x + lerp(-104, 130, sweep(u)), 0, 0); };
{ // the point of light
  const on = frames.map(f => at(f) > RUN.line && sweep(at(f)) < 1), a = frames.map(f => tip(at(f))), b = frames.map(f => tip(at(f) + SHUTTER)), g = group("Light", lineG); setProp(g, { opacity: steps(g, "opacity", on.map(o => (o ? 1 : 0))), x: track(g, "x", a.map((p, f) => (p[0] + b[f][0]) / 2), on, 0.15), y: track(g, "y", a.map((p, f) => (p[1] + b[f][1]) / 2), on, 0.15) });
  const dot = add(T.shape, { name: "Core", parentId: g }), e = add(T.ellipse, { parentId: dot, ph: 4 }); setProp(e, { pw: track(e, "pw", a.map((p, f) => 5.2 + Math.abs(b[f][0] - p[0])), on, 0.3) }); add(T.solid, { parentId: add(T.fill, { parentId: dot }), color: argb(WHITE, 0.5) });
  const glow = add(T.shape, { name: "Glow", parentId: g }); add(T.ellipse, { parentId: glow, pw: 60, ph: 60 }); const r = add(T.radial, { parentId: add(T.fill, { parentId: glow }), startX: 0, startY: 0, endX: 30, endY: 0 }); [[0, 0.55], [0.35, 0.14], [1, 0]].forEach(([p, o]) => add(T.stop, { parentId: r, position: p, stopColor: argb(WHITE, o) }));
}
line(lineG, "Opening price", u => { if (u <= RUN.line || u >= 0.62) return null; const cam = camera(u), P = projector(cam), L = lineAt(P, [cam.x - 420, 0, 0], [CANDLES[0].x + 130, 0, 0]); if (!L) return null; const s = sweep(u), t = s < 1 ? tip(u) : null, x = t ? Math.min(W + 10, t[0]) : W + 10; return { l: L.l, r: L.y(x), x }; }, u => 0.8 * (1 - seg(u, 0.32, 0.6, SOFT)), 1.25, 6);

const chart = group("Candles"); for (let i = CANDLES.length - 1; i >= 0; i--) { const g = group(`Candle ${i + 1}`, chart); put3D(g, `c${i} body`); put3D(g, `c${i} wick`); }
{ const g = add(T.shape, { name: "Lift", parentId: 0 }); add(T.rect, { parentId: g, x: W / 2, y: H / 2, pw: W, ph: H }); add(T.solid, { parentId: add(T.fill, { parentId: g }), color: argb([127, 127, 127], 0.032) }); setProp(g, { opacity: fade(g, frames.map(f => air(at(f)))) }); }
const farG = group("Prices far"); images.forEach((im, i) => !im.o.near && price(farG, im, i));
const gridG = group("Grid"); for (let j = -14; j <= 22; j++) line(gridG, `Price ${j * 90}`, u => { const cam = camera(u), y0 = Math.floor((cam.y - 700) / 90); if (j < y0 || j > y0 + 16) return null; return lineAt(projector(cam), [cam.x - 620, j * 90, 60], [cam.x + 420, j * 90, 60]); }, u => 0.075 * air(u), 1);
{ // haze: red on the way down, green on the way up
  const s = add(T.shape, { name: "Haze", parentId: 0 }); add(T.rect, { parentId: s, x: W / 2, y: H / 2, pw: W, ph: H }); const mood = frames.map(f => seg(at(f), 0.56, 0.88, SOFT)), hx = mood.map(m => lerp(330, 300, m)), hy = mood.map(m => lerp(180, 620, m));
  const r = add(T.radial, { parentId: add(T.fill, { parentId: s }) }); setProp(r, { startX: track(r, "startX", hx, always, 0.5), startY: track(r, "startY", hy, always, 0.5), endX: track(r, "endX", hx.map(x => x + 520), always, 0.5), endY: track(r, "endY", hy, always, 0.5), gradOpacity: track(r, "gradOpacity", frames.map(f => air(at(f))), always, 0.004) });
  const cols = mood.map(m => mix(MARKET.down, MARKET.up, m)); [[0, MARKET.haze], [1, 0]].forEach(([p, a]) => { const st = add(T.stop, { parentId: r, position: p }), ks = []; let last = null; cols.forEach((c, f) => { if (!last || c.some((v, i) => Math.abs(v - last[i]) > 6) || f === LAST) { ks.push([f, argb(c, a), 1, "c"]); last = c; } }); key(st, "stopColor", ks); setProp(st, { stopColor: ks[0][1] }); });
}
const login = add(T.event, { name: "Show Login", parentId: 0 });
add(T.solid, { parentId: add(T.fill, { parentId: 0 }), color: argb(BG) });

/* ---------- write the file ---------- */
put(23); images.forEach((im, i) => { put(105, { assetName: `price ${im.o.text}`, assetId: i + 1, assetH: im.h, assetW: im.w }); put(106, { bytes: im.png }); });
objs.forEach(([t, p]) => put(t, p));
put(31, { animName: "Run", fps: FPS, duration: LAST, loop: 0 });
let count = 0; for (const [id, props] of [...keys].sort((a, b) => a[0] - b[0])) { put(25, { objectId: id }); for (const [prop, ks] of props) { put(26, { propertyKey: K[prop][0] }); for (const [frame, v, interp, c] of ks) { count++; put(c ? 37 : 30, c ? { frame, interp, colorValue: v } : { frame, interp, value: v }); } } }
put(25, { objectId: login }); put(26, { propertyKey: 395 }); put(171, { frame: Math.round(BUTTONS * FPS) });
put(53, { animName: "Splash" }); put(57, { layerName: "Main" }); put(62); put(63); put(65, { stateToId: 2 }); put(61, { animationId: 0 }); put(64);
const body = out.splice(0); out.push(...Buffer.from("RIVE")); vu(7); vu(0); vu(0); const toc = [...used]; toc.forEach(([k]) => vu(k)); vu(0);
for (let i = 0; i < toc.length; i += 4) u32(toc.slice(i, i + 4).reduce((a, [, t], j) => a | ({ u: 0, s: 1, y: 1, d: 2, c: 3 }[t] << (j * 2)), 0));
const file = Buffer.concat([Buffer.from(out), Buffer.from(body)]); fs.writeFileSync(OUT, file);
console.log(`${path.basename(OUT)}: ${(file.length / 1024).toFixed(0)} KB (${(gzipSync(file).length / 1024).toFixed(0)} KB zipped), ${objs.length} objects, ${count} keyframes, ${images.length} price images (${(images.reduce((s, i) => s + i.png.length, 0) / 1024).toFixed(0)} KB), ${LAST} frames`);
fs.rmSync(path.dirname(tmp), { recursive: true });
