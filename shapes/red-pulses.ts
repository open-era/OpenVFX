// Shapes for faint red pulses above thunderclouds: a rolling thundercloud deck along the bottom of the view, a soft
// crimson pulse glow that swells above the cloud tops, and a wide faint crimson airglow behind it (soft themes only).
// All WGSL-portable, with colours taken only from the layer's roles (c0, c1, c2) and periodic motion driven by U so
// loops close seamlessly.
import { defineShape } from '../core/define.ts';

/**
 * A rolling thundercloud deck with puffy cumulus domes drifting sideways over a sagging rounded bank. c0 is the deep
 * cloud body, c1 the lifted mid bellies, c2 the crest rim that catches the light of the pulses above. Loops over U
 * when drift is a whole number and erodes cleanly to nothing via open.
 */
export const thunderTops = defineShape({
  name: 'thunder-tops',
  about: 'A dark rolling thundercloud deck with billowing tops and a lit crest rim: c0 body, c1 bellies, c2 rim.',
  params: { billow: 0.85, drift: 1, phase: 0, lit: 0.6, open: 1, band: 0.96 },
  thin: '',
  glsl: `float sminC(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float cut = 1.0 - clamp(p_open, 0.0, 1.0);
  float uAng = 6.2831853 * p_drift * U;
  float ph = 6.2831853 * p_phase;
  float bil = clamp(p_billow, 0.0, 1.5);
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float span = ASPECT * 0.86 * p_band;

  // Rounded bank body with a gently sagging underside.
  vec2 bp = q - vec2(0.0, -0.40);
  bp.y += 0.06 * sin(q.x * 2.6 + ph) + 0.035 * sin(q.x * 5.3 - ph * 1.7);
  vec2 bd = abs(bp) - vec2(max(span * 0.94 - 0.16, 0.1), 0.32);
  float dCloud = length(max(bd, 0.0)) + min(max(bd.x, bd.y), 0.0) - 0.18;
  float crest = 0.0;

  // Seven rolling cumulus domes across the top, shrinking smoothly as they enter and leave the edges.
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float slot = fract((fi + 0.5) / 7.0 + p_drift * U + p_phase * 0.61);
    float edgeIn = smoothstep(0.0, 0.17, slot) * (1.0 - smoothstep(0.83, 1.0, slot));
    float cx = (slot - 0.5) * 2.0 * span * 0.93;
    float hVar = 0.5 + 0.5 * sin(fi * 2.17 + ph * 1.7 + 1.3);
    float rx = (0.34 + 0.15 * hVar) * p_band * (0.30 + 0.70 * edgeIn);
    float ry = (0.30 + 0.34 * bil * (0.62 + 0.38 * hVar)) * (0.30 + 0.70 * edgeIn);
    float cy = -0.10 + 0.26 * bil * hVar + 0.05 * sin(uAng + fi * 1.9);
    vec2 dq = (q - vec2(cx, cy)) / vec2(max(rx, 0.06), max(ry, 0.06));
    float dDome = (length(dq) - 1.0) * min(rx, ry);
    dCloud = sminC(dCloud, dDome, 0.16);
    crest = max(crest, (1.0 - smoothstep(-0.10, 0.32, dDome)));
  }

  // Periodic convective folds for interior depth and torn erosion on close.
  float churn = 0.5 + 0.24 * sin(q.x * 5.0 + uv.y * 4.5 - uAng + ph)
    + 0.16 * cos(q.x * 9.0 - uv.y * 6.0 + 2.0 * uAng)
    + 0.10 * sin(q.x * 13.0 + uv.y * 8.5 - ph * 2.0);
  dCloud += cut * (0.86 + 0.14 * (1.0 - churn));

  // Deep shaded body toward the underside, lifted mid bellies toward the crests.
  float vFrac = clamp((uv.y + 0.95) / 1.55, 0.0, 1.0);
  float shade = mix(0.38, 0.82, smoothstep(0.06, 0.86, vFrac)) * (0.80 + 0.34 * churn);
  vec3 col = c0 * clamp(shade, 0.24, 1.04);
  float midMask = smoothstep(0.30, 0.84, vFrac) * (0.40 + 0.60 * churn) * (0.55 + 0.45 * crest);
  col = mix(col, c1, clamp(midMask * 0.46, 0.0, 0.66));

  // Crest rim lit by the pulses above the deck.
  float topMask = smoothstep(-0.10, 0.34, uv.y + 0.10 * sin(q.x * 3.0 + ph));
  float rimMask = smoothstep(-0.24, 0.0, dCloud) * topMask;
  col = mix(col, c2, clamp(rimMask * (0.16 + 0.66 * clamp(p_lit, 0.0, 1.4)) * (0.60 + 0.40 * crest + 0.15 * churn), 0.0, 0.66));

  float cov = fill(dCloud);
  float borderGuard = (1.0 - smoothstep(0.84, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.96, abs(uv.y)));
  float softA = clamp(max(cov, EDGE * 0.34 * halo(max(dCloud, 0.0), 0.12) * (1.0 - smoothstep(0.98, 1.0, cut))), 0.0, 1.0)
    * (1.0 - smoothstep(0.90, 0.99, cut)) * borderGuard;
  float flatA = cov * (1.0 - step(0.985, cut));
  float a = mix(flatA, softA, step(0.2, EDGE));
  return vec4(inked(col, dCloud), a);
}`,
});

