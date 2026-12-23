// Shapes for water.rain-wringing-towels: a thick woven cloud-towel hung from twin wooden pegs on a clothesline
// with billowing draped folds, darkening water-logged belly and outward-spreading sheen, plus a rippling valley rain puddle.
import { defineShape } from '../core/define.ts';

/**
 * Hanging cloud-towel pinned at its two upper corners by wooden pegs, bowing deeply in the middle under a heavy
 * load of rainwater. Features billowing cloth-drape folds, woven towel border stripes, a darkening central water
 * bulge, and smooth outward-spreading wet sheen waves.
 * c0: soaked water-heavy bulge, trim band & pegs (secondary), c1: soft cloud-cloth body (primary), c2: outward-spreading wet sheen (accent).
 */
export const hangingCloudTowel = defineShape({
  name: 'hanging-cloud-towel',
  about: 'A hanging cloud-towel pinned at two top corners that bows low in the middle under water weight with spreading wet sheen.',
  params: {
    sag: 0.58,
    weight: 0.68,
    sheen: 0.72,
    sway: 0.18,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float halfW = 0.78;
  // Two full gentle breathing cycles per 2 s period keep loop seamless while clearly animating bulge & sheen across frames.
  float breath = 0.5 + 0.5 * cos(U * 6.2831853 * 2.0);
  float swayOff = sin(U * 6.2831853) * p_sway * 0.22 * (0.68 - uv.y);
  vec2 q = vec2(uv.x - swayOff, uv.y);

  float nx = clamp(q.x / halfW, -1.0, 1.0);
  float bell = pow(max(0.0, 1.0 - nx * nx), 1.18);

  // Top edge hangs in a catenary between the two corner pegs; bottom edge bows heavily down into a cloud-towel belly.
  float topY = 0.72 - (0.14 + 0.14 * p_sag) * bell;
  float sagPull = (0.34 + 0.56 * p_sag) * (0.90 + 0.12 * breath);
  float hemScallop = 0.036 * cos(nx * 18.85) * (0.35 + 0.65 * bell);
  float botY = -0.02 - sagPull * bell + hemScallop;

  // Softly draped vertical sides with smooth rounded lower corners (plush cloud-towel silhouette, no sharp spurs).
  float midT = clamp((topY - q.y) / max(0.14, topY - botY), 0.0, 1.0);
  float sideW = halfW * (1.0 - 0.13 * sin(midT * 3.14159));

  float cornerR = 0.07;
  float dX = abs(q.x) - max(0.05, sideW - cornerR);
  float dY = max(q.y - (topY - cornerR * 0.4), (botY + cornerR) - q.y);
  float dCloth = length(max(vec2(dX, dY), vec2(0.0))) + min(max(dX, dY), 0.0) - cornerR;

  // Twin wooden clothes pegs clipping the top-left and top-right corners to the sky clothesline.
  vec2 pegUv = vec2(abs(q.x) - (halfW - 0.06), q.y - 0.78);
  float dPeg = max(abs(pegUv.x) - 0.052, abs(pegUv.y) - 0.12);

  float dAll = min(dCloth, dPeg);
  float body = fillw(dAll, 0.22);
  if (body <= 0.001 && EDGE <= 0.2) return vec4(0.0);

  // Soft cloudy sky aura on soft themes only.
  float softHalo = EDGE > 0.2
    ? EDGE * 0.28 * halo(max(dAll, 0.0), 0.13) * (1.0 - smoothstep(0.86, 1.0, length(uv)))
    : 0.0;
  float cover = clamp(max(body, softHalo), 0.0, 1.0);

  // Soft woven cloud-towel grain, vertical drape pleats, and classic twin towel hem border stripes.
  vec2 wUv = q * vec2(4.0, 3.4) + vec2(fract(PLAY * 3.1) * 5.0, fract(PLAY * 6.7) * 5.0);
  float nCloud = fbm(wUv);
  float folds = 0.5 + 0.5 * sin(nx * 21.99 + 0.9 * sin(midT * 3.14159));
  float hemBand = exp(-pow(abs((midT - 0.80) / 0.045), 2.0)) + 0.75 * exp(-pow(abs((midT - 0.89) / 0.032), 2.0));

  // Heavy darkened water-logged bulge pooling in the lower central sag belly.
  vec2 bulgePos = vec2(0.0, botY + 0.20);
  float bulgeDist = length((q - bulgePos) * vec2(1.05, 1.48));
  float soakMask = (1.0 - smoothstep(0.18, 0.82, bulgeDist)) * smoothstep(0.16, 0.82, midT) * (0.58 + 0.42 * breath) * p_weight;

  // Outward-spreading wet-fabric sheen waves radiating from the central water bulge across the fabric (2 whole cycles).
  float sheenPhase = fract(bulgeDist * 2.2 - U * 2.0);
  float sheenBand = exp(-pow(abs((sheenPhase - 0.5) / 0.16), 2.0)) * (1.0 - smoothstep(0.76, 1.18, bulgeDist)) * p_sheen;
  float topLight = (1.0 - smoothstep(0.0, 0.22, topY - q.y)) * 0.48 * p_sheen;

  float onPeg = 1.0 - smoothstep(-0.015, 0.015, dPeg - dCloth);

  // Colour roles: c1 (primary) cloud-towel body, c0 (secondary) darkened water belly, towel border & pegs, c2 (accent) wet sheen waves.
  vec3 col = mix(c1, c0, clamp(soakMask * 0.88 + hemBand * 0.34 + folds * 0.16 + (1.0 - nCloud) * 0.14, 0.0, 0.90));
  col = mix(col, c2, clamp(sheenBand * 0.86 + topLight + smoothstep(0.66, 0.92, nCloud) * 0.24 * p_sheen, 0.0, 0.94));
  col = mix(col, c0, onPeg * 0.86);

  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, dAll);
  vec3 rgb = mix(c1, finalRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Valley rain-catch puddle lying beneath the sagging cloud-towel belly with expanding concentric raindrop ripples.
 * c0: deep puddle base (secondary), c1: lit water surface (primary), c2: glossy expanding rain-ripple crests (accent).
 */
export const valleyRainPool = defineShape({
  name: 'valley-rain-pool',
  about: 'A valley rain puddle catching falling towel drops with expanding concentric water ripples.',
  params: {
    radius: 0.84,
    waves: 2,
    sheen: 0.72,
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float ph = fract(p_phase) * 6.2831853;

  // Soft organic puddle silhouette on the valley floor.
  float edgeWave = 0.05 * sin(a * 4.0 + ph) + 0.035 * cos(a * 7.0 - ph);
  float poolR = p_radius * 0.84 + edgeWave;
  float dPool = r - poolR;

  float body = fillw(dPool, 0.24);
  if (body <= 0.001 && EDGE <= 0.2) return vec4(0.0);

  // Seamless outward-moving concentric raindrop ripples inside the pool.
  float wCount = max(1.0, floor(p_waves + 0.5));
  float ripPhase = fract(r * 3.8 - U * wCount);
  float ripBand = exp(-pow(abs((ripPhase - 0.5) / 0.16), 2.0)) * (1.0 - smoothstep(poolR * 0.62, poolR * 0.96, r));

  float softEdge = EDGE > 0.2
    ? EDGE * 0.34 * halo(max(dPool, 0.0), 0.13) * (1.0 - smoothstep(0.86, 1.0, r))
    : 0.0;
  float cover = clamp(max(body, softEdge), 0.0, 1.0);

  // Colour roles: c0 (secondary) deep puddle core, c1 (primary) lit outer water rim, c2 (accent) expanding rain ripples.
  float edgeBand = smoothstep(poolR * 0.35, poolR * 0.94, r);
  vec3 col = mix(c0, c1, clamp(edgeBand * 0.78, 0.0, 0.88));
  col = mix(col, c2, clamp(ripBand * (0.58 + 0.42 * p_sheen), 0.0, 0.94));

  // Keep inner ripples crisp & bright on toon themes; ink only the outer puddle rim.
  vec3 finalRgb = EDGE > 0.2 ? col : inked(col, dPool);
  vec3 rgb = mix(c1, finalRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
