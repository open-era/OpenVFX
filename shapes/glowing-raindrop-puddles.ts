// Ground shapes for water.glowing-raindrop-puddles: a merging pool of luminous rain puddles and the
// concentric ripples running across the joined water. All colours come from c0, c1, c2 and inked().
import { defineShape } from '../core/define.ts';

const PUDDLE_HELPERS = `
float prSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec2 prCenter(float i) {
  if (i < 0.5) return vec2(-0.38, 0.15);
  if (i < 1.5) return vec2(0.22, 0.23);
  if (i < 2.5) return vec2(0.34, -0.20);
  if (i < 3.5) return vec2(-0.14, -0.30);
  return vec2(0.0, 0.0);
}
float prRadius(float i) {
  if (i < 0.5) return 0.39;
  if (i < 1.5) return 0.36;
  if (i < 2.5) return 0.38;
  if (i < 3.5) return 0.35;
  return 0.31;
}
float prDelay(float i) {
  return 0.04 + 0.075 * i;
}
float prGrow(float u, float delay, float span) {
  float t = clamp((u - delay) / max(span, 0.02), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
vec2 prWarp(vec2 uv, float seed, float wobble) {
  return uv + wobble * vec2(
    vnoise(uv * 2.3 + vec2(seed, 2.7)),
    vnoise(uv * 2.3 + vec2(5.1, seed + 1.9)) - 0.35) * 0.085;
}
float prSite(vec2 q, vec2 c, float rad, float seed, float idx) {
  vec2 d = q - c;
  float ang = atan(d.y, d.x);
  float w = 1.0 + 0.060 * sin(3.0 * ang + seed + idx * 1.7)
              + 0.042 * sin(5.0 * ang - seed * 1.3 + idx * 0.8)
              + 0.024 * sin(8.0 * ang + seed * 0.7 + idx * 2.1);
  return length(d) - rad * w;
}
float prField(vec2 uv, float u, float merge, float seed, float wobble, float drain) {
  vec2 q = prWarp(uv, seed, wobble);
  float m = clamp(merge, 0.0, 1.0);
  float scale = 0.80 + 0.20 * m;
  float k = 0.05 + 0.17 * m;
  float d = 2.0;
  float dr = clamp(drain, 0.0, 1.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float g = prGrow(u, prDelay(fi), 0.34);
    float r = prRadius(fi) * scale * g * dr;
    float di = prSite(q, prCenter(fi), r, seed, fi);
    d = prSmin(d, di, k * (0.35 + 0.65 * g));
  }
  return d;
}
`;

/** Luminous rain pools on the ground: five wet seeds spread and fuse into one glowing puddle. */
export const puddleMerge = defineShape({
  name: 'glowing-raindrop-puddle',
  about: 'Five glowing rain puddles that spread from their landing seeds and fuse with smooth necks into one luminous pool, with a bright rim and moving sheen.',
  params: { merge: 0.65, seed: 1.2, wobble: 0.8, drain: 1 },
  glsl: `${PUDDLE_HELPERS}
vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float d = prField(uv, u, p_merge, p_seed, p_wobble, p_drain);
  float inside = clamp(-d / 0.32, 0.0, 1.0);
  // Deep outer body in secondary, luminous inner water in primary.
  vec3 col = mix(c1, c0, smoothstep(0.04, 0.72, inside));
  // Bright rim band in accent around the whole joined shoreline.
  float rimD = abs(d + 0.055) - 0.028;
  float rim = fillw(rimD, 0.42);
  col = mix(col, c2, clamp(0.82 * rim, 0.0, 1.0));
  // Slow glossy sheen drifting over the merged surface.
  float sh = vnoise(uv * vec2(4.5, 3.8) + vec2(0.0, u * 1.7) + p_seed);
  float sheen = smoothstep(0.54, 0.86, sh) * smoothstep(0.04, 0.35, inside);
  col = mix(col, c2, 0.42 * sheen);
  vec3 rgb = inked(col, d);
  float a = fill(d);
  float ha = EDGE * 0.42 * halo(max(d, 0.0), 0.16);
  if (a < 0.02) return vec4(c2, ha);
  return vec4(rgb, a);
}`,
});

/** Expanding rings from each landing seed, drawn only over the joined water. */
export const puddleRipples = defineShape({
  name: 'glowing-raindrop-ripples',
  about: 'Concentric luminous ripple rings spreading across the glowing puddles from every landing seed, clipped to the joined water.',
  params: { merge: 0.65, seed: 1.2, wobble: 0.8, drain: 1, ripple: 1, speed: 1 },
  glsl: `${PUDDLE_HELPERS}
vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float m = clamp(p_merge, 0.0, 1.0);
  float d = prField(uv, u, p_merge, p_seed, p_wobble, p_drain);
  float on = fill(d - 0.004);
  if (on < 0.001) return vec4(0.0);
  vec2 q = prWarp(uv, p_seed, p_wobble);
  float scale = 0.80 + 0.20 * m;
  float rip = clamp(p_ripple, 0.4, 1.8);
  float w0 = 0.038 + 0.022 * rip;
  float a = 0.0;
  float ageMin = 1.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float g = prGrow(u, prDelay(fi), 0.34);
    if (g > 0.02) {
      float cyc = u * 2.4 * p_speed + fi * 0.31 + p_seed * 0.37;
      float age = fract(cyc);
      float maxR = prRadius(fi) * scale * g * (0.75 + 0.25 * rip);
      float rr = (0.07 + 0.93 * age) * maxR;
      float w = w0 * smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.72, 1.0, age));
      float band = fillw(abs(length(q - prCenter(fi)) - rr) - w * 0.5, 0.42);
      band *= step(0.0015, w);
      if (band > a) { a = band; ageMin = age; }
    }
  }
  // New rings glow in core, older rings cool toward accent.
  vec3 col = mix(c1, c0, 0.15 + 0.35 * (1.0 - clamp(ageMin, 0.0, 1.0)));
  return vec4(col, a * on);
}`,
});
