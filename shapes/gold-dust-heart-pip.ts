// Shapes for ui.gold-dust-heart-pip: a heart-shaped HUD pip, its rising gold fill and a soft heart aura behind it.
import { defineShape } from '../core/define.ts';

// Heart signed distance in uv units: a diamond joined to two round lobes, upright, centred on the origin.
const HEART = `float heartD(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y + 0.0732);
  vec2 r = vec2((q.x + q.y) * 0.70710678, (q.y - q.x) * 0.70710678);
  float a = 0.50;
  float dSq = max(abs(r.x) - a, abs(r.y) - a);
  float dCir = length(vec2(r.x - a, r.y)) - a;
  return min(dSq, dCir);
}`;

/** The heart pip itself: a bright bevelled frame around a recessed well. */
export const heartPipFrame = defineShape({
  name: 'gold-dust-heart-frame',
  about: 'A heart-shaped HUD pip: a bevelled bright frame around a recessed well.',
  params: { rim: 0.15 },
  glsl: `${HEART}
vec4 shape(vec2 uv) {
  float d = heartD(uv);
  float rim = clamp(p_rim, 0.04, 0.30);
  float outer = fill(d);
  float bandD = max(d, -rim - d);
  float band = fillw(bandD, max(rim * 0.6, 0.06));
  float innerD = d + rim;
  float depth = smoothstep(-0.85, 0.55, uv.y);
  float recess = smoothstep(-0.22, 0.0, innerD);
  vec3 well = mix(c0 * 0.68, c0 * 0.98, depth) * mix(1.0, 0.58, recess);
  float lit = smoothstep(-0.8, 0.75, uv.y);
  vec3 frame = mix(c1, c2, 0.14 + 0.66 * lit);
  float chip = fillw(length(uv - vec2(-0.42, 0.52)) - 0.065, 0.09);
  frame = mix(frame, c2, chip * 0.8);
  vec3 col = mix(well, frame, band);
  return vec4(inked(col, d), outer);
}`,
});

/** The molten gold rising inside the heart well, clipped to the well and capped by a moving wavy surface. */
export const heartFill = defineShape({
  name: 'gold-dust-heart-fill',
  about: 'Golden liquid rising inside a heart well with a bright wavy surface, deep shade below and twinkling flecks.',
  params: { level: 0.5, rim: 0.15, wave: 0.05, pulse: 0, phase: 0, tempo: 1 },
  glsl: `${HEART}
vec4 shape(vec2 uv) {
  float d = heartD(uv) + clamp(p_rim, 0.04, 0.30);
  float lv = clamp(p_level, 0.0, 1.0);
  float y0 = mix(-0.88, 0.90, lv);
  float amp = clamp(p_wave, 0.0, 0.12);
  float ripple = sin(uv.x * 9.5 - T * 4.4 * p_tempo + p_phase) * 0.62
    + sin(uv.x * 16.0 + T * 2.7 * p_tempo + 1.7 + p_phase * 1.7) * 0.38;
  float damp = (0.25 + 0.75 * smoothstep(0.0, 0.22, lv)) * (1.0 - 0.9 * smoothstep(0.80, 1.0, lv));
  float surf = y0 + amp * ripple * damp;
  float top = uv.y - surf;
  float dFill = max(d, top);
  float cov = fillw(dFill, 0.9);
  float deep = clamp((surf - uv.y) / 0.85, 0.0, 1.0);
  deep = deep * deep * (3.0 - 2.0 * deep);
  float line = smoothstep(-0.085, 0.0, top);
  float sheen = smoothstep(-0.30, 0.0, top);
  vec3 col = mix(c0, c1, deep * 0.34);
  col = mix(col, c2, sheen * 0.14);
  col = mix(col, c2, line * 0.7);
  vec2 g = uv * 4.5 + vec2(1.3, 2.7);
  vec2 cell = floor(g);
  float rnd = hash21(cell);
  vec2 f = fract(g) - 0.5;
  float tw = 0.55 + 0.45 * sin(T * (1.8 + 4.6 * rnd) * p_tempo + rnd * 41.0);
  float fleck = (1.0 - smoothstep(0.05, 0.24, length(f))) * step(0.56, rnd) * tw;
  fleck *= 1.0 - smoothstep(-0.18, -0.02, top);
  col = mix(col, c2, clamp(fleck * 0.75, 0.0, 0.75));
  col = mix(col, c2, clamp(p_pulse, 0.0, 1.0) * 0.3 * (0.2 + 0.8 * line));
  return vec4(col, cov);
}`,
});

/** A larger heart silhouette glowing behind the pip: gold near the heart, accent colour toward its edge. */
export const heartAura = defineShape({
  name: 'gold-dust-heart-aura',
  about: 'A rounded heart halo behind a pip, shading from the inner gold to the accent colour at its edge.',
  params: { pad: 0.09, power: 1.25 },
  glsl: `${HEART}
vec4 shape(vec2 uv) {
  float pad = max(p_pad, 0.01);
  float d = heartD(uv) - pad;
  float cov = fill(d);
  float t = clamp(-d / pad, 0.0, 1.0);
  t = pow(t, clamp(p_power, 0.2, 4.0));
  vec3 col = mix(c1, c0, t);
  return vec4(col, cov);
}`,
});
