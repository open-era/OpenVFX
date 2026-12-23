// Shapes for ambient.platform-edge-tactile-strips:
// - tactileTileStrip: modular platform tactile paving strip with front safety nosing and tile joints (space: 'ground')
// - truncatedDomes: raised blister grid of truncated tactile domes with raking shadows and cascading sun-top glints (space: 'ground')
// - rakingSunbeam: slanted low winter sunbeam sweeping smoothly along the dome row (space: 'view')
import { defineShape } from '../core/define.ts';

export const tactileTileStrip = defineShape({
  name: 'tactile-tile-strip',
  about:
    'A modular platform tactile paving strip for space: "ground" with matte tile bed (c0), front safety nosing band (c1) and sliding raking light lip (c2).',
  params: {
    /** Half-width of the strip inside the quad. */
    halfW: 0.88,
    /** Half-depth of the strip inside the quad. */
    halfH: 0.44,
    /** Number of light sweeps per period (whole number 1..3). */
    passes: 1,
    /** Strength of the raking light sheen along the edge lip. */
    glint: 1.0,
    /** Relief shadow depth along the recessed tile lip. */
    relief: 1.0,
  },
  thin: '',
  glsl: `
float sdBoxT(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - (b - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float dTile = sdBoxT(uv, vec2(p_halfW, p_halfH), 0.06);
  float bodyA = fill(dTile);

  // Modular paving tile joints dividing the strip into four clean square tiles along x
  float jointX = abs(fract((uv.x + p_halfW) / max(p_halfW * 0.5, 0.1)) - 0.5) * 2.0;
  float jointLine = 1.0 - smoothstep(0.0, 0.06, 1.0 - jointX);

  // Bold safety warning nosing band along the lower platform edge lip (uv.y near -p_halfH)
  float lipBandH = p_halfH * 0.34;
  float dNosing = sdBoxT(uv - vec2(0.0, -p_halfH + lipBandH * 0.56), vec2(p_halfW - 0.03, lipBandH * 0.48), 0.03);
  float nosingA = fillw(dNosing, 0.08);

  // Subtle recessed inner guide rib along the top border
  float dGuide = abs(uv.y - (p_halfH - 0.065)) - max(0.022, PIXEL * 0.85);
  float guideA = fillw(dGuide, 0.06) * step(abs(uv.x), p_halfW - 0.06);

  // Sliding winter raking light sweeping smoothly along x (seamless wrap across U)
  float nPass = max(1.0, floor(p_passes + 0.5));
  float ph = fract(U * nPass);
  float sweepX = -p_halfW * 1.35 + p_halfW * 2.70 * ph;
  float beam = exp(-pow(abs((uv.x - sweepX) / max(p_halfW * 0.36, 0.12)), 2.0));
  float endFade = smoothstep(0.0, 0.10, ph) * (1.0 - smoothstep(0.90, 1.0, ph));
  float raking = beam * endFade * clamp(p_glint, 0.25, 2.0);

  // Cast lip shadow darkening the groove just behind the front nosing
  float lipShadow = smoothstep(-p_halfH + lipBandH * 0.9, -p_halfH + lipBandH * 1.45, uv.y)
                  * (1.0 - smoothstep(-p_halfH + lipBandH * 1.45, -p_halfH + lipBandH * 2.1, uv.y));

  // Tile surface: solid matte c0 (secondary) paving, bold c1 (primary) safety edge nosing, c2 (accent) raking sun sheen & guide rib
  vec3 tileCol = c0 * (0.76 - 0.22 * jointLine - 0.18 * lipShadow * clamp(p_relief * 0.6, 0.2, 1.0));
  tileCol = mix(tileCol, c1 * 0.96, nosingA * 0.92);
  tileCol = mix(tileCol, c2 * 0.95, guideA * 0.85);
  tileCol = mix(tileCol, c2 * min(1.35, 0.95 + 0.35 * p_glint), clamp(raking * 0.48, 0.0, 0.78));

  float edgeGuard = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * 0.36 * halo(max(dTile, 0.0), 0.12) * edgeGuard;
  float a = clamp(max(bodyA, bloom), 0.0, 1.0);
  vec3 col = mix(c1, inked(tileCol, dTile), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

export const truncatedDomes = defineShape({
  name: 'truncated-domes',
  about:
    'A field of raised truncated tactile domes for space: "ground" with cast relief shadows and cascading sunbeam top-flashes (c0 dome wall, c1 lit crown, c2 peak glint).',
  params: {
    /** Half-width of the dome field inside the quad. */
    halfW: 0.82,
    /** Half-depth of the dome field inside the quad. */
    halfH: 0.26,
    /** Vertical offset inside the quad so domes sit behind the front safety nosing. */
    offsetY: 0.08,
    /** Number of dome columns along the strip (5..12). */
    cols: 8,
    /** Number of dome rows deep (2..3). */
    rows: 2,
    /** Dome relief height controlling cast shadow length & rim contrast (0.35..2.0). */
    height: 1.0,
    /** Strength of the sliding dome-top flash (0.3..2.0). */
    glint: 1.0,
    /** Number of raking sunbeam sweeps per period (whole number 1..3). */
    passes: 1,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y - p_offsetY);
  if (abs(p.x) > p_halfW + 0.08 || abs(p.y) > p_halfH + 0.08) return vec4(0.0);

  float cols = max(3.0, floor(p_cols + 0.5));
  float rows = max(1.0, floor(p_rows + 0.5));
  float cellW = (p_halfW * 2.0) / cols;
  float cellH = (p_halfH * 2.0) / rows;

  float ix = clamp(floor((p.x + p_halfW) / max(cellW, 1e-4)), 0.0, cols - 1.0);
  float iy = clamp(floor((p.y + p_halfH) / max(cellH, 1e-4)), 0.0, rows - 1.0);
  vec2 center = vec2(-p_halfW + (ix + 0.5) * cellW, -p_halfH + (iy + 0.5) * cellH);
  vec2 lp = p - center;

  float baseR = min(cellW, cellH) * 0.38;
  baseR = max(baseR, PIXEL * 1.45);
  float topR = baseR * 0.60;

  // Low raking winter sun sweeps smoothly left-to-right across the dome columns
  float nPass = max(1.0, floor(p_passes + 0.5));
  float ph = fract(U * nPass);
  float sweepX = -p_halfW * 1.35 + p_halfW * 2.70 * ph;
  float dx = center.x - sweepX;
  float endFade = smoothstep(0.0, 0.10, ph) * (1.0 - smoothstep(0.90, 1.0, ph));
  float waveHit = exp(-pow(abs(dx / max(cellW * 1.35, 0.12)), 2.0)) * endFade;
  // Trailing shadow behind the lip after the sunbeam slides past
  float inShadow = smoothstep(0.0, cellW * 2.2, -dx) * endFade;

  // Raking cast shadow offset right/slightly back proportional to domeHeight
  vec2 shOff = vec2(baseR * 0.42 * p_height, -baseR * 0.22 * p_height);
  float dShadow = length(lp - shOff) - baseR * 0.96;
  float shadowA = fillw(dShadow, max(baseR * 0.7, 0.08)) * (1.0 - fillw(length(lp) - baseR, 0.06));

  float r = length(lp);
  float dDome = r - baseR;
  float dTop = r - topR;
  float domeA = fillw(dDome, max(baseR * 0.65, 0.09));
  float topA = fillw(dTop, max(topR * 0.65, 0.07));

  // Directional raking highlight on the sunward slope of each truncated dome
  float sunSlope = clamp(-lp.x / max(baseR, 0.02) * 0.55 + lp.y / max(baseR, 0.02) * 0.35 + 0.35, 0.0, 1.0);
  float reliefContrast = clamp(0.45 + 0.35 * p_height, 0.3, 1.2);
  float flash = clamp(waveHit * p_glint, 0.0, 1.5);

  // Sloped dome wall in c0 (primary), flat truncated top in c1 (accent) flaring hot to c2 (core) as sun sweeps across
  vec3 wallCol = c0 * (0.52 + 0.48 * sunSlope * reliefContrast) * (1.0 - 0.28 * inShadow);
  vec3 crownCol = mix(c1 * (0.78 - 0.22 * inShadow), c2, clamp(0.22 + 0.75 * flash, 0.0, 0.98));
  vec3 domeCol = mix(wallCol, crownCol, topA * 0.92);

  // Subtle peak specular halo on the flashing domes (soft themes only)
  float flashHalo = EDGE * 0.55 * flash * halo(max(dTop, 0.0), baseR * 1.15 + 0.04);
  // Crisp cast relief shadow tinted with darkened c0 so recolour reaches it cleanly
  vec3 shCol = c0 * 0.26;
  float shMask = shadowA * (EDGE > 0.2 ? 0.52 : 0.82) * clamp(0.45 + 0.4 * p_height, 0.35, 1.0);

  float a = clamp(max(max(domeA, shMask), flashHalo), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  float inkD = dDome * max(1.0, 0.14 / max(baseR, 0.04));
  vec3 inkedDome = inked(domeCol, inkD);
  vec3 baseMix = mix(shCol, inkedDome, clamp(domeA / max(max(domeA, shMask), 1e-4), 0.0, 1.0));
  vec3 finalCol = mix(c2, baseMix, clamp(max(domeA, shMask) / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

export const rakingSunbeam = defineShape({
  name: 'raking-sunbeam',
  about: 'A slanted low winter sunbeam band sliding across the tactile tile surface for space: "ground" (c0 beam, c1 hot core, c2 outer rim).',
  params: {
    /** Half-width matching tactileTileStrip. */
    halfW: 0.88,
    /** Half-depth matching tactileTileStrip. */
    halfH: 0.44,
    /** Number of sweeps per period (whole number 1..3). */
    passes: 1,
    /** Strength of the sunbeam glint (0.3..2.0). */
    glint: 1.0,
    /** Slant angle factor of the low winter sunbeam. */
    slant: 0.55,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float nPass = max(1.0, floor(p_passes + 0.5));
  float ph = fract(U * nPass);
  float sweepX = -p_halfW * 1.15 + p_halfW * 2.30 * ph;
  float env = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.86, 1.0, ph));

  // Slanted coordinate along the low raking winter beam, clipped cleanly to the tile strip bounds
  float bx = (uv.x - sweepX) - uv.y * p_slant;
  float halfW = 0.16 + 0.06 * clamp(p_glint, 0.3, 1.8);
  float inY = 1.0 - smoothstep(p_halfH - 0.04, p_halfH, abs(uv.y));
  float inX = 1.0 - smoothstep(p_halfW - 0.05, p_halfW, abs(uv.x));
  float tileMask = inY * inX;

  if (EDGE <= 0.2) {
    // Flat themes: two crisp parallel slanted comic light-sheen bars clipped neatly inside the tile strip
    float w1 = max(halfW * 0.32 * env, PIXEL * 0.9);
    float w2 = max(halfW * 0.15 * env, PIXEL * 0.8);
    float d1 = abs(bx) - w1;
    float d2 = abs(bx - halfW * 0.72) - w2;
    float clipFlat = step(abs(uv.y), p_halfH - 0.015) * step(abs(uv.x), p_halfW - 0.015);
    float a = max(fillw(d1, 0.07), fillw(d2, 0.07)) * clipFlat * step(0.08, env);
    vec3 col = mix(c0, c1, fillw(d1, 0.07) * 0.78);
    return vec4(col, a);
  }

  // Soft themes: translucent low winter sunbeam glaze with fine ray striations so domes stay sharp inside the beam
  float ray = exp(-pow(abs(bx / max(halfW, 0.05)), 2.0));
  float rays = 0.78 + 0.22 * cos(bx * 24.0 + uv.y * 4.0);
  float a = clamp(ray * rays * tileMask * env * (0.20 + 0.14 * clamp(p_glint, 0.3, 1.8)), 0.0, 0.56);
  vec3 col = mix(c2, mix(c0, c1, ray * 0.55), clamp(ray + 0.35, 0.0, 1.0));
  return vec4(col, a);
}`,
});
