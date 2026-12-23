// Polar cap dark spot spread shapes: the wind-swept polar ice shelf with distinct,
// wind-fanned dark mineral spots and meltwater rims, plus the faceted windward bare ridge.
import { defineShape } from '../core/define.ts';

/**
 * Polar ice cap shelf with distinct wind-fanned dark mineral spots and glassy meltwater sheen rims.
 * c0 = icy polar cap crust (primary), c1 = spreading dark mineral spots (secondary),
 * c2 = meltwater sheen rim & frost fractures (accent).
 */
export const polarCapPatch = defineShape({
  name: 'polar-cap-patch',
  about: 'A wind-swept polar ice shelf where distinct elongated dark mineral spots nucleate downwind, creep outward and rim with meltwater sheen.',
  params: { spread: 0.75, spots: 5, rim: 1, close: 1, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_close < 0.005 || p_spread < 0.005) return vec4(0.0);
  float cl = clamp(p_close, 0.0, 1.0);
  float sp = clamp(p_spread, 0.0, 1.0);
  float seedA = fract(PLAY * 13.37) * 6.0;
  float seedB = fract(PLAY * 29.71) * 6.0;

  // Wind-carved glacier shelf: gentle organic perimeter so the ink outline stays even in flat themes.
  float capGrow = smoothstep(0.0, 0.56, sp);
  float erode = (1.0 - cl) * 0.86;
  float shelfN = fbm(vec2(uv.x * 1.45, uv.y * 1.95) + vec2(seedA, seedB)) - 0.5;
  float fanY = mix(1.32, 1.04, smoothstep(-0.75, 0.65, uv.x));
  vec2 capUv = vec2(uv.x * 0.94, uv.y * fanY);
  float capR = (0.8 + 0.16 * shelfN) * capGrow - erode;
  if (capR < 0.045) return vec4(0.0);
  float dCap = length(capUv) - capR;

  // Up to 8 wind-fanned dark mineral spots nucleating windward -> leeward across the pale cap.
  float spotCount = clamp(floor(p_spots + 0.5), 1.0, 8.0);
  float dSpots = 2.0;
  float kSmooth = 0.045;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < spotCount) {
      float fracIdx = (fi + 0.5) / spotCount;
      float rx = hash21(vec2(fi * 1.37 + 0.4, seedA + 1.1));
      float ry = hash21(vec2(fi * 2.23 + 0.8, seedB + 2.3));
      float rs = hash21(vec2(fi * 3.11 + 0.2, seedA + seedB));
      // Stagger across lower, centre and upper lanes so spots scatter naturally over the cap.
      float band = mod(fi, 3.0) - 1.0;
      float cx = mix(-0.54, 0.5, fracIdx) + (rx - 0.5) * 0.2;
      float laneY = (band * 0.27 + (ry - 0.5) * 0.22) * mix(0.68, 1.12, fracIdx);
      vec2 center = vec2(cx, laneY);
      float onset = 0.02 + 0.34 * fracIdx;
      float localG = clamp((sp - onset) / max(0.56 - onset * 0.28, 0.22), 0.0, 1.0);
      localG = localG * localG * (3.0 - 2.0 * localG);
      float rad = (0.095 + 0.088 * rs) * localG - erode * 0.34;
      if (rad > 0.004) {
        vec2 dv = uv - center;
        // Stretch downwind (+x) into a wind-driven dark dust fan with organic creeping fingers.
        float stretchX = dv.x > 0.0 ? 0.62 : 1.15;
        vec2 sd = vec2(dv.x * stretchX, dv.y * 1.12);
        float ang = atan(sd.y, sd.x);
        float fingers = fbm(vec2(dv.x * 4.2, dv.y * 5.6) + vec2(fi * 1.9 + seedA, seedB * 0.8)) - 0.47;
        float plume = 0.1 * cos(ang * 3.0 + fi * 2.1 + seedA);
        float dOne = length(sd) - rad * (1.0 + 0.52 * fingers + plume);
        float h = clamp(0.5 + 0.5 * (dSpots - dOne) / max(kSmooth, 0.002), 0.0, 1.0);
        dSpots = mix(dSpots, dOne, h) - kSmooth * h * (1.0 - h);
      }
    }
  }
  dSpots = max(dSpots, dCap + 0.028);

  // Meltwater sheen rim tracing the ragged boundary of each spreading dark spot.
  float rimW = max((0.024 + 0.032 * p_rim) * cl, PIXEL * 1.15);
  float dRim = abs(dSpots - rimW * 0.3) - rimW * 0.5;
  dRim = max(dRim, dCap + 0.008);

  // Wind-swept sastrugi frost texture & faint ice ridges across the pale polar cap plate.
  float sastrugi = fbm(vec2(uv.x * 2.6, uv.y * 8.0) + vec2(seedB, seedA));
  vec3 capCol = c0 * (0.86 + 0.26 * sastrugi);
  float crack = smoothstep(0.68, 0.84, abs(sastrugi - 0.5) * 2.2) * (0.3 + 0.22 * p_rim);
  capCol = mix(capCol, c2, crack * 0.42);

  // Dark mineral spot interior: deepened c1 with fine charcoal grit so it reads dark yet fully recolourable.
  float depthIn = clamp(-dSpots / max(0.18, 0.01), 0.0, 1.0);
  float grit = vnoise(uv * 12.0 + vec2(seedA * 1.4, seedB));
  vec3 spotCol = c1 * mix(0.9, 0.52, depthIn * 0.8 + grit * 0.2);

  // Glossy meltwater sheen rim in c2.
  vec3 rimCol = mix(c2, c0, 0.12 * (1.0 - EDGE));

  float capFill = fill(dCap);
  float spotFill = fillw(dSpots, 0.1);
  float rimFill = fillw(dRim, max(rimW * 2.2, 0.05));

  vec3 col = mix(capCol, spotCol, spotFill);
  col = mix(col, rimCol, rimFill * 0.94);

  // Soft icy halo in soft themes; clean solid cut in flat/pixel themes.
  float softHalo = EDGE * 0.38 * p_bloom * halo(max(dCap, 0.0), 0.15) * cl;
  float rimGlow = EDGE * 0.36 * p_bloom * halo(max(dRim, 0.0), 0.085) * capFill;
  col = mix(col, c2, rimGlow * 0.52);

  float capBaseA = mix(1.0, 0.82, EDGE);
  float bodyA = max(capFill * capBaseA, max(spotFill * 0.97, rimFill * 0.98));
  float a = max(bodyA, softHalo);
  vec3 finalCol = mix(c0, inked(col, dCap), clamp(capFill / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Faceted, multi-peaked bare polar ridge escarpment grounded on the windward edge.
 * c0 = mineral ridge rock body (secondary), c1 = wind-scoured frosted flank (accent),
 * c2 = bright snow-cornice crest highlight (core).
 */
export const polarRidgeLine = defineShape({
  name: 'polar-ridge-line',
  about: 'A jagged, faceted three-peaked polar ridge escarpment grounded along a flat horizon with frosted flanks and bright wind-scoured crests.',
  params: { height: 1, crest: 1, jagged: 0.65, bloom: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_height < 0.04) return vec4(0.0);
  float h = clamp(p_height, 0.0, 1.0);
  float seedX = fract(PLAY * 17.13) * 5.0;
  float span = 0.78 * (0.32 + 0.68 * h);
  float tx = clamp(abs(uv.x) / max(span, 0.01), 0.0, 1.0);
  // Crisp tapered ridge silhouette without protruding flat feet at the ends.
  float env = (1.0 - smoothstep(0.62, 1.0, tx));

  // Three angular faceted crag peaks (triangular ridges, not smooth rounded hills).
  float k1 = max(0.0, 1.0 - abs(uv.x + 0.4) * 2.85) * 0.58;
  float k2 = max(0.0, 1.0 - abs(uv.x + 0.02) * 2.35) * 0.82;
  float k3 = max(0.0, 1.0 - abs(uv.x - 0.36) * 2.75) * 0.62;
  float crag = vnoise(vec2(uv.x * 7.5 + seedX, 2.3)) - 0.45;
  float ridgePeak = max(k1, max(k2, k3));
  float profile = (0.1 + ridgePeak + p_jagged * 0.22 * crag) * env * h;

  float botY = -0.44 * h + 0.05 * tx * tx * h;
  float topY = botY + max(profile, 0.01 * env * h);
  float midY = 0.5 * (topY + botY);
  float halfH = max(0.5 * (topY - botY), 0.002);

  float dX = abs(uv.x) - span;
  float dY = abs(uv.y - midY) - halfH;
  float d = max(dX, dY);

  float fillA = fill(d);
  float softHalo = EDGE * 0.34 * p_bloom * halo(max(d, 0.0), 0.13) * h;

  // Faceted lighting across the rock faces: windward (-x) shadowed mineral rock (c0), leeward (+x) frosted slope (c1).
  float vFrac = clamp((uv.y - botY) / max(topY - botY, 0.02), 0.0, 1.0);
  float facet = smoothstep(-0.18, 0.24, sin((uv.x + 0.15) * 8.2) + (vFrac - 0.42) * 1.15);
  float strata = vnoise(vec2(uv.x * 5.2 - uv.y * 6.0 + seedX, 4.1));
  vec3 bodyCol = mix(c0 * 0.6, c0, 0.35 + 0.65 * vFrac);
  float frostMask = clamp(facet * 0.72 + smoothstep(0.45, 0.78, vFrac + (strata - 0.5) * 0.3) * 0.5, 0.0, 1.0);
  bodyCol = mix(bodyCol, c1, frostMask * 0.76);

  // Sharp wind-whipped snow highlight hugging the jagged crest line.
  float crestW = max(0.052 * h * p_crest, PIXEL * 1.15);
  float dCrest = abs(uv.y - topY) - crestW * 0.5;
  float crestMask = fillw(dCrest, max(crestW * 2.0, 0.055)) * fillA * smoothstep(0.08, 0.35, env);
  bodyCol = mix(bodyCol, c2, crestMask * clamp(p_crest, 0.0, 1.0));

  float a = max(fillA, softHalo);
  vec3 finalCol = mix(c1, inked(bodyCol, d), clamp(fillA / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
