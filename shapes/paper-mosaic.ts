// Mosaic floor: a bordered rosette of square stones that arrives on a wave and wears away on a second one.
// Use it with space: 'ground'.
import { defineShape } from '../core/define.ts';

/**
 * A square mosaic of stones. Each stone pops in as the reveal front reaches it, a soft sheen band rides the front, and
 * the stones shrink away again on the exit wave. The pattern is a framed rosette: an alternating border, a diamond
 * heart in the accent, a primary diamond ring and a checked outer field.
 *
 * Colours: c0 the main stone (primary), c1 the dark border and checker (secondary), c2 the accent heart, corners and
 * border alternation (accent).
 */
export const mosaicFloor = defineShape({
  name: 'paper-mosaic',
  about: 'A framed geometrical mosaic floor that comes in on a wave with a sheen band and wears away on an exit wave.',
  params: { cells: 8, gap: 0.1, dirx: 0.7071, diry: 0.7071, front: 0, exit: 0, spread: 1.6, band: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(2.0, floor(p_cells + 0.5));
  float span = 0.9;
  float pitch = 2.0 * span / n;
  vec2 g = (uv + span) / pitch;
  if (g.x < 0.0 || g.y < 0.0 || g.x >= n || g.y >= n) return vec4(0.0);
  vec2 cell = floor(g);
  vec2 lp = g - cell - 0.5;
  vec2 cc = cell + 0.5 - 0.5 * n;

  // The reveal and exit fronts, in tiles along the wave direction.
  vec2 dir = vec2(p_dirx, p_diry);
  float lean = 0.5 * (abs(dir.x) + abs(dir.y));
  float reach = n * lean;
  float w = max(p_spread, 0.05);
  float F = mix(-reach - 0.5, reach + p_spread, p_front);
  float G = mix(-reach - 0.5, reach + p_spread, p_exit);
  float along = dot(cc, dir);
  float show = clamp((F - along) / w, 0.0, 1.0);
  float leave = clamp((G - along) / w, 0.0, 1.0);
  float sc = smoothstep(0.0, 0.45, show) * (1.0 - smoothstep(0.55, 1.0, leave));
  if (sc <= 0.001) return vec4(0.0);

  // The mosaic pattern: framed border, diamond heart, primary ring, checked field.
  float edge = min(min(cell.x, n - 1.0 - cell.x), min(cell.y, n - 1.0 - cell.y));
  float parity = mod(cell.x + cell.y, 2.0);
  vec2 ctr = abs(cell + 0.5 - 0.5 * n);
  float ring = floor(ctr.x + ctr.y + 0.5);
  vec3 col;
  if (edge < 0.5) col = parity < 0.5 ? c1 : c2;
  else if (ring < 1.5) col = c2;
  else if (ring < 2.5) col = parity < 0.5 ? c0 : c1;
  else if (ring < 3.5) col = c0;
  else if (ring < 4.5) col = c2;
  else col = parity < 0.5 ? c0 : c1;

  // A sheen band rides the reveal front, picking the stones it crosses up in the accent.
  float pd = along - (F - 0.35 * p_spread);
  float hot = clamp(1.0 - abs(pd) / max(0.55 * p_band * w, 0.05), 0.0, 1.0);
  float inBand = EDGE > 0.2 ? smoothstep(0.0, 0.6, hot) : step(0.55, hot);
  col = mix(col, c2, 0.6 * inBand);
  col *= 1.0 + EDGE * 0.45 * inBand;

  // Soft styles vary each stone a little so the floor reads as stone and not as a chart.
  float vary = EDGE > 0.2 ? 0.86 + 0.28 * hash21(cell + vec2(3.7, 9.1)) : 1.0;
  col *= vary;

  // Joints stay at least one art pixel wide in the pixel theme.
  float gm = max(p_gap, 1.25 * PIXEL / pitch);
  float hw = 0.5 * (1.0 - gm) * sc;
  float cr = 0.14 * hw;
  vec2 q = abs(lp) - vec2(hw) + cr;
  float d = (length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - cr) * pitch;

  // Soft light from the upper left bevels each stone.
  float bevel = clamp(0.5 - 0.55 * (lp.x + lp.y) / max(hw, 0.02), 0.0, 1.0);
  col *= 1.0 + EDGE * 0.3 * (bevel - 0.5);

  float a = fillw(d, 0.5 * pitch);
  float spill = EDGE * 0.28 * inBand * halo(max(d, 0.0), 0.55 * pitch) * step(0.02, sc);
  return vec4(inked(col, d), max(a, spill));
}`,
});
