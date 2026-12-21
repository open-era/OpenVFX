import { defineShape } from '../core/define.ts';

// The portrait loses its light behind the same rolling front as the bezel.
export const avatarMedallion = defineShape({
  name: 'avatar-medallion',
  about: 'A recessed portrait and a separate bevel, going grey from the shoulders up.',
  params: { rim: 0, weight: 0.08, head: 0.24, front: 0, shade: 0.6, grey: 1, wave: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.78;
  float lightSide = clamp(0.5 + 0.45 * (uv.y - uv.x), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.18 + 0.65 * lightSide);
  if (p_rim > 0.5) {
    d = abs(r - (0.825 + 0.5 * p_weight)) - 0.5 * p_weight;
    float glint = smoothstep(0.22, 0.82, lightSide);
    col = mix(mix(c1, c0, lightSide), c2, glint);
    col *= mix(0.62, 1.0, smoothstep(0.825, 0.825 + 0.55 * p_weight, r));
  } else {
    float head = length(uv - vec2(0.0, 0.195)) - p_head;
    float chest = length((uv + vec2(0.0, 0.51)) * vec2(0.69, 1.0)) - 0.34;
    float bust = max(min(head, chest), r - 0.70);
    float lowKey = 1.0 - smoothstep(0.32, 0.62, c2.r * 0.25 + c2.g * 0.62 + c2.b * 0.13);
    col *= mix(0.45 + 0.24 * (1.0 - r), 1.34, lowKey);
    vec3 face = mix(c0, c2, 0.68 + 0.31 * lightSide) * (1.0 - 0.66 * lowKey);
    col = mix(col, inked(face, bust * 1.8), fillw(bust, 0.24));
  }
  float wave = 0.105 * sin(5.0 * uv.x + p_wave) + 0.045 * sin(11.0 * uv.x - p_wave);
  float dim = 1.0 - smoothstep(-0.22, 0.22, uv.y - wave + 1.28 - 2.56 * p_front);
  float grey = col.r * 0.25 + col.g * 0.62 + col.b * 0.13;
  col = mix(col, vec3(grey), p_grey * dim) * (1.0 - p_shade * dim);
  return vec4(inked(col, d * (1.0 + p_rim)), fillw(d, 0.32));
}`,
});

export const avatarFog = defineShape({
  name: 'avatar-fog',
  about: 'Wind-combed banks of fog with folded edges and fraying tips.',
  params: { shift: 0, curl: 0.1, phase: 0, grey: 1, density: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - p_shift, uv.y) + vec2(p_phase, 0.0);
  float fold = sin(q.x * 6.0 + 1.2 * sin(q.x * 3.0)) + 0.44 * sin(13.0 * q.x + 1.3);
  q.y -= p_curl * fold;
  float eddy = fbm(q * vec2(5.0, 2.1) + vec2(0.2 * q.y, p_phase));
  float wisps = vnoise(q * vec2(8.0, 5.0) + eddy * 2.5);
  float body = length(vec2(uv.x * 1.08, q.y * 0.86));
  float d = body - (0.37 + 0.38 * eddy + 0.16 * wisps) * p_density;
  if (EDGE < 0.2) {
    float strand = abs(q.y) + 0.76 * uv.x * uv.x;
    d = strand - p_density * (0.12 + 0.37 * eddy + 0.13 * wisps);
  }
  float ridge = smoothstep(0.08, 0.80, 0.6 * eddy + 0.32 * q.y + 0.28 * wisps);
  vec3 cloud = mix(mix(c1, c0, ridge), c2, smoothstep(0.32, 0.89, ridge) * 0.8);
  float grey = cloud.r * 0.25 + cloud.g * 0.62 + cloud.b * 0.13;
  cloud = mix(cloud, vec3(grey), p_grey);
  float a = fillw(d, 0.6);
  if (EDGE > 0.2) {
    a = (1.0 - smoothstep(-0.35, 0.19, d)) * (0.32 + 0.48 * wisps);
    a *= 1.0 - smoothstep(0.79, 0.99, max(abs(uv.x), abs(uv.y)));
  }
  return vec4(cloud, a);
}`,
});
