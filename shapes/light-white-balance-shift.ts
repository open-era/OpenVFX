// Shapes for light.white-balance-shift: a low hanging tungsten lamp wash cone and a table-top hearth light pool.
// Both animate with exact 2*pi periodicity in U so sustained loops close seamlessly, stay strictly inside their quads
// with zero flat-edge clipping, and draw crisp layered cel-shaded light rays in flat themes (p_solid > 0.5).
import { defineShape } from '../core/define.ts';

/**
 * Downward tungsten lamp wash cone: warm filament cap near the top spreading outward into a wide honey wash
 * with diagonal light shafts toward the table below. As the lamp dims gently each breath, the wash spreads wider.
 * c0 = primary honey wash, c1 = secondary outer wall-warming spill, c2 = accent warm inner core & rays.
 */
export const lampWashCone = defineShape({
  name: 'lamp-wash-cone',
  about: 'A hanging tungsten lamp light cone whose warm wash spreads wider as the filament gently dims.',
  thin: '',
  params: {
    gain: 1,
    spread: 1,
    glow: 1,
    dim: 1,
    cycles: 1,
    solid: 0,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ph = U * 6.2831853 * p_cycles + p_phase * 6.2831853;
  // Exact periodic breath: 0 at U=0 and U=1, 1 at U=0.5 (when lamp dims slightly and wash spreads wider).
  float br = 0.5 - 0.5 * cos(U * 6.2831853);
  float dimPull = br * p_dim;

  // Height along cone: 0 at lamp hood (+0.48), 1 at table level (-0.48).
  float hT = clamp((0.48 - uv.y) / 0.96, 0.0, 1.0);
  // Wide inviting wash cone that visibly flares wider as the filament dims.
  float topW = 0.13 + 0.035 * p_glow;
  float botW = clamp((0.44 + 0.13 * p_spread) * (1.0 + 0.15 * dimPull), 0.3, 0.68);
  float halfW = mix(topW, botW, pow(hT, 0.8));
  float wave = 0.028 * sin(hT * 7.2 - ph);

  // Curved bottom apron so the cone wraps warmly onto the oval table pool instead of cutting flat like a solid bell.
  float xNorm = uv.x / max(halfW, 0.05);
  float botCurve = -0.46 - 0.11 * max(0.0, 1.0 - xNorm * xNorm * 0.85);
  float dx = abs(uv.x) - (halfW + wave * hT);
  float dTop = uv.y - 0.48;
  float dBot = botCurve - uv.y;
  float dy = max(dTop, dBot);
  float d = length(max(vec2(dx, dy), vec2(0.0))) + min(max(dx, dy), 0.0) - 0.07;

  // Soft internal colour-temperature waves & angled light rays fanning down from the bulb.
  float tempWave = 0.5 + 0.5 * sin(hT * 8.5 - ph + cos(uv.x * 5.0) * 0.4);
  float rays = 0.5 + 0.5 * cos(xNorm * 9.424778 + sin(ph) * 0.45);
  float centerT = clamp(1.0 - abs(xNorm), 0.0, 1.0);

  if (p_solid > 0.5) {
    // Flat themes (toon/pixel): luminous cel-shaded light shaft with fanned rays and stepped warmth bands.
    float outer = fill(d);
    float midWash = fill(abs(uv.x) - halfW * (0.68 + 0.06 * dimPull)) * outer;
    float rayMask = fill(abs(uv.x) - halfW * 0.85) * outer * step(0.58, rays * (1.0 - 0.32 * hT) + 0.15 * tempWave);
    float coreRay = fill(abs(uv.x) - halfW * (0.28 + 0.07 * p_glow)) * outer * smoothstep(-0.5, 0.05, uv.y);
    vec3 col = mix(c1, c0, midWash);
    col = mix(col, c2, clamp(coreRay + rayMask * 0.55 * step(0.35, centerT), 0.0, 1.0));
    return vec4(inked(col, d), outer);
  }

  // Soft themes: velvety volumetric tungsten cone with guaranteed zero quad-edge clipping.
  float quadSafe = (1.0 - smoothstep(0.66, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.66, 0.98, abs(uv.y)));
  float feather = 0.14 + 0.1 * p_glow;
  float coneA = smoothstep(feather, -0.1, d);
  // Warm bulb bloom near the top softens when dimmed while the lower honey wash spreads richer & wider.
  float lampDist = length((uv - vec2(0.0, 0.42)) * vec2(1.0, 1.25));
  float bulbBloom = exp(-pow(abs(lampDist / (0.22 + 0.11 * p_glow)), 2.0)) * (1.0 - 0.24 * min(dimPull, 1.6));
  float lowerRich = smoothstep(0.12, 0.88, hT) * (0.65 + 0.35 * dimPull);

  float a = clamp((coneA * (0.46 + 0.22 * tempWave + 0.14 * rays * centerT) * (0.58 + 0.34 * p_gain) * (0.66 + 0.34 * lowerRich) + bulbBloom * 0.58) * quadSafe, 0.0, 0.94);
  vec3 col = mix(c1, c0, clamp(centerT * 0.78 + (1.0 - hT) * 0.28, 0.0, 1.0));
  col = mix(col, c2, clamp(bulbBloom * 0.88 + centerT * (1.0 - hT) * 0.36 * tempWave, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Wide table-top hearth wash pool: generous oval pool of honey light clinging to the table with concentric
 * colour-temperature rings expanding outward to warm the room as the lamp dims.
 * c0 = secondary outer honey spill, c1 = primary warm table wash, c2 = accent inner porcelain plate glint ring.
 */
export const tableHearthPool = defineShape({
  name: 'table-hearth-pool',
  about: 'A wide oval pool of warm lamplight with concentric colour-temperature wash rings spreading outward.',
  thin: '',
  params: {
    gain: 1,
    rings: 3,
    glow: 1,
    dim: 1,
    cycles: 1,
    solid: 0,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ph = U * 6.2831853 * p_cycles + p_phase * 6.2831853;
  float br = 0.5 - 0.5 * cos(U * 6.2831853);
  float swell = 1.0 + 0.13 * p_dim * br;

  float r = length(uv) / (0.62 * swell);
  float d = (r - 1.0) * 0.56;
  float bands = 0.5 + 0.5 * cos(r * 6.2831853 * p_rings - ph);

  if (p_solid > 0.5) {
    float outer = fill(d);
    float mid = fill(d + 0.18);
    float plateRing = clamp(fill(abs(r - 0.44) - 0.07), 0.0, 1.0) * outer;
    float outerBand = clamp(fill(abs(r - 0.78) - 0.055), 0.0, 1.0) * outer * step(0.42, bands);
    vec3 col = mix(c0, c1, mid);
    col = mix(col, c2, clamp(plateRing + outerBand * 0.7, 0.0, 1.0));
    return vec4(inked(col, d), outer);
  }

  float quadSafe = (1.0 - smoothstep(0.64, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.64, 0.98, abs(uv.y)));
  float feather = 0.15 + 0.1 * p_glow;
  float poolA = smoothstep(feather, -0.14, d);
  float inner = (1.0 - smoothstep(0.16, 0.92, r));
  float plateGlint = exp(-pow(abs((r - 0.44) / 0.14), 2.0)) * (0.62 + 0.38 * bands);
  float wallSpill = exp(-pow(abs((r - 0.82) / 0.16), 2.0)) * (0.45 + 0.55 * br * min(p_dim, 1.5));
  float a = clamp((poolA * (0.56 + 0.24 * bands) * (0.56 + 0.34 * p_gain) + plateGlint * 0.36 + wallSpill * 0.28) * quadSafe, 0.0, 0.92);
  vec3 col = mix(c0, c1, clamp(inner * 0.85, 0.0, 1.0));
  col = mix(col, c2, clamp(plateGlint * 0.74 + (1.0 - r) * 0.25, 0.0, 1.0));
  return vec4(col, a);
}`,
});
