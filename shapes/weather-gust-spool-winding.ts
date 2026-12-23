// Custom shapes for weather.gust-spool-winding (Oak Spool Skein Hank):
//  - oakSpool: 3/4-perspective carved oak bobbin with grain-textured top & bottom turned flanges,
//    central axle bore, plump wound hank of luminous air tightening around the waist, and a
//    sweeping silver sheen gliding across the wood grain on each turn.
//  - gustDraft: twin 3/4-foreshortened swirling breeze arcs curling inward around the spool waist
//    to show loose workshop gusts being caught onto the skein.
//
// All colours come strictly from c0, c1, c2; all GLSL is WGSL-portable (no discard, loops <= 8).
import { defineShape } from '../core/define.ts';

/** 3/4 carved oak spool with plump tightening air skein and sweeping silver wood-grain sheen. */
export const oakSpool = defineShape({
  name: 'oak-spool',
  about:
    'Turned oak workbench spool holding a wound hank of luminous air: c0 carved oak flanges with ' +
    'wood grain, c1 plump wound skein of tightening air strands, c2 sweeping silver sheen along the grain.',
  params: {
    /** Plumpness of the wound air skein wrapped around the waist (0.35..1.85). */
    skein: 1,
    /** Strength of the silver sheen sliding across the wood grain and thread crests (0.3..2.0). */
    glow: 1,
    /** Whole winding turns per loop period (1..4; 0 for calm reduced motion). */
    cycles: 2,
    /** Phase offset in turns (matches intro handoff). */
    phase: 0,
    /** 0 on dark backdrop, 1 on light backdrop (keeps silver sheen bright and recolour-pure on light bg). */
    lightBg: 0,
  },
  glsl: `float sdOval(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

float sdFlange(vec2 uv, float yTop, float rx, float ry, float thick, out float onTopFace) {
  float dTop = sdOval(uv - vec2(0.0, yTop), vec2(rx, ry));
  float dBot = sdOval(uv - vec2(0.0, yTop - thick), vec2(rx, ry));
  float dMid = max(abs(uv.x) - rx, max(uv.y - yTop, (yTop - thick) - uv.y));
  float dAll = min(min(dTop, dBot), dMid);
  onTopFace = (1.0 - smoothstep(-0.014, 0.014, dTop));
  return dAll;
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float ph = 6.2831853 * (p_cycles * U + p_phase);
  float seed = PLAY * 6.2831853;

  // Dimensions comfortably inside [-0.74, +0.74] so ease.outBack and outer halos never clip the quad!
  float rx = 0.54;
  float ry = 0.155;
  float flThick = 0.092;
  float yTop = 0.43;
  float yBot = -0.43;

  float skeinN = clamp((p_skein - 0.35) / 1.50, 0.0, 1.0);
  float baseW = mix(0.24, 0.48, skeinN);
  // Subtle tightening breath as each turn pulls the air skein taut.
  float tighten = 1.0 - (p_cycles > 0.5 ? 0.045 * sin(ph) : 0.0);
  float yNorm = clamp(uv.y / 0.44, -1.0, 1.0);
  float bulge = 1.0 + mix(0.05, 0.20, skeinN) * cos(yNorm * 1.5708);
  float wBarrel = baseW * bulge * tighten;

  // 3/4 barrel SDF (curved top/bottom following perspective ellipse).
  float xFrac = clamp(uv.x / max(wBarrel, 0.08), -1.0, 1.0);
  float curveOff = -0.075 * (1.0 - xFrac * xFrac);
  float dBarrelX = abs(uv.x) - wBarrel;
  float dBarrelY = max(uv.y - (yTop - 0.03 + curveOff), (yBot - 0.01 + curveOff) - uv.y);
  float dBarrel = max(dBarrelX, dBarrelY);

  float topFaceMask = 0.0;
  float dTopFlange = sdFlange(uv, yTop, rx, ry, flThick, topFaceMask);
  float botFaceMask = 0.0;
  float dBotFlange = sdFlange(uv, yBot, rx, ry, flThick, botFaceMask);

  float dWhole = min(min(dTopFlange, dBotFlange), dBarrel);
  float wholeCov = fillw(dWhole, 0.22);
  if (wholeCov < 0.002 && EDGE <= 0.2) return vec4(0.0);

  // Layer masks in 3/4 painter's order: bottom flange -> wound air skein -> top flange.
  float mBot = fillw(dBotFlange, 0.22);
  float mSkein = fillw(dBarrel, 0.22);
  float mTop = fillw(dTopFlange, 0.22);

  // Sweeping silver sheen travelling smoothly along the oak grain once per turn!
  float sheenPos = sin(ph * 0.5 + seed * 0.2);
  float sheenBand = exp(-pow(abs((uv.x * 1.85 - sheenPos * 0.92) / 0.28), 2.0)) * clamp(p_glow * 0.84, 0.25, 1.38);

  // --- Bottom oak flange (c0 oak wood + grain + silver sheen) ---
  float grainB = vnoise(vec2(uv.x * 11.0 + seed, (uv.y - yBot) * 36.0));
  float woodB = mix(0.68 + 0.30 * grainB, 0.78 + 0.18 * step(0.48, grainB), flatMode);
  // Rim side darker than upper face of bottom flange for crisp 3/4 depth.
  float botShade = mix(0.64, 1.02, botFaceMask) * (0.88 - 0.16 * uv.x);
  // Soft shadow cast by the plump wound skein onto the bottom flange top face.
  float skeinCast = exp(-pow(abs(uv.x / max(wBarrel * 1.15, 0.1)), 2.0)) * botFaceMask * 0.30;
  vec3 botCol = c0 * woodB * max(0.32, botShade - skeinCast);
  vec3 specColB = mix(c2, clamp(botCol * 1.75 + (c0 + c1) * 0.34, 0.0, 1.0), p_lightBg);
  float botGrainSpark = mix(0.55 + 0.45 * grainB, 0.88, flatMode) * sheenBand;
  botCol = mix(botCol, specColB, clamp(botGrainSpark * (0.34 + 0.36 * botFaceMask), 0.0, 0.72));

  // --- Plump wound skein of caught air (c1 body + scrolling crisscrossed wind strands + c2 sheen) ---
  float cylAng = asin(clamp(uv.x / max(wBarrel, 0.08), -0.98, 0.98));
  float wrap1 = sin(uv.y * 30.0 + cylAng * 3.2 - ph);
  float wrap2 = sin(uv.y * 23.0 - cylAng * 2.4 - ph * 0.5 + 1.1);
  float strandRidge = 0.5 + 0.30 * wrap1 + 0.20 * wrap2;
  float strandStyled = mix(strandRidge, step(0.54, strandRidge) * 0.78 + 0.22, flatMode);
  // Cylindrical depth: luminous front-left swell, deeper under the upper flange lip.
  float cylLit = 0.72 + 0.34 * cos(cylAng + 0.38);
  float underLip = smoothstep(yTop - 0.20, yTop - 0.03, uv.y) * 0.28;
  vec3 skeinCol = c1 * max(0.35, cylLit - underLip) * (0.82 + 0.26 * strandStyled);
  vec3 specColS = mix(c2, clamp(skeinCol * 1.70 + (c0 + c1) * 0.35, 0.0, 1.0), p_lightBg);
  float threadGlint = smoothstep(0.55, 0.96, wrap1) * (0.30 + 0.42 * cos(cylAng + 0.3)) * clamp(p_glow * 0.75, 0.2, 1.25);
  float skeinGlow = exp(-pow(abs(cylAng + 0.25), 2.0) * 3.5) * 0.25 * clamp(p_glow * 0.7, 0.15, 1.1);
  skeinCol = mix(skeinCol, specColS, clamp(mix(threadGlint + skeinGlow, step(0.48, threadGlint) * 0.65, flatMode), 0.0, 0.72));

  // --- Top oak flange (c0 carved oak + concentric lathe rings + dark axle bore + silver sheen) ---
  vec2 topRel = (uv - vec2(0.0, yTop)) / vec2(rx, ry);
  float rTop = length(topRel);
  float grainT = vnoise(vec2(uv.x * 10.0 + seed * 1.3, (uv.y - yTop) * 30.0));
  float latheRing = 0.5 + 0.5 * sin(rTop * 18.0 + grainT * 2.5);
  float woodT = mix(0.76 + 0.24 * grainT + 0.10 * latheRing, 0.84 + 0.16 * step(0.48, grainT), flatMode);
  float topShade = mix(0.68, 1.06, topFaceMask) * (0.94 - 0.14 * uv.x);
  vec3 topCol = c0 * woodT * topShade;

  // Dark carved central axle bore hole on the top oak flange.
  float dBore = sdOval(uv - vec2(0.0, yTop), vec2(0.135, 0.042));
  float boreMask = (1.0 - smoothstep(-0.012, 0.012, dBore)) * topFaceMask;
  topCol = mix(topCol, c0 * 0.30, boreMask * 0.85);

  // Sweeping silver sheen across the carved oak top face, fine wood grain, and bevelled rim lip!
  vec3 specColT = mix(c2, clamp(topCol * 1.80 + (c0 + c1) * 0.36, 0.0, 1.0), p_lightBg);
  float bevelLip = smoothstep(0.76, 0.96, rTop) * topFaceMask * 0.38;
  float rimCatch = (1.0 - topFaceMask) * exp(-pow(abs((uv.x + 0.18) / 0.32), 2.0)) * 0.32;
  // Clean sweeping specular ribbon on flat themes; fine wood-grain sparkle on glowing themes.
  float cleanSweep = exp(-pow(abs(((uv.x - (uv.y - yTop) * 0.45) * 1.9 - sheenPos * 0.90) / 0.22), 2.0)) * clamp(p_glow * 0.82, 0.25, 1.35);
  float topGrainSheen = mix(sheenBand * (0.62 + 0.38 * grainT), cleanSweep * 0.95, flatMode);
  float topSheen = clamp((topGrainSheen * 0.72 + (bevelLip + rimCatch) * clamp(p_glow * 0.68, 0.22, 1.12)) * (1.0 - boreMask), 0.0, 0.84);
  topCol = mix(topCol, specColT, mix(topSheen, step(0.46, topSheen) * 0.76, flatMode));

  // Composite in painter's order with crisp internal cel seams on flat themes!
  vec3 col = botCol;
  float seamW = mix(0.014, 0.022, flatMode);
  float skeinSeam = (1.0 - smoothstep(0.0, seamW, abs(dBarrel))) * mBot * 0.45 * flatMode;
  col = mix(col, skeinCol, mSkein);
  col = mix(col, col * 0.45, skeinSeam * (1.0 - mTop));
  float topSeam = (1.0 - smoothstep(0.0, seamW, abs(dTopFlange))) * (mSkein + mBot) * 0.5 * flatMode;
  col = mix(col, topCol, mTop);
  col = mix(col, col * 0.42, topSeam * (1.0 - mTop * 0.5));

  // Soft outer air-glow around the spool on glowing themes; crisp ink outline on flat themes.
  float outerHalo = EDGE * 0.26 * halo(max(dWhole, 0.0), 0.14) * clamp(p_glow * 0.7, 0.25, 1.2);
  float alpha = mix(max(wholeCov, outerHalo), wholeCov, flatMode);
  vec3 finalCol = mix(c1, inked(col, dWhole), clamp(wholeCov / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(finalCol, clamp(alpha, 0.0, 1.0));
}`,
});

