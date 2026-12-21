/*
 * Nine loader: Live tape (v2, production).
 *
 * A three-candle chart window. Every beat the chart shifts one slot to the left, following the
 * uptrend, and a new candle prints out of the price line: the wick first, then the body from the
 * last close to the new close, with the price line riding the close. Then it holds still.
 *
 * This file is the single source of truth. The web component below draws it, and
 * build-lottie.mjs turns the same numbers into the Lottie files.
 *
 * Use on the web:
 *   <script type="module" src="nine-loader.js"></script>
 *   <nine-loader style="width:32px;height:32px;color:#fff"></nine-loader>
 *
 * Attributes: label  accessible name, default "Loading"
 *             no-intro  start straight in the loop
 *             camera  the "zoom out" variant, for 48px and up (see SPEC.camera)
 * Colour follows CSS `color`. Size follows CSS width and height (keep it square, 20px or more).
 * With reduced motion on, it shows a still chart that slowly pulses.
 * It pauses while offscreen.
 */

export const FPS = 60;
export const TAN = Math.tan((9.9 * Math.PI) / 180); // the wordmark's italic angle

export const SPEC = {
  box: 48,            // viewBox is 0 0 48 48; the italic skew pivots on its centre line
  first: 11,          // centre x of the leftmost candle
  slot: 13,           // candle spacing
  bodyW: 7.5,
  wickW: 2,           // stays at least 1px wide from 24px up
  px: 1.25,           // viewBox units per price unit
  step: 4,            // average rise per candle; the camera follows it
  mid: 6.4,           // optical centring: average chart centre sits on y = 24
  win: [3, 45],       // the window's hard left and right edges
  line: { h: 0.75, opacity: 0.35 },

  // Price series, repeating every 5 candles. Each candle opens at the previous close.
  delta: [7, 5, -4, 8, 4],   // close minus open (sums to 5 x step, so the loop is seamless)
  up: [2, 3.5, 2, 1.5, 3],   // wick above the body
  down: [3, 1.5, 2.5, 2, 2], // wick below the body

  // Timing, in frames at 60fps.
  intro: 30,                 // 0.5s: the three candles print in, the price line draws across
  introStagger: 6,
  introWick: [0, 14],
  introBody: [2, 18],
  introLine: [12, 30],
  beat: 36,                  // 0.6s per candle
  snap: [0, 13],             // shift one slot, sharp in-out
  fade: [0, 9],              // the oldest candle is gone before it reaches the edge
  wick: [11, 25],            // wick prints, expo-out
  body: [13, 29],            // body and price line, expo-out; then hold until 36
  ease: { expo: [0.16, 1, 0.3, 1], sharp: [0.76, 0, 0.24, 1] },
};
SPEC.loop = SPEC.beat * SPEC.delta.length; // 180 frames = 3.0s

// Camera variant ("zoom out"). After the red candle prints, the camera pulls back to show the
// uptrend, holds, then punches back in for the next rally. One phrase per loop, nothing per beat.
SPEC.camera = {
  introZoom: 0.6,        // the intro starts pulled back, the chart forms small in the centre...
  introPush: [6, 30],    // ...and the camera pushes in, sharp in-out
  zoom: 0.5,             // how far the camera pulls back after the red candle
  history: 3,            // older candles that come into view
  phrase: 66,            // frames added after the last beat, so the loop is 4.1s
  pull: [0, 24],         // pull back, sharp in-out
  punch: [46, 64],       // hold wide, then punch back in, expo-out
  lineSpan: [-150, 200], // the price line runs past both edges, so it fills the window at any zoom
  fadeLen: 5,            // older candles fade in once fully inside, and out before the edge
};
SPEC.cameraLoop = SPEC.loop + SPEC.camera.phrase; // 246 frames = 4.1s
export const loopFrames = camera => (camera ? SPEC.cameraLoop : SPEC.loop);

