import React from "react";
import { AbsoluteFill, Easing, interpolate, interpolateColors, useCurrentFrame } from "remotion";

// Palette (from the Login screen)
const BG = "#06080A";
const WHITE = "#F2F5F7";
const GREEN = "#22C55E";
const RED = "#EF4444";
const LINE = "rgba(255,255,255,0.10)";

// Easing: smooth, no overshoot (overshoot is what made the candles wobble)
const OUT = Easing.bezier(0.16, 1, 0.3, 1);      // expo-out: fast start, soft landing
const INOUT = Easing.bezier(0.65, 0, 0.35, 1);   // cubic in-out
const C = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const tween = (f: number, a: number, b: number, from: number, to: number, easing = OUT) =>
  interpolate(f, [a, b], [from, to], { ...C, easing });

// Logo position matches the Login frame exactly (360x800 space), so the handoff is seamless
const LOGO_X = 87, LOGO_Y = 271;

// The italic "N" split into its two candlesticks + the diagonal (exact Figma geometry)
const LEFT = "M6.49 28.25 L11.44 28.25 L16.46 0 L18.52 0 L13.52 28.25 L18.62 28.25 L12.17 65.33 L0 65.33 Z";
const RIGHT = "M62.69 0 L74.86 0 L68.12 37.12 L63.13 37.12 L58.36 65.33 L56.35 65.33 L61.06 37.12 L56 37.12 Z";
const DIAG = "M17.45 6.05 L18.52 0 L27.75 0 L57.24 60 L56.35 65.33 L46.71 65.33 Z";
const INE = [
  { x: 70.72, y: 18.95, d: "M0 46.48 L12.26 46.48 L20.46 0 L8.2 0 Z" },
  { x: 80.24, y: 0, d: "M14.14 0 L2.07 0 L0 11.41 L12.16 11.41 Z", dot: true },
  { x: 90.08, y: 17.91, d: "M32.43 0 C27.15 0 22.34 2.17 18.67 6.69 L19.61 1.04 L8.11 1.04 L0 47.51 L12.26 47.51 L16.78 22.25 C18.2 14.52 22.34 10.56 27.43 10.56 C31.87 10.56 33.75 12.82 33.75 16.59 C33.75 17.91 33.56 19.33 33.28 20.93 L28.47 47.52 L40.82 47.52 L45.73 19.89 C46.1 17.72 46.38 15.65 46.38 13.58 C46.38 5.85 42.14 0 32.43 0 Z" },
  { x: 140.19, y: 17.69, d: "M44.73 26.97 C45.39 24.14 45.77 21.31 45.77 19.05 C45.77 8.11 39.07 0 26.42 0 C10.47 0 0 12.64 0 27.91 C0 40.74 8.4 48.66 20.67 48.66 C31.89 48.66 39.92 43.09 43.88 32.63 L31.42 32.63 C29.16 37.44 25.57 38.66 21.61 38.66 C15.76 38.66 12.64 34.89 12.46 28.01 L12.46 26.97 Z M25.48 9.43 C29.91 9.43 33.12 12.16 33.12 17.07 C33.12 17.73 33.03 18.58 32.93 19.24 L13.78 19.24 C15.66 13.58 19.63 9.43 25.48 9.43 Z" },
];

// Blueprint grid (from the Figma "App Grid", 264px square at 48,172)
const G = { x: 48, y: 172, s: 264 };
const cx = G.x + G.s / 2, cy = G.y + G.s / 2;

// A stroke that draws itself: pathLength=1 lets dashoffset go 0..1 for any shape
const Draw: React.FC<{ p: number; children: React.ReactElement }> = ({ p, children }) =>
  React.cloneElement(children, { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - p, fill: "none", stroke: LINE, strokeWidth: 1, vectorEffect: "non-scaling-stroke" });

