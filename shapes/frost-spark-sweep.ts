// A cold four-point glint for the spark heads of ice.frost-spark-sweep.
import { defineShape } from '../core/define.ts';

export const iceSpark = defineShape({
  name: 'ice-spark',
  about: 'A four-point icy glint: a hot core inside a concave crystal star with a soft frost halo.',
  params: { radius: 0.78, core: 0.34, halo: 0.55, bend: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(uv);
  // Four concave sides meet in points along the axes: a cold crystal star.
  float edge = pow(q.x + 1e-4, p_bend) + pow(q.y + 1e-4, p_bend) - pow(p_radius, p_bend);
  float dCore = r - p_core * p_radius;
  float aStar = fill(edge);
  float aCore = fillw(dCore, 0.3);
  // The halo only shows in soft themes; flat ones draw the crisp star alone.
  float aHalo = EDGE * p_halo * halo(max(dCore, 0.0), 0.5);
  float a = max(max(aStar, aCore), aHalo);
  vec3 col = mix(c2, c1, smoothstep(0.0, p_radius, r));
  col = mix(col, c0, aCore);
  return vec4(inked(col, edge), a);
}`,
});
