// Custom shapes for debuff.chalk-threshold-mark-hex:
// 1) stoneDoorstep: worn rectangular stone threshold sill flanked by left & right doorway jambs.
// 2) chalkHexStroke: crumbly hand-drawn chalk line & ward notches sweeping left-to-right across the sill.
// 3) chalkNibSpark: ghostly unseen chalk tip gliding across the stone while drawing the hex line.
// All colours derive strictly from c0, c1, c2 so recolouring reaches 100% of every shape.
import { defineShape } from '../core/define.ts';

/**
 * Weathered bevelled grey stone doorstep flanked by two carved doorway jamb blocks, with a hairline crack
 * and a subtle cursed seam that brightens once the chalk line closes across the sill.
 * c0: secondary (worn stone doorstep & jamb blocks),
 * c1: primary (pale chalk-dusted step bevel highlight),
 * c2: accent (cursed threshold seam glowing on line closure).
 */
export const stoneDoorstep = defineShape({
  name: 'stone-doorstep',
  about: 'A worn stone doorstep slab flanked by left and right doorway jamb blocks.',
  params: {
    seal: 0,
    seed: 0.3,
  },
  glsl: `float sdBoxS(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float seal = clamp(p_seal, 0.0, 1.0);
  // Main worn threshold sill spanning x in [-0.74, +0.74], y in [-0.46, +0.26] (deeper 3/4 flagstone step).
  float dSlab = sdBoxS(uv - vec2(0.0, -0.10), vec2(0.74, 0.36)) - 0.028;
  // Front vertical step riser lip along the lower edge for grounded 3/4 architectural depth.
  float dRiser = sdBoxS(uv - vec2(0.0, -0.54), vec2(0.76, 0.10)) - 0.018;
  // Left & right carved stone doorway jamb footings framing the threshold slab at x = +/- 0.77.
  float dJambL = sdBoxS(uv - vec2(-0.77, -0.10), vec2(0.12, 0.36)) - 0.022;
  float dJambR = sdBoxS(uv - vec2(0.77, -0.10), vec2(0.12, 0.36)) - 0.022;
  float dJambs = min(dJambL, dJambR);
  float dAll = min(min(dSlab, dRiser), dJambs);

  // Weathered flagstone grain, worn foot-hollow dip in the middle, and one diagonal hairline crack.
  float grain = 0.88 + 0.24 * vnoise(uv * vec2(14.0, 14.0) + p_seed * 7.3);
  float wear = 1.0 - 0.18 * exp(-pow(abs(uv.x / 0.44), 2.0)) * exp(-pow(abs((uv.y + 0.10) / 0.25), 2.0));
  float crackLine = abs((uv.x - 0.14) * 0.82 - (uv.y + 0.10) * 0.56 + 0.03 * sin(uv.y * 16.0));
  float crack = (1.0 - smoothstep(0.008, 0.024, crackLine)) * step(abs(uv.x - 0.14), 0.26) * step(abs(uv.y + 0.10), 0.32);

  // Subtle sunlit top bevel on the front edge of the stone step & dark under-door gap seam.
  float bevel = exp(-pow(abs((uv.y + 0.44) / 0.032), 2.0)) * step(abs(uv.x), 0.73);
  float underDoorSeam = exp(-pow(abs((uv.y - 0.24) / 0.026), 2.0)) * step(abs(uv.x), 0.66);

  vec3 c0Dark = mix(vec3(dot(c0, VFX_LUMA)), c0, 0.72) * 0.42;
  vec3 c0Mid = mix(c0Dark, c0 * 0.86, 0.44) * grain * wear;
  vec3 riserCol = c0Dark * 0.78 * grain;
  vec3 jambCol = mix(c0Dark * 0.86, c0 * 1.04, smoothstep(-0.35, 0.42, uv.y)) * grain;

  float riserMask = fillw(dRiser, 0.25) * (1.0 - fillw(dSlab, 0.25));
  float jambMask = fillw(dJambs, 0.25);

  vec3 rgb = mix(c0Mid, riserCol, riserMask);
  rgb = mix(rgb, c1 * 1.05, bevel * 0.52);
  rgb = mix(rgb, c0Dark * 0.55, crack * 0.78);
  rgb = mix(rgb, jambCol, jambMask);
  // Cursed doorway seam & hairline crack glow softly with accent c2 when the chalk line seals.
  rgb = mix(rgb, c2 * 1.12, clamp((underDoorSeam * (0.35 + 0.65 * seal) + crack * 0.72 * seal), 0.0, 0.92));
  rgb = inked(rgb, dAll * 1.3);

  float body = fillw(dAll, 0.3);
  float softRim = EDGE * 0.22 * halo(max(dAll, 0.0), 0.12);
  float edgeFade = 1.0 - smoothstep(0.90, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = clamp(max(body, softRim), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c0, rgb, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Hand-drawn chalk threshold line and occult ward notches sweeping steadily from left jamb to right jamb.
 * c0: core (crisp pale chalk stroke body),
 * c1: primary (crumbly chalk halo & outer glyph glow),
 * c2: accent (cursed ward flare racing along the completed chalk line).
 */
export const chalkHexStroke = defineShape({
  name: 'chalk-hex-stroke',
  about: 'A crumbly hand-drawn chalk threshold line with ward notches sweeping from jamb to jamb.',
  params: {
    progress: 1,
    width: 1,
    glyphs: 3,
    seal: 0,
    seed: 0.4,
  },
  glsl: `vec4 shape(vec2 uv) {
  float prog = clamp(p_progress, 0.02, 1.0);
  float wScale = clamp(p_width, 0.45, 1.9);
  float nGlyph = clamp(floor(p_glyphs + 0.5), 1.0, 5.0);
  float seal = clamp(p_seal, 0.0, 1.0);

  // Chalk line runs from left jamb (-0.67) to right jamb (+0.67) across the deeper stone sill (lineY ~ -0.10).
  float x0 = -0.67;
  float x1 = mix(-0.67, 0.67, prog);
  float tLine = clamp((uv.x - x0) / 1.34, 0.0, 1.0);
  float handWave = 0.026 * sin(tLine * 9.5 + p_seed * 6.283) + 0.012 * cos(tLine * 21.0);
  float lineY = -0.10 + handWave;

  // Chalk texture grain breaks the very edge into dusty organic chalk crumbs.
  float grain = vnoise(uv * vec2(32.0, 24.0) + p_seed * 9.1);
  float chalkRough = (grain - 0.5) * 0.024 * wScale;
  float halfThick = (0.044 + 0.028 * wScale) * (0.9 + 0.2 * grain);

  float dBarY = abs(uv.y - lineY) - halfThick + chalkRough;
  float dBarX = max(x0 - uv.x, uv.x - x1);
  float dBar = max(dBarY, dBarX);

  // Occult folk-hex ward ticks / cross-notches & diamonds spaced evenly along the threshold line.
  float dGlyphs = 10.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < nGlyph) {
      float gx = mix(-0.46, 0.46, (fi + 0.5) / max(nGlyph, 1.0));
      // Reveal each ward notch smoothly as the gliding chalk tip passes it!
      float vis = smoothstep(gx - 0.04, gx + 0.07, x1);
      if (vis > 0.02) {
        vec2 gp = uv - vec2(gx, lineY);
        // Bold slanted folk-rune X-cross + protective eye-loop around the centre notch.
        float tickH = (0.175 + 0.036 * wScale) * vis;
        float tickW = (0.028 + 0.014 * wScale);
        vec2 pA = vec2(gp.x * 0.86 + gp.y * 0.5, -gp.x * 0.5 + gp.y * 0.86);
        vec2 pB = vec2(gp.x * 0.86 - gp.y * 0.5, gp.x * 0.5 + gp.y * 0.86);
        float dT1 = max(abs(pA.x) - tickW, abs(pA.y) - tickH);
        float dT2 = max(abs(pB.x) - tickW, abs(pB.y) - tickH);
        float dCross = min(dT1, dT2);
        float loopR = (0.135 + 0.024 * wScale) * vis;
        float dLoop = abs(length(gp) - loopR) - tickW * 0.9;
        float isCenter = step(abs(gx), 0.16);
        float dG = mix(dCross, min(dCross, dLoop), isCenter) + chalkRough * 0.6;
        dGlyphs = min(dGlyphs, dG);
      }
    }
  }

  float dAll = min(dBar, dGlyphs);

  // Primary chalk face (c0) with crisp core center ridge (c1) and eerie accent flare (c2) on closure.
  float innerCore = 1.0 - smoothstep(-halfThick * 0.42, 0.004, dAll);
  vec3 chalkCol = mix(c0 * 1.12, c1 * 1.18, clamp(innerCore * 0.45 + grain * 0.16, 0.0, 0.65));
  chalkCol = mix(chalkCol, c2 * 1.18, seal * (0.48 + 0.3 * (1.0 - innerCore)));
  chalkCol = inked(chalkCol, dAll * 2.2);

  float body = fillw(dAll * 1.8, 0.28);
  float softHalo = EDGE * 0.55 * halo(max(dAll, 0.0), 0.14) * (0.55 + 0.55 * seal);
  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = clamp(max(body, softHalo), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(mix(c0, c2, seal * 0.65), chalkCol, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Ghostly drawing chalk nib & hex spark gliding along the stone threshold as the unseen hand draws.
 * c0: core (hot chalk tip), c1: accent (eerie cursed nib halo), c2: primary (angled chalk stick body).
 */
export const chalkNibSpark = defineShape({
  name: 'chalk-nib-spark',
  about: 'A slanted chalk stick tip and small ghostly spark gliding across a doorstep as it draws.',
  params: {
    tilt: 0.42,
  },
  glsl: `float sdSegC(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  // Anchor chalk point near (0, -0.55) and angle the short chalk stub up-right like an unseen hand holding it.
  vec2 p = rot2(-p_tilt) * (uv - vec2(0.0, -0.52));
  float dStick = sdSegC(p, vec2(0.0, 0.06), vec2(0.0, 0.78)) - 0.11;
  float dTip = length(p - vec2(0.0, 0.03)) - 0.13;
  // Tiny 4-point hex glint around the nib point where chalk grinds on stone.
  float star = min(
    max(abs(p.x) - 0.035, abs(p.y - 0.02) - 0.28),
    max(abs(p.y - 0.02) - 0.035, abs(p.x) - 0.28)
  );
  float dAll = min(min(dStick, dTip), star);

  float tipMask = fillw(dTip, 0.25);
  float starMask = fillw(star, 0.25);
  float cylLit = 0.74 + 0.26 * cos(clamp(p.x / 0.11, -1.0, 1.0) * 1.4);

  vec3 stickCol = mix(c2 * 0.78, c0 * 1.08, cylLit * 0.78);
  vec3 rgb = mix(stickCol, c1 * 1.15, starMask * (1.0 - tipMask * 0.7));
  rgb = mix(rgb, c0 * 1.2, tipMask);
  rgb = inked(rgb, dAll * 1.5);

  float body = fillw(dAll, 0.26);
  float softGlow = EDGE * 0.52 * halo(max(dTip, 0.0), 0.24);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = clamp(max(body, softGlow), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c1, rgb, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});
