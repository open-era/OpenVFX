import { defineShape } from '../core/define.ts';

/** The blade runs along uv.x from -0.78 (base) to 0.98 (tip); the petiole reaches uv.x = -1. */
export const shakenLeaf = defineShape({
  name: 'shaken-leaf',
  about: 'A broad leaf with a curved midrib, slanting side veins, a lit rim and a short petiole that bends at the tip.',
  params: { bend: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float c = x + 1.0;
  float bow = 0.10 * (1.0 - x * x);
  float y = uv.y - bow - p_bend * c * c * 0.25;
  float t = clamp((x + 0.78) / 1.76, 0.0, 1.0);
  float tw = pow(t, 0.78);
  float w = 0.78 * pow(max(sin(3.14159265 * tw), 0.0), 0.82);
  float blade = max(abs(y) - w, max(-0.78 - x, x - 0.98));
  float stem = max(abs(uv.y - 0.03 - 0.05 * sin((x + 0.98) * 4.5)) - 0.052, max(-1.0 - x, x + 0.80));
  float d = min(blade, stem);
  float inside = smoothstep(0.0, 0.05, -blade);
  float mid = fillw(abs(y) - 0.034 * (1.0 - 0.35 * t), 0.05) * inside;
  float ribs = abs(fract(5.2 * t - 1.7 * abs(y) + 0.5) - 0.5);
  float veins = fillw(ribs - 0.070, 0.075) * inside * smoothstep(0.015, 0.085, abs(y));
  float rim = fillw(abs(abs(y) - w) - 0.05, 0.06) * inside;
  float lit = smoothstep(-0.10, 0.12, y);
  vec3 col = mix(c1, c0, lit);
  col = mix(col, c2, max(mid, 0.86 * veins));
  col = mix(col, c2, 0.42 * rim);
  col = mix(col, c1, step(stem, blade));
  return vec4(inked(col, d * 0.7), fillw(d, 0.42));
}`,
});

export const waterBead = defineShape({
  name: 'water-bead',
  about: 'A resting bead of water with an off-centre inner shade, a bright bounce arc and two small glints.',
  params: { swell: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float d = length(q * vec2(1.0, 0.94 + 0.1 * p_swell)) - 0.80;
  float shade = length((q - vec2(0.10, -0.15)) * vec2(1.0, 1.06)) - 0.68;
  vec3 col = mix(c0, c1, fillw(shade, 0.36));
  float r = length(q);
  vec2 v = q / max(r, 0.0001);
  float bounce = fillw(abs(r - 0.60) - 0.055, 0.07) * smoothstep(0.2, 0.55, dot(v, vec2(0.66, -0.75)));
  col = mix(col, c1, 0.9 * bounce);
  float spec = length((q - vec2(-0.29, 0.34)) * vec2(1.3, 0.86)) - 0.17;
  col = mix(col, c2, fillw(spec, 0.2));
  float spark = length(q - vec2(-0.06, 0.53)) - 0.06;
  col = mix(col, c2, fillw(spark, 0.18));
  return vec4(inked(col, d), fill(d));
}`,
});

/** The head sits near uv.x = 0.15 and the tail tapers toward -x as `tail` grows. */
export const fallingDrop = defineShape({
  name: 'falling-drop',
  about: 'A teardrop stretched along its flight, with a tapered tail behind, a shaded underside and a leading glint.',
  params: { tail: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float trail = 1.0 - smoothstep(-0.80, 0.20, q.x);
  float pinch = 1.0 + p_tail * trail;
  vec2 rq = vec2((q.x - 0.15) / pinch, q.y);
  float r = length(rq);
  float d = r - 0.58;
  float lower = 1.0 - smoothstep(-0.42, 0.22, q.y);
  vec3 col = mix(c0, c1, lower);
  vec2 v = rq / max(r, 0.0001);
  float bounce = fillw(abs(r - 0.43) - 0.05, 0.06) * smoothstep(0.25, 0.6, dot(v, vec2(0.5, -0.86)));
  col = mix(col, c1, 0.85 * bounce);
  float glint = length((q - vec2(0.30, 0.22)) * vec2(1.25, 0.9)) - 0.15;
  col = mix(col, c2, fillw(glint, 0.2));
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});
