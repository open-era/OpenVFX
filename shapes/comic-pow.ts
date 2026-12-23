// Shapes for text.comic-pow: a jagged, wide-oval comic-book starburst balloon (with inner/outer burst layers,
// subtle halftone stipple, and crisp ink border) plus radial comic action lines bursting behind it.
import { defineShape } from '../core/define.ts';

export const comicBalloon = defineShape({
  name: 'comic-balloon',
  about:
    'A jagged oval comic-book starburst balloon: outer spike rim in c1, inner burst body in c0 with subtle halftone ' +
    'stipple, bright c2 heart, and crisp dark ink border.',
  params: {
    /** Overall scale inside the quad (0..0.95); animate from 0 for slam-in and shrink-out. */
    scale: 0.78,
    /** Number of jagged spikes around the balloon (7..18). */
    spikes: 12,
    /** Spike depth and sharpness (0.3..1.7). */
    jagged: 1,
    /** Horizontal-to-vertical aspect stretch inside the quad (e.g. 1.28 for word framing). */
    wide: 1.26,
    /** Per-play random phase 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_scale <= 0.02) return vec4(0.0);
  float wide = max(p_wide, 0.8);
  vec2 q = vec2(uv.x, uv.y * wide) / max(p_scale, 0.05);
  float r = length(q);
  float a = atan(q.y, q.x);
  float nS = max(6.0, floor(p_spikes + 0.5));
  float ph = fract(p_phase * 7.31) * 6.2831853;

  // Slightly uneven comic-book spike lengths & widths so it feels hand-drawn, never mechanical.
  float seg = (a + ph) / 6.2831853 * nS;
  float cell = floor(seg);
  float f = abs(fract(seg) - 0.5) * 2.0;
  float h1 = hash21(vec2(mod(cell, nS), floor(p_phase * 67.0)));
  float tip = 0.84 + 0.22 * h1;
  float depth = clamp(p_jagged, 0.2, 1.8);
  float sharp = mix(0.85, 2.05, clamp((depth - 0.3) / 1.4, 0.0, 1.0));
  float valley = mix(0.76, 0.48, clamp((depth - 0.3) / 1.4, 0.0, 1.0));

  float outerR = mix(valley, tip, pow(max(0.0, 1.0 - f), sharp));
  float innerR = mix(valley * 0.76, tip * 0.74, pow(max(0.0, 1.0 - f), sharp * 0.88));

  // Scale distance back into uv space cleanly so edges & ink lines stay crisp and never clip the quad border.
  float dOuter = (r - outerR) * p_scale / wide;
  float dInner = (r - innerR) * p_scale / wide;

  // Offset comic drop-shadow behind the balloon (down-right) to lift it off both dark and light backdrops.
  vec2 qs = vec2(uv.x - 0.035 * p_scale, (uv.y + 0.045 * p_scale) * wide) / max(p_scale, 0.05);
  float rs = length(qs);
  float as = atan(qs.y, qs.x);
  float segS = (as + ph) / 6.2831853 * nS;
  float cellS = floor(segS);
  float fS = abs(fract(segS) - 0.5) * 2.0;
  float tipS = 0.84 + 0.22 * hash21(vec2(mod(cellS, nS), floor(p_phase * 67.0)));
  float dShadow = (rs - mix(valley, tipS, pow(max(0.0, 1.0 - fS), sharp))) * p_scale / wide;

  float mainA = fill(dOuter);
  float shadA = fill(dShadow) * (1.0 - mainA) * (EDGE > 0.2 ? 0.55 : 0.92);
  float haloA = EDGE * 0.48 * halo(max(dOuter, 0.0), 0.09 * p_scale);
  float alpha = clamp(max(max(mainA, shadA), haloA), 0.0, 1.0);

  // Subtle Ben-Day comic halftone dots along the outer band (smooth/toon only; kept clean on pixel themes).
  float dots = 0.0;
  if (PIXEL <= 0.0) {
    vec2 g = fract(uv * 17.0) - 0.5;
    float dotR = 0.28 * smoothstep(0.32, 0.78, r);
    dots = smoothstep(dotR + 0.06, dotR - 0.06, length(g)) * 0.26;
  }

  // Two-tone comic burst: bold c1 outer spikes, bright c0 inner balloon with warm c0 halftone dots, hot c2 centre.
  float inCore = (1.0 - smoothstep(-0.012, 0.008, dInner));
  vec3 innerCol = mix(c0, c0 * 0.72, dots);
  innerCol = mix(innerCol, c2, 0.42 * (1.0 - smoothstep(0.08, 0.58, r)));
  vec3 fillCol = mix(c1, innerCol, inCore);
  vec3 mainCol = inked(fillCol, dOuter * 0.95);
  // Subtle comic line on the inner burst border in crisp flat themes.
  if (EDGE < 0.2 && PIXEL <= 0.0) {
    float innerEdge = (1.0 - smoothstep(0.004, 0.018, abs(dInner)));
    mainCol = mix(mainCol, INK, innerEdge * 0.32);
  }
  vec3 shadowCol = mix(INK, c1 * 0.28, 0.35);
  vec3 col = mix(shadowCol, mainCol, mainA);
  // Outside the fill, soft neon halo takes vivid c0 so light backdrops stay bright and never turn grey.
  col = mix(col, c0, smoothstep(0.0, 0.03, min(dOuter, dShadow)));
  return vec4(col, alpha);
}`,
});

export const comicLines = defineShape({
  name: 'comic-lines',
  about:
    'Radial comic-book action spikes bursting outward behind a hit balloon, tapering to sharp needles and thinning cleanly to zero.',
  params: {
    /** Inner start radius in uv units. */
    inner: 0.42,
    /** Outer tip radius in uv units. */
    outer: 0.88,
    /** Line angular thickness (0..1); take to 0 to vanish cleanly. */
    thick: 0.55,
    /** Number of radial speed lines. */
    count: 14,
    /** Per-play random phase 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_thick <= 0.01 || p_outer <= p_inner + 0.02) return vec4(0.0);
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float nL = max(6.0, floor(p_count + 0.5));
  float ph = fract(p_phase * 11.7) * 6.2831853;

  float seg = (a + ph) / 6.2831853 * nL;
  float cell = floor(seg);
  float h1 = hash21(vec2(mod(cell, nL), floor(p_phase * 89.0)));
  float h2 = hash21(vec2(mod(cell, nL) + 19.0, floor(p_phase * 43.0)));
  // Offset each spike slightly inside its cell for lively comic irregularity.
  float f = abs(fract(seg) - (0.35 + 0.3 * h2));

  float r0 = p_inner * (0.85 + 0.25 * h1);
  float r1 = p_outer * (0.78 + 0.22 * h2);
  float t = clamp((r - r0) / max(r1 - r0, 0.02), 0.0, 1.0);
  // Sharp needle taper: bold graphic wedges in toon, crisp separated rays in pixel, sleeker needles in soft neon.
  float taper = sin(t * 3.14159265) * (1.0 - 0.25 * t);
  float flatBoost = PIXEL > 0.0 ? 1.25 : (EDGE < 0.2 ? 1.7 : 1.1);
  float halfAng = 0.1 * flatBoost * p_thick * taper;
  float dAng = (f - halfAng) * max(r, 0.15) * (6.2831853 / nL);
  float dRad = max(r0 - r, r - r1);
  float d = max(dAng, dRad);

  float bodyA = fillw(d, 0.15);
  float haloA = EDGE * 0.45 * halo(max(d, 0.0), 0.045) * step(r0 - 0.05, r) * step(r, r1 + 0.05);
  float alpha = clamp(max(bodyA, haloA), 0.0, 1.0);
  // Inner root blends from c1 while the visible outer action spikes shine in c0.
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.45, t));
  return vec4(col, alpha);
}`,
});
