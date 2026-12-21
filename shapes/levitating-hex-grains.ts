// Shapes for earth.levitating-hex-grains: a honeycomb wall patch with corner nodes that reveals in a spreading
// wave as the rising grains lock into place. Colours come in as c0, c1 and c2 from the layer.
import { defineShape } from '../core/define.ts';

/** Honeycomb outlines and corner nodes drawn in effect units, lit by an outward wave and a front band. */
export const hexLattice = defineShape({
  name: 'levitating-hex-lattice',
  about: 'A honeycomb of point-up hexagon walls and corner nodes that reveals in a spreading wave.',
  thin: 'line',
  params: { cell: 0.42, reach: 2.4, line: 0.024, node: 0.05, band: 0.18, pulse: 0, lock: 1.02 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float s = p_cell * 1.7320508;
  vec2 period = s * vec2(1.0, 1.7320508);
  vec2 a = mod(p + 0.5 * period, period) - 0.5 * period;
  vec2 b = mod(p, period) - 0.5 * period;
  vec2 q = dot(a, a) < dot(b, b) ? a : b;
  vec2 v = abs(q);
  float wall = 0.5 * s - max(v.x, 0.5 * v.x + 0.8660254 * v.y);
  float r = length(p - q);
  float rd = r + p_cell * 0.72;
  float live = 1.0 - smoothstep(p_reach - p_band, p_reach, rd);
  float front = (1.0 - smoothstep(0.0, 0.40, abs(p_reach - rd - p_cell * 0.62))) * live;
  float nodeD = min(length(v - vec2(0.0, p_cell)), length(v - vec2(0.5 * s, 0.2886751 * s)));
  float invS = 1.0 / max(SIZE.x, 1e-4);
  float wallUv = wall * invS;
  float lineUv = p_line * invS;
  float lineA = stroke(wallUv, lineUv);
  float nodeR = p_node * invS;
  float nodeA = fillw(nodeD * invS - nodeR, max(nodeR * 2.4, 0.05));
  float glow = EDGE > 0.2 ? (0.42 * halo(wallUv, max(lineUv * 3.0, 0.028)) + 0.5 * halo(max(nodeD, 0.0) * invS, max(nodeR * 2.6, 0.05))) : 0.0;
  float sweep = (T - p_lock) / 0.55;
  float band = 0.0;
  if (sweep > 0.0 && sweep < 1.0) {
    float sr = (0.12 + 0.95 * sweep) * p_reach * 0.8;
    band = (1.0 - smoothstep(0.0, 0.42, abs(rd - sr))) * (1.0 - sweep);
  }
  float panel = EDGE > 0.2 ? 0.18 * halo(r, max(p_reach - p_cell * 0.5, 0.4)) * (0.6 + 0.4 * p_pulse + 0.8 * band) : 0.0;
  float wave = clamp(front + 0.35 * p_pulse + 1.3 * band, 0.0, 1.0);
  vec3 wallCol = mix(c0, c1, clamp(0.12 + 0.88 * wave, 0.0, 1.0));
  vec3 nodeCol = mix(c2, c1, clamp(0.15 + 0.85 * wave, 0.0, 1.0));
  vec3 panelCol = mix(c0, c1, 0.35);
  float wN = clamp(nodeA, 0.0, 1.0);
  vec3 col = mix(wallCol, nodeCol, wN);
  col = mix(col, panelCol, clamp(panel * 2.0, 0.0, 1.0) * (1.0 - wN) * (1.0 - lineA));
  float alpha = max(max(lineA, nodeA), max(glow, panel)) * live;
  return vec4(col, alpha);
}`,
});
