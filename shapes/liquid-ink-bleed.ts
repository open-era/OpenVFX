// Shapes for ink bleeding into paper: a deckled fibrous paper sheet, a spreading fibrous ink blot,
// a capillary moisture soak halo, and a glossy wet impact pool.
import { defineShape } from '../core/define.ts';

/**
 * A deckle-edged sheet of textured laid paper.
 * c0 is the paper body, c1 the subtle fiber highlight/tint, c2 the deckle edge & grain shadow.
 */
export const decklePaper = defineShape({
  name: 'deckle-paper',
  about: 'A hand-torn deckled sheet of fibrous laid paper. c0 sheet, c1 fiber tint, c2 edge shadow.',
  params: { open: 1, grain: 0.6, stain: 0, tintMix: 0.07 },
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open < 0.005) return vec4(0.0);
  float sc = mix(0.28, 1.0, open);
  vec2 q = uv / max(sc, 0.05);
  float ph = fract(PLAY) * 19.3 + fract(SEED) * 7.1;

  // Deckled hand-torn rectangular border with natural raggedness.
  vec2 b = vec2(0.84, 0.78);
  vec2 dVec = abs(q) - b;
  float boxD = length(max(dVec, 0.0)) + min(max(dVec.x, dVec.y), 0.0);
  float edgeN = vnoise(q * 6.0 + vec2(ph, ph * 0.7)) * 0.62
              + vnoise(q * 15.0 + vec2(ph * 1.3, 4.2)) * 0.38;
  float deckle = (edgeN - 0.5) * 0.055;
  float d = (boxD - 0.025 + deckle) * sc;

  // Laid paper horizontal chain lines and fine organic cellulose fiber grain.
  float laid = sin((q.y + 0.018 * edgeN) * 68.0 + ph) * 0.5 + 0.5;
  float fibH = vnoise(vec2(q.x * 7.5, q.y * 32.0) + vec2(ph, 2.1));
  float fibV = vnoise(vec2(q.x * 28.0, q.y * 8.5) + vec2(5.3, ph));
  float grain = mix(0.5, fibH * 0.52 + fibV * 0.32 + laid * 0.16, clamp(p_grain, 0.0, 1.0));

  // Subtle edge depth near the deckled border so the sheet reads cleanly on both dark and light backdrops.
  float borderShade = smoothstep(-0.14, 0.01, boxD + deckle);
  float dampDim = (1.0 - smoothstep(0.0, 0.72, length(q))) * clamp(p_stain, 0.0, 1.0) * 0.12;

  float tMix = clamp(p_tintMix, 0.0, 0.5);
  vec3 col = mix(c0, c1, tMix * (0.45 + 1.1 * grain));
  col = mix(col, c2, borderShade * (0.14 + 0.45 * tMix) + dampDim);

  float body = fill(d);
  float shad = EDGE >= 0.2 ? (1.0 - smoothstep(0.0, 0.08, d - 0.012)) * (1.0 - body) * 0.22 : 0.0;
  vec3 finalCol = body > 0.01 ? inked(col, d) : c2;
  float a = max(body, shad) * smoothstep(0.0, 0.10, open);
  return vec4(finalCol, a);
}`,
});

/**
 * The capillary moisture / chromatographic soak halo that wicks slightly ahead of the dense ink stain.
 * Uses 2D domain-warped paper-fiber diffusion (never radial spikes).
 * c0 is the moist halo colour, c1 the inner bleed transition, c2 the deeper tide rim.
 */
export const inkCapillaryHalo = defineShape({
  name: 'ink-capillary-halo',
  about: 'A ragged capillary moisture halo wicking ahead of an ink blot into paper fibers. c0 halo, c1 inner soak, c2 tide rim.',
  params: { radius: 0.68, feather: 0.65, width: 0.18, reveal: 1, chroma: 0.28 },
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.005 || p_radius < 0.005) return vec4(0.0);

  float ph = fract(PLAY) * 6.2831853 + fract(SEED) * 2.7;
  float phN = fract(PLAY) * 23.0 + fract(SEED) * 11.0;
  float feath = clamp(p_feather, 0.0, 1.0);

  // 2D domain warp matching the main blot's organic ink pooling.
  vec2 w1 = vec2(
    vnoise(uv * 3.0 + vec2(phN, 1.7)) - 0.5,
    vnoise(uv * 3.0 + vec2(5.3, phN * 1.1)) - 0.5
  );
  vec2 q = uv + w1 * (0.22 + 0.19 * feath);

  float r = length(q);
  float a = atan(q.y, q.x);
  float lowLobe = 0.13 * sin(a * 2.0 + ph)
                + 0.10 * sin(a * 3.0 - ph * 1.6)
                + 0.05 * sin(a * 5.0 + ph * 2.3);

  // 2D anisotropic laid-paper fiber capillary diffusion.
  float fibH = vnoise(vec2(q.x * 7.5, q.y * 22.0) + vec2(phN, 2.3)) - 0.5;
  float fibV = vnoise(vec2(q.x * 20.0, q.y * 8.5) + vec2(4.1, phN * 1.4)) - 0.5;
  float micro = vnoise(q * 24.0 + vec2(phN * 1.9, 6.2)) - 0.5;
  float creep = (fibH * 0.52 + fibV * 0.34 + micro * 0.24) * (0.14 + 0.34 * feath);

  float effR = p_radius * mix(0.22, 1.0, rev);
  float edgeR = effR * (1.0 + lowLobe) + creep * (0.35 + 0.65 * effR);
  float w = max(0.05, p_width * (0.75 + 0.45 * (fibH + 0.5)));
  float innerR = max(0.0, edgeR - w);

  float dOut = r - edgeR;
  float dIn = innerR - r;
  float d = max(dOut, dIn);

  float body = fillw(d, w);
  float softFringe = EDGE >= 0.2
    ? halo(max(dOut, 0.0), 0.04 + 0.11 * feath) * smoothstep(innerR - 0.06, innerR + 0.04, r) * (0.45 + 0.55 * (micro + 0.5))
    : 0.0;

  // Delicate tide-line pigment separation at the advancing moisture boundary.
  float tide = (1.0 - smoothstep(0.0, 0.08, abs(dOut + 0.02)));
  vec3 col = mix(c1, c0, smoothstep(innerR, edgeR, r));
  col = mix(col, c2, tide * clamp(p_chroma, 0.0, 0.78));

  float alpha = max(body, softFringe * 0.65);
  if (EDGE < 0.2) {
    alpha = body;
  } else {
    alpha *= mix(0.32, 0.64, rev);
  }
  return vec4(inked(col, d * max(1.0, 0.10 / w)), alpha);
}`,
});

