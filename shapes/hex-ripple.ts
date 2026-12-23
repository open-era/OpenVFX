// Hexagonal shield surface ripple: lights up individual hexagon cells across a curved shield patch in two
// expanding rings, cell by cell. Soft themes glow with translucent filled tiles and crisp borders; flat/pixel
// themes pop and shrink solid inked hexagon tiles cell by cell with zero ghosting or dithering.
import { defineShape } from '../core/define.ts';

export const hexRipple = defineShape({
  name: 'hex-ripple',
  about:
    'A curved patch of hexagon cells lighting up cell by cell in two expanding ripple rings: c0 primary shield energy, c1 hot impact core, c2 trailing ring accent.',
  params: {
    /** Radius of the first expanding ripple ring in uv units (0..0.8). */
    wave1: 0.35,
    /** Strength of the first ripple ring (0..1). */
    w1: 1,
    /** Radius of the second trailing ripple ring in uv units (0..0.8). */
    wave2: 0.12,
    /** Strength of the second ripple ring (0..1). */
    w2: 0.85,
    /** Half-width of each ripple band in uv units. */
    band: 0.145,
    /** Hexagon tiles across the quad radius (higher = finer honeycomb). */
    density: 4.3,
    /** Curvature of the shield surface receiving the blow (0 = flat, 1.4 = deep curved dome). */
    curve: 0.7,
    /** 1 for flat/pixel themes with no see-through paint; 0 for soft themes. */
    solid: 0,
  },
  glsl: `
struct HexTile { float edge; vec2 id; };
HexTile hexLookup(vec2 p) {
  const vec2 r = vec2(1.0, 1.7320508);
  const vec2 h = r * 0.5;
  vec2 a = mod(p, r) - h;
  vec2 b = mod(p - h, r) - h;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 q = abs(g);
  float edge = 0.5 - max(dot(q, vec2(0.5, 0.8660254)), q.x);
  return HexTile(edge, p - g);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cAmt = clamp(p_curve, 0.0, 1.4);

  // Curved shield surface facing the incoming +x blow: bows toward -x at origin and wraps back in +x at +/-y.
  vec2 curved = vec2(uv.x - cAmt * 0.22 * uv.y * uv.y, uv.y);
  float cr2 = min(dot(curved / 0.84, curved / 0.84), 0.94);
  float cz = sqrt(1.0 - cr2);
  vec2 dome = curved / (0.68 + 0.32 * cz);
  vec2 mapped = mix(uv, dome, min(cAmt, 1.0));

  float scale = max(p_density, 1.8);
  // Subtle per-play grid offset so different seeds light slightly different hex arrangements.
  vec2 gridOff = vec2(fract(PLAY * 3.71), fract(PLAY * 5.93)) * 0.4;
  HexTile tile = hexLookup(mapped * scale + gridOff);
  vec2 cellCenter = (tile.id - gridOff) / scale;
  float cellR = length(cellCenter);

  // Two distinct ripple waves evaluated at cellCenter so entire hexagon tiles light up cell by cell.
  float band1 = max(p_band, 0.04);
  float band2 = band1 * 0.88;
  float r1 = exp(-pow(abs((cellR - p_wave1) / band1), 2.0)) * p_w1;
  float r2 = exp(-pow(abs((cellR - p_wave2) / band2), 2.0)) * p_w2;

  // Keep the patch strictly inside the quad with generous border margin so nothing ever clips the quad edges.
  float patchMask = (1.0 - smoothstep(0.56, 0.74, cellR)) * (1.0 - smoothstep(0.75, 0.89, length(uv)));
  float jitter = 0.86 + 0.14 * hash21(floor(tile.id * 2.0 + 41.3));
  float lit = clamp((r1 + r2 * 0.92) * jitter, 0.0, 1.0) * patchMask;
  float secondShare = clamp(r2 / max(r1 + r2, 1e-4), 0.0, 1.0);

  // ---- Soft themes: luminous translucent hex tiles with crisp glowing lattice borders.
  float edgeUv = tile.edge / scale;
  float borderW = max(0.012, 0.072 / scale);
  float border = max(stroke(edgeUv, borderW), EDGE * 0.68 * halo(abs(edgeUv), borderW * 2.4)) * smoothstep(0.05, 0.22, lit);
  float interior = lit * (0.38 + 0.46 * lit) * smoothstep(0.0, 0.08, tile.edge);
  float softA = clamp(max(interior, border * (0.48 + 0.52 * lit)), 0.0, 1.0);
  vec3 baseCol = mix(c0, c2, secondShare * 0.68);
  vec3 softRgb = mix(baseCol, c1, clamp(lit * 0.65 + border * 0.45, 0.0, 1.0));

  // ---- Flat/pixel themes: crisp solid inked hex tiles that stay clearly hexagonal and snap cleanly off before
  // shrinking into stray ink specks or single pixels.
  float tileScale = clamp((lit - 0.26) / 0.44, 0.0, 1.0);
  float tileRad = 0.45 * (0.35 + 0.65 * tileScale);
  float dTile = (0.45 - tileRad + 0.045 - tile.edge) / scale;
  float minTile = PIXEL > 0.0 ? 1.4 * PIXEL : 2.3 * px;
  float tileOn = step(minTile, tileRad / scale) * step(0.32, lit);
  float aa = 0.65 * px + 1e-5;
  float flatA = (PIXEL > 0.0 ? fill(dTile) : 1.0 - smoothstep(-aa, aa, dTile)) * tileOn;
  vec3 flatCol = mix(baseCol, c1, step(0.74, lit) * 0.8);
  float inkD = dTile * max(1.0, 0.12 / max(tileRad / scale, 1e-4));
  vec3 flatRgb = inked(flatCol, inkD);

  return vec4(mix(softRgb, flatRgb, S), mix(softA, flatA, S));
}`,
});
