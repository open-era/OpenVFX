// Shapes for water.whale-fall-garden: curved sunken cetacean rib arches resting on a seafloor silt mound,
// awakening bioluminescent specks along the curve from tip to root, and a soft even arch shine.
import { defineShape } from '../core/define.ts';

const RIB_COMMON = {
  /** Number of nested cetacean ribs resting in perspective (1..3). */
  ribs: 2,
  /** Bone width multiplier (0.5..1.8). */
  ribWidth: 1,
  /** Strength of bone tint and bioluminescent sheen (0.25..1.8). */
  tint: 1,
  /** Progress of the awakening light wave from rib tip (0) to root (1), 0..1. */
  wake: 1,
  /** Current gentle pulse swell 0..1. */
  pulse: 0,
  /** Reveal / closing envelope 0..1. */
  reveal: 1,
  /** 1 for flat themes (fx.look.solid > 0) with no see-through paint; 0 for soft themes. */
  solid: 0,
};

const RIB_GLSL = `
// Parametric swept cetacean rib arch in uv space: s = 0 at the slender right tip, s = 1 at the broad left vertebral root.
// Asymmetric gentle lean gives an authentic organic whale-rib curvature instead of a plain semicircle.
vec2 whaleRibPos(float s, vec2 cen, vec2 rad) {
  float ang = mix(0.24, 2.86, clamp(s, 0.0, 1.0));
  vec2 p = vec2(cos(ang) * rad.x, sin(ang) * rad.y);
  p.x += 0.16 * p.y;
  return cen + p;
}
// Returns vec2(signedDistance, curveParamS) for one tapered swept whale rib arch.
vec2 whaleRibEval(vec2 uv, vec2 cen, vec2 rad, float wScale) {
  vec2 q = uv - cen;
  // Un-skew into ellipse space so projection onto the swept rib curve stays smooth and exact.
  vec2 unskew = vec2(q.x - 0.16 * q.y, q.y);
  vec2 qNorm = vec2(unskew.x / max(rad.x, 1e-4), unskew.y / max(rad.y, 1e-4));
  float ang = atan(qNorm.y, qNorm.x);
  float ca = ang < 0.0 ? (unskew.x >= 0.0 ? 0.24 : 2.86) : clamp(ang, 0.24, 2.86);
  float s = (ca - 0.24) / (2.86 - 0.24);
  vec2 onArc = whaleRibPos(s, cen, rad);
  // Delicate pointed bone tip at s = 0, thickening organically toward the vertebral root flare at s = 1.
  float halfW = (mix(0.032, 0.082, pow(s, 0.78)) + 0.014 * pow(abs(s), 4.0)) * wScale;
  halfW = max(halfW, 0.85 * PIXEL);
  float dist = length(uv - onArc) - halfW;
  return vec2(dist, s);
}
vec4 whaleOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * The curved sunken cetacean rib arches resting on the seafloor silt.
 * c0: ancient bone body tint (secondary), c1: awakened bioluminescent bone sheen (primary), c2: pale ridge highlight (core).
 */
export const whaleRibArch = defineShape({
  name: 'whale-rib-arch',
  about: 'Tapered curved whale rib arches resting on seafloor silt: c0 bone tint, c1 awakened sheen, c2 pale ridge.',
  params: {
    ...RIB_COMMON,
  },
  glsl: `${RIB_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev <= 0.001) return vec4(0.0);

  float ribN = clamp(floor(p_ribs + 0.5), 1.0, 3.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // In flat themes, keep bone thickness sturdy as it shrinks and vanish cleanly once rev drops below 0.32 so no ink hairline lingers.
  float flatCut = step(0.32, rev);
  float wScale = p_ribWidth * mix(1.0, 0.55 + 0.45 * rev, S);
  if (S > 0.5 && flatCut < 0.5) return vec4(0.0);

  vec4 col = vec4(0.0);
  // Draw back-to-front so the hero foreground rib arch sits crisp in front of staggered companion ribs.
  for (int j = 0; j < 3; j++) {
    float fi = 2.0 - float(j);
    if (fi < ribN) {
      vec2 cen = vec2(-0.12 + fi * 0.16, -0.34 + fi * 0.045);
      vec2 rad = vec2(0.7 - fi * 0.11, 0.68 - fi * 0.11);
      float scaleW = wScale * (1.0 - fi * 0.16);
      vec2 ev = whaleRibEval(uv, cen, rad, scaleW);
      float d = ev.x;
      float s = ev.y;
      float inside = fill(d);
      // Soft halo bloom along awakened sections of the bone (soft themes only).
      float lit = smoothstep(p_wake + 0.08, p_wake - 0.24, s * 0.88 + fi * 0.1);
      float sheen = clamp((0.22 + 0.68 * lit + 0.22 * p_pulse * lit) * clamp(p_tint, 0.2, 1.8), 0.0, 1.0);
      // Subtle organic bone striation + smooth dorsal ridge highlight.
      float grain = 0.92 + 0.08 * sin(s * 28.0 + fi * 2.1);
      float ridge = smoothstep(0.0, -0.042 * scaleW, d) * (0.45 + 0.55 * lit);
      float depthDim = 1.0 - fi * 0.2;

      vec3 boneRgb = mix(c0, c1, sheen * 0.68) * grain;
      boneRgb = mix(boneRgb, c2, ridge * (0.34 + 0.38 * lit) * clamp(p_tint, 0.3, 1.6));

      float softAura = (1.0 - S) * EDGE * 0.4 * lit * halo(max(d, 0.0), 0.08 * scaleW + 0.03) * (0.72 + 0.28 * p_pulse);
      float aSoft = max(inside * clamp(0.52 + 0.36 * p_tint, 0.38, 0.96) * depthDim, softAura * depthDim);
      vec3 softRgb = mix(c1, boneRgb, clamp(inside / max(aSoft, 1e-4), 0.0, 1.0));

      // Flat themes: opaque stylized curved bone with scaled ink distance so thinning ribs keep their bright colour.
      // Pixel themes keep at least 0.85 art pixels (enforced in whaleRibEval) so ribs stay unbroken at 96px and 160px.
      float aFlat = inside * flatCut;
      vec3 flatTone = mix(c0, c1, step(0.42, sheen) * 0.68);
      flatTone = mix(flatTone, c2, step(0.55, ridge) * 0.72);
      float inkD = d * max(1.0, 0.065 / max(0.036 * scaleW, 1e-4));
      vec3 flatRgb = inked(flatTone, inkD);

      vec4 ribCol = mix(vec4(softRgb, aSoft), vec4(flatRgb, aFlat), S);
      col = whaleOver(ribCol, col);
    }
  }

  col.a *= mix(rev, flatCut, S);
  return col;
}`,
});

/**
 * The awakening bioluminescent sheen band that sweeps from the rib tip along the curve until the whole arch shines evenly.
 * c0: primary bioluminescent band, c1: core inner gleam, c2: accent pulse crest.
 */
export const whaleRibShine = defineShape({
  name: 'whale-rib-shine',
  about: 'A bioluminescent sheen sweeping from tip to root along the whale rib arch until the whole curve holds an even glow.',
  params: {
    ...RIB_COMMON,
    /** Position of the travelling pulse crest along the curve (0..1). */
    crest: 0,
  },
  thin: 'ribWidth',
  glsl: `${RIB_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev <= 0.001 || p_wake <= 0.005) return vec4(0.0);

  vec2 cen = vec2(-0.12, -0.34);
  vec2 rad = vec2(0.7, 0.68);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatCut = step(0.32, rev);
  float wScale = p_ribWidth * mix(1.0, 0.55 + 0.45 * rev, S);
  vec2 ev = whaleRibEval(uv, cen, rad, wScale * 0.56);
  float d = ev.x;
  float s = ev.y;

  // Awakened reach along the curve from the right tip (s = 0) to the left root (s = 1).
  float awake = smoothstep(p_wake + 0.05, p_wake - 0.14, s);
  if (awake <= 0.001) return vec4(0.0);

  // Travelling wave crest pulsing down the curve, settling into a smooth even bioluminescent sheen once fully awake.
  float settled = smoothstep(0.82, 1.0, p_wake);
  float wave = exp(-pow(abs((s - p_crest) / 0.14), 2.0)) * p_pulse;
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, length(uv));

  // Soft-theme glowing bioluminescent sheen along the awakened arch.
  float bandW = 0.025 * wScale * (0.9 + 0.45 * wave + 0.2 * settled);
  float coreLine = max(fill(d), EDGE * 0.75 * halo(max(d, 0.0), bandW * 2.8 + 0.048)) * edgeFade;
  float outerHalo = EDGE * 0.52 * halo(max(d, 0.0), bandW * 4.8 + 0.085) * edgeFade;
  float softA = clamp(max(coreLine * (0.58 + 0.38 * wave + 0.18 * settled), outerHalo * (0.5 + 0.5 * wave + 0.15 * settled)) * awake * clamp(p_tint, 0.35, 1.6), 0.0, 0.96) * rev;
  vec3 softRgb = mix(c0, c2, clamp(0.28 + 0.55 * wave, 0.0, 0.85));
  softRgb = mix(softRgb, c1, clamp(fill(d + 0.012) * (0.58 + 0.42 * max(wave, settled * 0.6)), 0.0, 1.0));

  // Flat-theme crisp awakened rib highlight ribbon hugging the arch crest in vivid bioluminescent accent (c2) and core (c1).
  float flatW = max(0.022 * wScale * (0.85 + 0.35 * max(wave, settled * 0.5)) * rev, 0.9 * PIXEL);
  float flatA = stroke(d, flatW) * step(0.75 * px, 0.016 * wScale * rev) * step(s, p_wake) * flatCut;
  vec3 flatRgb = mix(c2, c1, step(0.45, wave));

  return mix(vec4(softRgb, softA), vec4(flatRgb, flatA), S);
}`,
});

/**
 * Bioluminescent glimmer specks spaced cleanly along the rib arch (O(1), zero loops) waking from tip to root.
 * c0: vivid speck halo (accent), c1: pale speck core (core), c2: secondary outer pulse bloom (primary).
 */
export const whaleRibGlimmers = defineShape({
  name: 'whale-rib-glimmers',
  about: 'Bioluminescent specks waking progressively from the tip along the curved whale rib arch.',
  params: {
    ...RIB_COMMON,
    /** Number of bioluminescent glimmer specks along the arch (3..16). */
    count: 9,
    /** Per-play phase jitter, 0..1. */
    phase: 0,
  },
  glsl: `${RIB_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev <= 0.001) return vec4(0.0);

  vec2 cen = vec2(-0.12, -0.34);
  vec2 rad = vec2(0.7, 0.68);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Project fragment onto the swept primary rib curve parameter s in [0, 1] and evaluate the 3 nearest specks
  // (idx - 1, idx, idx + 1) so wide soft halos overlap seamlessly with zero radial cell cuts.
  vec2 q = uv - cen;
  vec2 unskew = vec2(q.x - 0.16 * q.y, q.y);
  vec2 qNorm = vec2(unskew.x / max(rad.x, 1e-4), unskew.y / max(rad.y, 1e-4));
  float ang = atan(qNorm.y, qNorm.x);
  float ca = ang < 0.0 ? (unskew.x >= 0.0 ? 0.24 : 2.86) : clamp(ang, 0.24, 2.86);
  float s = (ca - 0.24) / (2.86 - 0.24);

  float n = max(3.0, floor(p_count + 0.5));
  float stepS = 1.0 / max(n - 1.0, 1.0);
  float baseIdx = clamp(floor(s / stepS + 0.5), 0.0, n - 1.0);

  float auraSum = 0.0;
  float bodyMax = 0.0;
  float coreMax = 0.0;
  float flatBodyMax = 0.0;
  float flatCoreMax = 0.0;
  float flatDistMin = 10.0;

  for (int k = 0; k < 3; k++) {
    float idx = baseIdx + float(k) - 1.0;
    if (idx >= -0.5 && idx <= n - 0.5) {
      float speckS = idx * stepS;
      float jitter = (hash21(vec2(idx, floor(p_phase * 53.0))) - 0.5) * 0.032;
      vec2 spPos = whaleRibPos(speckS, cen, rad + vec2(jitter, jitter));

      float wakeAt = speckS * 0.78;
      float lit = smoothstep(wakeAt - 0.04, wakeAt + 0.1, p_wake);
      if (lit > 0.001) {
        float fresh = exp(-pow(abs((p_wake - (wakeAt + 0.06)) / 0.12), 2.0));
        float beat = 0.8 + 0.2 * sin(6.2831853 * (U * 2.0 + idx * 0.17 + p_phase));
        float grow = (0.76 + 0.44 * fresh + 0.22 * p_pulse) * lit * mix(1.0, rev, S);

        float spR = (0.027 + 0.011 * (1.0 - speckS * 0.35)) * (0.75 + 0.25 * p_ribWidth) * grow;
        float dSp = length(uv - spPos) - spR;

        float coreA = fillw(dSp + spR * 0.35, 0.06) * (0.85 + 0.15 * fresh);
        float bodyA = max(fillw(dSp, 0.08), EDGE * 0.82 * halo(max(dSp, 0.0), spR * 2.6 + 0.028)) * beat;
        float auraA = EDGE * 0.42 * halo(max(dSp, 0.0), spR * 4.4 + 0.048) * (0.65 + 0.35 * fresh + 0.25 * p_pulse) * beat;

        coreMax = max(coreMax, coreA);
        bodyMax = max(bodyMax, bodyA);
        auraSum = min(1.0, auraSum + auraA);

        float flatR = max(spR * 1.65, 1.05 * PIXEL);
        float flatOn = step(0.75 * px, max(spR * 1.35, 0.95 * PIXEL)) * step(0.32, rev);
        float dFlat = length(uv - spPos) - flatR;
        flatDistMin = min(flatDistMin, dFlat);
        flatBodyMax = max(flatBodyMax, fillw(dFlat, 0.08) * flatOn);
        flatCoreMax = max(flatCoreMax, fillw(dFlat + flatR * 0.55, 0.06) * flatOn);
      }
    }
  }

  vec4 softCol = vec4(c2, clamp(auraSum * rev, 0.0, 0.85));
  softCol = whaleOver(vec4(c0, clamp(bodyMax * rev, 0.0, 1.0)), softCol);
  softCol = whaleOver(vec4(c1, clamp(coreMax * rev, 0.0, 1.0)), softCol);

  vec3 flatRgb = mix(c0, c1, flatCoreMax);
  vec4 flatCol = vec4(inked(flatRgb, flatDistMin * 1.8), flatBodyMax);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * The seafloor silt mound and glowing microbial lantern mat beneath the whale ribs (drawn with space: 'ground').
 * c0: seafloor silt bed (secondary), c1: glowing microbial lantern mat patches (accent), c2: reflected arch glow (primary).
 */