// cubic-bezier easing, solved by bisection (stable for steep curves)
export const bezier = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = t => ((ax * t + bx) * t + cx) * t, sy = t => ((ay * t + by) * t + cy) * t;
  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; if (sx(t) < x) lo = t; else hi = t; }
    return sy(t);
  };
};
const EXPO = bezier(...SPEC.ease.expo);
const SHARP = bezier(...SPEC.ease.sharp);
const c01 = x => Math.max(0, Math.min(1, x));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (f, [a, b], ease) => ease(c01((f - a) / (b - a)));

const PRE = SPEC.delta.reduce((acc, d) => (acc.push(acc[acc.length - 1] + d), acc), [0]);

/** Candle j of the endless series, in price units. */
export function candle(j) {
  const n = SPEC.delta.length, i = ((j % n) + n) % n;
  const o = Math.floor(j / n) * PRE[n] + PRE[i], c = o + SPEC.delta[i];
  return { o, c, h: Math.max(o, c) + SPEC.up[i], l: Math.min(o, c) - SPEC.down[i] };
}

/** Screen y (before the italic skew) of a price, with the camera at `cam` candles along. */
export const priceY = (pr, cam) => 24 - (pr - SPEC.step * cam - SPEC.mid) * SPEC.px;

/** Camera target when pulled back (before the skew): centred on the recent run. */
export const WIDE = (() => {
  const H = SPEC.camera.history, k = SPEC.delta.length;
  let top = Infinity, bot = -Infinity;
  for (let s = -H; s < 3; s++) {
    const d = candle(k + s);
    top = Math.min(top, priceY(d.h, k));
    bot = Math.max(bot, priceY(d.l, k));
  }
  const left = SPEC.first - H * SPEC.slot - SPEC.bodyW / 2, right = SPEC.first + 2 * SPEC.slot + SPEC.bodyW / 2;
  return { x: (left + right) / 2, y: (top + bot) / 2 };
})();

/** How far the camera is pulled back (0 = normal, 1 = wide) at frame q of the camera phrase. */
const pullback = q => seg(q, SPEC.camera.pull, SHARP) - seg(q, SPEC.camera.punch, EXPO);

/**
 * Fade timings for the older candles, worked out from where they are, so none of them is ever
 * cut by the window edge: each fades in once it is fully inside and fades out before it leaves.
 * One entry per older candle (nearest first): { in: [a, b], out: [c, d] } in phrase frames, or null.
 */
export const HISTORY_FADES = (() => {
  const S = SPEC, K = S.camera, k = S.delta.length, edge = S.win[0] + 0.5;
  const leftmost = (s, q) => {
    const w = pullback(q), z = lerp(1, K.zoom, w), cx = lerp(24, WIDE.x, w), cy = lerp(24, WIDE.y, w);
    const d = candle(k + s), x = S.first + s * S.slot;
    const yBot = 24 + (priceY(d.l, k) - cy) * z, yBody = 24 + (priceY(Math.min(d.o, d.c), k) - cy) * z;
    const sx = (xx, y) => 24 + (xx - cx) * z - (y - 24) * TAN; // zoom, then the italic skew
    return Math.min(sx(x - S.bodyW / 2, yBody), sx(x - S.wickW / 2, yBot));
  };
  const out = [];
  for (let s = -1; s >= -K.history; s--) {
    let qin = null, qout = null;
    for (let q = K.pull[0]; q <= K.punch[0]; q += 0.25) if (leftmost(s, q) >= edge) { qin = q; break; }
    for (let q = K.punch[0]; q <= K.punch[1]; q += 0.25) if (leftmost(s, q) < edge) { qout = q; break; }
    if (qin === null || qout === null) { out.push(null); continue; }
    const a = Math.ceil(qin), d = Math.floor(qout);
    out.push(d - K.fadeLen - (a + K.fadeLen) < 4 ? null : { in: [a, a + K.fadeLen], out: [d - K.fadeLen, d] });
  }
  return out;
})();

/**
 * Geometry at frame f. The intro is frames 0 to 30; the loop runs from 30 and repeats every
 * 180 frames (240 with the camera). Coordinates are before the italic skew. Returns candles with
 * centre x, body and wick spans, widths and opacity, and the price line.
 */
