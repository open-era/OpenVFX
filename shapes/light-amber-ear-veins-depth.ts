import { defineShape } from '../core/define.ts';

/** The pool of warm light the glowing vessels cast on the ground below the ears: a soft ellipse with
 *  the two lobe roots, a faint fan of curved vein glints beside each ear and a pulse front spreading outward. */
export const earPool = defineShape({
  name: 'amber-ear-pool',
  about: 'Soft ground pool under the ears with curved vein glints and an outward pulse ring.',
  thin: '',
  params: { power: 2.15, phase: 0, surge: 0.7, forks: 5, spacing: 0.42, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edge = (1.0 - smoothstep(0.72, 1.0, r));
  if (edge <= 0.001) return vec4(0.0);
  float x = clamp(1.0 - r, 0.0, 1.0);
  float pool = pow(x, p_power);
  float wave = smoothstep(0.0, 0.1, U) * (1.0 - smoothstep(0.9, 1.0, U));
  float flow = p_phase - r * 1.02;
  float pulse = p_surge * exp(-flow * flow * 11.0) * wave;
  float root = 0.0;
  float vein = 0.0;
  float px = max(PIXEL, 0.028);
  float branches = clamp(p_forks * 0.62, 2.0, 4.0);
  for (int i = 0; i < 2; i++) {
    float side = float(i) * 2.0 - 1.0;
    vec2 md = vec2((uv.x - side * p_spacing) * side, uv.y);
    float dist = length(md);
    root = max(root, exp(-dist * dist * 10.0));
    for (int j = 0; j < 4; j++) {
      float n = float(j);
      float a = mix(-0.9, 0.9, (n + 0.5) / branches) + 0.14 * sin(n * 2.1 + p_seed);
      vec2 dir = vec2(cos(a), sin(a));
      float along = dot(md, dir);
      float across = dot(md, vec2(-dir.y, dir.x));
      float bend = 0.06 * sin(along * 6.8 + n * 1.7 + p_seed) * smoothstep(0.0, 0.25, along);
      float line = 1.0 - smoothstep(0.0, px, abs(across - bend));
      float reach = 0.42 + 0.12 * sin(n * 1.7 + p_seed);
      float span = smoothstep(0.06, 0.15, along) * (1.0 - smoothstep(reach * 0.6, reach, along));
      vein = max(vein, line * span * step(n + 0.5, branches));
    }
  }
  if (EDGE > 0.2) {
    float a = pool * (0.46 + 0.34 * pulse) + (root * 0.26 + vein * 0.44) * (0.45 + 0.55 * pulse) * smoothstep(0.0, 0.22, x);
    vec3 col = mix(c1, c0, clamp(0.28 + 0.72 * pool * (0.85 + 0.3 * pulse), 0.0, 1.0));
    col = mix(col, c2, clamp(root * 0.5 + vein * 0.55 + pulse * 0.5 * smoothstep(0.02, 0.4, x), 0.0, 0.85));
    return vec4(col, clamp(a, 0.0, 0.9) * edge);
  }
  float wBase = max(0.09, PIXEL * 1.4);
  float dBase = abs(r - 0.74) - wBase;
  float onPulse = step(0.02, p_phase) * (1.0 - step(1.02, p_phase)) * wave * step(0.15, p_surge);
  float rPulse = clamp(p_phase / 1.02, 0.05, 0.9);
  float wPulse = max(0.07, PIXEL * 1.1);
  float dPulse = onPulse > 0.5 ? abs(r - rPulse) - wPulse : 1.0;
  float d = min(dBase, dPulse);
  float cover = fill(d);
  if (cover <= 0.001) return vec4(0.0);
  float nearPulse = 1.0 - smoothstep(0.0, 1.6 * wPulse, dPulse);
  vec3 flatCol = mix(c1, c0, 0.72);
  flatCol = mix(flatCol, c2, nearPulse);
  return vec4(inked(flatCol, d), cover);
}`,
});