export const NineSplash: React.FC = () => {
  const f = useCurrentFrame(); // 30fps, 60 frames = 2.0s

  // ---- Beat 0: blueprint draws in (0 - 0.7s) ----
  const diag = tween(f, 0, 14, 0, 1);
  const circles = [66, 132, 186.38, 264].map((d, i) => ({ r: d / 2, p: tween(f, 3 + i * 2, 17 + i * 2, 0, 1) }));
  const gridLines = [1, 2, 3].map((k, i) => tween(f, 6 + i * 2, 18 + i * 2, 0, 1));
  const frame = tween(f, 8, 22, 0, 1);

  // ---- Beat 1: candles rise from the baseline, already italic (0.3 - 0.9s) ----
  const riseL = tween(f, 9, 24, 0, 1);
  const riseR = tween(f, 13, 28, 0, 1);
  const SPREAD = 26;

  // ---- Beat 2: candles glide together, the diagonal (price move) connects them (0.9 - 1.35s) ----
  // Live "price ticks": candles bob up/down in opposite phase, damping to rest before they join
  const TAN = Math.tan((9.9 * Math.PI) / 180); // move along the italic axis so the slant never breaks
  const tick = (phase: number) => {
    const t = interpolate(f, [14, 32], [0, 1], C);
    return Math.sin(t * Math.PI * 2.5 + phase) * 7 * (1 - INOUT(t)) * Math.min(1, (f - 14) / 4 > 0 ? (f - 14) / 4 : 0);
  };
  const bobL = tick(0), bobR = tick(Math.PI);
  const join = tween(f, 28, 40, 1, 0, INOUT);
  // The central diagonal drops in from above along the slant, landing as the candles meet
  const drop = tween(f, 31, 42, 1, 0, OUT);
  const sweep = tween(f, 31, 40, 0, 1, INOUT);
  const toWhite = tween(f, 36, 44, 0, 1, INOUT);
  const glow = interpolate(f, [40, 43, 52], [0, 0.55, 0], C);

  // ---- Beat 3: "ine" slides out from behind the N (1.35 - 1.85s) ----
  const ine = (i: number) => tween(f, 42 + i * 2, 53 + i * 2, 0, 1);

  const H = 65.33; // baseline of the wordmark
  // Clip that rises from the baseline upward: keeps the italic shape intact while it grows
  const riseClip = (p: number) => <rect x={-40} y={H - p * (H + 2)} width={200} height={p * (H + 2) + 1} />;

  return (
    <AbsoluteFill style={{ backgroundColor: BG }}>
      <svg width="100%" height="100%" viewBox="0 0 360 800">
        <defs>
          <clipPath id="riseL">{riseClip(riseL)}</clipPath>
          <clipPath id="riseR">{riseClip(riseR)}</clipPath>
          {/* diagonal reveals along its own direction, top-left to bottom-right */}
          <clipPath id="sweep">
            <polygon points={`-20,-20 ${-20 + sweep * 300},-20 -20,${-20 + sweep * 300}`} />
          </clipPath>
          <clipPath id="behindN"><rect x={68} y={-30} width={200} height={130} /></clipPath>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={4} /></filter>
        </defs>

        {/* Blueprint */}
        <g>
          <Draw p={diag}><line x1={G.x} y1={G.y} x2={G.x + G.s} y2={G.y + G.s} /></Draw>
          <Draw p={diag}><line x1={G.x + G.s} y1={G.y} x2={G.x} y2={G.y + G.s} /></Draw>
          {circles.map((c, i) => <Draw key={i} p={c.p}><circle cx={cx} cy={cy} r={c.r} transform={`rotate(-90 ${cx} ${cy})`} /></Draw>)}
          {gridLines.map((p, i) => {
            const o = (i + 1) * 66;
            return (
              <g key={i}>
                <Draw p={p}><line x1={G.x + o} y1={G.y} x2={G.x + o} y2={G.y + G.s} /></Draw>
                <Draw p={p}><line x1={G.x} y1={G.y + o} x2={G.x + G.s} y2={G.y + o} /></Draw>
              </g>
            );
          })}
          <Draw p={frame}><rect x={cx - 93.19} y={cy - 93.19} width={186.38} height={186.38} /></Draw>
          <Draw p={frame}><rect x={G.x} y={G.y} width={G.s} height={G.s} rx={56} /></Draw>
        </g>

        {/* Wordmark */}
        <g transform={`translate(${LOGO_X} ${LOGO_Y})`}>
          <g opacity={glow} filter="url(#glow)"><path d={LEFT + RIGHT + DIAG} fill={WHITE} /></g>

          <g transform={`translate(${-SPREAD * join - bobL * TAN} ${bobL})`} clipPath="url(#riseL)">
            <path d={LEFT} fill={interpolateColors(toWhite, [0, 1], [RED, WHITE])} />
          </g>
          <g transform={`translate(${SPREAD * join - bobR * TAN} ${bobR})`} clipPath="url(#riseR)">
            <path d={RIGHT} fill={interpolateColors(toWhite, [0, 1], [GREEN, WHITE])} />
          </g>
          <g transform={`translate(${30 * drop * TAN} ${-30 * drop})`} opacity={sweep}>
            <path d={DIAG} fill={WHITE} clipPath="url(#sweep)" />
          </g>

          <g clipPath="url(#behindN)">
            {INE.map((l, i) => {
              const k = ine(l.dot ? 1.6 : i);
              const dx = interpolate(k, [0, 1], [-36, 0]);
              const dy = l.dot ? interpolate(k, [0, 1], [-10, 0]) : 0;
              return <path key={i} d={l.d} fill={WHITE} opacity={k} transform={`translate(${l.x + dx} ${l.y + dy})`} />;
            })}
          </g>
        </g>
      </svg>
    </AbsoluteFill>
  );
};