export function state(f, camera = false) {
  const S = SPEC, K = S.camera, out = { candles: [], line: null };
  let z = 1, cx = 24, cy = 24; // camera zoom and the point it zooms about
  const put = (x, d, cam, body, wick, op) => {
    const yo = priceY(d.o, cam), yc = lerp(yo, priceY(d.c, cam), body);
    out.candles.push({
      x, op,
      body: [Math.min(yo, yc), Math.max(yo, yc)],
      wick: [lerp(yo, priceY(d.h, cam), wick), lerp(yo, priceY(d.l, cam), wick)],
    });
  };
  if (f < S.intro) {
    for (let j = 0; j < 3; j++) {
      const o = j * S.introStagger;
      put(S.first + j * S.slot, candle(j), 0,
        seg(f, [S.introBody[0] + o, S.introBody[1] + o], EXPO),
        seg(f, [S.introWick[0] + o, S.introWick[1] + o], EXPO), 1);
    }
    out.line = { y: priceY(candle(2).c, 0), x0: S.win[0], x1: lerp(S.win[0], S.win[1], seg(f, S.introLine, SHARP)) };
    if (camera) z = lerp(K.introZoom, 1, seg(f, K.introPush, SHARP)); // push in as the chart forms
  } else {
    const lf = (f - S.intro) % loopFrames(camera);
    let k, e = 0, g = 0, gw = 0, fo = 0, q = -1;
    if (lf < S.loop) { // a tick: shift, then print
      k = Math.floor(lf / S.beat);
      const p = lf - k * S.beat;
      e = seg(p, S.snap, SHARP); g = seg(p, S.body, EXPO); gw = seg(p, S.wick, EXPO); fo = seg(p, S.fade, SHARP);
    } else { // the camera phrase: the ticks rest while the camera pulls back and punches in
      k = S.delta.length;
      q = lf - S.loop;
      const w = pullback(q);
      z = lerp(1, K.zoom, w); cx = lerp(24, WIDE.x, w); cy = lerp(24, WIDE.y, w);
    }
    const hist = s => { const h = HISTORY_FADES[-s - 1]; return h && q >= 0 ? seg(q, h.in, SHARP) - seg(q, h.out, SHARP) : 0; };
    for (let s = camera ? -K.history : 0; s < 4; s++) {
      put(S.first + (s - e) * S.slot, candle(k + s), k + e,
        s < 3 ? 1 : g, s < 3 ? 1 : gw, s < 0 ? hist(s) : s === 0 ? 1 - fo : 1); // the oldest fades as it leaves
    }
    const span = camera ? K.lineSpan : S.win;
    out.line = { y: priceY(lerp(candle(k + 2).c, candle(k + 3).c, g), k + e), x0: span[0], x1: span[1] };
  }
  const X = x => 24 + (x - cx) * z, Y = y => 24 + (y - cy) * z;
  for (const c of out.candles) {
    c.x = X(c.x); c.body = c.body.map(Y); c.wick = c.wick.map(Y);
    c.bw = S.bodyW * z; c.ww = S.wickW * z;
  }
  const L = out.line;
  L.y = Y(L.y); L.x0 = X(L.x0); L.x1 = X(L.x1); L.h = S.line.h * z;
  out.z = z;
  return out;
}

const NS = "http://www.w3.org/2000/svg";
let uid = 0;

/**
 * Build the loader inside an <svg viewBox="0 0 48 48" fill="currentColor">. Returns draw(frame).
 * Pass { camera: true } for the zoom-out variant.
 */
