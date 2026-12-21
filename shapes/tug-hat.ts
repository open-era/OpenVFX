import { defineShape } from '../core/define.ts';

/** A felt hat in three-quarter view, with a dipped crown, bound brim and sliding buckle. */
export const tugHat = defineShape({
  name: 'tug-hat',
  about: 'A wide upturned brim under a pinched crown with a buckled hatband.',
  params: { curl: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);
  float bend = p_curl * x * x;
  float edge = y + 0.30 - bend;
  float brim = (length(vec2(x, edge * 5.0)) - 0.92) * 0.21;
  float dent = 0.085 * (1.0 - smoothstep(0.0, 0.37, ax));
  vec2 q = vec2(ax + 0.18 * y, abs(y - 0.15 + dent * 0.5) + dent * 0.5) - vec2(0.40, 0.31);
  float crown = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.135;
  float d = min(brim, crown);
  float band = y + 0.115 - 0.23 * x * x;
  float key = 1.0 - smoothstep(-0.35, 0.50, x);
  vec3 felt = c0 * (0.66 + 0.34 * key);
  float sheen = 1.0 - smoothstep(0.04, 0.17, abs(x + 0.28 - y * 0.13));
  felt = mix(felt, c2, 0.24 * sheen * smoothstep(0.02, 0.34, y));
  vec3 trim = mix(c1 * 0.42, c2, 0.32 * smoothstep(0.055, 0.10, band));
  vec2 clasp = abs(vec2(x + 0.14, band)) - vec2(0.115, 0.092);
  float buckle = abs(max(clasp.x, clasp.y)) - 0.031;
  trim = mix(trim, c2, fillw(buckle, 0.13));
  felt = mix(felt, trim, fillw(abs(band) - 0.10, 0.20));
  vec3 lip = mix(c0 * 0.44, c0, smoothstep(-0.16, -0.08, edge));
  lip = mix(lip, c2, 0.46 * fillw(abs(edge + 0.095 + 0.07 * x * x) - 0.017, 0.08));
  float front = max(brim, edge - 0.056 * x * x);
  vec3 fabric = mix(lip, felt, fillw(crown, 0.37));
  fabric = mix(fabric, lip, fillw(front, 0.18));
  return vec4(inked(fabric, d), fillw(d, 0.42));
}`,
});
