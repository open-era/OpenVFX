import { defineShape } from '../core/define.ts';

/**
 * Classic tapered rice-paper sky lantern with curved bamboo ribs, top crown ring,
 * lower burner wire mouth, flickering inner candle flame, and swaying paper tassel.
 * c0: warm illuminated rice-paper canopy, c1: bamboo ribs, top crown & mouth collar, c2: radiant inner candle flame & mouth glow.
 */
export const paperLantern = defineShape({
  name: 'light-cloud-lure-lanterns-paper-lantern',
  about: 'A tapered glowing rice-paper sky lantern with curved bamboo ribs, burner mouth ring, inner candle flame, and swaying tassel.',
  thin: '',
  params: {
    warmth: 1,
    ribs: 5,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Classic sky-lantern silhouette: broad rounded shoulder near y = +0.20, tapered open mouth at y = -0.34.
  float yNorm = clamp((uv.y + 0.36) / 0.94, 0.0, 1.0);
  float halfW = 0.27 + 0.20 * sin(pow(yNorm, 0.70) * 3.14159265) + 0.05 * yNorm;
  vec2 q = vec2(uv.x / max(halfW, 0.14), (uv.y - 0.11) / 0.47);
  float bodyD = (length(q) - 1.0) * min(halfW, 0.47);

  // Crisp top bamboo crown cap and lower circular wire burner mouth.
  float topCapD = length(vec2(uv.x * 0.72, (uv.y - 0.56) * 2.5)) - 0.17;
  float mouthD = length(vec2(uv.x * 0.72, (uv.y + 0.34) * 2.6)) - 0.22;

  // Swaying paper tassel hanging below the open burner mouth.
  float sway = sin(U * 6.2831853 * 2.0 + uv.y * 7.5) * 0.04;
  vec2 tp = uv - vec2(sway, -0.52);
  float tasselD = max(abs(tp.x) - 0.038 * (1.0 - clamp((-uv.y - 0.36) * 2.1, 0.0, 0.60)), abs(tp.y) - 0.16);

  float lanternD = min(min(bodyD, min(topCapD, mouthD)), tasselD);
  float cov = fillw(lanternD, 0.34);

  float warm = clamp(p_warmth, 0.3, 1.6);
  float haloRad = 0.12 + 0.055 * warm;
  float glowA = EDGE * (0.40 + 0.16 * warm) * p_bloom * halo(max(bodyD, 0.0), haloRad);
  float a = max(cov, glowA);

  // Curved vertical bamboo frame ribs across the translucent paper canopy.
  float ribCount = max(3.0, floor(p_ribs + 0.5));
  float nx = clamp(uv.x / max(halfW, 0.14), -1.0, 1.0);
  float ribLines = smoothstep(0.80, 0.96, abs(cos(asin(nx) * ribCount * 0.5)));
  float isCap = fillw(min(topCapD, mouthD), 0.36);
  float isTassel = fillw(tasselD, 0.36) * (1.0 - fillw(bodyD, 0.38));

  // Flickering warm inner candle flame lighting the lower-centre of the rice paper.
  float flicker = 0.88 + 0.12 * sin(U * 6.2831853 * 5.0);
  float flameDist = length(vec2(uv.x * 1.1, (uv.y + 0.12) * 0.86));
  float innerGlow = smoothstep(0.50 + 0.12 * warm, 0.0, flameDist) * flicker;
  float hotHeart = smoothstep(0.22 + 0.05 * warm, 0.0, flameDist) * flicker;

  // Translucent rice paper (c0) framed by bamboo ribs & upper rim shading (c1), lit inside by warm flame (c2).
  float rimShade = smoothstep(0.38, 0.98, length(q));
  vec3 paperCol = mix(c0, c1, clamp(rimShade * 0.36 + ribLines * 0.50, 0.0, 0.72));
  paperCol = mix(paperCol, c2, clamp(innerGlow * (0.50 + 0.28 * warm) + hotHeart * 0.48, 0.0, 0.96));

  vec3 col = mix(paperCol, c1, clamp(isCap * 0.86, 0.0, 0.86));
  col = mix(col, mix(c1, c2, 0.38), isTassel * 0.85);
  vec3 haloCol = mix(c0, c2, 0.55);

  return vec4(mix(haloCol, inked(col, lanternD), cov), a);
}`,
});

/**
 * Soft dusk orb light pool cast onto wooden pier planks beneath the rising lantern.
 * c0: dusk plank shadow pool, c1: warm reflected lantern ring, c2: bright inner launch glint.
 */
export const pierGlowPool = defineShape({
  name: 'pier-glow-pool',
  about: 'A soft round dusk light pool cast onto wooden pier planks beneath a lifting sky lantern.',
  thin: '',
  params: {
    warmth: 1,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.72;
  float cov = fillw(d, 0.42);
  float warm = clamp(p_warmth, 0.3, 1.6);
  float glowA = EDGE * (0.36 + 0.12 * warm) * p_bloom * halo(max(d, 0.0), 0.15);
  float a = max(cov, glowA);

  // Wooden pier plank seams and soft concentric orb light ripples.
  float plankSeam = smoothstep(0.84, 0.98, abs(sin(uv.y * 14.0)));
  float ringBand = (1.0 - smoothstep(0.0, 0.15, abs(r - 0.50)));
  float centerPool = (1.0 - smoothstep(0.0, 0.62, r)) * (0.65 + 0.35 * warm);

  vec3 baseCol = mix(c0, c1, clamp(ringBand * 0.62 + centerPool * 0.42, 0.0, 0.86));
  baseCol = mix(baseCol, c0, plankSeam * 0.45);
  vec3 col = mix(baseCol, c2, clamp((1.0 - smoothstep(0.0, 0.32, r)) * (0.52 + 0.30 * warm), 0.0, 0.90));
  vec3 haloCol = mix(c1, c2, 0.4);

  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});