/**
 * A faint crimson pulse above a cloud top: a soft vertically oval glow with a slight irregular billow, a pale warm
 * heart and a few faint vertical streamers rising out of it. c0 is the red body, c1 the deeper outer glow, c2 the pale
 * heart and streamer tips. Flat themes draw a hard silhouette so nothing fades by half-transparent alpha.
 */
export const redPulse = defineShape({
  name: 'red-pulse',
  about: 'A soft faint crimson pulse glow with a pale heart and faint upward streamers: c0 body, c1 outer glow, c2 heart.',
  params: { falloff: 2.1, wisps: 0.65, phase: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float ph = 6.2831853 * p_phase;
  vec2 q = vec2(uv.x * 1.05, (uv.y + 0.08) * 1.05);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float wob = 0.075 * sin(ang * 3.0 + ph) + 0.05 * sin(ang * 5.0 - ph * 1.7) + 0.03 * sin(ang * 7.0 + ph * 2.3);
  float rEdge = 0.67 + wob * smoothstep(0.20, 0.72, r);
  float dBody = (r - rEdge) * 0.85;
  float core = clamp(1.0 - r / 0.46, 0.0, 1.0);

  // A few faint vertical streamers rising out of the top of the pulse.
  float wispSoft = 0.0;
  float wispFlat = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float wx = -0.30 + 0.20 * fi;
    float sway = 0.055 * sin(uv.y * 4.3 + ph * (1.1 + 0.45 * fi) + fi * 1.7);
    float ww = 0.028 + 0.010 * sin(fi * 2.3 + ph);
    float topR = 0.62 + 0.16 * (1.0 - abs(fi - 1.5) * 0.6);
    float ax = abs(uv.x - wx - sway);
    float yLo = smoothstep(-0.62, -0.28, uv.y);
    float yHi = 1.0 - smoothstep(topR - 0.30, topR, uv.y);
    wispSoft = max(wispSoft, smoothstep(ww, 0.0, ax) * yLo * yHi);
    float dW = max(ax - ww, max(-0.62 - uv.y, uv.y - topR));
    wispFlat = max(wispFlat, fill(dW));
  }

  // Colour: deeper crimson outer glow, red body, pale glint at the heart; streamers a touch paler than the body.
  vec3 col = mix(c1, c0, clamp(core * 0.70 + 0.46, 0.0, 1.0));
  col = mix(col, c2, clamp(core * core * 0.22, 0.0, 0.22));
  vec3 wispCol = mix(c0, c2, 0.45);

  // Soft themes: diffuse falloff with faint additive haze.
  float softFall = pow(clamp(1.0 - r / 0.92, 0.0, 1.0), max(p_falloff, 0.6));
  float softBody = clamp(softFall * 0.92 + core * 0.55, 0.0, 1.0);
  float softWisp = wispSoft * clamp(p_wisps, 0.0, 1.0) * (0.42 + 0.25 * clamp(1.0 - uv.y, 0.0, 1.0));
  float aSoft = clamp(max(softBody, softWisp), 0.0, 1.0);
  vec3 colSoft = mix(col, wispCol, clamp(softWisp * 2.2, 0.0, 1.0) * (1.0 - clamp(softBody * 1.6, 0.0, 1.0)));

  // Flat themes: hard silhouette of the body (inked) and hard streamer bars, never partial alpha.
  float flatBody = fill(dBody);
  float wOn = step(0.02, p_wisps);
  float flatA = clamp(max(flatBody, wispFlat * wOn), 0.0, 1.0);
  vec3 colFlat = mix(wispCol, inked(col, dBody), flatBody);

  float soft = step(0.2, EDGE);
  float a = mix(flatA, aSoft, soft);
  vec3 outCol = mix(colFlat, colSoft, soft);
  return vec4(outCol, a);
}`,
});

/**
 * A wide, very faint wash of crimson airglow hanging above the cloud deck, drawn only in soft themes behind the
 * pulses. c0 is the red heart of the wash, c1 the deeper crimson falloff.
 */
export const airglow = defineShape({
  name: 'red-airglow',
  about: 'A wide faint crimson airglow above a cloud deck: c0 red heart, c1 deep crimson falloff.',
  params: { power: 1, phase: 0, falloff: 1.8 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float ph = 6.2831853 * p_phase;
  float r = length(vec2(uv.x, uv.y * 1.02));
  float billow = 0.09 * sin(uv.x * 3.1 + ph) + 0.07 * sin(uv.x * 6.7 - uv.y * 1.8 + ph * 1.4)
    + 0.05 * sin(uv.x * 10.3 + uv.y * 3.5);
  float fall = clamp((1.0 - r / 0.90) - billow * 0.35, 0.0, 1.0);
  float a = pow(fall, max(p_falloff, 0.6)) * clamp(p_power, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(pow(fall, 1.5) * 1.2, 0.0, 1.0));
  return vec4(col, a);
}`,
});
