import { defineShape } from '../core/index.ts';

// Each sector grows a spine with paired barbs. The growing front reaches each
// barb at its root before it can put out a tip, even on the shorter spines.
export const dripRime = defineShape({
  name: 'drip-rime',
  about: 'A spreading patch of frost with six unequal feathered crystal spines.',
  params: { front: 1, barb: 0.26, thickness: 0.05, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x + 0.00001);
  float sector = floor(a * 0.95492966 + 0.5);
  float angle = sector * 1.04719755;
  vec2 axis = vec2(cos(angle), sin(angle));
  vec2 p = vec2(dot(uv, axis), abs(dot(uv, vec2(-axis.y, axis.x))));
  float seed = hash21(vec2(mod(sector, 6.0), p_salt));
  float reach = 0.74 + 0.18 * seed;
  float tip = min(reach, p_front);
  float w = p_thickness * (1.25 - p.x);
  float spine = max(p.y - w, p.x - tip);
  float d = min(spine, length(uv) - min(0.155, p_front));
  float rib = 1.0;
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    float root = reach * (0.18 + 0.195 * n);
    vec2 q = p - vec2(root, 0.0);
    float len = min(p_barb * (1.15 - 0.16 * n) * (0.86 + 0.24 * seed), max(0.0, p_front - root));
    float along = clamp(dot(q, vec2(0.55, 0.83516)), 0.0, len);
    vec2 delta = q - along * vec2(0.55, 0.83516);
    float b = length(delta) - p_thickness * (0.84 - 0.105 * n) * (1.0 - 0.82 * along / max(0.001, len));
    rib = min(rib, max(b, root - p_front));
  }
  d = min(d, rib);
  float facet = smoothstep(0.0, 0.72, -d / max(0.001, w));
  vec3 body = mix(c2, c1, 0.22 + 0.78 * facet);
  float ridge = 1.0 - smoothstep(0.12, 0.72, p.y / max(w, 0.001));
  float flank = smoothstep(-0.3, 0.3, dot(uv, vec2(-axis.y, axis.x)) / max(0.001, w));
  body = mix(body, c0, max(ridge, 0.9 * facet));
  body = mix(body, c2, 0.58 * flank * (1.0 - ridge));
  return vec4(inked(body, d * 3.5), fillw(d, 0.09));
}`,
});
