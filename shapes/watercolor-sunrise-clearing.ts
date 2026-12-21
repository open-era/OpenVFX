// Screen shapes for the watercolor sunrise that clears from the edges (ambient.watercolor-sunrise-clearing):
// a whole-view paper wash that blooms outward from a low sun and then lifts inward from the screen edges, leaving
// wet pigment rims behind; the sun disc and the light rays it throws.
// uv is -1..1 across the screen, y up. Use them with fx.post.
import { defineShape } from '../core/define.ts';

/**
 * Shared clearing/blooming front. The wash stays where the square radius (max of |uv.x|, |uv.y|) is inside a ragged
 * front that shrinks from beyond the screen edges to the centre as `clear` goes 0 to 1. The front is a slow ring
 * wobble on the unit direction plus a finer fbm tear, both fixed for the play by PLAY so the sun and the rays clip
 * against exactly the same edge. `solid` (1 in flat themes) tightens the feather.
 */
const FRONT = `
float wcReach(float c) { return max(0.0, 1.0 - c) * 1.55; }
float wcR(vec2 uv) { return max(abs(uv.x), abs(uv.y)); }
float wcWob(vec2 uv) {
  vec2 d = uv / max(length(uv), 1e-4);
  return (vnoise(d * 2.3 + vec2(PLAY * 37.0, 0.0)) - 0.5) * 2.0;
}
float wcFine(vec2 uv) {
  return (fbm(uv * 2.7 + vec2(PLAY * 22.0, 0.0)) - 0.5) * 2.0;
}
float wcEdge(vec2 uv, float c, float rag) {
  return wcReach(c) * (1.0 + wcWob(uv) * 0.26 * rag) + wcFine(uv) * 0.045 * rag;
}
float wcFeather(float c, float rag, float solid) {
  float reach = wcReach(c);
  return mix(0.09 + 0.05 * rag, 0.018, solid) * (0.4 + 0.6 * min(1.0, reach * 1.4));
}
float wcKeep(vec2 uv, float c, float rag, float solid) {
  float reach = wcReach(c);
  float edge = wcEdge(uv, c, rag);
  float f = wcFeather(c, rag, solid);
  return (1.0 - smoothstep(edge - f, edge, wcR(uv))) * smoothstep(0.0, 0.03, reach);
}
// A band of wet pigment just inside a soft edge, 0 elsewhere.
float wcRim(float r, float edge, float f, float w) {
  return (1.0 - smoothstep(edge - f, edge, r)) * smoothstep(edge - w, edge, r);
}
`;

/**
 * The sky wash: warm accent at the horizon, rose primary through the middle, a deep secondary zenith, puddled and
 * streaked with drifting fbm blots, granulated paper tooth and a pigment rim on the moving front.
 * `open` blooms it out from the sun; `clear` lifts it from the edges inward.
 */
