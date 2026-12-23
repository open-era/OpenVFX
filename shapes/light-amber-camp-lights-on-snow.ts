import { defineShape } from '../core/define.ts';

/**
 * Warm camp light pool spilling across drifted snowbanks (space: 'ground').
 * Keeps all visible geometry strictly inside [-0.78, +0.78] so soft halos never clip the quad edge.
 * c0: shaded twilight snowbank rim (secondary), c1: warm glowing snow mid-pool (primary),
 * c2: bright inner reflection & wind-carved snow-drift crests (accent).
 */
export const campSnowPool = defineShape({
  name: 'camp-snow-pool',
  about: 'A warm pool of camp lamplight spilling across wind-drifted snow ridges.',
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
  float seedAng = PLAY * 6.2831853;

  // Organic wind-carved snowbank footprint (static across loop wraps via PLAY).
  float scallop = 0.055 * sin(ang * 3.0 + seedAng) + 0.03 * cos(ang * 5.0 - seedAng * 0.7);
  float poolR = clamp(0.58 + 0.065 * p_breath + 0.05 * p_flicker + scallop * (0.45 + 0.35 * driftAmt), 0.46, 0.74);
  float dPool = r - poolR;

  // Curved wind-drifted snow ridges catching the warm lantern light.
  float waveA = uv.y - (0.14 * sin(uv.x * 4.2 + seedAng) + 0.16);
  float waveB = uv.y - (0.13 * sin(uv.x * 3.6 - seedAng * 0.8 + 1.5) - 0.17);
  float ridgeW = clamp(0.030 + 0.034 * driftAmt, 0.022, 0.092);
  float insideMask = fillw(dPool + 0.06, 0.24);
  float ridgeMask = max(fillw(abs(waveA) - ridgeW * 0.5, 0.16), fillw(abs(waveB) - ridgeW * 0.45, 0.16)) * insideMask;

  // Broad glowing inner snow reflection directly beneath the lantern.
  float innerR = poolR * clamp(0.52 + 0.13 * p_breath + 0.11 * p_flicker, 0.38, 0.74);
  float dInner = r - innerR;
  float softMix = smoothstep(0.15, 0.35, EDGE);

  // Crisp snowbank cel bands in flat themes; smooth luminous radial falloff in soft themes.
  float midW = mix(fillw(r - poolR * 0.78, 0.20), smoothstep(poolR * 0.98, poolR * 0.28, r), softMix);
  float hotW = mix(fillw(dInner, 0.20), smoothstep(innerR * 1.15, innerR * 0.14, r), softMix);

  vec3 col = mix(c0, c1, clamp(midW, 0.0, 1.0));
  col = mix(col, c2, clamp(max(hotW * 0.84, ridgeMask * (0.46 + 0.30 * clamp(driftAmt, 0.0, 1.5))), 0.0, 1.0));
  col = inked(col, dPool);

  // In soft themes fade the outer pool edge smoothly so neighbouring pools blend seamlessly on snow.
  float softEdge = smoothstep(poolR + 0.04, poolR * 0.38, r);
  float aFlat = fillw(dPool, 0.26);
  float aPool = mix(aFlat, aFlat * (0.28 + 0.62 * softEdge), softMix);
  float aRidge = ridgeMask * mix(0.92, 0.72 * softEdge + 0.2, softMix);
  float aBody = max(aPool, aRidge);
  float softSpill = EDGE * 0.48 * p_glow * (0.72 + 0.28 * p_breath) * halo(max(dPool, 0.0), 0.22);
  float a = max(aBody, softSpill);
  vec3 outCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Expedition wooden camp lantern stake planted in a packed snowbank mound, holding a hooded lantern.
 * Keeps all geometry well inside [-0.72, +0.72] x [-0.84, +0.84].
 * c0: wooden post, cross-arm, snowbank shadow & lantern hood (secondary),
 * c1: lit snow mound crest, snow caps & lantern cage trim (accent),
 * c2: lit lantern glass chamber (core / primary).
 */
export const campLanternPost = defineShape({
  name: 'camp-lantern-post',
  about: 'A wooden camp lantern stake planted in a snowbank with a hooded expedition lantern.',
  params: {
    lit: 1.0,
    drift: 1.0,
    sway: 0.0,
    glow: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  float driftAmt = clamp(p_drift, 0.25, 1.8);
  float swing = clamp(p_sway, -0.35, 0.35);

  // Packed snowbank mound piled around the stake base (bottom y = -0.72).
  float moundH = 0.13 + 0.042 * driftAmt;
  vec2 moundQ = (uv - vec2(-0.04, -0.62)) / vec2(0.34 + 0.10 * driftAmt, moundH);
  float dMound = (length(moundQ) - 1.0) * 0.17;
  dMound = max(dMound, -0.72 - uv.y);

  // Sturdy timber camp stake rising from the snowbank up to the lantern bracket.
  vec2 postQ = abs(uv - vec2(-0.14, -0.02)) - vec2(0.072, 0.62);
  float dPost = length(max(postQ, vec2(0.0))) + min(max(postQ.x, postQ.y), 0.0) - 0.015;

  // Cross-arm bracket extending right from near the stake top.
  vec2 armQ = abs(uv - vec2(0.06, 0.54)) - vec2(0.24, 0.044);
  float dArm = length(max(armQ, vec2(0.0))) + min(max(armQ.x, armQ.y), 0.0) - 0.012;

  // Diagonal wooden brace beneath the cross-arm for unmistakable timber camp-post silhouette.
  vec2 ba = vec2(0.14, 0.14);
  vec2 pa = uv - vec2(-0.10, 0.38);
  float hBrace = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float dBrace = length(pa - ba * hBrace) - 0.032;

  // Hanging bail connecting hook tip to lantern hood.
  vec2 lampC = vec2(0.20 + swing * 0.14, 0.23);
  float bailT = clamp((0.52 - uv.y) / 0.12, 0.0, 1.0);
  float dBail = length(vec2(uv.x - mix(0.20, lampC.x, bailT), uv.y - clamp(uv.y, 0.40, 0.52))) - 0.026;

  // Generous conical expedition lantern hood.
  vec2 luv = uv - lampC;
  float hoodT = clamp((0.22 - luv.y) / 0.12, 0.0, 1.0);
  float dHood = max(abs(luv.x) - mix(0.06, 0.25, hoodT), max(0.10 - luv.y, luv.y - 0.22));

  // Large bright tapered lantern glass chamber.
  float glassW = mix(0.175, 0.135, clamp((0.10 - luv.y) / 0.28, 0.0, 1.0));
  float dGlass = max(abs(luv.x) - glassW, max(-0.18 - luv.y, luv.y - 0.10)) - 0.018;

  // Solid base cup beneath the lantern glass.
  vec2 baseQ = abs(luv - vec2(0.0, -0.21)) - vec2(0.165, 0.038);
  float dBase = length(max(baseQ, vec2(0.0))) + min(max(baseQ.x, baseQ.y), 0.0) - 0.01;

  float dWood = min(min(dPost, dArm), min(dBrace, min(dBail, min(dHood, dBase))));
  float dAll = min(min(dWood, dGlass), dMound);

  // Crisp snow caps resting atop the lantern hood and timber post top.
  float snowCap = max(
    fillw(length((luv - vec2(0.0, 0.18)) * vec2(1.0, 2.1)) - (0.18 + 0.03 * driftAmt), 0.16) * step(0.12, luv.y),
    fillw(length((uv - vec2(-0.14, 0.61)) * vec2(1.0, 2.0)) - (0.10 + 0.025 * driftAmt), 0.16) * step(0.56, uv.y)
  );
  float moundMask = fillw(dMound, 0.20);
  // Shade the packed snow mound gently from twilight base (c0) up to lantern-lit upper crest (c1).
  float moundTop = smoothstep(-0.71, -0.52, uv.y);
  float glassMask = fillw(dGlass, 0.18);
  float cageBar = fillw(abs(abs(luv.x) - 0.072) - 0.015, 0.12) * glassMask;

  vec3 col = c0;
  col = mix(col, mix(c0, c1, 0.35 + 0.55 * moundTop), moundMask * 0.94);
  col = mix(col, c1, snowCap * 0.92);
  vec3 litGlass = mix(c1, c2, clamp(0.36 + 0.64 * p_lit, 0.0, 1.0));
  col = mix(col, litGlass, glassMask * 0.98);
  col = mix(col, c1, cageBar * 0.72);
  col = inked(col, dAll);

  float aBody = fillw(dAll, 0.22);
  float softWindow = EDGE * 0.48 * p_glow * p_lit * halo(max(dGlass, 0.0), 0.24);
  float a = max(aBody, softWindow);
  vec3 outCol = mix(c2, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Breathing warm camp lantern halo with downward snow-casting light cone, cold-air star glint,
 * and dancing flame heart. Centered on the lantern glass with downward spill cone reaching toward the snow.
 * c0: outer warm glow & downward light cone (primary),
 * c1: cold-air cross-glint rays & warm breathing corona (accent),
 * c2: bright inner flame heart (core / primary).
 */
export const campLampHalo = defineShape({
  name: 'camp-lamp-halo',
  about: 'A breathing warm camp lantern halo with a downward snow light cone and cold-air star glint.',
  params: {
    breath: 0.5,
    flicker: 0.45,
    glow: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Shift lamp heart slightly upward in the quad so the downward light cone has room below it.
  vec2 q = uv - vec2(0.0, 0.20);
  float r = length(q);
  float fl = clamp(p_flicker, 0.05, 1.0);
  float br = clamp(p_breath, 0.0, 1.0);
  float softMix = smoothstep(0.15, 0.35, EDGE);

  // Teardrop lantern flame heart dancing softly with flicker and breath.
  float flameR = 0.12 + 0.045 * br + 0.042 * fl;
  float dFlame = length(vec2(q.x * 1.18, (q.y - 0.01) * 0.88)) - flameR;

  // Cold-night 4-point diamond star glint around the glowing lantern (clean warm glow in toon/pixel).
  float armLen = clamp(0.36 + 0.14 * fl + 0.08 * br, 0.28, 0.62);
  float armW = 0.052 + 0.022 * fl;
  float dxStar = max(abs(q.y) - armW * clamp(1.0 - abs(q.x) / armLen, 0.0, 1.0), abs(q.x) - armLen);
  float dyStar = max(abs(q.x) - armW * clamp(1.0 - abs(q.y) / armLen, 0.0, 1.0), abs(q.y) - armLen);
  float dStar = min(dxStar, dyStar);

  // Warm breathing corona medallion behind the flame (bold & warm in flat themes, subtle halo in soft).
  float coronaR = clamp(0.24 + 0.10 * fl + 0.06 * br, 0.20, 0.44);
  float dCorona = r - coronaR;

  // Soft downward conical spill of warm lamplight bridging the lantern down onto the snow pool.
  float downY = clamp(-q.y / 0.86, 0.0, 1.0);
  float coneHalfW = mix(0.14, 0.46 + 0.10 * fl, downY);
  float dCone = max(abs(q.x) - coneHalfW, max(q.y - 0.02, -0.82 - q.y));
  float coneFade = smoothstep(0.0, 0.14, -q.y) * (1.0 - smoothstep(0.10, 0.84, -q.y));
  float aCone = fillw(dCone, 0.34) * coneFade * (0.40 + 0.20 * br) * p_glow * softMix;

  float aFlame = fillw(dFlame, 0.18);
  float aStar = fillw(dStar, 0.16) * mix(0.96, 0.78, softMix);
  // Warm solid cel-disc corona in flat themes (no thin black reticle ring!), soft breath in neon.
  float aCorona = fillw(dCorona, 0.22) * mix(0.92, 0.26, softMix);

  float aSolid = max(aFlame, max(aStar, aCorona));
  float softBloom = EDGE * 0.58 * p_glow * (0.68 + 0.32 * br) * halo(max(dFlame, 0.0), clamp(0.34 + 0.15 * fl, 0.26, 0.52));
  float a = max(max(aSolid, softBloom), aCone);

  vec3 solidCol = mix(c0, c1, clamp(max(aStar, aCorona * 0.55), 0.0, 1.0));
  solidCol = mix(solidCol, c2, aFlame * 0.96);
  // Ink only the outer combined glow silhouette gently so flat themes read as a crisp warm lantern flare.
  float dOutline = min(dCorona, dStar);
  solidCol = inked(solidCol, dOutline);

  vec3 outCol = mix(c0, solidCol, clamp(aSolid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
