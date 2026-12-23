// Shapes for impact.bow-stave-tillering: a seasoned wooden billet cleaving open along its grain, its splitting wedge,
// and the notched workshop cradle resting on the bench beneath it.
import { defineShape } from '../core/define.ts';

/**
 * Two sturdy, tapered stave halves that begin closed together on the cradle and cleave apart from left (-x) to right
 * (+x) along a wavy wood-grain seam. The upper half lifts higher while the lower half settles gently into the cradle.
 * c0 paints the main seasoned heartwood body, c1 the outer bark rim and grain bands, and c2 the freshly exposed pale
 * inner wood along the opened cleft.
 */
export const billetSplit = defineShape({
  name: 'billet-split',
  about: 'A wooden billet splitting along its wavy grain from -x to +x, revealing fresh inner wood in c2.',
  params: { progress: 0, gap: 0.42, halfThick: 0.34, glint: 0.7, grain: 1, seamGlow: 0.7, side: 0, phase: 0 },
  thin: '',
  glsl: `float billetHalfBox(vec2 q, float hx, float hy, float rad) {
  vec2 d = abs(q) - vec2(hx - rad, max(hy - rad, 0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - rad;
}

vec4 shape(vec2 uv) {
  float ht = max(p_halfThick, 0.0);
  if (ht < 0.006) return vec4(0.0);

  // Natural wavy wood grain seam running along x.
  float seam = 0.026 * sin(uv.x * 5.0 + p_phase * 6.28318) + 0.013 * sin(uv.x * 11.2 - p_phase * 9.7);

  // Crack front advancing from the wedged left end (-x) past the far tip (+x).
  float crackX = mix(-1.05, 1.55, clamp(p_progress, 0.0, 1.0));
  float splitAt = smoothstep(crackX + 0.14, crackX - 0.66, uv.x);
  float mouthLift = 0.72 + 0.28 * clamp(-uv.x, 0.0, 1.0);
  float openY = splitAt * p_gap * mouthLift;

  // Subtle taper toward both billet ends so it reads as a worked bow stave blank.
  float endTaper = 1.0 - 0.11 * pow(clamp(abs(uv.x) / 0.88, 0.0, 1.0), 3.0);
  float hy = ht * 0.5 * endTaper;
  float rad = min(0.05, hy * 0.5);

  // Upper half pries upward more freely while the lower half settles into the bench cradle below.
  float cyTop = seam + ht * 0.51 + openY * 1.32;
  float cyBot = seam - ht * 0.51 - openY * 0.44;

  float dTop = billetHalfBox(vec2(uv.x, uv.y - cyTop), 0.88, hy, rad) * 0.88;
  float dBot = billetHalfBox(vec2(uv.x, uv.y - cyBot), 0.88, hy, rad) * 0.88;
  float d = p_side > 0.5 ? dTop : (p_side < -0.5 ? dBot : min(dTop, dBot));

  float isTop = abs(p_side) > 0.5 ? step(0.0, p_side) : step(dTop, dBot);
  float yRel = isTop > 0.5 ? (uv.y - cyTop) / max(hy, 0.005) : (cyBot - uv.y) / max(hy, 0.005);

  // Crisp wood-grain bands: c0 dominates the heartwood core, c1 paints the outer bark rim and contrasting grain ribs.
  float gCoord = yRel * 2.1 + uv.x * 1.1 + 0.45 * vnoise(vec2(uv.x * 3.4 + p_phase * 7.3, yRel * 2.0 + isTop * 3.7));
  float gWave = sin(gCoord * 3.14159 * max(p_grain, 0.2));
  float grainRib = EDGE < 0.2 ? step(0.45, gWave) : smoothstep(0.15, 0.75, gWave);
  float barkRim = smoothstep(0.42, 0.76, yRel);
  float shadeT = clamp(max(barkRim * 0.92, grainRib * 0.62), 0.0, 1.0);
  vec3 woodCol = mix(c0, c1, shadeT);

  // Freshly exposed inner heartwood face (c2) along the inner cleft edge where the crack has pried the wood open.
  float innerFace = (1.0 - smoothstep(-0.66, -0.08, yRel)) * (0.22 + 0.78 * splitAt);
  float faceMix = clamp(innerFace * (0.75 + 0.35 * p_glint), 0.0, 1.0);
  vec3 col = mix(woodCol, c2, faceMix);

  // Clean hard cutoff in pixel themes so shrinking to zero never hits the Bayer checkerboard band.
  // PIXEL is the size of one art pixel in uv units (> 0 in pixel themes, 0 elsewhere).
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = PIXEL > 1e-4 ? step(0.75 * px, hy) : smoothstep(0.45 * px, 1.35 * px, hy);
  float cov = fill(d) * keep;
  float inkD = d * max(1.0, 0.11 / max(hy, 1e-3));
  vec3 bodyRgb = inked(col, inkD);

  float glowA = EDGE * 0.45 * p_seamGlow * splitAt * halo(max(d, 0.0), 0.12) * keep;
  float a = max(cov, glowA);
  vec3 outRgb = mix(c2, bodyRgb, smoothstep(0.0, 0.35, cov));
  return vec4(outRgb, a);
}`,
});

