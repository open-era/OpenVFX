import { defineShape } from '../core/define.ts';

/** Soft halo around a lit lamp: smooth falloff in soft themes, a crisp two-tone disc in flat themes. */
export const lampHalo = defineShape({
  name: 'lamp-halo',
  about: 'Soft round halo of lamp light: smooth falloff in soft themes and a crisp two-tone disc in flat themes.',
  params: { radius: 0.95, power: 1.9, inner: 0.36, flatScale: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = clamp(p_radius, 0.05, 0.98);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r / rad, 0.0, 1.0);
    return vec4(mix(c0, c1, x * x), pow(x, p_power));
  }
  float rr = rad * p_flatScale;
  float hole = rr * (p_inner + 0.3);
  float d = max(r - rr, hole - r);
  vec3 col = mix(c1, c0, smoothstep(hole, rr, r));
  return vec4(inked(col, d), fill(d));
}`,
});

/** Oval pool of lamp light on the road: mottled soft falloff in soft themes, a crisp two-tone oval in flat themes. */
export const roadPool = defineShape({
  name: 'road-pool',
  about: 'An oval pool of lamp light on the ground: mottled soft falloff in soft themes and a crisp two-tone oval in flat themes.',
  params: { mottle: 0.4, power: 1.5, salt: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float grain = fbm(vec2(uv.x * 2.4 + p_salt * 5.0, uv.y * 4.8 + p_salt * 3.0));
  float mott = 1.0 - p_mottle * (0.55 - grain * 0.9);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r, 0.0, 1.0);
    return vec4(mix(c0, c1, x * x), clamp(pow(x, p_power) * mott, 0.0, 1.0));
  }
  float d = r - 0.88;
  float di = r - 0.42;
  vec3 col = di < 0.0 ? c1 : c0;
  return vec4(inked(col, d), fill(d));
}`,
});
