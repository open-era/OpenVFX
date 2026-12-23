// Custom shapes for weather.cloud-dough-kneading: wooden sky-bakery board, billowing cumulus dough mound, and floured baker palms.
import { defineShape } from '../core/define.ts';

/**
 * Rounded wooden pastry board with subtle wood-grain planks, side handle, and a flour-dusted centre patch.
 * c0 = board wood (secondary), c1 = flour dusting (primary), c2 = chamfered rim & grain sheen (accent).
 */
export const bakeryBoard = defineShape({
  name: 'bakery-board',
  about:
    'A rounded wooden kneading board with chamfered bevel, wood-grain planks, side handle, and a flour-dusted work centre.',
  params: {
    /** Press vibration pulse (0..1) that subtly brightens the flour dusting on impact. */
    press: 0,
    /** Soft outer glow on soft themes (0..1). */
    bloom: 0.5,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Wide rounded wooden pastry board resting under the cumulus dough.
  vec2 p = vec2(uv.x, uv.y * 1.25);
  float dOuter = sdRoundBox(p + vec2(0.05, 0.0), vec2(0.76, 0.46), 0.14);
  float dInner = sdRoundBox(p + vec2(0.05, -0.02), vec2(0.67, 0.38), 0.10);

  // Classic wooden board side paddle handle on the right with a small hanging hole.
  float dHandle = sdRoundBox(p - vec2(0.76, 0.0), vec2(0.16, 0.13), 0.08);
  float dHole = length(p - vec2(0.83, 0.0)) - 0.042;
  float dBoard = max(min(dOuter, dHandle), -dHole);

  float cover = fillw(dBoard, max(0.14, PIXEL * 1.3));
  float innerMask = fillw(dInner, max(0.12, PIXEL * 1.2));

  // Horizontal butcher-block wood plank seams and warm grain waves.
  float plank = 0.5 + 0.5 * sin(uv.y * 24.0 + sin(uv.x * 4.2) * 1.1);
  float grainBand = smoothstep(0.58, 0.92, plank);
  float seamLine = 1.0 - smoothstep(0.0, 0.035, abs(fract((uv.y + 0.5) * 3.0) - 0.5));

  // Circular flour-dusted work patch in the centre of the board.
  float flourR = length(vec2((uv.x + 0.05) * 0.92, uv.y * 1.32));
  float flourN = vnoise(uv * 6.5 + vec2(1.3, 2.7)) * 0.14;
  float flourPatch = 1.0 - smoothstep(0.28 + p_press * 0.07, 0.60 + p_press * 0.09, flourR - flourN);

  float rimMask = clamp(cover - innerMask, 0.0, 1.0);
  vec3 wood = mix(c0 * 0.86, c0 * 1.06, innerMask);
  wood = mix(wood, c0 * 0.72, seamLine * 0.32 * innerMask);
  wood = mix(wood, c2 * 0.92, grainBand * 0.28 * innerMask);
  wood = mix(wood, c2, rimMask * 0.68);
  vec3 col = mix(wood, mix(c1, c2, 0.35), flourPatch * (0.44 + 0.22 * p_press));

  vec3 inkedCol = inked(col, dBoard);
  float haloA = EDGE * p_bloom * 0.20 * halo(max(dBoard, 0.0), 0.13) * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float a = max(cover, haloA);
  vec3 outRgb = mix(c0, inkedCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * Plump, distinctly scalloped billowing cumulus cloud-dough mound.
 * Under `press`, the centre flattens & dimples while the outer cumulus domes squish outward and puff up!
 * c0 = dough body (primary), c1 = pillowy underside & fold creases (secondary), c2 = sunlit puffy crowns (accent).
 */
export const cumulusDough = defineShape({
  name: 'cumulus-dough',
  about:
    'A plump scalloped cumulus cloud-dough mound whose rounded domes squish outward under palm pressure and puff back up.',
  params: {
    /** Downward press amount (0..1.8). */
    press: 0,
    /** Dough softness / billowing lobe fullness (0.35..1.85). */
    softness: 1,
    /** Gentle knead-fold phase in radians. */
    phase: 0,
    /** Soft outer glow on soft themes (0..1). */
    bloom: 0.85,
  },
  glsl: `float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}

vec4 shape(vec2 uv) {
  float pr = clamp(p_press, 0.0, 1.8);
  float soft = clamp(p_softness, 0.35, 1.85);
  float squish = pr * (0.15 + 0.07 * soft);
  float puff = 0.05 + 0.07 * soft;

  // Elastic squash-and-stretch: pressing widens the mass and flattens the centre crown.
  vec2 q = vec2(uv.x / (1.0 + squish * 0.65), (uv.y + pr * 0.045) / max(1.0 - squish * 0.26, 0.62));

  // Crisp scalloped cumulus cloud-dough silhouette built from 7 distinct puffy domes.
  float kBlend = 0.068 + 0.015 * soft;
  // Central crown sinks slightly when pressed while rebounding tall when released.
  float dCrown = length(q - vec2(0.0, 0.16 - pr * 0.10)) - (0.31 + puff * 0.22 - pr * 0.03);
  // Two upper-shoulder cumulus puffs.
  float dUpL = length(q - vec2(-0.30 - squish * 0.28, 0.10 + pr * 0.04)) - (0.24 + puff * 0.28 + pr * 0.03 * soft);
  float dUpR = length(q - vec2(0.30 + squish * 0.28, 0.10 + pr * 0.04)) - (0.24 + puff * 0.28 + pr * 0.03 * soft);
  // Two wide outer billowing cheek domes that puff outward on each palm press.
  float dSideL = length(q - vec2(-0.46 - squish * 0.36, -0.09 + sin(p_phase) * 0.02)) - (0.23 + puff * 0.32 + pr * 0.045 * soft);
  float dSideR = length(q - vec2(0.46 + squish * 0.36, -0.09 - sin(p_phase) * 0.02)) - (0.23 + puff * 0.32 + pr * 0.045 * soft);
  // Two plump lower base puffs resting on the wooden board.
  float dBotL = length(q - vec2(-0.22 - squish * 0.18, -0.22)) - (0.24 + puff * 0.24);
  float dBotR = length(q - vec2(0.22 + squish * 0.18, -0.22)) - (0.24 + puff * 0.24);

  float d = smin(dCrown, dUpL, kBlend);
  d = smin(d, dUpR, kBlend);
  d = smin(d, dSideL, kBlend);
  d = smin(d, dSideR, kBlend);
  d = smin(d, dBotL, kBlend);
  d = smin(d, dBotR, kBlend);

  float cover = fillw(d, max(0.14, PIXEL * 1.35));

  // Twin curved palm-heel dimples pressed into the upper dough cheeks during each press stroke.
  float dLeftDimple = length((q - vec2(-0.24 - squish * 0.18, 0.08 - pr * 0.05)) * vec2(0.95, 1.3));
  float dRightDimple = length((q - vec2(0.24 + squish * 0.18, 0.08 - pr * 0.05)) * vec2(0.95, 1.3));
  float dimple = max(1.0 - smoothstep(0.05, 0.22, dLeftDimple), 1.0 - smoothstep(0.05, 0.22, dRightDimple)) * clamp(pr * 0.9, 0.0, 1.0);

  // Inner cumulus puff-scallop shading lines so each lobe reads as a puffy 3D cloud dome.
  float puffCup = 1.0 - smoothstep(0.012, 0.062, abs(length(q - vec2(0.0, 0.12 - pr * 0.07)) - 0.24));
  float creaseY = q.y - (-0.06 + 0.06 * cos(q.x * 6.0 + p_phase * 0.5) - pr * 0.03);
  float crease = (1.0 - smoothstep(0.012, 0.055, abs(creaseY))) * (1.0 - smoothstep(0.28, 0.50, abs(q.x)));

  // Sculptural shading: bright sunlit accent top domes, warm primary mid-billows, soft secondary underside & fold dimples.
  float topLight = smoothstep(-0.06, 0.34, q.y) * smoothstep(-0.32, -0.03, d);
  float underShade = (1.0 - smoothstep(-0.36, 0.05, q.y));
  float rimSheen = smoothstep(-0.12, -0.015, d) * smoothstep(-0.22, 0.28, q.y);

  vec3 col = mix(c0, c1, clamp(underShade * 0.62 + dimple * 0.52 + crease * 0.45, 0.0, 0.85));
  col = mix(col, c2, clamp(topLight * 0.65 + rimSheen * 0.55 + puffCup * 0.22 * smoothstep(-0.05, 0.2, q.y), 0.0, 0.92));

  vec3 inkedCol = inked(col, d);
  float haloA = EDGE * p_bloom * 0.30 * halo(max(d, 0.0), 0.14) * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float a = max(cover, haloA);
  vec3 outRgb = mix(mix(c2, c0, 0.5), inkedCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * A symmetric pair of unmistakable floured baker palms reaching in from the upper-left and upper-right corners,
 * with broad rounded palms, tucked inward thumbs, and curled fingers pressing flat onto the cumulus dough.
 * c0 = floured palms & fingers (accent), c1 = warm hand & glove body (primary), c2 = sleeve cuff & shadow (secondary).
 */
export const kneadPalms = defineShape({
  name: 'knead-palms',
  about:
    'A symmetric pair of floured baker palms reaching in diagonally from both sides to press down and knead the cloud dough.',
  params: {
    /** Press progress (0 = poised above dough, 1..1.8 = pressed deep & pushing outward). */
    press: 0,
    /** Soft outer glow on soft themes (0..1). */
    bloom: 0.7,
  },
  glsl: `float sdCaps(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sminP(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}

vec4 shape(vec2 uv) {
  float pr = clamp(p_press, 0.0, 1.8);
  // Mirror across x so left and right hands press symmetrically in from the upper sides.
  vec2 m = vec2(abs(uv.x), uv.y);

  // Hands hover clearly above the dough crown at pr=0, then plunge down and push outward into the dough at peak press.
  vec2 palmPos = vec2(0.30 + pr * 0.14, 0.22 - pr * 0.22);
  vec2 p = m - palmPos;

  // Reach diagonally in from the upper-left and upper-right like a baker's forearms over a kneading board.
  float tilt = 0.26 - pr * 0.12;
  float cs = cos(tilt);
  float sn = sin(tilt);
  vec2 r = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);

  // Broad rounded palm + three distinct curled fingertips + tucked inward thumb.
  float dPalm = sdCaps(r, vec2(-0.04, 0.04), vec2(0.06, -0.05), 0.145);
  float dF1 = sdCaps(r, vec2(-0.11, -0.07), vec2(-0.15, -0.17), 0.048);
  float dF2 = sdCaps(r, vec2(-0.03, -0.09), vec2(-0.05, -0.20), 0.050);
  float dF3 = sdCaps(r, vec2(0.06, -0.08), vec2(0.06, -0.18), 0.046);
  float dThumb = sdCaps(r, vec2(-0.10, 0.02), vec2(-0.22, -0.02), 0.054);

  float dHand = sminP(dPalm, dThumb, 0.045);
  dHand = sminP(dHand, dF1, 0.035);
  dHand = sminP(dHand, dF2, 0.035);
  dHand = sminP(dHand, dF3, 0.035);

  // Angled baker's wrist & folded sleeve cuff entering cleanly from the upper side.
  float dWrist = sdCaps(r, vec2(0.06, 0.08), vec2(0.14, 0.27), 0.092);
  float dCuff = sdCaps(r, vec2(0.12, 0.22), vec2(0.20, 0.36), 0.122);
  float dAll = min(sminP(dHand, dWrist, 0.03), dCuff);

  float cover = fillw(dAll, max(0.14, PIXEL * 1.35));
  float handMask = fillw(dHand, max(0.14, PIXEL * 1.3));
  float cuffMask = fillw(dCuff, max(0.14, PIXEL * 1.3));

  // Heavy flour coating across the fingertips and palm heel, with gentle knuckle shading so fingers stay crisp.
  float flourTip = (1.0 - smoothstep(-0.14, 0.08, r.y));
  float knuckleShade = (1.0 - smoothstep(0.0, 0.05, abs(r.y + 0.07))) * handMask;
  float cuffEdge = 1.0 - smoothstep(0.0, 0.04, abs(r.y - 0.19));

  vec3 handCol = mix(c1, c0, 0.40 + 0.54 * flourTip);
  handCol = mix(handCol, c2, knuckleShade * 0.28);
  vec3 cuffCol = mix(c2, c1, 0.35 + 0.45 * cuffEdge);
  vec3 col = mix(c1, handCol, handMask);
  col = mix(col, cuffCol, cuffMask);

  vec3 inkedCol = inked(col, dAll);
  float haloA = EDGE * p_bloom * 0.26 * halo(max(dAll, 0.0), 0.13) * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float a = max(cover, haloA);
  vec3 outRgb = mix(c0, inkedCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});
