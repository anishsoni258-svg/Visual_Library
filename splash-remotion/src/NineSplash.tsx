import React from "react";
import { AbsoluteFill, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig, Easing } from "remotion";

// Palette
const BG = "#06080A";
const WHITE = "#F2F5F7";
const GREEN = "#22C55E";
const RED = "#EF4444";

// The "N" split into candlestick parts (coordinates from the Figma wordmark, in px).
const P = {
  leftBody: "M6.49 28.25 L18.62 28.25 L12.17 65.33 L0 65.33 Z",
  leftWick: "M11.44 28.25 L16.46 0 L18.52 0 L13.52 28.25 Z",
  diagonal: "M17.45 6.05 L18.52 0 L27.75 0 L57.24 60 L56.35 65.33 L46.71 65.33 Z",
  rightBody: "M62.69 0 L74.86 0 L68.12 37.12 L56 37.12 Z",
  rightWick: "M61.06 37.12 L63.13 37.12 L58.36 65.33 L56.35 65.33 Z",
};
const INE = [
  { x: 70.72, y: 18.95, d: "M0 46.48 L12.26 46.48 L20.46 0 L8.2 0 Z" },
  { x: 80.24, y: 0, d: "M14.14 0 L2.07 0 L0 11.41 L12.16 11.41 Z" },
  { x: 90.08, y: 17.91, d: "M32.43 0 C27.15 0 22.34 2.17 18.67 6.69 L19.61 1.04 L8.11 1.04 L0 47.51 L12.26 47.51 L16.78 22.25 C18.2 14.52 22.34 10.56 27.43 10.56 C31.87 10.56 33.75 12.82 33.75 16.59 C33.75 17.91 33.56 19.33 33.28 20.93 L28.47 47.52 L40.82 47.52 L45.73 19.89 C46.1 17.72 46.38 15.65 46.38 13.58 C46.38 5.85 42.14 0 32.43 0 Z" },
  { x: 140.19, y: 17.69, d: "M44.73 26.97 C45.39 24.14 45.77 21.31 45.77 19.05 C45.77 8.11 39.07 0 26.42 0 C10.47 0 0 12.64 0 27.91 C0 40.74 8.4 48.66 20.67 48.66 C31.89 48.66 39.92 43.09 43.88 32.63 L31.42 32.63 C29.16 37.44 25.57 38.66 21.61 38.66 C15.76 38.66 12.64 34.89 12.46 28.01 L12.46 26.97 Z M25.48 9.43 C29.91 9.43 33.12 12.16 33.12 17.07 C33.12 17.73 33.03 18.58 32.93 19.24 L13.78 19.24 C15.66 13.58 19.63 9.43 25.48 9.43 Z" },
];

const ITALIC = 9.9; // degrees of the wordmark's slant
const W = 186, H = 66.35;

export const NineSplash: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  const ease = Easing.bezier(0.22, 1, 0.36, 1);

  // Beat 1 (0-0.6s): two candles grow from the baseline, upright, apart
  const grow = (start: number) => spring({ frame: f - start, fps, config: { damping: 14, stiffness: 180 } });
  const gL = grow(2), gR = grow(9);
  const wickL = interpolate(f, [0, 8], [0, 1], { ...clamp, easing: ease });
  const wickR = interpolate(f, [7, 15], [0, 1], { ...clamp, easing: ease });

  // Beat 2 (0.6-1.2s): candles slide together and lean into the italic slant
  const lock = spring({ frame: f - 17, fps, config: { damping: 13, stiffness: 160 } });
  const spread = interpolate(lock, [0, 1], [22, 0]);
  const skew = interpolate(lock, [0, 1], [ITALIC, 0]); // undo the slant, then release it

  // The diagonal (the price move) sweeps from top-left to bottom-right
  const sweep = interpolate(f, [22, 34], [0, 1], { ...clamp, easing: ease });

  // Colors cool to brand white once locked
  const toWhite = interpolate(f, [30, 40], [0, 1], clamp);
  const cL = interpolateColors(toWhite, [0, 1], [RED, WHITE]);
  const cR = interpolateColors(toWhite, [0, 1], [GREEN, WHITE]);
  const cD = interpolateColors(toWhite, [0, 1], [WHITE, WHITE]);
  const punch = 1 + 0.06 * Math.sin(Math.PI * interpolate(f, [33, 43], [0, 1], clamp));
  const glow = interpolate(f, [32, 36, 46], [0, 1, 0], clamp);

  // Beat 3 (1.3-1.8s): "ine" slides out from behind the N
  const ine = (i: number) => spring({ frame: f - (38 + i * 3), fps, config: { damping: 16, stiffness: 170 } });
  const nCenterShift = interpolate(spring({ frame: f - 37, fps, config: { damping: 18 } }), [0, 1], [(W - 75) / 2, 0]);

  // Faint baseline (chart floor) that fades as the logo resolves
  const floor = interpolate(f, [0, 6, 30, 40], [0, 0.35, 0.35, 0], clamp);

  const scale = 2.6; // logo scale inside the 720px frame
  const candle = (d: string, color: string, grow: number, origin: string, dx: number) => (
    <path d={d} fill={color} style={{ transformBox: "fill-box", transformOrigin: origin, transform: `translateX(${dx}px) scaleY(${grow})` }} />
  );

  return (
    <AbsoluteFill style={{ backgroundColor: BG, justifyContent: "center", alignItems: "center" }}>
      <svg width={W * scale} height={H * scale * 1.6} viewBox={`0 ${-H * 0.3} ${W} ${H * 1.6}`} overflow="visible">
        <defs>
          <clipPath id="sweep">
            <rect x={0} y={-10} width={sweep * 80} height={sweep * 90} />
          </clipPath>
          <clipPath id="behindN">
            <rect x={70} y={-20} width={200} height={120} />
          </clipPath>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={3} />
          </filter>
        </defs>

        <line x1={-30} x2={W + 30} y1={65.33} y2={65.33} stroke={WHITE} strokeWidth={0.4} opacity={floor} />

        <g transform={`translate(${nCenterShift} 0)`}>
          <g style={{ transformBox: "fill-box", transformOrigin: "50% 50%", transform: `scale(${punch})` }}>
            {/* The N, skewed around its baseline so candles start upright */}
            <g transform={`translate(0 65.33) skewX(${skew}) translate(0 -65.33)`}>
              <g opacity={glow * 0.8} filter="url(#glow)">
                <path d={P.leftBody + P.leftWick + P.rightBody + P.rightWick + P.diagonal} fill={WHITE} />
              </g>
              {candle(P.leftWick, cL, wickL, "50% 100%", -spread)}
              {candle(P.leftBody, cL, gL, "50% 0%", -spread)}
              {candle(P.rightBody, cR, gR, "50% 100%", spread)}
              {candle(P.rightWick, cR, wickR, "50% 0%", spread)}
              <path d={P.diagonal} fill={cD} clipPath="url(#sweep)" />
            </g>
          </g>

          {/* i, dot, n, e */}
          <g clipPath="url(#behindN)">
            {INE.map((l, i) => {
              const k = ine(i);
              return (
                <path key={i} d={l.d} fill={WHITE} opacity={k}
                  transform={`translate(${l.x - interpolate(k, [0, 1], [40, 0])} ${l.y})`} />
              );
            })}
          </g>
        </g>
      </svg>
    </AbsoluteFill>
  );
};
