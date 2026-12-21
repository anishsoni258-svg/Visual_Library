// Builds the Lottie files for the Nine loader (Live tape) from nine-loader.js, so the web
// component and the Lottie can never drift apart.
//
// Run from this folder:  node build-lottie.mjs
// Writes: nine-loader.on-dark.json (white ink) and nine-loader.on-light.json (near-black ink).
//
// Portability: only paths, fills, group position and opacity, and one rectangular mask.
// No skew transforms, expressions or effects, so lottie-web, lottie-ios, lottie-android and
// lottie-react-native all draw it the same way. The italic slant is baked into the paths.

import { writeFileSync } from "node:fs";
import { FPS, SPEC, TAN, candle, priceY } from "./nine-loader.js";

const S = SPEC;
const END = S.intro + S.loop; // 210
const r3 = v => Math.round(v * 1000) / 1000;

// Italic skew about y = 24, the same as the web version's skewX(-9.9).
const sk = (x, y) => [r3(x - (y - 24) * TAN), r3(y)];
// A rectangle, slanted, always wound the same way so overlapping shapes add up.
const quad = (x0, x1, top, bot) => ({
  c: true,
  v: [sk(x0, top), sk(x1, top), sk(x1, bot), sk(x0, bot)],
  i: [[0, 0], [0, 0], [0, 0], [0, 0]],
  o: [[0, 0], [0, 0], [0, 0], [0, 0]],
});

const EASE = {
  expo: { o: { x: S.ease.expo[0], y: S.ease.expo[1] }, i: { x: S.ease.expo[2], y: S.ease.expo[3] } },
  sharp: { o: { x: S.ease.sharp[0], y: S.ease.sharp[1] }, i: { x: S.ease.sharp[2], y: S.ease.sharp[3] } },
  linear: { o: { x: 0, y: 0 }, i: { x: 1, y: 1 } },
};
const ease1 = e => ({ o: { x: [e.o.x], y: [e.o.y] }, i: { x: [e.i.x], y: [e.i.y] } }); // 1D form

// Keyframes from [frame, value, easeToNext] triples. Equal neighbours simply hold.
const anim = (keys, oneD = false) => ({
  a: 1,
  k: keys.map(([t, s, e], n) => {
    const kf = { t, s: oneD ? [s] : s };
    if (n < keys.length - 1) Object.assign(kf, oneD ? ease1(EASE[e || "linear"]) : EASE[e || "linear"]);
    return kf;
  }),
});
const still = k => ({ a: 0, k });
const tr = extra => ({
  ty: "tr", nm: "Transform",
  p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100),
  sk: still(0), sa: still(0), ...extra,
});
const fill = (rgb, opacity = 100) => ({ ty: "fl", nm: "Fill", c: still([...rgb, 1]), o: still(opacity), r: 1, bm: 0 });
const group = (nm, it) => ({ ty: "gr", nm, it, np: it.length - 1, bm: 0 });
const path = (nm, ks) => ({ ty: "sh", nm, ks });

