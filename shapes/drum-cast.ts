import { defineShape } from '../core/define.ts';

export const drumCast = defineShape({
  name: 'drum-cast',
  about: 'The long cast shadow of a barrel drum: rounded heads, a belly and two hoop swells, with a penumbra that opens toward its far end.',
  params: { soft: 0.16, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Keep the silhouette inside the quad, with a margin at both rounded ends and the sides.
  vec2 q = vec2(uv.x / 0.94, uv.y);
  // The silhouette of an upright barrel drum thrown far across the floor: the union of the drum's cross
  // sections along the light. Its ends are the round heads, its middle the belly, its hips the two hoops.
  float ax = abs(q.x);
  float t = clamp(q.x / 0.76, -1.0, 1.0);
  float prof = 0.62 + 0.38 * cos(t * 1.5708);
  float hoop = 0.08 * exp(-pow(abs((abs(t) - 0.57) / 0.13), 2.0));
  float end = ax <= 0.76 ? 1.0 : sqrt(max(0.0, 1.0 - pow(abs((ax - 0.76) / 0.24), 2.0)));
  float rough = (vnoise(vec2(q.x * 5.0 + p_grain, p_grain * 0.37)) - 0.5) * 0.03;
  float hw = (prof + hoop + rough) * end * 0.86;
  float d = abs(q.y) - hw;
  // The penumbra is tight where the shadow meets the drum's foot and opens up far from it.
  float soft = p_soft * (0.25 + 1.35 * smoothstep(-0.95, 0.95, q.x));
  float outer = fill(d);
  float core = fill(d + soft);
  float f = clamp((d + soft) / max(soft, 1e-4), 0.0, 1.0);
  // Flat styles draw a crisp two-tone fringe; soft styles blend the roles across it, accent-heavy outside.
  float band = EDGE < 0.2 ? step(0.35, f) : smoothstep(0.05, 0.4, f);
  vec3 fringe = mix(c1, c2, band);
  vec3 rgb = mix(fringe, c0, core * core * (3.0 - 2.0 * core));
  return vec4(rgb, outer);
}`,
});
