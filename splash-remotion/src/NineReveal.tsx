import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";

// Style reference: construction-guide logo reveal. Guides flash in, then each stroke
// appears as a thin sliver that extends along its axis and thickens into the letterform.
const BG = "#06080A";
const WHITE = "#F2F5F7";
const EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const C = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const tw = (f: number, a: number, b: number, easing = EXPO) => interpolate(f, [a, b], [0, 1], { ...C, easing });

const TAN = Math.tan((9.9 * Math.PI) / 180); // italic angle of the wordmark
const BASE = 65.33; // baseline
const LOGO_X = 87, LOGO_Y = 271; // same placement as the Login screen (360x800 space)

type Piece = { d: string; x?: number; y?: number; start: number; mode?: "stroke" | "sweep" | "pop" };
const PIECES: Piece[] = [
  { d: "M6.49 28.25 L11.44 28.25 L16.46 0 L18.52 0 L13.52 28.25 L18.62 28.25 L12.17 65.33 L0 65.33 Z", start: 6 },
  { d: "M17.45 6.05 L18.52 0 L27.75 0 L57.24 60 L56.35 65.33 L46.71 65.33 Z", start: 10, mode: "sweep" },
  { d: "M62.69 0 L74.86 0 L68.12 37.12 L63.13 37.12 L58.36 65.33 L56.35 65.33 L61.06 37.12 L56 37.12 Z", start: 13 },
  { x: 70.72, y: 18.95, d: "M0 46.48 L12.26 46.48 L20.46 0 L8.2 0 Z", start: 17 },
  { x: 80.24, y: 0, d: "M14.14 0 L2.07 0 L0 11.41 L12.16 11.41 Z", start: 24, mode: "pop" },
  { x: 90.08, y: 17.91, d: "M32.43 0 C27.15 0 22.34 2.17 18.67 6.69 L19.61 1.04 L8.11 1.04 L0 47.51 L12.26 47.51 L16.78 22.25 C18.2 14.52 22.34 10.56 27.43 10.56 C31.87 10.56 33.75 12.82 33.75 16.59 C33.75 17.91 33.56 19.33 33.28 20.93 L28.47 47.52 L40.82 47.52 L45.73 19.89 C46.1 17.72 46.38 15.65 46.38 13.58 C46.38 5.85 42.14 0 32.43 0 Z", start: 19 },
  { x: 140.19, y: 17.69, d: "M44.73 26.97 C45.39 24.14 45.77 21.31 45.77 19.05 C45.77 8.11 39.07 0 26.42 0 C10.47 0 0 12.64 0 27.91 C0 40.74 8.4 48.66 20.67 48.66 C31.89 48.66 39.92 43.09 43.88 32.63 L31.42 32.63 C29.16 37.44 25.57 38.66 21.61 38.66 C15.76 38.66 12.64 34.89 12.46 28.01 L12.46 26.97 Z M25.48 9.43 C29.91 9.43 33.12 12.16 33.12 17.07 C33.12 17.73 33.03 18.58 32.93 19.24 L13.78 19.24 C15.66 13.58 19.63 9.43 25.48 9.43 Z", start: 22 },
];

// Bounding box of a piece in "upright" space (italic slant removed), in wordmark coordinates
const uprightBox = (p: Piece) => {
  const n = p.d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i + 1 < n.length; i += 2) {
    const x = n[i] + (p.x ?? 0), y = n[i + 1] + (p.y ?? 0);
    const xu = x - (BASE - y) * TAN;
    x0 = Math.min(x0, xu); x1 = Math.max(x1, xu); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { x0, x1, y0, y1 };
};

// Construction guides, in wordmark coordinates
const H_GUIDES = [0, 17.9, BASE];
const V_GUIDES = [0, 18.6, 56, 74.9, 186];

export const NineReveal: React.FC = () => {
  const f = useCurrentFrame(); // 30fps, 60 frames
  const guideIn = (i: number) => tw(f, i * 1.5, 10 + i * 1.5);
  const guideAlpha = interpolate(f, [0, 6, 14, 36, 48], [0, 0.55, 0.18, 0.18, 0], C);
  const settleGlow = interpolate(f, [30, 34, 50], [0, 0.45, 0], C);

  return (
    <AbsoluteFill style={{ backgroundColor: BG }}>
      <svg width="100%" height="100%" viewBox="0 0 360 800">
        <defs>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={1.6} /></filter>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={4} /></filter>
          {PIECES.map((p, i) => {
            const b = uprightBox(p);
            const len = tw(f, p.start, p.start + 9);           // extend along the stroke
            const thick = tw(f, p.start + 4, p.start + 12);    // then thicken
            const w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2;
            if (p.mode === "sweep") {
              const s = tw(f, p.start, p.start + 11);
              return <clipPath id={`c${i}`} key={i}><polygon points={`-10,-10 ${-10 + s * 160},-10 -10,${-10 + s * 160}`} /></clipPath>;
            }
            const ww = interpolate(thick, [0, 1], [1.2, w + 2]);
            const hh = h * len + 1;
            // rect drawn upright, then slanted to match the italic, growing from the baseline
            return (
              <clipPath id={`c${i}`} key={i}>
                <rect x={cx - ww / 2} y={b.y1 - hh + 0.5} width={ww} height={hh}
                  transform={`translate(0 ${BASE}) skewX(${-9.9}) translate(0 ${-BASE})`} />
              </clipPath>
            );
          })}
        </defs>

        <g transform={`translate(${LOGO_X} ${LOGO_Y})`}>
          {/* Guides: glow bright on entry, then settle and fade */}
          <g opacity={guideAlpha}>
            <g filter="url(#soft)">
              {H_GUIDES.map((y, i) => <line key={`h${i}`} x1={93 - 150 * guideIn(i)} x2={93 + 150 * guideIn(i)} y1={y} y2={y} stroke={WHITE} strokeWidth={0.8} />)}
            </g>
            {H_GUIDES.map((y, i) => <line key={`hs${i}`} x1={93 - 150 * guideIn(i)} x2={93 + 150 * guideIn(i)} y1={y} y2={y} stroke={WHITE} strokeWidth={0.3} />)}
            {V_GUIDES.map((x, i) => {
              const g = guideIn(i + 1);
              return <line key={`v${i}`} x1={x + (BASE + 30) * TAN} x2={x - 30 * TAN} y1={BASE + 30 - (BASE + 60) * g} y2={BASE + 30} stroke={WHITE} strokeWidth={0.3}
                transform="" />;
            })}
          </g>

          <g opacity={settleGlow} filter="url(#glow)">
            {PIECES.map((p, i) => <path key={i} d={p.d} transform={`translate(${p.x ?? 0} ${p.y ?? 0})`} fill={WHITE} />)}
          </g>

          {PIECES.map((p, i) => {
            if (p.mode === "pop") {
              const k = tw(f, p.start, p.start + 8, Easing.bezier(0.34, 1.4, 0.64, 1));
              return <path key={i} d={p.d} fill={WHITE} opacity={Math.min(1, k * 2)}
                style={{ transformBox: "fill-box", transformOrigin: "50% 50%", transform: `translate(${p.x}px, ${p.y}px) scale(${k})` }} />;
            }
            return (
              <g key={i} clipPath={`url(#c${i})`}>
                <path d={p.d} transform={`translate(${p.x ?? 0} ${p.y ?? 0})`} fill={WHITE} />
              </g>
            );
          })}
        </g>
      </svg>
    </AbsoluteFill>
  );
};
