import { defineShape } from '../core/index.ts';

export const dustCarrier = defineShape({
  name: 'dust-carrier',
  about: 'Turned-up trouser hems with a fly and slash pockets, or a curled paw with three hooked talons.',
  params: { claws: 0, flick: 0, half: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_flick * (0.85 - q.y);
  float h = q.y + 0.84;
  float x = abs(q.x);
  float d;
  vec3 col;
  if (p_claws < 0.5) {
    float outside = 0.65 + 0.09 * smoothstep(0.06, 1.25, h) - 0.07 * smoothstep(1.29, 1.65, h);
    outside += 0.035 * cos(15.0 * h) * (1.0 - smoothstep(0.6, 1.15, h));
    float gap = 0.17 - 0.13 * h - 0.12 * smoothstep(0.84, 1.04, h);
    float leg = max(max(x - outside, gap - x), max(-h, h - 1.68));
    float cuff = max(abs(x - 0.42) - 0.303, abs(h - 0.1) - 0.1);
    d = min(leg, cuff);
    float crease = abs(x - 0.33 - 0.1 * h + 0.07 * sin(9.0 * h));
    float shade = 0.32 + 0.46 * smoothstep(0.24, 0.66, x) - 0.23 * smoothstep(0.02, 0.13, crease);
    col = mix(c1, c0, shade);
    if (h > 1.47) col = mix(c0, c2, 0.78);
    float seam = min(abs(h - 1.47), abs(x - outside + 0.072));
    seam = min(seam, max(abs(x - 0.38 - (1.47 - h) * 0.86), abs(h - 1.31) - 0.16));
    seam = min(seam, max(abs(q.x - 0.05), abs(h - 1.31) - 0.17));
    col = mix(col, c1, fillw(seam - 0.018, 0.03));
    float loopDist = max(abs(x - 0.36) - 0.044, abs(h - 1.56) - 0.11);
    col = mix(col, c2, fillw(min(loopDist, length(vec2(q.x, h - 1.566)) - 0.043), 0.055));
    if (cuff < 0.0) {
      col = c2;
      float stitch = max(abs(h - 0.133) - 0.012, abs(fract(10.0*x) - 0.5) - 0.3);
      col = mix(col, c1, fillw(min(stitch, 0.026 + cuff), 0.03));
    }
  } else {
    d = length((q - vec2(0.0, 0.49)) * vec2(0.68, 1.0)) - 0.42;
    col = mix(c1, c0, 0.32 + 0.46 * q.y);
    for (int i = -1; i <= 1; i++) {
      float j = float(i);
      float u = clamp((0.32 - q.y - 0.12 * abs(j)) / (1.1 - 0.24 * abs(j)), 0.0, 1.0);
      float cx = 0.48 * j + 0.16 * (u - 1.0) * (u - 0.27) + 0.1 * sin(4.5*u);
      float dx = q.x - cx;
      float pad = length(vec2(dx, (q.y - 0.19 + 0.12 * abs(j)) * 0.7)) - 0.247;
      float nail = max(abs(dx) - 0.183 * (1.0 - u * u), max(q.y - 0.112 + 0.12*abs(j), -0.78 - q.y + 0.12*abs(j)));
      if (pad < 0.0) col = mix(c1, c0, 0.7 - 2.3*abs(dx));
      if (nail < 0.0) col = mix(c2, c0, smoothstep(-0.06, 0.08, dx));
      d = min(d, min(pad, nail));
    }
  }
  float a = fillw(d, 0.16);
  if (p_half < 0.0) a *= step(0.0, -uv.x);
  else if (p_half > 0.0) a *= step(1e-6, uv.x);
  return vec4(inked(col, d), a);
}`,
});
