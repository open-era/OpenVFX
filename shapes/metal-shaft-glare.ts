import { defineShape } from '../core/define.ts';

// A lens glint that sits where the band crosses the front of the shaft: a long horizontal streak, a shorter upright
// ray and a hot elliptical centre. Light only, so it is drawn without an ink outline.
export const shaftGlare = defineShape({
  name: 'metal-shaft-glare',
  about: 'A lens glint with a long horizontal streak, a short upright ray and a hot core.',
  params: { reach: 0.98, ray: 0.72, beam: 0.15, rayWidth: 0.085, core: 0.3, bloom: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x), ay = abs(uv.y);
  float r = length(uv);
  float bx = clamp(1.0 - ax / p_reach, 0.0, 1.0);
  float beam = max(ay - p_beam * bx * bx, ax - p_reach);
  float ry = clamp(1.0 - ay / p_ray, 0.0, 1.0);
  float ray = max(ax - p_rayWidth * ry * ry, ay - p_ray);
  float core = length(uv * vec2(1.0, 1.8)) - p_core;
  float d = min(min(beam, ray), core);
  float a = max(fillw(d, 0.16), EDGE * p_bloom * halo(max(r - p_core, 0.0), 0.6));
  float hot = smoothstep(0.36, 0.05, r);
  vec3 col = mix(mix(c2, c1, smoothstep(0.06, 0.56, max(ax, ay))), c0, hot);
  return vec4(col, a);
}`,
});
