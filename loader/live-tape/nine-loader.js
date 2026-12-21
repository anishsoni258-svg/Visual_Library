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

/**
 * Geometry at frame f (intro is 0 to 30, the loop runs from 30 on and repeats every 180).
 * Coordinates are before the italic skew. Returns candles with centre x, body and wick spans,
 * opacity, and the price line.
 */
export function state(f) {
  const S = SPEC, out = { candles: [], line: null };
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
    return out;
  }
  const lf = (f - S.intro) % S.loop, k = Math.floor(lf / S.beat), p = lf - k * S.beat;
  const e = seg(p, S.snap, SHARP), g = seg(p, S.body, EXPO), gw = seg(p, S.wick, EXPO), fo = seg(p, S.fade, SHARP);
  for (let s = 0; s < 4; s++) {
    put(S.first + (s - e) * S.slot, candle(k + s), k + e,
      s < 3 ? 1 : g, s < 3 ? 1 : gw, s === 0 ? 1 - fo : 1); // the oldest fades as it leaves
  }
  out.line = { y: priceY(lerp(candle(k + 2).c, candle(k + 3).c, g), k + e), x0: S.win[0], x1: S.win[1] };
  return out;
}

const NS = "http://www.w3.org/2000/svg";
let uid = 0;

/** Build the loader inside an <svg viewBox="0 0 48 48" fill="currentColor">. Returns draw(frame). */
export function mount(svg) {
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
  const line = mk("rect", { height: SPEC.line.h, opacity: SPEC.line.opacity }, inner);
  const slots = [0, 1, 2, 3].map(() => {
    const g = mk("g", {}, inner);
    return { g, w: mk("rect", { width: SPEC.wickW }, g), b: mk("rect", { width: SPEC.bodyW }, g) };
  });
  const span = (r, x, w, [a, b]) => {
    r.setAttribute("x", (x - w / 2).toFixed(3));
    r.setAttribute("y", a.toFixed(3));
    r.setAttribute("height", Math.max(0, b - a).toFixed(3));
  };
  return f => {
    const st = state(f);
    slots.forEach((s, i) => {
      const c = st.candles[i];
      s.g.setAttribute("display", c ? "inline" : "none");
      if (!c) return;
      s.g.setAttribute("opacity", c.op.toFixed(3));
      span(s.w, c.x, SPEC.wickW, c.wick);
      span(s.b, c.x, SPEC.bodyW, c.body);
    });
    const L = st.line;
    line.setAttribute("x", L.x0.toFixed(3));
    line.setAttribute("width", Math.max(0, L.x1 - L.x0).toFixed(3));
    line.setAttribute("y", (L.y - SPEC.line.h / 2).toFixed(3));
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
      this._draw = mount(this._svg);
      this._elapsed = 0;   // frames played so far
      this._raf = 0;
      this._visible = true;
      this._tick = this._tick.bind(this);
      this._onMotion = () => this._sync();
    }
    connectedCallback() {
      this.setAttribute("role", "progressbar");
      this.setAttribute("aria-label", this.getAttribute("label") || "Loading");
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
      if (this._elapsed >= SPEC.intro + SPEC.loop) this._elapsed -= SPEC.loop; // keep the number small
      this._draw(this._elapsed);
      this._raf = requestAnimationFrame(this._tick);
    }
  }
  customElements.define("nine-loader", NineLoader);
}
