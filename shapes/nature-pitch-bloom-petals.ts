// Custom shapes for nature.pitch-bloom-petals:
// 1) pitchBloomSepals: radial pointed botanical calyx sepals lifting away from the flower stem.
// 2) pitchBloomPetalRing: cupped lotus-lily petal ring unfolding in crisp stepped harmonic tiers.
// 3) pitchBloomStamen: radiant flower heart with radial light filaments and glowing anther beads.
// All colours derive strictly from c0, c1, c2 so recolouring reaches 100% of every shape.
import { defineShape } from '../core/define.ts';

/**
 * Outer calyx cup and radial pointed sepals lifting away from the stem on the first low note.
 * c0: secondary (deep leaf/calyx body),
 * c1: primary (sunlit central midrib vein & calyx highlight),
 * c2: accent (chime-lit pointed sepal tips).
 */
export const pitchBloomSepals = defineShape({
  name: 'pitch-bloom-sepals',
  about: 'A radial calyx ring of pointed botanical sepals lifting open around a bud.',
  params: {
    petals: 6,
    open: 1,
    spin: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_petals + 0.5), 5.0, 9.0);
  float openAmt = clamp(p_open, 0.15, 1.35);
  float r = length(uv);
  float a = atan(uv.y, uv.x) + p_spin;

  // Fold angle into one radial sepal sector of width TAU / n.
  float sector = 6.2831853 / n;
  float localA = mod(a + sector * 0.5, sector) - sector * 0.5;
  vec2 q = vec2(r * cos(localA), r * sin(localA));

  // Pointed lanceolate sepal stretching outward along +x as openAmt increases.
  float len = 0.26 + 0.54 * clamp(openAmt, 0.15, 1.08);
  float t = clamp(q.x / max(len, 0.05), 0.0, 1.0);
  // Crisp leaf profile: broad near base (t ~ 0.35), tapering to a sharp botanical tip at t = 1.
  float halfW = (0.135 + 0.03 * clamp(openAmt, 0.0, 1.2)) * sin(pow(max(t, 0.0001), 0.72) * 3.14159265) * (1.0 - 0.18 * t);
  float dEdge = abs(q.y) - halfW;
  float dEnds = max(-q.x + 0.04, q.x - len);
  float dSepal = max(dEdge, dEnds);

  // Small central calyx cup tying the sepal bases together.
  float dCup = r - 0.22;
  float dAll = min(dSepal, dCup);

  // Central midrib vein running along q.y = 0 and subtle lateral shading across each leaf blade.
  float vein = exp(-pow(abs(q.y / 0.022), 2.0)) * smoothstep(0.08, 0.25, t) * (1.0 - smoothstep(0.82, 0.98, t));
  float tipLight = smoothstep(0.58, 0.96, t);
  float cupShade = smoothstep(0.06, 0.42, r);

  vec3 c0Deep = mix(vec3(dot(c0, VFX_LUMA)), c0, 0.72) * 0.58;
  vec3 leafCol = mix(c0Deep, c0 * 1.06, 0.35 + 0.65 * cupShade);
  leafCol = mix(leafCol, c1 * 1.08, clamp(vein * 0.72, 0.0, 0.85));
  leafCol = mix(leafCol, c2 * 1.1, tipLight * 0.65);
  leafCol = inked(leafCol, dAll * 1.25);

  float body = fillw(dAll, 0.3);
  float softHalo = EDGE * 0.3 * halo(max(dAll, 0.0), 0.14);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, r);
  float alpha = clamp(max(body, softHalo), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c0, leafCol, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Cupped musical blossom petal ring (reused for both outer and inner stepped petal tiers).
 * c0: main petal face, c1: cupped inner base shading & petal ribs, c2: luminous tip & edge sheen.
 */
export const pitchBloomPetalRing = defineShape({
  name: 'pitch-bloom-petal-ring',
  about: 'A radial tier of cupped musical flower petals unfolding outward in stepped notes.',
  params: {
    petals: 6,
    open: 1,
    spin: 0,
    cup: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_petals + 0.5), 5.0, 9.0);
  float openAmt = clamp(p_open, 0.1, 1.15);
  float cupAmt = clamp(p_cup, 0.6, 1.4);
  float r = length(uv);
  float a = atan(uv.y, uv.x) + p_spin;

  float sector = 6.2831853 / n;
  float localA = mod(a + sector * 0.5, sector) - sector * 0.5;
  vec2 q = vec2(r * cos(localA), r * sin(localA));

  // Lush cupped petal expanding outward with openAmt, keeping comfortable margin inside r <= 0.84.
  float len = 0.22 + 0.58 * clamp(openAmt, 0.1, 1.05);
  float t = clamp(q.x / max(len, 0.05), 0.0, 1.0);
  // Broad sculptural lotus-petal silhouette: fuller belly around t ~ 0.52, graceful tapered point at tip.
  float widthProfile = sin(pow(max(t, 0.0001), 0.85) * 3.14159265) * (0.85 + 0.35 * smoothstep(0.15, 0.62, t));
  float halfW = (0.165 + 0.055 * openAmt) * cupAmt * widthProfile * (6.0 / max(n, 5.0));
  float dEdge = abs(q.y) - halfW;
  float dEnds = max(-q.x + 0.05, q.x - len);
  float dPetal = max(dEdge, dEnds);

  // Subtle folded centerline crease and luminous petal rim; deepen base cup so petals separate cleanly in neon bloom.
  float crease = exp(-pow(abs(q.y / max(halfW * 0.18, 0.015)), 2.0)) * smoothstep(0.1, 0.35, t) * (1.0 - smoothstep(0.85, 0.99, t));
  float edgeRim = smoothstep(-0.045, -0.004, dEdge) * smoothstep(0.24, 0.72, t);
  float baseCup = 1.0 - smoothstep(0.06, 0.62, t);
  float tipBloom = smoothstep(0.58, 0.98, t);

  vec3 c1Deep = mix(vec3(dot(c1, VFX_LUMA)), c1, 0.76) * 0.66;
  vec3 petalCol = mix(c0 * 1.02, c1Deep, baseCup * 0.76);
  petalCol = mix(petalCol, c2 * 1.1, clamp(edgeRim * 0.56 + tipBloom * 0.36 + crease * 0.32, 0.0, 0.88));
  petalCol = inked(petalCol, dPetal * 1.25);

  float body = fillw(dPetal, 0.3);
  float softHalo = EDGE * 0.26 * halo(max(dPetal, 0.0), 0.14);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, r);
  float alpha = clamp(max(body, softHalo), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c0, petalCol, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Radiant central flower stamen crown: central pistil pearl, delicate radial filaments, and glowing anther beads.
 * c0: core (hot glowing anther tips & central heart),
 * c1: primary (warm pollen core halo),
 * c2: accent (delicate radial stamen filaments).
 */
export const pitchBloomStamen = defineShape({
  name: 'pitch-bloom-stamen',
  about: 'A glowing central flower pistil surrounded by radial filaments and luminous anther beads.',
  params: {
    petals: 6,
    glowAmt: 1,
    spin: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_petals + 0.5), 5.0, 9.0);
  float g = clamp(p_glowAmt, 0.35, 2.0);
  float r = length(uv);
  float a = atan(uv.y, uv.x) + p_spin;

  float sector = 6.2831853 / n;
  float localA = mod(a + sector * 0.5, sector) - sector * 0.5;
  vec2 q = vec2(r * cos(localA), r * sin(localA));

  // Central glowing pistil disc.
  float coreR = 0.24 + 0.06 * clamp(g * 0.5, 0.0, 1.0);
  float dCore = r - coreR;

  // Radial slender stamen filament reaching out to an anther bead at tipX.
  float tipX = 0.56 + 0.09 * clamp(g * 0.5, 0.0, 1.0);
  float dFil = max(abs(q.y) - 0.032, max(-q.x + 0.1, q.x - tipX));
  float beadR = 0.095 + 0.032 * clamp(g * 0.5, 0.0, 1.0);
  float dBead = length(q - vec2(tipX, 0.0)) - beadR;

  float dAll = min(min(dCore, dFil), dBead);

  float beadMask = fillw(dBead, 0.25);
  float coreMask = fillw(dCore, 0.25);
  float coreGlow = exp(-pow(r / max(coreR * 0.85, 0.05), 2.0));

  vec3 rgb = c2 * 1.04;
  rgb = mix(rgb, mix(c1 * 1.04, c0 * 1.18, coreGlow * 0.82), coreMask);
  rgb = mix(rgb, c0 * 1.18, beadMask);
  rgb = inked(rgb, dAll * 1.35);

  float body = fillw(dAll, 0.3);
  float softHalo = EDGE * 0.55 * halo(max(dAll, 0.0), 0.22) * clamp(0.65 + 0.35 * g, 0.5, 1.3);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, r);
  float alpha = clamp(max(body, softHalo), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c1, rgb, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});