/** Twin 3/4-foreshortened swirling workshop breeze arcs curling around the spool waist. */
export const gustDraft = defineShape({
  name: 'gust-draft',
  about:
    'Twin foreshortened workshop gust arcs curling around a spinning spool: c0 vivid wind catch arc, ' +
    'c1 trailing mist ribbon, c2 luminous crest glint.',
  params: {
    /** Outer catch radius inside the quad (0.46..0.78). */
    radius: 0.66,
    /** Half-thickness of the swirling draft arcs (0.025..0.09). */
    width: 0.052,
    /** Whole orbit turns per loop period (1..4; 0 for calm reduced motion). */
    cycles: 2,
    /** Phase offset in turns (matches intro handoff). */
    phase: 0,
    /** Brightness of the trailing breeze glow (0.3..2.0). */
    glow: 1,
    /** 0 on dark backdrop, 1 on light backdrop. */
    lightBg: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  // 3/4 perspective tilt matching the oak spool's horizontal ellipses.
  vec2 q = vec2(uv.x, uv.y * 1.48);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float ph = 6.2831853 * (p_cycles * U + p_phase);

  // Two opposing tapered crescent wind arcs spiraling slightly inward along their length.
  float a1 = fract((ang - ph) / 6.2831853);
  float a2 = fract((ang - ph + 3.14159265) / 6.2831853);

  float span1 = smoothstep(0.02, 0.14, a1) * (1.0 - smoothstep(0.32, 0.56, a1));
  float span2 = smoothstep(0.02, 0.14, a2) * (1.0 - smoothstep(0.32, 0.56, a2));

  float r1 = p_radius * (1.04 - 0.14 * a1);
  float r2 = p_radius * (0.94 - 0.14 * a2);

  float w1 = max(0.008, p_width * (0.25 + 0.95 * span1));
  float w2 = max(0.008, p_width * 0.85 * (0.25 + 0.95 * span2));

  float d1 = abs(r - r1) - w1 + (1.0 - span1) * 0.18;
  float d2 = abs(r - r2) - w2 + (1.0 - span2) * 0.18;
  float dArc = min(d1, d2);

  float inside = fillw(dArc, 0.22);
  if (inside < 0.002 && EDGE <= 0.2) return vec4(0.0);

  float lead = max(
    smoothstep(0.02, 0.22, a1) * (1.0 - smoothstep(0.22, 0.44, a1)),
    smoothstep(0.02, 0.22, a2) * (1.0 - smoothstep(0.22, 0.44, a2))
  );
  vec3 baseCol = mix(c1, c0, clamp(0.45 + 0.55 * lead, 0.0, 1.0));
  vec3 specCol = mix(c2, clamp(baseCol * 1.65 + (c0 + c1) * 0.35, 0.0, 1.0), p_lightBg);
  float crest = smoothstep(0.18, 0.85, lead) * clamp(p_glow * 0.65, 0.2, 1.05);
  vec3 col = mix(baseCol, specCol, mix(crest * 0.62, step(0.42, crest) * 0.55, flatMode));

  float outerHalo = EDGE * 0.34 * halo(max(dArc, 0.0), 0.10) * clamp(p_glow * 0.72, 0.25, 1.25);
  float alpha = mix(max(inside, outerHalo), inside, flatMode);
  vec3 finalCol = mix(c0, inked(col, dArc), clamp(inside / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(finalCol, clamp(alpha, 0.0, 1.0));
}`,
});