function build(rgb) {
  // ----- Candles, in world space (camera at 0). The camera group moves them. -----
  const Y0 = pr => priceY(pr, 0);
  const candles = [];
  for (let j = 0; j < 8; j++) {
    const d = candle(j), x = S.first + j * S.slot;
    const yo = Y0(d.o), yc = Y0(d.c), yh = Y0(d.h), yl = Y0(d.l);
    // when it prints: in the intro (j = 0..2) or in loop beat j - 3
    const introJ = j < 3;
    const base = introJ ? j * S.introStagger : S.intro + (j - 3) * S.beat;
    const wk = introJ ? S.introWick : S.wick, bd = introJ ? S.introBody : S.body;
    const bodyAt = g => quad(x - S.bodyW / 2, x + S.bodyW / 2, Math.min(yo, yo + (yc - yo) * g), Math.max(yo, yo + (yc - yo) * g));
    const wickAt = g => quad(x - S.wickW / 2, x + S.wickW / 2, yo + (yh - yo) * g, yo + (yl - yo) * g);
    const items = [
      path("Wick", anim([[base + wk[0], [wickAt(0)], "expo"], [base + wk[1], [wickAt(1)]]])),
      path("Body", anim([[base + bd[0], [bodyAt(0)], "expo"], [base + bd[1], [bodyAt(1)]]])),
      fill(rgb),
    ];
    // fades out while it leaves, during the shift of loop beat j (candles 0..4)
    const fade = j <= 4
      ? anim([[S.intro + j * S.beat + S.fade[0], 100, "sharp"], [S.intro + j * S.beat + S.fade[1], 0]], true)
      : still(100);
    items.push(tr({ o: fade }));
    candles.push(group("Candle " + (j + 1), items));
  }

  // ----- Camera: one slot left and up the trend per beat, sharp in-out -----
  const cam = n => { const dx = -S.slot * n, dy = S.step * S.px * n; return [r3(dx - dy * TAN), r3(dy)]; };
  const camKeys = [];
  for (let k = 0; k < 5; k++) {
    const F = S.intro + k * S.beat;
    camKeys.push([F + S.snap[0], cam(k), "sharp"], [F + S.snap[1], cam(k + 1)]);
  }
  const camera = group("Camera", [...candles, tr({ p: anim(camKeys) })]);

  // ----- Price line: draws across in the intro, then follows the camera and each new close -----
  const lineAt = (y, x1) => quad(S.win[0], x1, y - S.line.h / 2, y + S.line.h / 2);
  const lineKeys = [
    [S.introLine[0], [lineAt(priceY(candle(2).c, 0), S.win[0])], "sharp"],
    [S.introLine[1], [lineAt(priceY(candle(2).c, 0), S.win[1])]],
  ];
  for (let k = 0; k < 5; k++) {
    const F = S.intro + k * S.beat, last = candle(k + 2).c, next = candle(k + 3).c;
    const prev = lineKeys[lineKeys.length - 1];
    if (prev[0] === F) prev[2] = "sharp"; // the shift starts right where the last move ended
    else { prev[2] = "linear"; lineKeys.push([F, [lineAt(priceY(last, k), S.win[1])], "sharp"]); } // hold, then shift
    lineKeys.push([F + S.snap[1], [lineAt(priceY(last, k + 1), S.win[1])], "expo"]);
    lineKeys.push([F + S.body[1], [lineAt(priceY(next, k + 1), S.win[1])]]);
  }
  const line = group("Price line", [path("Line", anim(lineKeys)), fill(rgb, S.line.opacity * 100), tr()]);

  // ----- The window: hard left and right edges, slanted like everything else -----
  const win = quad(S.win[0], S.win[1], -20, 68);

  return {
    v: "5.12.2", fr: FPS, ip: 0, op: END, w: S.box, h: S.box, nm: "Nine loader · Live tape", ddd: 0,
    assets: [],
    markers: [
      { tm: 0, cm: "intro", dr: S.intro },
      { tm: S.intro, cm: "loop", dr: S.loop },
    ],
    layers: [{
      ddd: 0, ind: 1, ty: 4, nm: "Live tape", sr: 1,
      ks: { o: still(100), r: still(0), p: still([0, 0, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]) },
      ao: 0, hasMask: true,
      masksProperties: [{ inv: false, mode: "a", nm: "Window", pt: still(win), o: still(100), x: still(0) }],
      shapes: [camera, line], // camera above the line
      ip: 0, op: END, st: 0, bm: 0,
    }],
  };
}

const hex = h => [1, 3, 5].map(i => r3(parseInt(h.slice(i, i + 2), 16) / 255));
for (const [name, ink] of [["on-dark", "#FFFFFF"], ["on-light", "#0B0E11"]]) {
  const json = JSON.stringify(build(hex(ink)));
  writeFileSync(new URL(`./nine-loader.${name}.json`, import.meta.url), json + "\n");
  console.log(`nine-loader.${name}.json  ${(json.length / 1024).toFixed(1)} KB`);
}
