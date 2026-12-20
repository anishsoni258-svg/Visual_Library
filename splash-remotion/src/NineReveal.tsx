import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

/*
 * Nine logo reveal, modelled on the reference:
 * 1. The N forms alone in the centre of the frame, with construction guides and a camera
 *    push-in. Strokes "ink spread" outward from their cores (erode filter shrinking to zero
 *    + goo threshold), thick strokes first, thin wicks last.
 * 2. The N glides left to its place in the wordmark while "i", "n", "e" emerge from behind it,
 *    each gliding left into position. The camera pulls back at the same time.
 * 3. Lands on the Login framing.
 */

const BG = "#06080A";
const WHITE = "#F2F5F7";
const C = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const EXPO_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const QUINT_IN_OUT = Easing.bezier(0.83, 0, 0.17, 1);
const lerp = (t: number, a: number, b: number, from: number, to: number, easing = EXPO_OUT) =>
  interpolate(t, [a, b], [from, to], { ...C, easing });

// Placement matches the Login screen (360x800 space)
const LOGO_X = 87, LOGO_Y = 271, LOGO_W = 186, LOGO_H = 66.35;
const FOCUS_X = LOGO_X + LOGO_W / 2, FOCUS_Y = LOGO_Y + LOGO_H / 2;
const BASE = 65.33;

// Wordmark pieces (exact Figma geometry). start = seconds; order follows stroke weight like the reference.
type Piece = { d: string; x?: number; y?: number; start: number; ine?: boolean };
const PIECES: Piece[] = [
  // The N (two candlesticks + the diagonal)
  { start: 0.14, d: "M6.49 28.25 L11.44 28.25 L16.46 0 L18.52 0 L13.52 28.25 L18.62 28.25 L12.17 65.33 L0 65.33 Z" },
  { start: 0.22, d: "M62.69 0 L74.86 0 L68.12 37.12 L63.13 37.12 L58.36 65.33 L56.35 65.33 L61.06 37.12 L56 37.12 Z" },
  { start: 0.32, d: "M17.45 6.05 L18.52 0 L27.75 0 L57.24 60 L56.35 65.33 L46.71 65.33 Z" },
  // "ine": unrolls from behind the N as the word travels left (start unused; timing comes from the unroll)
  { start: 0.98, ine: true, x: 70.72, y: 18.95, d: "M0 46.48 L12.26 46.48 L20.46 0 L8.2 0 Z" },
  { start: 1.05, ine: true, x: 90.08, y: 17.91, d: "M32.43 0 C27.15 0 22.34 2.17 18.67 6.69 L19.61 1.04 L8.11 1.04 L0 47.51 L12.26 47.51 L16.78 22.25 C18.2 14.52 22.34 10.56 27.43 10.56 C31.87 10.56 33.75 12.82 33.75 16.59 C33.75 17.91 33.56 19.33 33.28 20.93 L28.47 47.52 L40.82 47.52 L45.73 19.89 C46.1 17.72 46.38 15.65 46.38 13.58 C46.38 5.85 42.14 0 32.43 0 Z" },
  { start: 1.12, ine: true, x: 140.19, y: 17.69, d: "M44.73 26.97 C45.39 24.14 45.77 21.31 45.77 19.05 C45.77 8.11 39.07 0 26.42 0 C10.47 0 0 12.64 0 27.91 C0 40.74 8.4 48.66 20.67 48.66 C31.89 48.66 39.92 43.09 43.88 32.63 L31.42 32.63 C29.16 37.44 25.57 38.66 21.61 38.66 C15.76 38.66 12.64 34.89 12.46 28.01 L12.46 26.97 Z M25.48 9.43 C29.91 9.43 33.12 12.16 33.12 17.07 C33.12 17.73 33.03 18.58 32.93 19.24 L13.78 19.24 C15.66 13.58 19.63 9.43 25.48 9.43 Z" },
  { start: 1.2, ine: true, x: 80.24, y: 0, d: "M14.14 0 L2.07 0 L0 11.41 L12.16 11.41 Z" },
];
const N_RIGHT = 74.86; // top-right corner of the N
const TAN = Math.tan((9.9 * Math.PI) / 180); // italic slant
const N_START_DX = LOGO_W / 2 - N_RIGHT / 2; // offset that centres the N on its own
// The N's travel from centre to its place in the wordmark
const nShift = (t: number) => lerp(t, 0.85, 1.5, N_START_DX, 0, QUINT_IN_OUT);
// How far "ine" has unrolled from behind the N (wordmark units past the N's edge)
const UNROLL = 120;
const unroll = (t: number) => lerp(t, 0.9, 1.55, 0, UNROLL, Easing.bezier(0.45, 0, 0.2, 1));
// When the unroll edge passes a letter's left side, that letter sharpens in
const letterIn = (t: number, leftEdge: number) => {
  // invert unroll(): find when the edge reaches this letter (sampled, cheap enough at 60fps)
  let tHit = 1.55;
  for (let tt = 0.9; tt <= 1.55; tt += 0.01) { if (unroll(tt) >= leftEdge - N_RIGHT + 4) { tHit = tt; break; } }
  return lerp(t, tHit - 0.05, tHit + 0.3, 0, 1);
};
const MAX_ERODE = 6.6; // just over half the thickest stroke: everything starts hidden
const GROW = 0.45;      // seconds for a stroke to spread to full weight

// Camera: push-in on the lone N, slow drift, then pull back to the Login framing as the word opens up
const camScale = (t: number) => {
  if (t < 0.55) return lerp(t, 0, 0.55, 0.9, 2.0);
  if (t < 0.85) return lerp(t, 0.55, 0.85, 2.0, 2.08, Easing.linear);
  return lerp(t, 0.85, 1.55, 2.08, 1, QUINT_IN_OUT);
};

