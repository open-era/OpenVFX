// Custom WGSL-portable shapes for nature.fox-tail-bloom:
//  - waistbandSeam: a parted cloak belt-line sash seam of warm light with curved cloth lips and clasp chevrons.
//  - foxTailBrush: a sculptural S-curved fox tail that pushes out as a pointed fur bud, unrolls along its spine,
//    and blooms into a lush ruffled brush with underfur shading, combed strands, and an iconic jagged bright tip.
import { defineShape } from '../core/define.ts';

export const waistbandSeam = defineShape({
  name: 'nature-fox-tail-waistband-seam',
  about:
    'A parted cloak waistband seam of warm light: c0 blazing almond slit, c1 radiant inner seam bevel and sash clasps, ' +
    'and c2 curved belt-line cloth lips framing the opening.',
  params: {
    /** How wide the almond light slit parts open, 0..1. */
    open: 0.85,
    /** Radiance of the inner seam light and soft outer halo. */
    glow: 1.0,
    /** Vertical span of the waistband opening. */
    rootW: 1.0,
  },
  glsl: `
vec4 seamOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  // Subtle curved cloak waist contour.
  float sx = uv.x - 0.11 * uv.y * uv.y;
  float span = clamp(0.48 * p_rootW, 0.22, 0.72);
  float yn = clamp(uv.y / span, -1.0, 1.0);
  float arch = pow(max(0.0, 1.0 - yn * yn), 1.35);
  float slitW = (0.018 + 0.155 * clamp(p_open, 0.0, 1.0)) * arch;

  float dy = abs(uv.y) - span;
  float dSlit = (dy > 0.0) ? length(vec2(sx, dy)) : (abs(sx) - slitW);

  // Tapered belt-sash lips framing the parted light seam, extending cleanly into waist-belt tails above and below.
  float lipW = (0.058 + 0.030 * p_rootW) * (0.36 + 0.64 * arch);
  float dSash = dSlit - lipW;
  float beltDy = abs(uv.y) - min(span + 0.14, 0.80);
  float beltHalfW = 0.036 * (1.0 - 0.55 * smoothstep(span * 0.7, span + 0.14, abs(uv.y)));
  float dBelt = (beltDy > 0.0) ? length(vec2(sx, beltDy)) - beltHalfW : (abs(sx) - beltHalfW);
  float dOuter = min(dSash, dBelt);

  // Soft outer radiance on glowing themes, fading cleanly inside quad bounds.
  float edgeMask = 1.0 - smoothstep(0.72, 0.94, length(uv));
  float glowAmt = clamp(p_glow, 0.0, 2.0);
  float auraA = EDGE * 0.55 * glowAmt * halo(max(dOuter, 0.0), 0.28 * (0.65 + 0.35 * glowAmt)) * edgeMask;
  vec4 outCol = vec4(mix(c1, c0, 0.36), clamp(auraA, 0.0, 1.0));

  // Sash lips and belt folds (c2 outer sash, c1 luminous parted bevel, crisp ink outline on flat themes).
  float sashA = fill(dOuter);
  float bevel = smoothstep(lipW, lipW * 0.16, max(dSlit, 0.0));
  float shimmer = 0.5 + 0.5 * sin(uv.y * 18.0 - U * 9.0);
  vec3 lipCol = mix(c2, c1, bevel * (0.78 + 0.22 * shimmer));
  lipCol = inked(lipCol, dOuter);
  outCol = seamOver(vec4(lipCol, sashA), outCol);

  // Blazing warm almond interior (c1 edge into c0 core).
  float slitA = fill(dSlit);
  float innerHot = smoothstep(0.015, -max(slitW * 0.72, 0.022), dSlit);
  vec3 coreCol = mix(c1, c0, clamp(0.38 + 0.62 * innerHot * (0.7 + 0.3 * glowAmt), 0.0, 1.0));
  outCol = seamOver(vec4(coreCol, slitA), outCol);

  // Pinch-point belt clasp glints at the top and bottom seam ends.
  vec2 tipTop = uv - vec2(0.11 * span * span, span);
  vec2 tipBot = uv - vec2(0.11 * span * span, -span);
  float gTop = max(abs(tipTop.x) * 1.45 + abs(tipTop.y) * 0.9, length(tipTop) * 0.78) - 0.050;
  float gBot = max(abs(tipBot.x) * 1.45 + abs(tipBot.y) * 0.9, length(tipBot) * 0.78) - 0.050;
  float dClasp = min(gTop, gBot);
  float claspA = fill(dClasp);
  vec3 claspCol = inked(mix(c1, c0, (1.0 - smoothstep(-0.032, 0.0, dClasp))), dClasp);
  outCol = seamOver(vec4(claspCol, claspA), outCol);

  return outCol;
}`,
});