export function mount(svg, { camera = false } = {}) {
  const mk = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return parent.appendChild(e);
  };
  const id = "nine-tape-" + ++uid;
  const clip = mk("clipPath", { id }, mk("defs", {}, svg));
  mk("rect", { x: SPEC.win[0], y: -20, width: SPEC.win[1] - SPEC.win[0], height: 88 }, clip);
  const skew = mk("g", { transform: "translate(0 24) skewX(-9.9) translate(0 -24)" }, svg);
  const inner = mk("g", { "clip-path": `url(#${id})` }, skew);
  const line = mk("rect", { opacity: SPEC.line.opacity }, inner);
  const slots = Array.from({ length: camera ? SPEC.camera.history + 4 : 4 }, () => {
    const g = mk("g", {}, inner);
    return { g, w: mk("rect", {}, g), b: mk("rect", {}, g) };
  });
  const span = (r, x, w, [a, b]) => {
    r.setAttribute("x", (x - w / 2).toFixed(3));
    r.setAttribute("width", w.toFixed(3));
    r.setAttribute("y", a.toFixed(3));
    r.setAttribute("height", Math.max(0, b - a).toFixed(3));
  };
  return f => {
    const st = state(f, camera);
    slots.forEach((s, i) => {
      const c = st.candles[i], on = !!c && c.op > 0.001;
      s.g.setAttribute("display", on ? "inline" : "none");
      if (!on) return;
      s.g.setAttribute("opacity", c.op.toFixed(3));
      span(s.w, c.x, c.ww, c.wick);
      span(s.b, c.x, c.bw, c.body);
    });
    const L = st.line;
    line.setAttribute("x", L.x0.toFixed(3));
    line.setAttribute("width", Math.max(0, L.x1 - L.x0).toFixed(3));
    line.setAttribute("y", (L.y - L.h / 2).toFixed(3));
    line.setAttribute("height", L.h.toFixed(3));
  };
}

// ---------- <nine-loader> web component ----------
if (typeof customElements !== "undefined" && !customElements.get("nine-loader")) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  class NineLoader extends HTMLElement {
    constructor() {
      super();
      const root = this.attachShadow({ mode: "open" });
      root.innerHTML = `<style>
        :host{display:inline-block;width:32px;height:32px;line-height:0;vertical-align:middle}
        svg{width:100%;height:100%}
        .still{animation:nine-pulse 1.2s ease-in-out infinite alternate}
        @keyframes nine-pulse{to{opacity:.45}}
      </style><svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true"></svg>`;
      this._svg = root.querySelector("svg");
      this._elapsed = 0;   // frames played so far
      this._raf = 0;
      this._visible = true;
      this._tick = this._tick.bind(this);
      this._onMotion = () => this._sync();
    }
    connectedCallback() {
      this.setAttribute("role", "progressbar");
      this.setAttribute("aria-label", this.getAttribute("label") || "Loading");
      if (!this._draw) {
        const camera = this.hasAttribute("camera");
        this._draw = mount(this._svg, { camera });
        this._loop = loopFrames(camera);
      }
      this._elapsed = this.hasAttribute("no-intro") ? SPEC.intro : 0;
      this._draw(this._elapsed);
      this._io = new IntersectionObserver(([en]) => { this._visible = en.isIntersecting; this._sync(); });
      this._io.observe(this);
      reduce.addEventListener("change", this._onMotion);
      this._sync();
    }
    disconnectedCallback() {
      this._stop();
      this._io?.disconnect();
      reduce.removeEventListener("change", this._onMotion);
    }
    _sync() {
      if (reduce.matches) {           // still chart, slow pulse, no movement
        this._stop();
        this._draw(SPEC.intro);
        this._svg.classList.add("still");
        return;
      }
      this._svg.classList.remove("still");
      if (this._visible && this.isConnected) this._start(); else this._stop();
    }
    _start() { if (!this._raf) { this._last = performance.now(); this._raf = requestAnimationFrame(this._tick); } }
    _stop() { cancelAnimationFrame(this._raf); this._raf = 0; }
    _tick(now) {
      this._elapsed += Math.min(100, now - this._last) * (FPS / 1000);
      this._last = now;
      if (this._elapsed >= SPEC.intro + this._loop) this._elapsed -= this._loop; // keep the number small
      this._draw(this._elapsed);
      this._raf = requestAnimationFrame(this._tick);
    }
  }
  customElements.define("nine-loader", NineLoader);
}
