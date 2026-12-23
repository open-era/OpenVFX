// Shapes for amber liquid spreading through woven cloth: a draped linen cloth swatch,
// an anisotropic warp-and-weft capillary wicking rim, a translucent woven amber stain,
// and a glossy central liquid bead that absorbs into the fabric.
import { defineShape } from '../core/define.ts';

/**
 * A softly draped swatch of woven linen cloth with warp-and-weft interlacing, subtle folds,
 * stitched hem line, and lightly frayed edges.
 * c0 is the cloth body, c1 the weave & fold highlight, c2 the weave shadow & hem seam.
 */
export const wovenCloth = defineShape({
  name: 'woven-cloth',
  about: 'A draped swatch of woven linen cloth with warp-and-weft basket weave, gentle folds and stitched hem. c0 cloth, c1 weave highlight, c2 weave shadow.',
  params: { open: 1, weave: 0.72, soak: 0, tintMix: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open < 0.005) return vec4(0.0);
  float sc = mix(0.28, 1.0, open);
  vec2 q = uv / max(sc, 0.05);
  float ph = fract(PLAY) * 17.3 + fract(SEED) * 5.9;
  float wv = clamp(p_weave, 0.0, 1.0);

  // Subtle cloth drape curvature along the swatch edges (soft fabric billow, not a rigid box).
  float drapeX = 0.022 * sin(q.y * 3.2 + ph) + 0.012 * cos(q.y * 5.4 - ph * 0.7);
  float drapeY = 0.024 * cos(q.x * 3.0 - ph * 0.8) + 0.012 * sin(q.x * 5.2 + ph);
  vec2 p = q + vec2(drapeX, drapeY);

  // Rounded-corner cloth panel with gentle frayed thread edge.
  vec2 b = vec2(0.82, 0.80);
  vec2 dVec = abs(p) - b;
  float boxD = length(max(dVec, 0.0)) + min(max(dVec.x, dVec.y), 0.0) - 0.04;
  float frayH = sin(p.y * 86.0 + ph) * 0.5 + 0.5;
  float frayV = sin(p.x * 86.0 - ph * 1.1) * 0.5 + 0.5;
  float edgeN = vnoise(p * 11.0 + vec2(ph, 2.3)) - 0.5;
  float fray = ((frayH + frayV) * 0.5 - 0.5) * 0.018 * (0.4 + 0.6 * wv) + edgeN * 0.016;
  float d = (boxD + fray) * sc;

  // Crisp woven linen basket-weave (alternating warp and weft threads over/under).
  float freq = 42.0;
  float warp = sin(p.x * freq + ph * 0.4) * 0.5 + 0.5;
  float weft = sin(p.y * freq - ph * 0.3) * 0.5 + 0.5;
  float cellX = floor((p.x * freq + ph * 0.4) / 3.14159265);
  float cellY = floor((p.y * freq - ph * 0.3) / 3.14159265);
  float parity = mod(cellX + cellY, 2.0);
  float overUnder = mix(warp * 0.72 + weft * 0.28, weft * 0.72 + warp * 0.28, parity);
  float slub = vnoise(vec2(p.x * 8.0, p.y * 34.0) + vec2(ph, 1.3)) * 0.5
             + vnoise(vec2(p.x * 34.0, p.y * 8.0) + vec2(4.7, ph)) * 0.5;
  float weaveVal = mix(0.5, overUnder * 0.68 + slub * 0.32, 0.35 + 0.65 * wv);

  // Soft diagonal fabric fold shading and stitched hem seam inset from the border.
  float fold = sin((p.x * 2.6 + p.y * 1.8) + ph * 0.5) * 0.5 + 0.5;
  float hemBand = (1.0 - smoothstep(0.0, 0.018, abs(boxD + 0.075)));
  float stitchDash = step(0.35, fract((abs(p.x) > abs(p.y) ? p.y : p.x) * 16.0));
  float hem = hemBand * stitchDash * (0.35 + 0.35 * wv);

  // Gentle damp darkening where the liquid soaks into the cloth beneath.
  float damp = (1.0 - smoothstep(0.0, 0.80, length(p))) * clamp(p_soak, 0.0, 1.0) * 0.34;
  float edgeShade = smoothstep(-0.14, 0.01, boxD);

  float tMix = clamp(p_tintMix, 0.0, 0.55);
  vec3 col = mix(c0, c1, tMix * (0.35 + 0.85 * weaveVal) + fold * 0.09);
  col = mix(col, c2, clamp((1.0 - weaveVal) * (0.24 + 0.30 * wv) + edgeShade * (0.24 + 0.30 * tMix) + hem * 0.65 + damp, 0.0, 0.82));

  float body = fill(d);
  float shad = EDGE >= 0.2 ? (1.0 - smoothstep(0.0, 0.045, d - 0.008)) * (1.0 - body) * 0.16 : 0.0;
  vec3 finalCol = body > 0.01 ? inked(col, d) : c2;
  float a = max(body, shad) * smoothstep(0.0, 0.12, open);
  return vec4(finalCol, a);
}`,
});

/**
 * The translucent outer capillary wicking layer creeping ahead of the dense amber stain
 * along the orthogonal warp and weft threads of the cloth. Drawn as a filled soak zone beneath
 * the main stain so toon and pixel never get detached or double-inked inner edges.
 * c0 is the outer capillary rim, c1 the warm inner amber blend, c2 the damp thread tide line.
 */
export const clothWickRim = defineShape({
  name: 'cloth-wick-rim',
  about: 'An anisotropic warp-and-weft capillary soak zone wicking ahead of a liquid stain through cloth. c0 rim, c1 inner soak, c2 tide line.',
  params: { radius: 0.68, weave: 0.72, width: 0.16, reveal: 1, sheen: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.005 || p_radius < 0.005) return vec4(0.0);

  float ph = fract(PLAY) * 6.2831853 + fract(SEED) * 2.9;
  float phN = fract(PLAY) * 21.0 + fract(SEED) * 9.7;
  float wv = clamp(p_weave, 0.0, 1.0);

  // Subtle fabric warp-and-weft distortion matching the main stain.
  vec2 w1 = vec2(
    vnoise(uv * 3.4 + vec2(phN, 1.9)) - 0.5,
    vnoise(uv * 3.4 + vec2(5.1, phN * 1.1)) - 0.5
  );
  vec2 q = uv + w1 * (0.12 + 0.09 * wv);

  // Cloth-axis capillary distance: blends circular spread with diamond warp/weft wicking.
  float rEuclid = length(q);
  float rDiamond = (abs(q.x) + abs(q.y)) * 0.74;
  float r = mix(rEuclid, rDiamond, 0.16 + 0.26 * wv);

  float a = atan(q.y, q.x);
  float axisPull = 0.085 * wv * cos(a * 4.0);
  float lobe = 0.09 * sin(a * 2.0 + ph) + 0.065 * sin(a * 3.0 - ph * 1.5);

  // Smooth thread-stepped capillary creep along horizontal weft and vertical warp yarns.
  float weftCreep = vnoise(vec2(q.x * 5.2, q.y * 16.0) + vec2(phN, 2.7)) - 0.5;
  float warpCreep = vnoise(vec2(q.x * 16.0, q.y * 5.2) + vec2(4.3, phN * 1.3)) - 0.5;
  float fine = vnoise(q * 20.0 + vec2(phN * 1.7, 6.4)) - 0.5;
  float creep = (weftCreep * 0.45 + warpCreep * 0.45 + fine * 0.22) * (0.09 + 0.18 * wv);

  float effR = p_radius * mix(0.20, 1.0, rev);
  float edgeR = effR * (1.0 + lobe + axisPull) + creep * (0.35 + 0.65 * effR);
  float w = max(0.08, p_width);
  float innerR = max(0.0, edgeR - w);
  float d = r - edgeR;

  float body = fill(d);
  float softFringe = EDGE >= 0.2
    ? halo(max(d, 0.0), 0.03 + 0.065 * wv) * (0.45 + 0.55 * (fine + 0.5))
    : 0.0;

  // Woven thread texture showing through the damp capillary front.
  float mesh = (sin(uv.x * 42.0 + ph * 0.4) * sin(uv.y * 42.0 - ph * 0.3)) * 0.5 + 0.5;
  float tide = (1.0 - smoothstep(0.0, 0.10, abs(d + 0.03)));
  vec3 col = mix(c1, c0, smoothstep(innerR, edgeR, r));
  col = mix(col, c2, clamp(tide * clamp(p_sheen, 0.0, 0.78) + mesh * 0.28 * wv, 0.0, 0.78));

  float alpha = max(body, softFringe * 0.55);
  if (EDGE < 0.2) {
    alpha = body;
  } else {
    alpha *= mix(0.45, 0.78, rev);
  }
  return vec4(inked(col, d), alpha);
}`,
});

