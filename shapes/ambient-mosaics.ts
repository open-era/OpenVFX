// Mosaic shapes: a plaza of square stones that a wave crosses. Use them with space: 'ground'.
import { defineShape } from '../core/define.ts';

/**
 * A square grid of stones that a diagonal wave flips over. Each stone turns on its edge (it narrows to a sliver and
 * widens again) as the wave's front touches its leading corner, showing its old face first and its new face after.
 * The stones grow in along the wave's direction before it and shrink away along it after. Mode 0 draws the stones;
 * mode 1 draws only the bright band at the wave's front, over them.
 *
 * Mode 0 colours: c0 the new face (c2 on a third of the stones), c1 the old face, c2 also the glow of a stone mid-turn. Mode 1: c0 the hot middle of the
 * band, c1 its edges.
 */
export const stoneFlip = defineShape({
  name: 'stone-flip',
  about: 'A grid of square stones flipped by a diagonal wave: old face, new face, a bright band at the front.',
  params: { cells: 8, fit: 0.1, mode: 0, dirx: 0.7071, diry: 0.7071, front: 0, spread: 2.5, band: 1.2, open: 0, exit: 0 },
  glsl: `// A blend between two colours in soft styles; a clean switch in flat ones, which have no in-between colours.
float tone(float lo, float hi, float x) {
  return EDGE > 0.2 ? smoothstep(lo, hi, x) : step(0.5 * (lo + hi), x);
}

vec4 shape(vec2 uv) {
  float n = p_cells;
  float span = 0.9;
  float pitch = 2.0 * span / n;
  vec2 g = (uv + span) / pitch;
  vec2 cell = clamp(floor(g), 0.0, n - 1.0);
  vec2 cc = cell + 0.5 - 0.5 * n;
  vec2 lp = g - cell - 0.5;
  vec2 dir = vec2(p_dirx, p_diry);
  float lean = 0.5 * (abs(dir.x) + abs(dir.y));
  float reach = n * lean;

  // The wave's front, in tiles along its direction, runs from before the first stone to past the last.
  float F = mix(-reach - 0.5, reach + p_spread, p_front);

  if (p_mode > 0.5) {
    // The band: a bright stripe across the plaza at the front, hot in the middle.
    float pd = dot(g - 0.5 * n, dir) - (F - 0.3 * p_spread);
    float inside = step(abs(uv.x), span) * step(abs(uv.y), span);
    float d = (abs(pd) - 0.5 * p_band) * pitch;
    float hot = 1.0 - clamp(abs(pd) / max(0.5 * p_band, 0.001), 0.0, 1.0);
    vec3 col = mix(c1, c0, tone(0.2, 0.7, hot));
    float a = max(fillw(d, 0.5 * pitch), EDGE * 0.5 * halo(max(d, 0.0), 1.2 * pitch));
    return vec4(col, a * inside * step(0.001, p_band));
  }

  // The stones grow in along the wave's direction, then shrink away along it.
  float along = dot(cc, dir) + reach;
  float span2 = 2.0 * reach + 2.0;
  float grow = clamp((p_open * span2 - along) / 2.0, 0.0, 1.0);
  float leave = 1.0 - clamp((p_exit * span2 - along) / 2.0, 0.0, 1.0);
  float sc = min(grow, leave);

  // The flip: begins when the front touches the stone's leading corner and is done p_spread tiles later.
  float lead = dot(cc, dir) - lean;
  float k = clamp((F - lead) / p_spread, 0.0, 1.0);
  float wx = abs(cos(3.14159265 * k));
  float turning = sin(3.14159265 * k);

  // Pixel art keeps a joint at least one art pixel wide, or the stones fuse into slabs.
  float hw = 0.5 * (1.0 - max(p_fit, 1.3 * PIXEL / pitch)) * sc;
  float cr = 0.12 * hw;
  vec2 q = abs(lp) - vec2(hw * max(wx, 0.04), hw) + cr;
  float d = (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cr) * pitch;

  // Every stone is a little different in tone in soft styles, so the plaza reads as stone and not as a chart.
  float vary = EDGE > 0.2 ? 0.88 + 0.24 * hash21(cell + 3.7) : 1.0;
  // A third of the stones turn up in the second pale tone, so the new floor is a mosaic of two.
  vec3 pale = hash21(cell + 9.1) < 0.33 ? c2 : c0;
  vec3 face = (k < 0.5 ? c1 : pale) * vary;
  vec3 col = mix(face, c2, tone(0.35, 0.9, turning));
  // Soft light on a stone's upper left edge.
  col += EDGE * 0.12 * (1.0 - smoothstep(-0.45, 0.2, lp.x + lp.y)) * wx;
  float spill = EDGE * 0.35 * turning * halo(max(d, 0.0), 0.5 * pitch) * smoothstep(0.3, 1.0, sc);
  return vec4(inked(col, d), max(fillw(d, 0.5 * pitch) * step(0.4, sc), spill));
}`,
});
