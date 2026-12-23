import { defineShape } from '../core/define.ts';

/**
 * Warm firelight pool spilling across drifted snow between two stakes (space: 'ground').
 * All geometry stays well inside the quad so soft halos never clip an edge.
 * c0: cool shaded snow at the outer rim, c1: warm firelit snow across the pool, c2: wind-carved drift crests.
 */
export const brazierSnowPool = defineShape({
  name: 'brazier-snow-pool',
  about: 'A warm brazier firelight pool spilling across wind-drifted snow ridges.',
  params: {
    breath: 0.5,
    drift: 1.0,
    flicker: 0.45,
    glow: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float driftAmt = clamp(p_drift, 0.2, 1.9);
  float fl = clamp(p_flicker, 0.0, 1.0);
  float br = clamp(p_breath, 0.0, 1.0);
  float seedAng = PLAY * 6.2831853;

  // Ragged, wind-eaten footprint of the warm pool on the snow.
  float scallop = 0.045 * sin(ang * 3.0 + seedAng) + 0.030 * cos(ang * 5.0 - seedAng * 1.3)
    + 0.018 * sin(ang * 8.0 + seedAng * 2.1);
  float poolR = clamp(0.62 + 0.055 * br + 0.040 * fl + scallop * (0.50 + 0.35 * driftAmt), 0.48, 0.80);
  float dPool = r - poolR;

  // Warm light pooling unevenly on snow: soft drifting lobes instead of rings.
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float lobe = vnoise(vec2(uv.x * 2.4 + seedAng * 0.3, uv.y * 2.8 - seedAng * 0.2));
  float warm = (1.0 - smoothstep(poolR * 0.16, poolR * 1.02, r)) * (0.72 + 0.50 * (lobe - 0.5) + 0.16 * br);
  float midW = mix(fillw(r - poolR * 0.80, 0.24), clamp(warm, 0.0, 1.0), softMix);
  float coreW = mix(fillw(r - poolR * 0.44, 0.24), 1.0 - smoothstep(poolR * 0.10, poolR * 0.54, r), softMix);

  // Curved snow-drift ridges crossing the pool and catching the firelight.
  float wA = uv.y - (0.15 * sin(uv.x * 4.2 + seedAng + 0.5) + 0.14);
  float wB = uv.y - (0.12 * sin(uv.x * 3.5 - seedAng * 0.8 + 1.9) - 0.18);
  float ridgeW = clamp(0.070 + 0.060 * driftAmt, 0.06, 0.16);
  float inside = fillw(dPool + 0.05, 0.24);
  float taperA = 1.0 - smoothstep(0.28, 0.78, abs(uv.x));
  float taperB = 1.0 - smoothstep(0.34, 0.82, abs(uv.x + 0.08));
  float wC = uv.y - (0.09 * sin(uv.x * 5.2 - seedAng + 0.3) + 0.01);
  float taperC = 1.0 - smoothstep(0.24, 0.66, abs(uv.x - 0.06));
  float ridge = max(fillw(abs(wA) - ridgeW * 0.5, 0.18) * taperA,
                    fillw(abs(wB) - ridgeW * 0.42, 0.18) * taperB);
  ridge = max(ridge, fillw(abs(wC) - ridgeW * 0.36, 0.16) * taperC) * inside;

  vec3 col = mix(c0, c1, clamp(max(midW, coreW * 0.80), 0.0, 1.0));
  col = mix(col, c1, clamp(coreW * 0.55, 0.0, 1.0));
  col = mix(col, c2, clamp(ridge * (0.85 + 0.30 * min(driftAmt, 1.6)), 0.0, 1.0));
  col = inked(col, dPool);

  float aFlat = fillw(dPool, 0.28);
  float spill = 1.0 - smoothstep(poolR * 0.32, poolR + 0.04, r);
  float aPool = mix(aFlat, aFlat * (0.32 + 0.62 * spill), softMix);
  float aRidge = ridge * mix(0.95, 0.86 * spill + 0.22, softMix);
  float aBody = max(aPool, aRidge);
  float aHalo = EDGE * 0.46 * p_glow * (0.72 + 0.28 * br) * halo(max(dPool, 0.0), 0.24);
  float a = max(aBody, aHalo);
  vec3 outCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Iron tripod brazier with a glowing coal bed heaped in its fire bowl and a small snow mound at its feet.
 * Ground line is at uv.y = -0.882.
 * c0: cool wrought iron and shaded snow, c1: warm firelit rim and snow, c2: incandescent coals.
 */
export const brazierFireStand = defineShape({
  name: 'brazier-fire-stand',
  about: 'An iron tripod brazier heaped with glowing coals on a snow mound.',
  params: {
    lit: 0.8,
    drift: 1.0,
    glow: 0.8,
  },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float sd = PLAY * 6.2831853;
  float lit = clamp(p_lit, 0.0, 1.0);
  float driftAmt = clamp(p_drift, 0.25, 1.8);

  // Packed snow mound around the brazier feet.
  vec2 mq = (uv - vec2(0.0, -0.78)) / vec2(0.72 + 0.08 * driftAmt, 0.24 + 0.03 * driftAmt);
  float dMound = (length(mq) - 1.0) * 0.18;
  dMound = max(dMound, -0.884 - uv.y);

  // Three splayed legs, a lower stretcher brace and flat foot pads.
  float legL = segDist(uv, vec2(-0.10, 0.14), vec2(-0.50, -0.87)) - 0.058;
  float legR = segDist(uv, vec2(0.10, 0.14), vec2(0.50, -0.87)) - 0.058;
  float legC = segDist(uv, vec2(0.0, 0.12), vec2(0.0, -0.85)) - 0.052;
  float brace = segDist(uv, vec2(-0.34, -0.42), vec2(0.34, -0.42)) - 0.034;
  float footL = length((uv - vec2(-0.50, -0.85)) * vec2(1.0, 2.1)) - 0.068;
  float footR = length((uv - vec2(0.50, -0.85)) * vec2(1.0, 2.1)) - 0.068;
  float footC = length((uv - vec2(0.0, -0.83)) * vec2(1.0, 2.1)) - 0.060;
  float dLegs = min(min(legL, legR), min(min(legC, brace), min(min(footL, footR), footC)));

  // Deep tapered fire basket with a rolled rim.
  float t = clamp((uv.y - 0.10) / 0.36, 0.0, 1.0);
  float bw = mix(0.20, 0.46, t);
  float dBowl = max(abs(uv.x) - bw, max(0.09 - uv.y, uv.y - 0.47));
  dBowl = max(dBowl, length((uv - vec2(0.0, 0.15)) * vec2(1.0, 1.2)) - 0.22);
  float rim = max(abs(uv.x) - 0.50, abs(uv.y - 0.475) - 0.042);
  float dIron = min(min(dBowl, rim), dLegs);

  // Lumpy heap of coals glowing inside the rim.
  float lumpEdge = 0.045 * sin(uv.x * 25.0 + sd) + 0.026 * sin(uv.x * 44.0 - sd * 1.7 + 1.1);
  vec2 cq = (uv - vec2(0.0, 0.50)) / vec2(0.40, 0.19);
  float dCoal = (length(cq) - 1.0) * 0.17 + lumpEdge;

  float dSolid = min(dIron, min(dMound, dCoal));
  float softMix = smoothstep(0.15, 0.35, EDGE);

  // Snow mound shaded from cool base to firelit crest.
  float moundMask = fillw(dMound, 0.22);
  float moundTop = smoothstep(-0.884, -0.58, uv.y);
  vec3 snowCol = mix(c0, c1, clamp(0.20 + 0.62 * lit * moundTop, 0.0, 1.0));
  vec3 col = mix(c0, snowCol, moundMask * 0.96);

  // Wrought iron, warmed from above by its own fire.
  float ironMask = fillw(dIron, 0.24);
  float warm = smoothstep(0.04, 0.47, uv.y) * lit;
  float rimWarm = fillw(rim, 0.18);
  float ribs = fillw(max(abs(abs(uv.x) - 0.18) - 0.018, max(0.12 - uv.y, uv.y - 0.46)), 0.12);
  vec3 ironCol = mix(c0 * 0.90, c1, clamp(0.14 + warm * (0.50 + 0.45 * abs(uv.x) / 0.46), 0.0, 1.0));
  ironCol = mix(ironCol, c1, rimWarm * (0.55 + 0.45 * lit));
  ironCol = mix(ironCol, c0 * 0.58, ribs * fillw(dBowl, 0.2) * 0.55);
  col = mix(col, ironCol, ironMask * 0.98);

  // Glowing coals: hottest in the heart, cooler orange at the lumps.
  float coalMask = fillw(dCoal, 0.18);
  float lump = vnoise(vec2(uv.x * 11.0 + sd, uv.y * 9.0 - sd * 0.6));
  float heart = clamp(1.0 - length((uv - vec2(0.0, 0.50)) / vec2(0.30, 0.13)), 0.0, 1.0);
  vec3 coalCol = mix(c1, c2, clamp(0.24 + 0.50 * smoothstep(0.25, 0.75, lump) + 0.40 * heart * lit, 0.0, 1.0));
  col = mix(col, coalCol, coalMask);
  col = inked(col, dSolid);

  float aBody = fillw(dSolid, 0.34);
  float aGlow = EDGE * 0.58 * p_glow * mix(0.55, 1.0, lit) * halo(max(dCoal, 0.0), 0.42);
  float a = max(aBody, aGlow);
  vec3 outCol = mix(mix(c1, c2, 0.70), col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * A timber stake planted in a snow mound with a snow-capped pointed tip and rope lashings.
 * Ground line is at uv.y = -0.8; the face toward the fire is brightened by p_side and p_lit.
 * c0: weathered dark wood and cool snow shade, c1: firelit wood and warm snow, c2: cool snow cap.
 */
export const brazierSnowStake = defineShape({
  name: 'brazier-snow-stake',
  about: 'A snow-capped timber stake planted in a drift, its fire-facing side warmed by the brazier.',
  params: {
    lit: 0.8,
    side: 1.0,
    drift: 1.0,
    glow: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sd = PLAY * 6.2831853;
  float lit = clamp(p_lit, 0.0, 1.0);
  float driftAmt = clamp(p_drift, 0.25, 1.8);
  float inner = clamp(uv.x * p_side, 0.0, 1.0);

  // Tapered timber post running from below the snow up to its carved point.
  float yb = clamp((uv.y + 0.86) / 1.66, 0.0, 1.0);
  float halfW = mix(0.26, 0.21, yb);
  float dPost = max(abs(uv.x) - halfW, max(-0.86 - uv.y, uv.y - 0.80));
  float dTip = max(abs(uv.x) - 0.21 * clamp((0.95 - uv.y) / 0.15, 0.0, 1.0), max(0.80 - uv.y, uv.y - 0.95));
  dPost = min(dPost, dTip);

  // Rope lashings tied round the upper shaft.
  float dWrap = max(abs(uv.y - 0.56) - 0.040, abs(uv.x) - 0.285);
  float dWrapMid = max(abs(uv.y - 0.45) - 0.028, abs(uv.x) - 0.275);

  // Snow cap drooping over the tip.
  vec2 capQ = (uv - vec2(0.0, 0.83)) / vec2(0.27, 0.12);
  float dCap = (length(capQ) - 1.0) * 0.14 + 0.020 * sin(uv.x * 26.0 + sd);
  dCap = max(dCap, 0.82 - uv.y);

  // Packed snow mound around the stake foot.
  vec2 mq = (uv - vec2(0.0, -0.72)) / vec2(0.80 + 0.06 * driftAmt, 0.20 + 0.03 * driftAmt);
  float dMound = (length(mq) - 1.0) * 0.18;
  dMound = max(dMound, -0.86 - uv.y);

  float dSolid = min(dPost, min(min(dCap, dMound), min(dWrap, dWrapMid)));
  float softMix = smoothstep(0.15, 0.35, EDGE);

  // Cool snow that warms toward the fire-facing side.
  float moundMask = fillw(dMound, 0.22);
  float moundRise = smoothstep(-0.86, -0.52, uv.y);
  float moundWarm = clamp(0.10 + 0.72 * lit * inner * (0.30 + 0.70 * moundRise), 0.0, 1.0);
  vec3 flatSnow = mix(c2, c1, step(0.46, moundWarm));
  vec3 softSnow = mix(c0, c1, clamp(0.12 + 0.78 * moundWarm, 0.0, 1.0));
  vec3 snowCol = mix(flatSnow, softSnow, softMix);
  vec3 col = mix(c0, snowCol, moundMask * 0.95);
  // Cool wind-scoured crest along the snow mound.
  float crestY = -0.66 + 0.045 * sin(uv.x * 5.2 + sd);
  float crest = fillw(abs(uv.y - crestY) - 0.035, 0.14) * fillw(dMound, 0.20);
  col = mix(col, c2, crest * 0.85);

  // Weathered timber with a fire-warmed inner face.
  float postMask = fillw(dPost, 0.24);
  float grain = 0.5 + 0.5 * sin(uv.x * 38.0 + 1.4 * sin(uv.y * 8.0 + sd));
  vec3 woodCol = mix(c0, c1, clamp(0.06 + 0.68 * inner * (0.45 + 0.55 * lit), 0.0, 1.0));
  woodCol *= 0.84 + 0.16 * grain;
  woodCol = mix(woodCol, c1, clamp(0.26 * lit * (1.0 - smoothstep(-0.55, 0.10, uv.y)), 0.0, 1.0));
  float wrapMask = fillw(min(dWrap, dWrapMid), 0.14) * postMask;
  woodCol = mix(woodCol, c0 * 0.56, wrapMask * 0.78);
  col = mix(col, woodCol, postMask * 0.98);

  // Cool snow cap with a warm fire-facing edge.
  float capMask = fillw(dCap, 0.20);
  float capWarm = clamp(0.80 * inner * lit, 0.0, 1.0);
  vec3 flatCap = mix(c2, c1, step(0.58, capWarm));
  vec3 softCap = mix(c2, c1, clamp(0.08 + 0.52 * capWarm, 0.0, 1.0));
  vec3 capCol = mix(flatCap, softCap, softMix);
  col = mix(col, capCol, capMask);
  col = inked(col, dSolid);

  float aBody = fillw(dSolid, 0.32);
  float aCapGlow = EDGE * 0.40 * p_glow * lit * halo(max(dCap, 0.0), 0.24);
  float aSideGlow = EDGE * 0.34 * p_glow * lit * inner * halo(max(dPost, 0.0), 0.18);
  float aGlow = max(aCapGlow, aSideGlow);
  float a = max(aBody, aGlow);
  vec3 glowCol = mix(c1, c2, 0.35);
  vec3 outCol = mix(glowCol, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Broad brazier flame with licking tongues and a pale hot heart; the ordinary-shape fallback of the fire volume.
 * Kept inside uv [-0.78, 0.78] so its glow never clips the quad edge.
 * c0: pale hot heart, c1: glowing body, c2: deeper cooled rim.
 */
export const brazierFlame = defineShape({
  name: 'brazier-flame',
  about: 'A broad brazier flame with licking tongues and a pale hot heart.',
  params: {
    width: 0.55,
    sway: 0.9,
    speed: 1,
    lean: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float h = (uv.y + 0.82) / 1.64;
  float cl = clamp(h, 0.0, 1.0);
  float cyc = T * p_speed * 6.2831853 + SEED * 6.2831853;
  float x = uv.x - p_lean;
  // Gentle sway growing toward the tip.
  x -= p_sway * cl * cl * (0.16 * sin(cyc - 4.2 * cl) + 0.07 * sin(2.0 * cyc - 6.4 * cl + 0.8));
  // Two noise fields rolling up the flame for tongues and ragged edges.
  float n1 = vnoise(vec2(x * 4.4 + 17.0 * PLAY, cl * 3.2 - T * p_speed * 1.9));
  float n2 = vnoise(vec2(x * 8.6 - 9.0 * PLAY, cl * 5.4 - T * p_speed * 2.7 + 11.0));
  float n = 0.62 * n1 + 0.38 * n2;
  // Teardrop envelope with a widening foot and flickering shoulders.
  float env = p_width * pow(max(0.0, 1.0 - cl), 0.72) * (0.26 + 0.74 * smoothstep(0.0, 0.16, cl));
  float edge = env * (0.70 + 0.58 * n);
  // Side tongues licking up from the shoulders.
  float lick = smoothstep(0.10, 0.46, cl) * (1.0 - smoothstep(0.60, 0.88, cl));
  edge = max(edge, env * lick * 0.42 * (0.55 + 0.45 * sin(cl * 15.0 - cyc * 1.4 + n * 5.0)));
  float d = max(abs(x) - edge, max(-0.82 - uv.y, uv.y - (0.74 + 0.10 * n)));
  // Heat: pale heart, warm body, deeper rim.
  float band = (edge - abs(x)) / max(edge, 0.04);
  float heat = band * (0.78 + 0.44 * n) * (0.72 + 0.38 * (1.0 - cl));
  float s = 0.035 + 0.14 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(0.04, 0.34, heat));
  rgb = mix(rgb, c0, smoothstep(0.74 - s, 0.74 + s, heat));
  vec3 col = inked(rgb, d);
  float aBody = fillw(d, 0.46);
  float aGlow = EDGE * 0.34 * halo(max(d, 0.0), 0.10);
  float a = max(aBody, aGlow);
  vec3 outCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