/**
 * A tapered iron splitting wedge pointing along +x. c0 paints the lit upper bevel, c1 the shaded lower bevel, and c2
 * the bright struck butt and keen cutting tip.
 */
export const billetWedge = defineShape({
  name: 'billet-wedge',
  about: 'A tapered splitting wedge pointing along +x with faceted bevels and a bright struck butt.',
  params: { butt: 0.44, tip: 0.06, gleam: 0.8 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float ay = abs(uv.y);
  float dLeft = -0.68 - uv.x;
  float dRight = uv.x - 0.70;
  vec2 nSlope = normalize(vec2(max(p_butt - p_tip, 0.02), 1.38));
  float dSlope = dot(vec2(uv.x + 0.68, ay - p_butt), nSlope);
  float d = max(max(dLeft, dRight), dSlope) - 0.032;

  float bevel = EDGE < 0.2 ? step(0.0, uv.y) : smoothstep(-0.07, 0.07, uv.y);
  vec3 body = mix(c1, c0, bevel);
  float buttFlash = (1.0 - smoothstep(-0.64, -0.40, uv.x));
  float tipEdge = smoothstep(0.34, 0.66, uv.x);
  vec3 col = mix(body, c2, clamp(max(buttFlash, tipEdge) * p_gleam, 0.0, 1.0));

  float cov = fill(d);
  // Match ink outline thickness to the billet quad so the smaller wedge shares the same crisp cartoon line weight.
  float inkD = d * clamp(SIZE.y, 0.34, 1.0);
  float glowA = EDGE * 0.42 * p_gleam * halo(max(d, 0.0), 0.10);
  float a = max(cov, glowA);
  vec3 outRgb = mix(c2, inked(col, inkD), smoothstep(0.0, 0.35, cov));
  return vec4(outRgb, a);
}`,
});

/**
 * Twin notched workshop cradle blocks resting on a bench rail beneath the billet. c0 paints the lit top chamfer and
 * cradle face, c1 the sturdy trestle base and bench rail, and c2 the bright notch rim where the stave seats.
 */
export const billetCradle = defineShape({
  name: 'billet-cradle',
  about: 'Twin notched bench cradle blocks supporting a bow stave billet from below.',
  params: { span: 0.56, rise: 1.0 },
  thin: '',
  glsl: `float cradleBox(vec2 q, float hx, float hy, float rad) {
  vec2 d = abs(q) - vec2(max(hx - rad, 0.001), max(hy - rad, 0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - rad;
}

vec4 shape(vec2 uv) {
  float r = clamp(p_rise, 0.0, 1.0);
  if (r < 0.05) return vec4(0.0);

  // Two symmetric wooden cradle blocks anchored to the bench rail at y = -0.68.
  float bx = abs(uv.x) - p_span;
  float blockH = 0.36 * r;
  float blockY = -0.68 + blockH;
  float dBlock = cradleBox(vec2(bx, uv.y - blockY), 0.15, blockH, 0.03 * r);
  // Shallow V-notch cut into the top of each block where the billet seats.
  float dNotch = -(length(vec2(bx, (uv.y - (blockY + blockH * 0.88)) * 1.15)) - 0.105 * r);
  dBlock = max(dBlock, dNotch);

  // Sturdy bench rail uniting the two cradle feet.
  float railH = 0.115 * r;
  float dRail = cradleBox(vec2(uv.x, uv.y - (-0.68 + railH * 0.5)), 0.86, railH, 0.025 * r);
  float d = min(dBlock, dRail);

  float topLit = smoothstep(-0.56, -0.06, uv.y);
  vec3 col = mix(c1, c0, topLit * 0.78);
  float notchEdge = (1.0 - smoothstep(0.02, 0.16, abs(bx))) * smoothstep(-0.24, 0.02, uv.y);
  col = mix(col, c2, notchEdge * 0.55);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = PIXEL > 1e-4 ? step(0.65 * px, railH) : smoothstep(0.45 * px, 1.35 * px, railH);
  float cov = fill(d) * keep;
  float inkD = d * clamp(SIZE.y, 0.45, 1.0);
  vec3 bodyRgb = inked(col, inkD);
  float glowA = EDGE * 0.25 * halo(max(d, 0.0), 0.09) * keep;
  float a = max(cov, glowA);
  return vec4(mix(c0, bodyRgb, smoothstep(0.0, 0.35, cov)), a);
}`,
});