export const whaleSiltBed = defineShape({
  name: 'whale-silt-bed',
  about: 'A seafloor silt mound with soft microbial lantern mat glows beneath the sunken whale ribs.',
  params: {
    ...RIB_COMMON,
    /** Per-play seed offset for organic microbial mat lobes. */
    phase: 0,
  },
  glsl: `${RIB_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev <= 0.001) return vec4(0.0);

  vec2 p = vec2(uv.x, uv.y * 1.35);
  float r = length(p);
  float ang = atan(p.y, p.x);
  // Low, gently scalloped seafloor silt bank beneath the rib roots.
  float edgeR = 0.82 + 0.06 * sin(ang * 3.0 + p_phase * 6.2831853) + 0.03 * cos(ang * 5.0 - p_phase * 4.0);
  float flatScale = mix(1.0, 0.5 + 0.5 * rev, S);
  float dMound = r - edgeR * flatScale;
  float inMound = fill(dMound);

  // Organic fbm microbial mat lantern colonies growing naturally across the seafloor silt bank.
  float matCell = fbm(uv * vec2(2.6, 3.2) + vec2(p_phase * 7.1, p_phase * 3.7));
  float matMask = smoothstep(0.44, 0.72, matCell) * smoothstep(edgeR * 0.92, 0.12, r) * (0.28 + 0.72 * p_wake);

  // Soft-theme layered seafloor silt + glowing microbial mat clusters + reflected arch pool.
  float siltA = smoothstep(edgeR + 0.14, 0.14, r) * clamp(0.28 + 0.22 * p_tint, 0.2, 0.6);
  vec4 softCol = vec4(c0, siltA);
  softCol = whaleOver(vec4(c1, clamp(matMask * (0.42 + 0.32 * p_pulse), 0.0, 0.78)), softCol);
  softCol = whaleOver(vec4(c2, clamp((1.0 - smoothstep(0.0, 0.66, r)) * p_wake * (0.24 + 0.2 * p_pulse), 0.0, 0.62)), softCol);
  softCol.a *= rev;

  // Flat-theme low sleek seafloor silt bank covered with vivid bioluminescent microbial mat colonies (c1 accent).
  float flatOn = step(0.36, rev);
  float flatMat = step(0.36, matMask);
  vec3 flatRgb = mix(c0, c2, step(r, edgeR * 0.72 * flatScale) * step(0.25, p_wake) * 0.45);
  flatRgb = mix(flatRgb, c1, flatMat);
  float inkD = dMound * max(1.0, 0.14 / max(flatScale, 0.2));
  vec4 flatCol = vec4(inked(flatRgb, inkD), inMound * flatOn);

  return mix(softCol, flatCol, S);
}`,
});
