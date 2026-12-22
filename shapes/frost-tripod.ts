import { defineShape } from '../core/define.ts';

/** A jagged patch of surface rime spreading on the floor, with lacy noise edges, feathery arms and bright flecks. */
export const frostFoot = defineShape({
  name: 'frost-foot',
  about: 'A ragged patch of surface frost with lacy noise edges, feathery crystal arms and bright flecks.',
  params: { arms: 7, spread: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float n = clamp(fbm(uv * 4.0 + 3.1), 0.0, 1.0);
  float n2 = clamp(vnoise(uv * 9.0 + 1.7), 0.0, 1.0);
  float lobe = 0.5 + 0.5 * cos(a * p_arms + 0.6 * sin(a * 3.0 + 0.8));
  float reach = p_spread * (0.5 + 0.18 * lobe + 0.28 * n);
  float rim = r - reach;
  float radial = clamp(r / max(reach, 0.001), 0.0, 1.0);
  float body = fillw(rim, 0.1);
  float rayCos = abs(cos(a * p_arms * 0.5 + 0.4 * sin(a * 4.0)));
  float ray = fillw(rayCos * r - 0.02, 0.05) * fillw(reach * 0.86 - r, 0.07) * smoothstep(0.12, 0.3, radial) * 0.5;
  float frost = fillw(abs(rim + 0.02) - 0.03 - 0.03 * n2, 0.06) * 0.9;
  float fleck = fillw(0.055 - n2 * 0.55, 0.05) * fillw(rim + 0.12, 0.1) * fillw(0.35 - radial, 0.25) * 0.8;
  float detail = max(frost, max(ray, fleck));
  vec3 col = mix(c1, c0, smoothstep(0.2, 0.95, radial + 0.22 * (n - 0.5)));
  col = mix(col, c2, clamp(detail, 0.0, 1.0) * 0.85);
  return vec4(inked(col, rim), max(body, detail * fillw(rim + 0.04, 0.06)));
}`,
});
