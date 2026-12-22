// Folded tile waves: a panel of creased square tiles crossed by travelling colour waves.
import { defineShape } from '../core/define.ts';

/**
 * A panel of square tiles, each folded along one diagonal into two creased faces that tilt opposite ways.
 * A travelling palette wave cycles through the role colours (`c0`, `c1`, `c2`) across the panel; the phase is
 * offset slightly per face and per tile so the colour visibly bends at every crease, and the fold deepens where
 * a wave crest crosses a tile. `open` folds every tile flat to its crease (0) or spreads it fully open (1).
 *
 * Mode 0 draws the tile faces with their shaded folds, crease lines and colour waves.
 * Mode 1 draws the bright crest bands riding the same wave over the tile faces.
 */
export const foldedTileWaves = defineShape({
  name: 'folded-tile-waves',
  about: 'A folded panel of creased square tiles with colour waves travelling across its faces.',
  params: {
    mode: 0,
    cells: 5,
    front: 0,
    cycles: 1.7,
    dirx: 0.825,
    diry: 0.565,
    fold: 1,
    crest: 0.38,
    open: 1,
    salt: 0,
    phase: 0,
  },
  thin: 'open',
  glsl: `const float FT_TAU = 6.28318530718;

float ftWave(float s) {
  return 0.5 + 0.5 * cos(FT_TAU * s);
}

vec3 ftPalette(float s) {
  float t = fract(s) * 3.0;
  if (t < 1.0) return mix(c0, c1, t);
  if (t < 2.0) return mix(c1, c2, t - 1.0);
  return mix(c2, c0, t - 2.0);
}

vec4 shape(vec2 uv) {
  float n = clamp(floor(p_cells + 0.5), 3.0, 9.0);
  float span = 0.90;
  float pitch = 2.0 * span / n;
  vec2 g = (uv + span) / pitch;
  if (g.x < 0.0 || g.y < 0.0 || g.x >= n || g.y >= n) return vec4(0.0);
  vec2 cell = clamp(floor(g), vec2(0.0), vec2(n - 1.0));
  vec2 f = g - cell;

  // Square tile with a narrow seam between neighbours.
  float gap = max(0.055 * pitch, 1.25 * PIXEL);
  float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * pitch;
  float dTile = gap - edge;
  float detail = 0.5 * pitch;
  float tileMask = fillw(dTile, detail);
  if (tileMask <= 0.001) return vec4(0.0);

  // Fold crease along one diagonal, alternating by tile parity.
  float parity = step(0.25, fract((cell.x + cell.y) * 0.5));
  float dc = parity > 0.5 ? (f.x - f.y) : (f.x + f.y - 1.0);
  float side = dc >= 0.0 ? 1.0 : -1.0;
  float perp = abs(dc) * 0.70710678 * pitch;
  float creaseMax = 0.70710678 * pitch;
  float foldMask = fillw(perp - creaseMax * clamp(p_open, 0.0, 1.0), detail);
  if (foldMask <= 0.001) return vec4(0.0);

  // Wave phase across the panel. Faces and tiles carry a small offset so colour bends at each crease.
  vec2 dir = vec2(p_dirx, p_diry);
  dir /= max(length(dir), 0.0001);
  float proj = dot(uv, dir) / span;
  float cellHash = hash21(cell + vec2(fract(p_salt * 13.7) * 31.0, fract(p_salt * 7.3) * 23.0));
  float tileProj = dot((cell + 0.5 - 0.5 * n) * pitch, dir) / span;
  float s = proj * p_cycles - p_front + p_phase + (cellHash - 0.5) * 0.04;
  float sFace = s + side * 0.06 * p_fold + (cellHash - 0.5) * 0.02;
  float wv = ftWave(s);
  float wl = ftWave(tileProj * p_cycles - p_front + p_phase);
  float relief = clamp(p_fold, 0.05, 2.4) * (0.62 + 0.75 * wl);

  // Fold lighting: the two faces tilt opposite ways from the crease, and the wave deepens the fold.
  vec2 perpDir = parity > 0.5 ? vec2(0.70710678, -0.70710678) : vec2(0.70710678, 0.70710678);
  vec2 lamp = normalize(vec2(-0.55, 0.83));
  float lit = clamp(0.5 + 0.5 * dot(perpDir * side, lamp) * relief * 1.05, 0.0, 1.0);
  if (EDGE <= 0.2) lit = step(0.44, lit);
  float tone = mix(0.72, 1.14, lit);

  float creaseW = max(0.010, 0.8 * PIXEL);
  float crease = stroke(perp, creaseW);

  if (p_mode > 0.5) {
    // Bright crest bands riding the same wave over the folded faces.
    float hot = smoothstep(1.0 - p_crest, 1.0, wv);
    float band = hot * tileMask * foldMask;
    if (EDGE <= 0.2) band = step(0.42, band);
    if (band <= 0.001) return vec4(0.0);
    vec3 rgb = mix(c1, c0, smoothstep(0.25, 0.95, hot));
    rgb = mix(rgb, c0, crease * 0.85);
    rgb = clamp(rgb * mix(0.86, 1.12, lit), 0.0, 1.0);
    return vec4(rgb, band);
  }

  // Colour-cycling tile faces with shaded folds and bright creases.
  vec3 rgb = ftPalette(sFace);
  rgb = clamp(rgb * tone, 0.0, 1.0);
  vec3 creaseCol = clamp(mix(rgb, c2, 0.62) * 1.12, 0.0, 1.0);
  rgb = mix(rgb, creaseCol, crease * 0.9);
  rgb = inked(rgb, dTile);
  return vec4(rgb, tileMask * foldMask);
}`,
});