export const NineReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const s = camScale(t);
  const velocity = Math.abs(camScale(t) - camScale(t - 1 / fps)) * fps;
  const defocus = lerp(t, 0, 0.35, 2.6, 0);
  // defocus only at the very start; motion blur only on the pull-back
  const camBlur = Math.max(defocus, t > 0.85 ? Math.min(0.55, velocity * 0.2) : 0);

  // Construction guides
  const guideSpread = lerp(t, 0, 0.45, 0.15, 1);
  const guideAlpha = interpolate(t, [0, 0.12, 0.5, 0.85, 1.15], [0, 0.6, 0.32, 0.32, 0], C);
  const dx = nShift(t);
  const u = unroll(t);

  const glow = interpolate(t, [1.4, 1.52, 1.9], [0, 0.4, 0], C);

  const progress = (p: Piece) => lerp(t, p.start, p.start + GROW, 0, 1);


  return (
    <AbsoluteFill style={{ backgroundColor: BG }}>
      <svg width="100%" height="100%" viewBox="0 0 360 800">
        <defs>
          <filter id="cam" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation={camBlur} />
          </filter>
          <filter id="guideGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={1.4} />
          </filter>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={5} />
          </filter>
          <clipPath id="behindN">
            <polygon points={`${dx + N_RIGHT + 40 * TAN},-40 ${dx + N_RIGHT + 40 * TAN + u},-40 ${dx + N_RIGHT - 110 * TAN + u},110 ${dx + N_RIGHT - 110 * TAN},110`} />
          </clipPath>
          {PIECES.map((p, i) => p.ine ? (
            <filter id={`soft${i}`} key={`s${i}`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation={2.2 * (1 - letterIn(t, (p.x ?? 0)))} />
            </filter>
          ) : null)}
          {PIECES.map((p, i) => (
            <filter id={`ink${i}`} key={i} x="-30%" y="-30%" width="160%" height="160%">
              <feMorphology operator="erode" radius={MAX_ERODE * (1 - progress(p))} result="core" />
              <feGaussianBlur in="core" stdDeviation={1.1} result="soft" />
              {/* goo threshold: turns the soft core into a crisp shape with rounded, ink-like tips */}
              <feComponentTransfer in="soft">
                <feFuncA type="linear" slope={10} intercept={-4.4} />
              </feComponentTransfer>
            </filter>
          ))}
        </defs>

        <g filter="url(#cam)">
          <g transform={`translate(${FOCUS_X} ${FOCUS_Y}) scale(${s}) translate(${-FOCUS_X} ${-FOCUS_Y})`}>
            <g transform={`translate(${LOGO_X} ${LOGO_Y})`}>
              {/* Construction guides: cap, x-height, baseline + two verticals, spreading from the centre */}
              <g opacity={guideAlpha}>
                {[0, 1].map((layer) => (
                  <g key={layer} filter={layer === 0 ? "url(#guideGlow)" : undefined} opacity={layer === 0 ? 0.9 : 1}>
                    {[0, 17.9, BASE].map((y, i) => {
                      const yy = 33 + (y - 33) * guideSpread;
                      return <line key={`h${i}`} x1={-260} x2={LOGO_W + 260} y1={yy} y2={yy} stroke={WHITE} strokeWidth={layer === 0 ? 0.9 : 0.28} />;
                    })}
                    {[N_START_DX + 1, N_START_DX + N_RIGHT - 2].map((x, i) => {
                      const xx = 93 + (x - 93) * guideSpread;
                      return <line key={`v${i}`} x1={xx} x2={xx} y1={-320} y2={380} stroke={WHITE} strokeWidth={layer === 0 ? 0.9 : 0.28} />;
                    })}
                  </g>
                ))}
              </g>

              {/* Completion glow */}
              <g opacity={glow} filter="url(#glow)">
                {PIECES.map((p, i) => <path key={i} d={p.d} transform={`translate(${p.x ?? 0} ${p.y ?? 0})`} fill={WHITE} />)}
              </g>

              {/* Ink-spread strokes; hand off to the crisp vector once each reaches full weight */}
              {PIECES.map((p, i) => ({ p, i })).sort((a, b) => Number(!!b.p.ine) - Number(!!a.p.ine)).map(({ p, i }) => {
                const k = progress(p);
                const crisp = interpolate(k, [0.9, 0.995], [0, 1], C);
                // N travels with dx; each "ine" letter glides in from the right
                const li = p.ine ? letterIn(t, p.x ?? 0) : 1;
                const ox = p.ine ? dx - 10 * (1 - li) : dx;
                const tr = `translate(${(p.x ?? 0) + ox} ${p.y ?? 0})`;
                const body = p.ine ? (
                  <g filter={`url(#soft${i})`} opacity={0.15 + 0.85 * li}>
                    <path d={p.d} transform={tr} fill={WHITE} />
                  </g>
                ) : (
                  <g>
                    <g filter={`url(#ink${i})`} opacity={crisp >= 1 ? 0 : 1}>
                      <path d={p.d} transform={tr} fill={WHITE} />
                    </g>
                    <path d={p.d} transform={tr} fill={WHITE} opacity={crisp} />
                  </g>
                );
                return p.ine ? <g key={i} clipPath="url(#behindN)">{body}</g> : <g key={i}>{body}</g>;
              })}
            </g>
          </g>
        </g>
      </svg>
    </AbsoluteFill>
  );
};
