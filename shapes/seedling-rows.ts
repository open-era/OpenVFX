// Shape for the terraced seedbed drawn in the flat 2D projection: the stepped soil rows that the 3D view
// builds as a real stepped solid. Each band is one row's front wall and lit shelf, with the planting furrow
// along the lip where the seedlings stand.
import { defineShape } from '../core/define.ts';

/**
 * A low terraced seedbed of stepped soil rows seen straight on: c0 is the lit soil shelf, c1 the shaded front
 * wall and soil grain, c2 the bright planting furrow along each row's lip.
 */
export const seedBed = defineShape({
  name: 'seedling-rows-bed',
  about: 'A terraced soil seedbed of stepped rows: c0 lit shelves, c1 shaded front walls and grain, c2 furrow light.',
  params: {
    /** Half-width of the quad in effect units. */
    qx: 1.6,
    /** Half-height of the quad in effect units. */
    qy: 1.1,
    /** Screen height of the quad's centre in effect units. */
    cy: 1.1,
    /** Number of terraced rows. */
    rows: 3,
    /** Screen height of the first row's planting furrow. */
    first: 0.26,
    /** Screen height between successive rows and the height of each terrace step. */
    step: 0.34,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 g = vec2(uv.x * p_qx, p_cy + uv.y * p_qy);
  float stepY = max(p_step, 0.02);
  float v = (g.y - p_first + 0.55 * stepY) / stepY;
  float r = floor(v);
  float f = v - r;
  if (r < -0.5 || r > p_rows - 0.5) return vec4(0.0);
  // Softly rounded, slightly uneven bed ends.
  float wobble = 0.022 * sin(g.y * 10.0 + r * 1.9) + 0.02 * (vnoise(vec2(g.y * 6.0, r * 2.7)) - 0.5);
  float halfW = p_qx - 0.07 + wobble;
  float dX = abs(g.x) - halfW;
  float dY0 = 0.015 - g.y;
  float dY1 = g.y - (p_first + (p_rows - 1.0) * stepY + 0.47 * stepY);
  float d = max(max(dX, dY0), dY1);
  if (d > 0.08) return vec4(0.0);
  // Each row: shaded front wall below the planting lip, lit shelf above it.
  float wall = 1.0 - smoothstep(0.46, 0.56, f);
  float furrow = smoothstep(0.53, 0.58, f) * (1.0 - smoothstep(0.58, 0.67, f));
  float grain = vnoise(g * vec2(9.0, 13.0)) * 0.6 + vnoise(g * vec2(21.0, 26.0)) * 0.4;
  vec3 soil = mix(c0, c1, wall * 0.85);
  soil = mix(soil, c1, (0.1 + 0.2 * wall) * (0.4 + 0.6 * grain));
  soil = mix(soil, c2, 0.4 * furrow + 0.14 * wall * grain);
  return vec4(inked(soil, d), fillw(d, 0.25));
}`,
});