/**
 * The main spreading ink blot soaking into fibrous paper via 2D capillary diffusion.
 * c0 is the feathered outer pigment bleed, c1 the dense soaked body, c2 the chromatographic edge accent.
 */
export const inkPaperBlot = defineShape({
  name: 'ink-paper-blot',
  about: 'A filled organic ink blot bleeding outward along 2D paper fibers with ragged fibrous edges and dense core. c0 outer bleed, c1 dense body, c2 rim accent.',
  params: { radius: 0.62, feather: 0.65, bleed: 1, coreMix: 0.60, chromaRim: 0.28 },
  glsl: `vec4 shape(vec2 uv) {
  float bld = clamp(p_bleed, 0.0, 1.0);
  if (bld < 0.005 || p_radius < 0.005) return vec4(0.0);

  float ph = fract(PLAY) * 6.2831853 + fract(SEED) * 2.7;
  float phN = fract(PLAY) * 23.0 + fract(SEED) * 11.0;
  float feath = clamp(p_feather, 0.0, 1.0);

  // 2D domain warp for authentic blobby sumi/india ink pooling on absorbent paper.
  vec2 w1 = vec2(
    vnoise(uv * 3.0 + vec2(phN, 1.7)) - 0.5,
    vnoise(uv * 3.0 + vec2(5.3, phN * 1.1)) - 0.5
  );
  vec2 w2 = vec2(
    vnoise(uv * 8.2 + vec2(phN * 1.6, 8.2)) - 0.5,
    vnoise(uv * 8.2 + vec2(2.9, phN * 2.1)) - 0.5
  );
  vec2 q = uv + w1 * (0.24 + 0.22 * feath) + w2 * (0.05 + 0.09 * feath);

  float r = length(q);
  float a = atan(q.y, q.x);
  // Gentle low-frequency organic asymmetry (no radial starburst petals).
  float lowLobe = 0.13 * sin(a * 2.0 + ph)
                + 0.10 * sin(a * 3.0 - ph * 1.6)
                + 0.05 * sin(a * 5.0 + ph * 2.3);

  // Anisotropic 2D paper-fiber capillary wicking (ink pulls further along horizontal & vertical threads).
  float fibH = vnoise(vec2(q.x * 7.5, q.y * 23.0) + vec2(phN, 2.3)) - 0.5;
  float fibV = vnoise(vec2(q.x * 21.0, q.y * 8.5) + vec2(4.1, phN * 1.4)) - 0.5;
  float micro = vnoise(q * 28.0 + vec2(phN * 1.9, 6.2)) - 0.5;
  float tooth = vnoise(uv * 34.0 + vec2(3.1, phN * 1.3));

  float creep = (fibH * 0.52 + fibV * 0.34 + micro * 0.28) * (0.14 + 0.36 * feath);
  float effR = p_radius * bld;
  float edgeR = effR * (1.0 + lowLobe) + creep * (0.30 + 0.70 * effR);
  float d = r - edgeR;

  // Fine un-soaked paper-tooth micro-pinholes along the advancing fibrous boundary in soft styles.
  float rimZone = smoothstep(effR * 0.62, edgeR, r);
  float pinhole = EDGE >= 0.2 ? smoothstep(0.74, 0.92, tooth) * rimZone * feath * 0.54 : 0.0;

  float body = fill(d);
  float fringe = EDGE >= 0.2 ? halo(max(d, 0.0), 0.025 + 0.07 * feath) * (0.38 + 0.62 * (micro + 0.5)) * 0.72 : 0.0;

  // Dense inner carbon core (c1) -> feathered fibrous bleed outer zone (c0) -> subtle chromatographic rim (c2).
  float rn = r / max(edgeR, 0.02);
  float outerMask = smoothstep(clamp(p_coreMix, 0.24, 0.80), 0.96, rn + (fibH + fibV) * 0.18);
  float rimBand = (1.0 - smoothstep(0.0, 0.14, abs(d + 0.04))) * clamp(p_chromaRim, 0.0, 0.85);

  vec3 col = mix(c1, c0, outerMask);
  col = mix(col, c2, rimBand);

  // Subtle internal wet-density pooling texture inside the ink stain.
  float poolTex = vnoise(q * 9.0 + vec2(phN * 0.7, 3.4));
  col = mix(col, c1, smoothstep(0.55, 0.88, poolTex) * 0.25);

  float aOut = clamp(max(body, fringe) - pinhole * body, 0.0, 1.0);
  if (EDGE < 0.2) aOut = body;
  return vec4(inked(col, d), aOut);
}`,
});

