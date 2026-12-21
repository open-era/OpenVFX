import { defineShape } from '../core/define.ts';

export const spoolie = defineShape({
  name: 'mascara-spoolie',
  about: 'A tapered wire brush with spiral ranks of lacquered teeth.',
  params: { turns: 17, depth: 0.09, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float s = uv.x * 0.5 + 0.5;
  float barrel = (0.48 + 0.4 * sin(2.54 * s)) * smoothstep(0.012, 0.096, s) * (1.0 - smoothstep(0.92, 0.99, s));
  float y = uv.y / max(0.01, barrel);
  float twist = s * p_turns + p_phase + 0.29 * uv.y + 0.17 * uv.y * uv.y;
  float tooth = abs(fract(twist) - 0.5) * 2.0;
  float tip = 1.0 - 0.49 * tooth * tooth;
  float d = max(abs(uv.y) - barrel * tip, abs(uv.x) - 0.974);
  float band = smoothstep(0.18, 0.78, tooth);
  float gloss = smoothstep(0.73, 0.96, 1.0 - abs(y - 0.37)) * (1.0 - band);
  vec3 coat = mix(c1, c0, band) * (p_depth + 0.15 * band);
  coat = mix(coat, c2, 0.76 * gloss + 0.34 * smoothstep(0.62, 0.88, abs(y)));
  return vec4(inked(coat, d * 2.0), fillw(d, 0.12));
}`,
});

export const lacquerCap = defineShape({
  name: 'mascara-lacquer-cap',
  about: 'Rounded cap with a milled collar, polished rim and long reflection.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv * vec2(2.0, 1.0)) - vec2(1.67, 0.57);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.22;
  float rim = smoothstep(0.6, 0.8, abs(uv.y));
  float shine = 1.0 - smoothstep(0.055, 0.22, abs(uv.y - 0.36));
  float collar = 1.0 - smoothstep(0.052, 0.072, abs(uv.x + 0.68));
  float seam = 1.0 - smoothstep(0.014, 0.034, abs(uv.x + 0.52));
  vec3 barrel = mix(c1 * 0.28, c0, 0.5 + 0.44 * uv.y);
  barrel = mix(barrel, c2, max(0.65 * rim, max(collar, seam)));
  barrel = mix(barrel, c2, shine * (0.84 - 0.36 * uv.x));
  return vec4(inked(barrel, d), fillw(d, 0.24));
}`,
});

export const mascaraPearl = defineShape({
  name: 'mascara-pearl',
  about: 'A glossy bulb trailing a thread that pinches off at the brush.',
  params: { neck: 1, depth: 0.065 },
  glsl: `vec4 shape(vec2 uv) {
  float n = p_neck;
  vec2 q = vec2(uv.x, (uv.y + 0.48 * n) / (1.0 - 0.52 * n));
  float bead = length(q) - 0.87;
  float thread = max(abs(uv.x) - (0.19 + 0.46 * exp(-3.8 * max(q.y, 0.0)) + 0.23 * pow(max(uv.y, 0.0), 6.0)) * n, max(-q.y, uv.y - 0.97 * n));
  float d = min(bead, thread) - 0.08 * pow(max(0.0, 1.0 - abs(bead - thread) * 3.0), 2.0);
  float rim = smoothstep(0.43, 0.78, length(q)) * (0.28 + 0.72 * smoothstep(-0.62, 0.4, q.x - 0.32 * q.y));
  float glint = 1.0 - smoothstep(0.18, 0.32, length((q - vec2(-0.29, 0.25)) * vec2(1.32, 0.84)));
  float line = smoothstep(0.58, 1.0, q.y) * (1.0 - smoothstep(0.045, 0.136, abs(q.x + 0.092)));
  vec3 pigment = mix(c1, c0, 0.5 + 0.5 * uv.x) * p_depth;
  pigment = mix(pigment, mix(c0, c2, 0.29), rim);
  return vec4(inked(mix(pigment, c2, max(glint, 0.58 * line)), d * 1.6), fillw(d, 0.36));
}`,
});
