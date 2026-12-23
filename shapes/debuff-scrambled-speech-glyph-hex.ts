// Custom shapes for debuff.scrambled-speech-glyph-hex: scrambled speech bubbles & braided hex tail knot.
import { defineShape } from '../core/define.ts';

/**
 * Plump round cartoon/arcane speech bubble carrying a jumbled invented glyph mark that scrambles
 * as the knot pulls tight, then pops cleanly into burst arcs and dissolves with zero ghosts.
 * Uses c0 (plump bubble body & gloss), c1 (inner dark speech plaque & rim shade), c2 (vivid scrambled glyph & pop flash).
 */
export const speechBubbleGlyph = defineShape({
  name: 'speech-bubble-glyph',
  about: 'Rounded speech bubble with a pointed tail stub and jumbled invented glyphs that scramble and pop.',
  thin: '',
  params: {
    glyph: 0.0,
    tailAng: -2.1,
    tangle: 0.0,
    pop: 0.0,
    bloom: 0.65,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  vec2 p = uv * 1.28;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float popT = clamp(p_pop, 0.0, 1.0);
  float tang = clamp(p_tangle, 0.0, 1.0);

  // Brief elastic puff before popping cleanly away so zero ghosts remain!
  float swell = 1.0 + 0.16 * sin(min(popT * 2.2, 1.0) * 3.14159265);
  float lifeLeft = clamp(1.0 - popT * 1.18, 0.0, 1.0);
  float scale = swell * pow(lifeLeft, 0.75);

  float minCut = EDGE < 0.2 ? max(2.2 * px, 0.06) : max(1.2 * px, 0.025);
  float cut = step(minCut, 0.56 * scale);
  vec2 sp = p / max(scale, 0.01);

  // Slight nervous wobble when the knot cinches tight.
  float jit = 0.03 * tang * sin(U * 38.0 + p_glyph * 2.3);
  sp = rot2(jit * 2.2) * sp;

  // 1. Plump rounded oval speech bubble + pointed tail stub aimed toward the central knot (while glyph stays upright).
  float dOval = length((sp - vec2(0.0, 0.02)) * vec2(0.94, 1.08)) - 0.54;
  vec2 tDir = vec2(cos(p_tailAng), sin(p_tailAng));
  vec2 tA = vec2(0.0, 0.02) + tDir * 0.36;
  vec2 tB = vec2(0.0, 0.02) + tDir * 0.72;
  vec2 pa = sp - tA;
  vec2 ba = tB - tA;
  float th = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  float dTail = length(pa - ba * th) - mix(0.13, 0.024, th);
  float dBubble = min(dOval, dTail);

  // Recessed inner tablet framing the jumbled glyph so c0, c1 and c2 all contrast crisply!
  float dPlaque = length((sp - vec2(0.0, 0.02)) * vec2(0.98, 1.12)) - 0.39;

  // 2. Four distinct jumbled invented speech glyphs selected by p_glyph (0..3) and rotated slightly on tangle.
  vec2 gp = rot2(0.18 * tang * sin(U * 14.0 + p_glyph)) * (sp - vec2(0.0, 0.02));
  float gIdx = mod(floor(p_glyph + 0.5), 4.0);
  float dGlyph = 10.0;

  if (gIdx < 0.5) {
    // Zigzag garble lightning + exclamation dot.
    float s1 = sdSeg(gp, vec2(-0.24, 0.14), vec2(-0.06, -0.10));
    float s2 = sdSeg(gp, vec2(-0.06, -0.10), vec2(0.10, 0.14));
    float s3 = sdSeg(gp, vec2(0.10, 0.14), vec2(0.24, -0.06));
    float dotA = length(gp - vec2(-0.18, -0.16)) - 0.055;
    dGlyph = min(min(min(s1, s2), s3) - 0.052, dotA);
  } else if (gIdx < 1.5) {
    // Scrambled double-cross loop rune.
    float ringA = abs(length(gp - vec2(-0.10, 0.04)) - 0.14) - 0.048;
    float slashA = sdSeg(gp, vec2(-0.22, -0.16), vec2(0.22, 0.16)) - 0.048;
    float slashB = sdSeg(gp, vec2(0.06, -0.16), vec2(0.22, -0.02)) - 0.048;
    dGlyph = min(ringA, min(slashA, slashB));
  } else if (gIdx < 2.5) {
    // Inverted question-curl + twin staccato dots.
    float arcA = abs(length(gp - vec2(0.0, 0.06)) - 0.15) - 0.048;
    arcA = max(arcA, -(gp.x + 0.04));
    float stem = sdSeg(gp, vec2(-0.14, 0.12), vec2(-0.14, -0.14)) - 0.048;
    float d1 = length(gp - vec2(0.12, -0.14)) - 0.055;
    dGlyph = min(min(arcA, stem), d1);
  } else {
    // Notched chevron babble + centre hex pip.
    float v1 = sdSeg(gp, vec2(-0.22, -0.08), vec2(0.0, 0.16)) - 0.05;
    float v2 = sdSeg(gp, vec2(0.0, 0.16), vec2(0.22, -0.08)) - 0.05;
    float bar = sdSeg(gp, vec2(-0.16, -0.15), vec2(0.16, -0.15)) - 0.045;
    dGlyph = min(min(v1, v2), bar);
  }

  float softFade = EDGE >= 0.2 ? lifeLeft : 1.0;
  float bubMask = fillw(dBubble, 0.34) * cut * softFade;
  float plaqueMask = fillw(dPlaque, 0.28) * bubMask;
  float glyphMask = fillw(dGlyph, 0.24) * bubMask;

  // Glossy specular bubble highlight at upper-left.
  float dGloss = length((sp - vec2(-0.22, 0.30)) * vec2(1.4, 2.2)) - 0.12;
  float glossMask = fillw(dGloss, 0.22) * bubMask;

  vec3 col = mix(c0, c1, 0.18 * (1.0 - smoothstep(-0.45, 0.3, sp.y)));
  col = mix(col, c1, plaqueMask * 0.78);
  col = mix(col, c2, glyphMask * 0.94);
  col = mix(col, mix(c0, c2, 0.35), glossMask * 0.55);
  // Brief pop flash brightening the bubble right before it bursts.
  col = mix(col, c2, clamp(popT * 0.65, 0.0, 0.65));
  vec3 inkedCol = inked(col, dBubble);

  float borderFade = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));
  float glow = EDGE * p_bloom * (0.36 + 0.36 * tang + 0.35 * popT) * lifeLeft * halo(max(dBubble, 0.0), 0.14) * borderFade * cut;
  float alpha = max(bubMask, glow);
  vec3 glowCol = mix(c0, c2, 0.48);
  return vec4(mix(glowCol, inkedCol, clamp(bubMask / max(alpha, 0.0001), 0.0, 1.0)), alpha);
}`,
});

/**
 * Braided central trefoil string knot where the speech-bubble tails twist together and cinch tight,
 * glowing brightest at maximum tension before loosening cleanly into the pop.
 * Uses c0 (braided cord), c1 (under-strand overlap shadow), c2 (cinch tension core & hex spark).
 */
export const hexKnotCrest = defineShape({
  name: 'hex-knot-crest',
  about: 'Braided trefoil string knot that twists tight at the center of the tangled speech bubbles.',
  thin: '',
  params: {
    cinch: 0.0,
    tight: 1.0,
    life: 1.0,
    bloom: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.28;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float life = clamp(p_life, 0.0, 1.0);
  float lifeClean = clamp(life * 1.16 - 0.12, 0.0, 1.0);
  float cin = clamp(p_cinch, 0.0, 1.0);
  float tight = clamp(p_tight, 0.35, 2.0);

  // Spin as the wet strings twist together, tightening inward as cinch rises.
  vec2 rp = rot2(cin * 2.4 + U * 1.6) * p;
  float knotR = (0.42 - 0.12 * cin * clamp(tight * 0.7, 0.3, 1.25)) * pow(lifeClean, 0.75);
  float thick = (0.068 + 0.024 * clamp(tight * 0.6, 0.3, 1.2)) * pow(lifeClean, 0.75);

  // Three interlocking trefoil knot loops.
  float dLoop = 10.0;
  for (int i = 0; i < 3; i++) {
    float ang = float(i) * 2.0943951;
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 lp = rp - dir * (knotR * 0.56);
    float dRing = abs(length(lp) - knotR * 0.58) - thick;
    dLoop = min(dLoop, dRing);
  }
  float dCore = length(rp) - (knotR * 0.32 + 0.05 * cin);
  float dUnion = min(dLoop, dCore);

  float minCut = EDGE < 0.2 ? max(2.0 * px, 0.022) : max(1.0 * px, 0.01);
  float cut = step(minCut, thick);
  float softFade = EDGE >= 0.2 ? lifeClean : 1.0;

  float loopMask = fillw(dLoop, 0.28) * cut * softFade;
  float coreMask = fillw(dCore, 0.24) * cut * softFade;
  float solid = max(loopMask, coreMask);

  float braid = 0.5 + 0.5 * sin(atan(rp.y, rp.x) * 6.0 + length(rp) * 14.0);
  vec3 loopCol = mix(c1, c0, 0.35 + 0.55 * braid);
  vec3 coreCol = mix(c2, c0, 0.28);
  vec3 col = mix(loopCol, coreCol, coreMask * (0.75 + 0.25 * cin));
  col = mix(col, c2, clamp(cin * 0.45 * (1.0 - smoothstep(0.0, knotR * 0.85, length(rp))), 0.0, 0.7));
  vec3 inkedCol = inked(col, dUnion);

  float borderFade = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));
  float glow = EDGE * p_bloom * (0.38 + 0.5 * cin) * lifeClean * halo(max(dUnion, 0.0), 0.16) * borderFade * cut;
  float alpha = max(solid, glow);
  vec3 glowCol = mix(c0, c2, 0.55);
  return vec4(mix(glowCol, inkedCol, clamp(solid / max(alpha, 0.0001), 0.0, 1.0)), alpha);
}`,
});