/**
 * The main spreading translucent amber liquid stain saturating the woven cloth.
 * Advances anisotropically along warp and weft yarns while letting the illuminated woven fabric
 * threads read through the golden liquid.
 * c0 is the translucent amber body, c1 the deep saturated soaked center, c2 the luminous rim & weave sheen.
 */
export const clothAmberStain = defineShape({
  name: 'cloth-amber-stain',
  about: 'A translucent amber liquid stain creeping along warp and weft cloth threads with visible woven saturation. c0 amber body, c1 deep core, c2 rim sheen.',
  params: { radius: 0.62, weave: 0.72, spread: 1, depth: 0.55, rimGlow: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  float sp = clamp(p_spread, 0.0, 1.0);
  if (sp < 0.005 || p_radius < 0.005) return vec4(0.0);

  float ph = fract(PLAY) * 6.2831853 + fract(SEED) * 2.9;
  float phN = fract(PLAY) * 21.0 + fract(SEED) * 9.7;
  float wv = clamp(p_weave, 0.0, 1.0);

  vec2 w1 = vec2(
    vnoise(uv * 3.4 + vec2(phN, 1.9)) - 0.5,
    vnoise(uv * 3.4 + vec2(5.1, phN * 1.1)) - 0.5
  );
  vec2 w2 = vec2(
    vnoise(uv * 8.6 + vec2(phN * 1.5, 7.8)) - 0.5,
    vnoise(uv * 8.6 + vec2(3.1, phN * 1.9)) - 0.5
  );
  vec2 q = uv + w1 * (0.12 + 0.10 * wv) + w2 * (0.035 + 0.045 * wv);

  // Anisotropic cloth capillary spread: slightly faster along orthogonal warp and weft axes.
  float rEuclid = length(q);
  float rDiamond = (abs(q.x) + abs(q.y)) * 0.74;
  float r = mix(rEuclid, rDiamond, 0.17 + 0.27 * wv);
  float a = atan(q.y, q.x);
  float axisPull = 0.09 * wv * cos(a * 4.0);
  float lobe = 0.095 * sin(a * 2.0 + ph) + 0.07 * sin(a * 3.0 - ph * 1.5);

  // Smooth anisotropic warp/weft thread capillary creep.
  float weftCreep = vnoise(vec2(q.x * 5.6, q.y * 18.0) + vec2(phN, 2.7)) - 0.5;
  float warpCreep = vnoise(vec2(q.x * 18.0, q.y * 5.6) + vec2(4.3, phN * 1.3)) - 0.5;
  float micro = vnoise(q * 22.0 + vec2(phN * 1.8, 6.0)) - 0.5;
  float creep = (weftCreep * 0.45 + warpCreep * 0.45 + micro * 0.22) * (0.09 + 0.20 * wv);

  float effR = p_radius * sp;
  float edgeR = effR * (1.0 + lobe + axisPull) + creep * (0.32 + 0.68 * effR);
  float d = r - edgeR;

  // Woven linen thread pattern visible inside the translucent amber soak.
  float warpT = sin(uv.x * 42.0 + ph * 0.4) * 0.5 + 0.5;
  float weftT = sin(uv.y * 42.0 - ph * 0.3) * 0.5 + 0.5;
  float weaveCross = warpT * 0.5 + weftT * 0.5;
  float weaveGrid = smoothstep(0.58, 0.94, max(warpT, weftT));

  // Tiny un-soaked cloth interstices near the advancing capillary front in soft styles.
  float rimZone = smoothstep(effR * 0.62, edgeR, r);
  float pore = EDGE >= 0.2 ? smoothstep(0.80, 0.96, 1.0 - weaveCross) * rimZone * wv * 0.35 : 0.0;

  float body = fill(d);
  float fringe = EDGE >= 0.2 ? halo(max(d, 0.0), 0.02 + 0.055 * wv) * (0.42 + 0.58 * (micro + 0.5)) * 0.62 : 0.0;

  // Deep saturated heart (c1) -> rich translucent amber body (c0) -> capillary rim & weave sheen (c2).
  float rn = r / max(edgeR, 0.02);
  float heartMask = smoothstep(clamp(p_depth, 0.24, 0.84), 0.08, rn + (weftCreep + warpCreep) * 0.14);
  float rimBand = (1.0 - smoothstep(0.0, 0.14, abs(d + 0.035))) * clamp(p_rimGlow, 0.0, 0.72);
  float poolMottle = vnoise(q * 8.5 + vec2(phN * 0.8, 3.2));

  vec3 col = mix(c0, c1, clamp(heartMask * 0.74 + smoothstep(0.48, 0.86, poolMottle) * 0.30 + (1.0 - weaveCross) * 0.26 * wv, 0.0, 0.88));
  col = mix(col, c2, rimBand * 0.72 + weaveGrid * 0.20 * wv * (1.0 - heartMask * 0.38));

  float aOut = clamp(max(body, fringe) - pore * body, 0.0, 1.0);
  if (EDGE < 0.2) aOut = body;
  return vec4(col, aOut);
}`,
});

/**
 * The initial glossy viscous amber bead where the liquid lands on the cloth,
 * showing a curved wet specular crescent before sinking cleanly into the weave.
 * c0 is the amber liquid body, c1 the deeper meniscus rim, c2 the glossy specular crescent.
 */
export const amberBead = defineShape({
  name: 'amber-bead',
  about: 'A glossy viscous amber liquid pool on cloth with a curved meniscus highlight as it absorbs. c0 amber body, c1 meniscus edge, c2 specular highlight.',
  params: { radius: 0.44, gloss: 0.9, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.005 || p_radius < 0.005) return vec4(0.0);

  float ph = fract(PLAY) * 6.2831853 + fract(SEED) * 4.1;
  vec2 w = vec2(
    vnoise(uv * 4.0 + vec2(ph, 2.2)) - 0.5,
    vnoise(uv * 4.0 + vec2(6.3, ph)) - 0.5
  );
  vec2 q = uv + w * 0.09;
  float r = length(q);
  float a = atan(q.y, q.x);
  float wob = 0.065 * sin(a * 2.0 + ph) + 0.045 * sin(a * 3.0 - ph * 1.4);
  float effR = p_radius * op;
  float d = r - effR * (1.0 + wob);

  float body = fill(d);
  // Curved glossy amber dome specular crescent on the upper-left.
  vec2 gUv = (uv - vec2(-0.22, 0.22) * effR) / max(effR, 0.05);
  float glintA = (1.0 - smoothstep(0.05, 0.26, length(gUv * vec2(0.92, 1.75))));
  vec2 gUv2 = (uv - vec2(-0.04, 0.34) * effR) / max(effR, 0.05);
  float glintB = (1.0 - smoothstep(0.03, 0.14, length(gUv2)));
  float gloss = clamp(p_gloss, 0.0, 1.0) * clamp(glintA * 0.82 + glintB * 0.45, 0.0, 1.0);

  vec3 col = mix(c0, c1, smoothstep(0.32 * effR, effR, r) * 0.82);
  col = mix(col, c2, gloss);
  return vec4(col, body);
}`,
});
