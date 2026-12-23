// Shapes for weather.cloud-sweeping-brooms: a sunlit clearing sky patch with curved bristle-sweep streaks,
// a billowy rolling cloud bank that piles into a heap under each pass, and a giant straw broom with a
// wooden handle, bound collar, and flexing bristle fan. All three are WGSL-portable.
import { defineShape } from '../core/define.ts';

/**
 * The patch of bright clear sky opening behind the sweeping brooms, streaked with curved wind-sweep arcs.
 * Painted in c0 (accent) bright sky clearing, c1 (secondary) outer haze rim, and c2 (core) sunlit sweep arcs.
 */
export const skyClearing = defineShape({
  name: 'sky-clearing',
  about: 'Sunlit clear sky opening behind the broom strokes (c0 accent sky, c1 secondary haze edge, c2 core sweep streaks).',
  params: {
    /** Clearing opening progress 0..1 as the broom sweeps the cloud bank rightward. */
    open: 1,
    /** Sweep wave phase in radians for smooth looping sky arcs. */
    phase: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float softOn = smoothstep(0.15, 0.35, EDGE);

  // Sweeping breeze-cleared sky fan (concave lower-right hug against the cloud bank + scalloped airy breeze lobes).
  vec2 sp = uv + vec2(0.06, -0.02);
  float rx = mix(0.68, 0.90, op);
  float ry = mix(0.50, 0.72, op);
  float waveR = 0.055 * sin(atan(sp.y, sp.x) * 3.0 + p_phase);
  vec2 ep = vec2(sp.x / rx, sp.y / ry);
  float dSky = (length(ep) - 1.0 - waveR) * min(rx, ry);
  float bodyA = fill(dSky);

  // Curved wind-sweep streaks + two tiny four-point sky glints shining in the freshly cleared blue sky.
  float arcY1 = 0.24 + 0.12 * sin(sp.x * 2.8 + p_phase);
  float arcY2 = -0.06 + 0.10 * sin(sp.x * 2.5 - 0.9 + p_phase);
  float dArc1 = abs(sp.y - arcY1) - 0.036;
  float dArc2 = abs(sp.y - arcY2) - 0.028;
  float arcMask = max(fillw(dArc1, 0.16), fillw(dArc2, 0.16)) * step(abs(sp.x), rx * 0.74) * bodyA;

  vec2 g1 = sp - vec2(-0.34, 0.30);
  float dStar1 = (abs(g1.x) + abs(g1.y)) - 0.085;
  vec2 g2 = sp - vec2(-0.04, 0.38);
  float dStar2 = (abs(g2.x) + abs(g2.y)) - 0.065;
  float starMask = max(fillw(dStar1, 0.14), fillw(dStar2, 0.14)) * bodyA;

  // Vivid c0 (accent) clean sky, c1 (secondary) outer mist rim, c2 (core) sunlit breeze streaks & sky glints.
  float rimN = clamp(-dSky / 0.22, 0.0, 1.0);
  vec3 col = mix(c1, c0, mix(step(0.22, rimN), smoothstep(0.0, 0.46, rimN), softOn));
  col = mix(col, c2, clamp(arcMask * 0.78 + starMask * 0.92, 0.0, 0.95));

  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * (0.28 + 0.28 * op) * halo(max(dSky, 0.0), 0.22) * edgeFade;
  float alpha = max(bodyA, haloA);
  vec3 rgb = mix(c0, inked(col, dSky), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha * edgeFade);
}`,
});

/**
 * A rolling, billowy bank of clouds that bunches upward into a tall cumulus heap as the giant brooms push
 * against its left flank, then settles back smoothly over the loop.
 */
export const cloudBank = defineShape({
  name: 'cloud-bank',
  about: 'A billowy rolling cloud bank (c0 cloud body, c1 shaded belly, c2 sunlit crest) that piles into a heap on each sweep.',
  params: {
    /** Push compression 0..1: 0 is spread wide, 1 is bunched tall into a rolling heap on the right. */
    push: 0.5,
    /** Rolling amplitude multiplier 0.25..1.85. */
    roll: 1,
    /** Periodic phase in radians for seamless billow undulation. */
    phase: 0,
  },
  thin: '',
  glsl: `float sminCloud(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float pk = clamp(p_push, 0.0, 1.0) * clamp(p_roll, 0.25, 1.85);
  float shift = 0.14 * pk;
  float lift = 0.14 * pk;
  float bob = 0.03 * sin(p_phase);

  // Five smooth-blended cumulus lobes forming a wide rolling bank that piles rightward & upward when swept.
  float d1 = length(uv - vec2(-0.44 + shift * 1.15, -0.18 + bob)) - (0.30 - 0.04 * pk);
  float d2 = length(uv - vec2(-0.14 + shift * 0.85, -0.02 + lift * 0.45 - bob)) - (0.35 + 0.03 * pk);
  float d3 = length(uv - vec2(0.18 + shift * 0.45, 0.08 + lift * 0.95 + bob)) - (0.37 + 0.05 * pk);
  float d4 = length(uv - vec2(0.46 + shift * 0.15, -0.10 + lift * 0.55 - bob)) - (0.32 + 0.03 * pk);
  float d5 = length(uv - vec2(0.06 + shift * 0.55, -0.26)) - 0.34;

  float d = sminCloud(d1, d2, 0.14);
  d = sminCloud(d, d3, 0.14);
  d = sminCloud(d, d4, 0.14);
  d = sminCloud(d, d5, 0.16);
  // Flat windswept cloud base along y = -0.52 so the bank sits cleanly over rooftops.
  d = max(d, -0.52 - uv.y);
  float bodyA = fill(d);

  // Sculpted cumulus shading: shaded lower belly (c1 secondary), plump mid-cloud (c0 primary), sunlit top puff (c2 core).
  float shadeT = clamp((uv.y + 0.46) / 0.88, 0.0, 1.0);
  float belly = mix(step(shadeT, 0.38), 1.0 - smoothstep(0.15, 0.58, shadeT), softOn);
  float crest = mix(step(0.66, shadeT), smoothstep(0.48, 0.90, shadeT), softOn);
  vec3 col = mix(c0, c1, belly * 0.85);
  col = mix(col, c2, crest * (0.58 + 0.22 * clamp(p_push, 0.0, 1.0)));

  // Soft curving upper-crest fold highlight along the top of the swept cumulus dome (crescent only, never a full ring).
  vec2 foldP = uv - vec2(0.18 + shift * 0.45, 0.08 + lift * 0.95);
  float foldArc = smoothstep(0.02, 0.14, foldP.y) * (1.0 - smoothstep(-0.02, 0.18, foldP.x));
  float fold = fillw(abs(length(foldP) - 0.24) - 0.036, 0.22) * foldArc * bodyA;
  col = mix(col, c2, fold * 0.48);

  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * 0.34 * halo(max(d, 0.0), 0.18) * edgeFade;
  float alpha = max(bodyA, haloA);
  vec3 rgb = mix(c1, inked(col, d), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha * edgeFade);
}`,
});

/**
 * A giant straw broom with a long wicker handle, bound twine collar, and a wide flexing fan of bundled
 * golden straw bristles that bend opposite the sweep motion.
 */
export const strawBroom = defineShape({
  name: 'straw-broom',
  about: 'A giant straw broom (c1 wicker handle, c2 bound collar, c0 flexing splayed bristle fan).',
  params: {
    /** Bristle bend flex (-1..1) bending the lower straw fan against the stroke. */
    flex: 0,
    /** Bristle fan width multiplier (0.55..1.65). */
    spread: 1,
  },
  thin: '',
  glsl: `float broomBox(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);

  // Sturdy wooden/wicker handle (y in -0.06 .. +0.86) with rounded pommel top.
  float dHandle = broomBox(uv, vec2(0.0, 0.40), vec2(0.068, 0.45)) - 0.028;
  // Bound twine ferrule/collar cinching the straw bundle at y = -0.06.
  float dCollar = broomBox(uv, vec2(0.0, -0.07), vec2(0.165, 0.078)) - 0.022;

  // Wide splayed straw bristle fan (y in -0.80 .. -0.08), bending smoothly with p_flex toward the lower tips.
  float bt = clamp((-0.08 - uv.y) / 0.72, 0.0, 1.0);
  float bendX = p_flex * 0.24 * bt * bt;
  float fanHW = mix(0.14, 0.37 * clamp(p_spread, 0.55, 1.65), pow(bt, 0.82));
  // Scalloped straw-tuft teeth along the sweeping bottom edge.
  float tooth = 0.042 * abs(sin((uv.x - bendX) * 24.0));
  float dFanSide = abs(uv.x - bendX) - fanHW;
  float dFanTop = uv.y + 0.06;
  float dFanBot = (-0.78 + tooth) - uv.y;
  float dFan = max(dFanSide, max(dFanTop, dFanBot)) - 0.015;

  float dAll = min(min(dHandle, dCollar), dFan);
  float bodyA = fill(dAll);

  // Bristle strand ribs fanning radially down the straw bundle.
  float strandCoord = (uv.x - bendX) / max(fanHW, 0.05);
  float strandGroove = step(0.60, fract(strandCoord * 4.5 + 0.5));
  float strandHi = step(0.76, fract(strandCoord * 4.5 + 0.15));

  // Colour assignments: wicker handle in c1 (secondary) with crisp core rim, straw fan in c0 (primary) with c1 grooves
  // & bold c2 sunlit straw highlights, and blazing bound collar in c2 (core).
  vec3 handleCol = mix(c1, c2, (1.0 - smoothstep(-0.06, 0.04, uv.x)) * 0.52);
  vec3 strawCol = mix(c0, c1, strandGroove * 0.46 + bt * 0.14);
  strawCol = mix(strawCol, c2, strandHi * 0.58 + (1.0 - bt) * 0.22);
  vec3 collarCol = mix(c2, c0, 0.16);

  float isFan = fillw(dFan, 0.14);
  float isCollar = fillw(dCollar, 0.14);
  vec3 col = mix(handleCol, strawCol, isFan);
  col = mix(col, collarCol, isCollar);

  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * 0.28 * halo(max(dAll, 0.0), 0.14) * edgeFade;
  float alpha = max(bodyA, haloA);
  vec3 rgb = mix(c0, inked(col, dAll), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha * edgeFade);
}`,
});