export const foxTailBrush = defineShape({
  name: 'nature-fox-tail-brush',
  about:
    'An unfurling fox tail brush anchored at the left root (-0.74, -0.14): c0 rich russet fur coat, ' +
    'c1 deep underfur and root shadow, and c2 iconic jagged cream plume tip with sunlit dorsal fur sheen.',
  params: {
    /** Growth and unrolling progress from a pointed fur bud (0.04) to a full settled brush (1.0). */
    unfurl: 1.0,
    /** Thickness of the tail root emerging from the waistband seam. */
    rootW: 1.0,
    /** Plumpness and ruffled fur-tuft volume of the brush belly. */
    fullness: 1.0,
    /** S-curve sweep and upward tip curl amplitude. */
    curl: 1.0,
    /** Brightness of the dorsal sunlit sheen and warm tip fringe. */
    tipGlow: 0.85,
    /** Gentle settling sway offset, -1..1. */
    sway: 0.0,
  },
  glsl: `
vec2 tailSpine(float s, float g, float curlAmt, float swayAmt) {
  float grow = smoothstep(0.0, 1.0, g);
  float len = mix(0.22, 1.38, grow);
  float unroll = 1.0 - smoothstep(0.08, 0.88, g);

  // Expressive fox-brush S-curve: dips softly behind the hip, swells out, sweeps proudly to a crisp pointed tip.
  float dip = -0.20 * sin(s * 3.14159265) * pow(1.0 - s, 0.9);
  float rise = (0.26 * pow(s, 1.45) + 0.17 * pow(s, 2.8)) * curlAmt;
  float wag = swayAmt * 0.08 * s * s;

  // Graceful outward unroll curl: emerges rightward-and-upward like a pointed bud uncoiling smoothly.
  float hook = unroll * 1.32 * s * s;
  float xBase = len * s;
  float x = xBase * mix(1.0, cos(hook * 0.58), unroll * 0.65) - 0.08 * unroll * sin(hook) * s;
  float y = (dip + rise + wag) * mix(0.45, 1.0, grow) + 0.16 * unroll * sin(hook) * s;
  return vec2(-0.74 + x, -0.14 + y);
}

vec4 brushOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  float g = clamp(p_unfurl, 0.02, 1.0);
  float curlAmt = clamp(p_curl, 0.3, 1.6);
  float fullAmt = clamp(p_fullness, 0.5, 1.5);
  float rootAmt = clamp(p_rootW, 0.5, 1.6);
  float budScale = mix(0.42, 1.0, smoothstep(0.0, 0.64, g));

  float bestD = 9.0;
  float bestS = 0.0;
  float bestSide = 0.0;

  vec2 prevP = tailSpine(0.0, g, curlAmt, p_sway);
  for (int i = 0; i < 8; i++) {
    float s0 = float(i) * 0.125;
    float s1 = float(i + 1) * 0.125;
    vec2 nextP = tailSpine(s1, g, curlAmt, p_sway);
    vec2 pa = uv - prevP;
    vec2 ba = nextP - prevP;
    float denom = max(dot(ba, ba), 1e-5);
    float h = clamp(dot(pa, ba) / denom, 0.0, 1.0);
    vec2 diff = pa - ba * h;
    float dist = length(diff);

    float s = mix(s0, s1, h);
    vec2 tang = ba / sqrt(denom);
    vec2 norm = vec2(-tang.y, tang.x);
    float side = dot(diff, norm);
    float sideSign = side >= 0.0 ? 1.0 : -1.0;

    // Sleek, iconic fox-tail brush silhouette: narrow root -> lush teardrop belly -> sharp curving point.
    float rRoot = 0.044 * rootAmt * pow(1.0 - s, 2.4);
    float belly = pow(sin(clamp(s, 0.0, 1.0) * 3.14159265), 0.94)
      * (0.62 + 0.56 * smoothstep(0.10, 0.46, s))
      * (1.0 - 0.34 * smoothstep(0.66, 0.98, s));
    float rBody = 0.210 * fullAmt * belly;

    // Smooth ruffled fur-tuft scallops along dorsal and ventral contour (zero radial segment banding).
    float tuftWave = 0.5 + 0.5 * cos(s * 32.0 + sideSign * 1.45);
    float tuftEnv = smoothstep(0.12, 0.30, s) * (1.0 - smoothstep(0.72, 0.94, s));
    float rTuft = 0.022 * fullAmt * tuftWave * tuftEnv;
    float rad = (rRoot + rBody + rTuft) * budScale;

    float dSeg = dist - rad;
    if (dSeg < bestD) {
      bestD = dSeg;
      bestS = s;
      bestSide = side / max(rad, 0.015);
    }
    prevP = nextP;
  }

  float sideN = clamp(bestSide, -1.0, 1.0);
  float flatMode = (uStyle.x > 0.5 || EDGE < 0.08) ? 1.0 : 0.0;

  // Flowing combed fur-strand streaks following the tail curve.
  float hairNoise = fbm(vec2(bestS * 5.6 - U * 0.45, sideN * 2.8));
  float strandWave = sin(sideN * 9.0 - bestS * 12.0 + hairNoise * 2.2);
  float strand = smoothstep(-0.30, 0.52, strandWave);

  // Iconic jagged fox-tail bright plume tip with 3 bold fur-lock chevrons pointing toward the root.
  float zigzag = 0.068 * abs(fract((sideN + 1.0) * 1.65) * 2.0 - 1.0);
  float chevron = 0.61 + 0.075 * abs(sideN) - zigzag;
  float tipCut = mix(0.69, chevron, smoothstep(0.10, 0.58, g));
  float tipSoft = mix(0.070, 0.016, flatMode);
  float isTip = smoothstep(tipCut - tipSoft, tipCut + tipSoft, bestS);

  // Deep underfur belly shadow and waistband root shading (c1).
  float bellyMask = (1.0 - smoothstep(-0.46, 0.04, sideN + 0.16 * strandWave));
  float rootMask = (1.0 - smoothstep(0.05, 0.30, bestS));
  float underRaw = clamp(max(bellyMask, rootMask * 0.88) * (1.0 - isTip * 0.82), 0.0, 1.0);
  float underMask = mix(underRaw, step(0.45, underRaw), flatMode);

  // Sunlit dorsal crest & warm ember-tipped fur sheen (c2).
  float tipGlowAmt = clamp(p_tipGlow, 0.0, 1.4);
  float sheenRaw = smoothstep(0.24, 0.74, sideN + 0.14 * strandWave) * smoothstep(0.14, 0.50, bestS) * (1.0 - isTip * 0.45);
  float sheen = mix(sheenRaw * 0.62, step(0.46, sheenRaw) * 0.68, flatMode) * clamp(tipGlowAmt, 0.35, 1.3);

  // Paint the three roles boldly: c0 (primary coat), c1 (secondary underfur), c2 (core tip + dorsal sheen).
  vec3 coat = mix(c0 * mix(0.86, 1.0, flatMode), c0 * mix(1.08, 1.0, flatMode), strand);
  vec3 body = mix(coat, c1, underMask);
  body = mix(body, c2, clamp(max(isTip, sheen), 0.0, 1.0));
  body = inked(body, bestD);

  // Smooth warm ember-tip fringe halo on glowing themes, fading cleanly inside quad bounds.
  float edgeMask = 1.0 - smoothstep(0.74, 0.94, length(uv));
  float haloA = EDGE * 0.42 * tipGlowAmt * halo(max(bestD, 0.0), 0.14) * smoothstep(0.18, 0.95, bestS) * edgeMask;
  vec4 outCol = vec4(mix(c0, c2, 0.65), clamp(haloA, 0.0, 1.0));
  outCol = brushOver(vec4(body, fill(bestD)), outCol);

  return outCol;
}`,
});
