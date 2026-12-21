// A billowing cloud of perfumed vapour: rounded lobes joined into a bank, rolling slowly over `roll`,
// ragged with `billow` and torn apart from inside as `age` rises toward 1.
import { defineShape } from '../core/define.ts';

export const scentCloud = defineShape({
  name: 'scent-cloud',
  about: 'A soft billowing cloud of tinted vapour: bright crown, full body and shaded underside; rolls, billows and tears away.',
  params: { billow: 0.7, roll: 0, age: 0 },
  glsl: `float lobe(vec2 q, vec2 centre, vec2 radius) {
  return (length((q - centre) / radius) - 1.0) * min(radius.x, radius.y);
}
float joinLobe(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float drift(vec2 q, float turn) {
  vec2 p = q * 1.75 + vec2(SEED * 15.0, SEED * 9.0);
  return 0.62 * fbm(rot2(turn) * p) + 0.38 * vnoise(rot2(-turn * 2.0) * p * 2.3 + 6.7);
}
vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  float turn = 6.2831853 * p_roll;
  vec2 q = uv * vec2(1.4, 1.48);
  float n = drift(q, turn);
  float n2 = vnoise(rot2(turn * 0.5 + SEED * 4.0) * q * 4.8 + 11.3);
  // A bank of rounded lobes: a long low belly with a row of crowns and two tapering tails.
  float body = lobe(q, vec2(0.0, -0.16), vec2(0.72, 0.34));
  body = joinLobe(body, lobe(q, vec2(-0.66, -0.08), vec2(0.2, 0.17)), 0.16);
  body = joinLobe(body, lobe(q, vec2(0.66, -0.06), vec2(0.22, 0.19)), 0.16);
  body = joinLobe(body, lobe(q, vec2(-0.43, 0.01), vec2(0.3, 0.29)), 0.18);
  body = joinLobe(body, lobe(q, vec2(0.4, 0.04), vec2(0.32, 0.3)), 0.18);
  body = joinLobe(body, lobe(q, vec2(-0.07, 0.16), vec2(0.33, 0.3)), 0.18);
  body = joinLobe(body, lobe(q, vec2(0.22, 0.22), vec2(0.2, 0.2)), 0.16);
  // Lace on the rim, deeper as billow rises; age then eats holes through the middle.
  float d = body - (n - 0.5) * (0.18 + 0.24 * p_billow) - (n2 - 0.5) * 0.08;
  float tear = smoothstep(0.22, 1.0, a);
  d = max(d, tear * 0.82 - n * 1.05);
  float light = clamp(0.56 + dot(q, vec2(-0.34, 0.62)) * 0.58 + (n - 0.5) * 1.05 + (n2 - 0.5) * 0.25 - a * 0.12, 0.0, 1.0);
  float s = 0.055 + EDGE * 0.3;
  vec3 rgb = mix(c2, mix(c1, c0, 0.22), smoothstep(0.26 - s, 0.26 + s, light));
  rgb = mix(rgb, c0, smoothstep(0.7 - s, 0.7 + s, light));
  float cov = fillw(d, 0.94);
  if (EDGE > 0.2) cov = mix(cov, halo(max(d + 0.035, 0.0), 0.12), 0.52) * (0.8 + 0.2 * n2);
  return vec4(inked(rgb, d), cov);
}`,
});