export const watercolorWash = defineShape({
  name: 'watercolor-sunrise-wash',
  about: 'A whole-screen watercolor dawn wash with ragged wet edges, tan paint pools and paper grain that blooms in and clears from the edges inward.',
  params: {
    sunX: 0, sunY: -0.2, open: 1, clear: 0, bands: 4, grain: 0.6, wet: 0.8, rag: 0.6, drift: 0.4, wash: 0.94, solid: 0,
  },
  glsl: `${FRONT}
vec4 shape(vec2 uv) {
  float ph = PLAY * 37.0;
  float y = uv.y;
  float rOpen = length(uv * vec2(ASPECT, 1.0)) / length(vec2(ASPECT, 1.0));

  // Blooming outward from the sun: an irregular circular wash edge.
  float oReach = p_open * 1.6;
  float oEdge = oReach * (1.0 + wcWob(uv) * 0.22 * p_rag) + wcFine(uv) * 0.05 * p_rag;
  float oFeather = mix(0.085 + 0.05 * p_rag, 0.018, p_solid) * (0.45 + 0.55 * min(1.0, oReach * 1.2));
  float openMask = (1.0 - smoothstep(oEdge - oFeather, oEdge, rOpen)) * smoothstep(0.0, 0.03, oReach);

  // Clearing inward from the edges, the same ragged front the sun and rays clip against.
  float keep = wcKeep(uv, p_clear, p_rag, p_solid);
  float paint = openMask * keep;

  // Wet pigment rims: along the bloom edge and along the lifting clear edge.
  float wetW = 0.06 + 0.045 * p_rag;
  float rimOpen = wcRim(rOpen, oEdge, oFeather, wetW) * openMask;
  float cEdge = wcEdge(uv, p_clear, p_rag);
  float cFeather = wcFeather(p_clear, p_rag, p_solid);
  float rimClear = wcRim(wcR(uv), cEdge, cFeather, wetW) * smoothstep(0.0, 0.03, wcReach(p_clear));
  float wet = clamp(rimOpen * p_wet * 0.6 + rimClear * p_wet, 0.0, 0.9);

  // The painted sky: warm low, rose mid, deep cool zenith, broken by drifted horizontal strata.
  float sunD = length(vec2((uv.x - p_sunX) * ASPECT, y - p_sunY));
  float driftT = p_drift * T;
  float strata = vnoise(vec2(uv.x * 1.05 + ph + driftT * 0.22, y * (1.6 + p_bands * 1.1) - driftT * 0.12));
  strata += (vnoise(vec2(uv.x * 2.3 + ph * 0.7, y * 3.4 - driftT * 0.08)) - 0.5) * 0.35;
  float blotch = fbm(vec2(uv.x * 1.9 + ph * 0.4 + driftT * 0.08, y * 2.6 + ph * 0.9));
  float flatK = 1.0 - 0.3 * p_solid;
  vec3 col = mix(c2, c0, smoothstep(0.02, 0.42, y + (blotch - 0.5) * 0.16));
  col = mix(col, c1, smoothstep(0.16, 0.92, y + (strata - 0.5) * 0.26));
  col = mix(col, c0, smoothstep(0.52, 0.86, strata) * (1.0 - smoothstep(-0.12, 0.42, y)) * 0.42 * flatK);
  col = mix(col, c1, smoothstep(0.55, 0.9, strata) * smoothstep(-0.05, 0.6, y) * 0.36 * flatK);
  col = mix(col, c2, smoothstep(0.62, 0.92, 1.0 - strata) * (1.0 - smoothstep(0.05, 0.65, y)) * 0.34 * flatK);
  // The sun warms and brightens the wash around it.
  col = mix(col, c2, halo(sunD, 1.05) * 0.55);
  col = mix(col, c0, halo(sunD, 0.62) * 0.36);
  // Paint pools: blotches settle slightly darker or lighter across the wash.
  col *= 0.84 + 0.32 * blotch;
  // Paper tooth: fine granulation and a coarser tooth, quieter in the flat themes.
  float tooth = vnoise(uv * vec2(46.0, 40.0) + vec2(ph, ph * 0.7));
  float toothCoarse = fbm(uv * vec2(13.0, 11.0) + vec2(ph * 0.3, ph));
  float grain = (tooth - 0.5) * 0.55 + (toothCoarse - 0.5) * 0.45;
  float gAmt = p_grain * (1.0 - 0.55 * p_solid);
  col *= 1.0 + grain * 0.26 * gAmt;
  // Pigment gathers dark and saturated along the wet fronts.
  col = mix(col, col * 0.48, wet);
  float a = paint * p_wash * (1.0 - 0.16 * max(0.0, -grain) * gAmt);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * The sun: an irregular watercolor disc clipped at the horizon, a hot heart, a warm inner halo and a wide corona.
 * `open` fades the whole body in; the clearing front lifts it away with the wash.
 */
export const watercolorSun = defineShape({
  name: 'watercolor-sunrise-sun',
  about: 'A soft-edged watercolor sun disc at the horizon with a hot core and two warm halos, lifted away by the wash clearing front.',
  params: { sunX: 0, sunY: -0.2, horizon: -0.29, radius: 0.125, open: 1, clear: 0, rag: 0.6, solid: 0 },
  glsl: `${FRONT}
vec4 shape(vec2 uv) {
  float keep = wcKeep(uv, p_clear, p_rag, p_solid);
  vec2 s = vec2((uv.x - p_sunX) * ASPECT, uv.y - p_sunY);
  float d = length(s);
  float bleed = (vnoise(vec2(atan(s.x, s.y) * 1.5, PLAY * 19.0 + d * 4.0)) - 0.5) * 2.0;
  float rad = p_radius * (1.0 + bleed * 0.09 * p_rag);
  float hz = p_horizon;
  float above = smoothstep(hz - 0.03, hz + 0.03, uv.y);
  // Watercolor disc: a firm body with a slightly torn soft edge, never a crisp vector circle.
  float disc = 1.0 - smoothstep(rad - 0.022, rad + 0.032, d);
  float h1 = halo(max(d - rad, 0.0), rad * 2.7);
  float h2 = halo(max(d - rad, 0.0), rad * 5.8);
  float heart = halo(d, rad * 0.78);
  vec3 col = mix(c2, c1, h1);
  col = mix(col, c0, clamp(h1 * 0.55 + h2 * 0.25, 0.0, 0.85));
  col = mix(col, c0, clamp(max(disc, heart * 0.6), 0.0, 1.0));
  float body = disc * 0.98;
  float glowA = max(h1 * 0.52, h2 * 0.36);
  float a = max(body, glowA) * above * keep * p_open;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Soft watercolor shafts fanning up from the sun, clipped by the wash's clearing front.
 */
export const watercolorRays = defineShape({
  name: 'watercolor-sunrise-rays',
  about: 'Soft uneven wash shafts fanning upward from the sun, clipped by the clearing front.',
  params: { sunX: 0, sunY: -0.2, radius: 0.125, count: 7, reach: 1.25, spread: 1.0, phase: 0, open: 1, clear: 0, rag: 0.6, solid: 0, shimmer: 1 },
  glsl: `${FRONT}
vec4 shape(vec2 uv) {
  float keep = wcKeep(uv, p_clear, p_rag, p_solid);
  vec2 v = vec2((uv.x - p_sunX) * ASPECT, uv.y - p_sunY);
  float len = length(v);
  float ang = atan(v.x, max(v.y, 1e-4));
  float upward = smoothstep(-0.05, 0.12, v.y / max(len, 1e-4));
  float fan = 1.0 - smoothstep(p_spread * 0.72, p_spread, abs(ang));
  float lane = ang * (p_count / (2.0 * max(p_spread, 0.1))) + 0.5 * p_count + p_phase;
  float idx = floor(lane);
  float rnd = hash21(vec2(idx + 2.3, 8.7));
  float centre = 0.2 + 0.6 * hash21(vec2(idx + 6.1, 19.3));
  float shaft = 1.0 - smoothstep(0.04, 0.36 + 0.24 * rnd, abs(fract(lane) - centre));
  // Torn paper tooth along each shaft breaks it into soft wash streaks instead of a clean vector ray.
  float tear = vnoise(uv * vec2(4.2, 5.4) + vec2(idx * 1.7 + PLAY * 9.0, T * 0.06));
  shaft *= 0.45 + 0.55 * smoothstep(0.22, 0.78, tear);
  float startR = p_radius * 0.8;
  float radial = smoothstep(startR, startR + 0.2 + 0.42 * p_radius, len) * (1.0 - smoothstep(startR, startR + p_reach, len));
  float streak = 0.7 + 0.3 * vnoise(vec2(idx * 3.1 + 1.7 + PLAY * 11.0, len * 2.4 - T * 0.35 * p_shimmer + p_phase * 0.5));
  float a = shaft * fan * upward * radial * streak * (0.2 + 0.42 * rnd) * p_open * keep;
  vec3 col = mix(c0, c1, (1.0 - smoothstep(0.0, p_reach * 0.9, len)) * 0.4);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
