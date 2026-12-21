import { defineShape } from '../core/define.ts';

// Flat stand-ins for the three-dimensional mound, the blades standing on it and the pressure ring
// spreading over the ground. All three read the same roles, key and time as the meshes.

/** The swelling mound seen flat: a shaded soil arch with clods, strata and a lit crest. */
export const moundFallback = defineShape({
  name: 'soil-mound',
  about: 'A shaded arch of swelling soil with clods, strata bands and a lit crest.',
  params: { key: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y + 1.0) * 0.5);
  float lump = 0.06 * (vnoise(vec2(q.x * 3.3 + p_key, 1.7)) - 0.5)
    + 0.032 * (vnoise(vec2(q.x * 7.1 - p_key, 4.2)) - 0.5);
  float d = length(vec2(q.x * 0.99, q.y * 1.03)) - 1.0 - lump * smoothstep(0.0, 0.25, q.y);
  float h = clamp(q.y, 0.0, 1.0);
  float clod = vnoise(vec2(q.x * 4.4 - p_key, q.y * 6.1 + 2.7));
  float grain = vnoise(vec2(q.x * 13.0 + p_key, q.y * 15.0));
  float lit = clamp(0.58 - 0.4 * q.x * (0.35 + 0.65 * h) + 0.42 * (clod - 0.5) + 0.16 * (grain - 0.5), 0.0, 1.0);
  vec3 soil = mix(c1, c0, lit);
  float crest = (1.0 - smoothstep(0.0, 0.07, abs(d + 0.06))) * smoothstep(0.3, 0.78, h);
  soil = mix(soil, c2, 0.55 * crest);
  soil *= 0.68 + 0.32 * smoothstep(-0.22, 0.02, d + 0.18);
  float band = 1.0 - smoothstep(0.01, 0.05, abs(fract(q.y * 3.2 + 0.22 * sin(q.x * 4.0 + p_key)) - 0.55));
  soil *= 1.0 - 0.16 * band * (1.0 - smoothstep(0.08, 0.5, h));
  return vec4(inked(soil, d), fill(d));
}`,
});

/** A row of upright grass blades swaying in time, used where meshes are not drawn. */
export const grassFallback = defineShape({
  name: 'grass-tremble',
  about: 'A row of tapering grass blades that grow, lean and tremble with the layer time.',
  params: { blades: 12, grow: 1, phase: 0, rate: 5, amp: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float blades = max(1.0, p_blades);
  float x = (uv.x * 0.5 + 0.5) * blades;
  float idx = floor(x);
  float fx = (fract(x) - 0.5) * 2.0;
  float h = (uv.y + 1.0) * 0.5;
  float rnd = hash21(vec2(idx, p_phase * 0.37 + 2.0));
  float rnd2 = hash21(vec2(idx + 7.0, p_phase * 0.61 + 5.0));
  float tip = (0.5 + 0.44 * rnd) * p_grow;
  if (tip < 0.02) return vec4(0.0);
  float yy = clamp(h / tip, 0.0, 1.0);
  float sway = p_amp * (sin(T * p_rate + p_phase + rnd * 6.2831853)
    + 0.35 * sin(T * p_rate * 1.63 + p_phase * 2.1 + rnd2 * 4.2)) * yy * yy;
  float center = (rnd2 - 0.5) * 0.5 + 1.1 * sway;
  float halfW = 0.4 * pow(1.0 - yy, 0.82);
  float d = max(abs(fx - center) * (1.0 / blades) - halfW * (1.0 / blades), (h - tip) * 2.0);
  d = max(d, -uv.y - 1.0);
  vec3 rgb = mix(c1, c0, 0.2 + 0.8 * yy);
  rgb = mix(rgb, c2, 0.55 * smoothstep(0.6, 1.0, yy));
  return vec4(inked(rgb, d), fillw(d, 0.4 / blades));
}`,
});

/** The pressure ring running over the grass as the ground swells under it. */
export const groundRipple = defineShape({
  name: 'soil-ripple',
  about: 'An expanding ring of lifted soil with a broken crest, clod ticks and a fainter echo inside.',
  params: { radius: 0.5, width: 0.12, echo: 0.7, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (p_width < 0.001) return vec4(0.0);
  float w = p_width;
  float wobble = 0.045 * (vnoise(vec2(uv.x * 3.1 + p_grain, uv.y * 3.1 - p_grain)) - 0.5)
    + 0.02 * (vnoise(vec2(uv.x * 7.3 - p_grain, uv.y * 7.3 + p_grain)) - 0.5);
  float front = p_radius + wobble;
  float lag = front - r;
  float ring = abs(r - front) - w * 0.5;
  float inner = abs(r - (front - w * 2.3)) - w * 0.3;
  float tick = 0.78 + 0.22 * vnoise(vec2(uv.x * 8.0 + p_grain, uv.y * 8.0 - p_grain));
  float hot = 1.0 - smoothstep(0.0, w * 0.6, abs(lag - w * 0.16));
  vec3 rgb = mix(c1, c0, 0.35 + 0.65 * hot);
  rgb = mix(rgb, c2, 0.72 * hot);
  float cov = max(fillw(ring, w * 1.3) * tick, fillw(inner, w) * p_echo * 0.82);
  return vec4(rgb, cov);
}`,
});