/**
 * The initial glossy wet ink drop pool at the center of impact, with a delicate specular meniscus glint.
 * No separate bullseye outline: blends smoothly into the soaking ink blot.
 * c0 is the wet pool edge, c1 the deep pool body, c2 the wet specular highlight crescent.
 */
export const inkWetPool = defineShape({
  name: 'ink-wet-pool',
  about: 'A glossy wet central ink drop pool with a curved specular sheen as it soaks into paper. c0 rim, c1 pool, c2 sheen.',
  params: { radius: 0.42, gloss: 0.85, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.005 || p_radius < 0.005) return vec4(0.0);

  float ph = fract(PLAY) * 6.2831853 + fract(SEED) * 4.3;
  vec2 w = vec2(
    vnoise(uv * 4.2 + vec2(ph, 2.0)) - 0.5,
    vnoise(uv * 4.2 + vec2(6.1, ph)) - 0.5
  );
  vec2 q = uv + w * 0.10;
  float r = length(q);
  float a = atan(q.y, q.x);
  float wob = 0.07 * sin(a * 2.0 + ph) + 0.05 * sin(a * 3.0 - ph * 1.5);
  float effR = p_radius * op;
  float d = r - effR * (1.0 + wob);

  float body = fill(d);
  // Crisp curved meniscus highlight on the upper-left of the glistening wet ink drop.
  vec2 gUv = (uv - vec2(-0.24, 0.22) * effR) / max(effR, 0.05);
  float glintA = (1.0 - smoothstep(0.05, 0.24, length(gUv * vec2(0.95, 1.85))));
  vec2 gUv2 = (uv - vec2(-0.06, 0.34) * effR) / max(effR, 0.05);
  float glintB = (1.0 - smoothstep(0.03, 0.13, length(gUv2)));
  float gloss = clamp(p_gloss, 0.0, 1.0) * clamp(glintA * 0.78 + glintB * 0.42, 0.0, 1.0);

  vec3 col = mix(c1, c0, smoothstep(0.55 * effR, effR, r));
  col = mix(col, c2, gloss);
  return vec4(col, body);
}`,
});
