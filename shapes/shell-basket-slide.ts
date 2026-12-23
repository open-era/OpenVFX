// Custom shapes for pickup.shell-basket-slide: a woven wicker basket with a braided rolled rim and a dark open
// mouth, a curved wooden fork slide (a flared hopper trunk splitting into two curved branches with raised rails),
// and a mounded heap of small oval shells packed into a basket opening.
import { defineShape } from '../core/define.ts';

/**
 * Front view of a woven wicker basket: a tapered bowl with a rounded base, horizontal weavers over upright stakes
 * in alternating over-under relief, accent weaver bands, a dark open mouth between the front and back rim arcs,
 * and a braided rope rim around the whole opening.
 * c0: lit wicker strand, c1: shaded strand and mouth shadow, c2: accent woven band and braided rim twist.
 */
export const shellBasket = defineShape({
  name: 'shell-basket',
  about: 'Woven wicker basket with alternating weave relief, accent bands, a dark open mouth and a braided rim.',
  params: { reeds: 11 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float s = clamp((y + 0.80) / 1.34, 0.0, 1.0);
  float hw = 0.60 + 0.26 * pow(s, 0.7) + 0.04 * sin(3.14159265 * s);
  float e = sqrt(max(0.0, 1.0 - (x / 0.88) * (x / 0.88)));
  float yFront = 0.54 - 0.135 * e;
  float yBack = 0.54 + 0.135 * e;

  // Tapered bowl body with a softly rounded base, clipped at the front rim arc.
  float rr = 0.055;
  vec2 qb = vec2(abs(x) - hw + rr, (-0.80 - y) + rr);
  float dBody = min(max(qb.x, qb.y), 0.0) + length(max(qb, 0.0)) - rr;
  dBody = max(dBody, y - yFront);

  // Open mouth: upper part of the rim ellipse between the front and back rim arcs.
  float dEll = (length(vec2(x / 0.88, (y - 0.54) / 0.135)) - 1.0) * 0.135;
  float dMouth = max(dEll, yFront - y);

  // Rolled braided rim ring around the ellipse.
  float dRim = abs(dEll) - 0.066;
  float d = min(min(dBody, dMouth), dRim);

  // Woven wall: horizontal weavers passing over and under upright stakes.
  float u = clamp(x / max(hw, 0.001), -1.0, 1.0);
  float cu = (asin(u) / 3.14159265 + 0.5) * p_reeds + 0.5;
  float cv = s * 5.0;
  float ci = floor(cu);
  float cj = floor(cv);
  vec2 f = vec2(fract(cu) - 0.5, fract(cv) - 0.5);
  float hH = sqrt(max(0.0, 1.0 - (f.y / 0.46) * (f.y / 0.46)));
  float hV = sqrt(max(0.0, 1.0 - (f.x / 0.44) * (f.x / 0.44)));
  float over = step(0.5, mod(ci + cj, 2.0));
  float w = mix(0.35 * hH + 0.65 * hV, 0.35 * hV + 0.65 * hH, over);
  float band = step(0.5, mod(cj, 3.0));
  vec3 weaveCol = mix(c1, c0, clamp(0.30 + 0.62 * w, 0.0, 1.0));
  weaveCol = mix(weaveCol, c2, band * (0.20 + 0.45 * w));
  float sideShade = 0.78 + 0.22 * sqrt(max(0.0, 1.0 - u * u));
  vec3 bodyCol = weaveCol * (sideShade * (0.80 + 0.20 * s));

  // Dark mouth interior, a little lighter toward the back rim.
  float my = clamp((y - yFront) / max(yBack - yFront, 0.01), 0.0, 1.0);
  vec3 mouthCol = mix(c1 * 0.30, c1 * 0.50 + c0 * 0.06, my);

  // Twisted braided rope rim.
  vec2 ep = vec2(x / 0.88, (y - 0.54) / 0.135);
  float ang = atan(ep.y, ep.x);
  float tw = sin(ang * 30.0 + 3.0 * sin(ang * 2.0));
  vec3 rimCol = mix(c2, c0, step(0.0, tw));
  rimCol = mix(rimCol, c0, 0.14) * (0.86 + 0.14 * sqrt(max(0.0, 1.0 - x * x / 0.9)));

  vec3 col = mix(bodyCol, mouthCol, step(yFront, y));
  col = mix(col, rimCol, fillw(dRim, 0.16));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A curved wooden fork slide: a flared hopper trunk at the top splitting into two curved branch chutes that end
 * above each basket, with raised accent rails around the whole edge, wood grain and plank seams.
 * c0: lit wood, c1: shaded wood and seams, c2: raised side rails.
 */
export const shellSlide = defineShape({
  name: 'shell-slide',
  about: 'A wooden fork slide: flared hopper trunk splitting into two curved chutes with raised rails and plank seams.',
  params: { rails: 1 },
  thin: '',
  glsl: `float hwT(float y) {
  float t = clamp((y + 0.0133) / 0.7066, 0.0, 1.0);
  return mix(0.157, 0.293, t * t * (3.0 - 2.0 * t));
}
float segD(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - a - ab * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  // Trunk with flared hopper mouth at the top, down to the fork point.
  float dTrunk = max(max(q.x - hwT(q.y), -(q.y + 0.0133)), q.y - 0.6933);
  // Left branch is drawn on the positive side and mirrored by abs(uv.x).
  float dBr = segD(q, vec2(0.0, -0.0133), vec2(0.2430, -0.0578), 0.150, 0.137);
  dBr = min(dBr, segD(q, vec2(0.2430, -0.0578), vec2(0.4563, -0.1378), 0.137, 0.126));
  dBr = min(dBr, segD(q, vec2(0.4563, -0.1378), vec2(0.6400, -0.2533), 0.126, 0.117));
  float d = min(dTrunk, dBr);
  float inside = fill(d);
  float deep = fillw(d + 0.10 * p_rails, 0.4);
  float railM = clamp(inside - deep, 0.0, 1.0);

  // Wavy wood grain, a second slower streak, and thin plank seams across the chute.
  float grain = 0.5 + 0.5 * sin(q.x * 64.0 + 1.6 * sin(q.y * 8.0));
  float grain2 = 0.5 + 0.5 * sin(q.x * 23.0 - q.y * 7.0 + 0.6);
  float seamD = abs(fract((q.y + 0.05) / 0.19) - 0.5) * 0.19;
  float seam = 1.0 - smoothstep(0.008, 0.024, seamD);
  vec3 wood = mix(c1, c0, clamp(0.34 + 0.40 * grain + 0.22 * grain2, 0.0, 1.0));
  wood = mix(wood, c1 * 0.62, seam * 0.62);
  wood = mix(wood, c1 * 0.80, clamp(inside - fillw(d + 0.02, 0.35), 0.0, 1.0) * 0.45);
  vec3 col = mix(wood, c2, railM * 0.95);
  col = mix(col, c0, railM * 0.85 * step(0.72, grain));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A mounded heap of small oval shells filling a basket mouth: the mound rises with `fill` from just above the
 * front rim arc to above the back rim, mounding higher to `heaped`, and is packed with staggered rows of
 * overlapping glossy shell ovals, each with a dark centre slit and a bright highlight.
 * c0: lit shell body, c1: dark gap shadow and slit shade, c2: accent shell tone.
 */
export const shellHeap = defineShape({
  name: 'shell-heap',
  about: 'A growing mound of packed staggered oval shells with dark slits and highlights filling a basket mouth.',
  params: { fill: 1, heaped: 0.72 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float f = clamp(p_fill, 0.0, 1.0);
  float e = sqrt(max(0.0, 1.0 - (x / 0.88) * (x / 0.88)));
  float yFront = 0.54 - 0.135 * e;
  float yBack = 0.54 + 0.135 * e;
  float bump = sqrt(max(0.0, 1.0 - (x / 0.80) * (x / 0.80)));
  float ytop = yFront + f * (yBack - yFront + (0.12 + 0.32 * p_heaped) * f * bump);

  float dEll = (length(vec2(x / 0.88, (y - 0.54) / 0.135)) - 1.0) * 0.135;
  // Inside the mouth, deeper than the rim band, below the heap top.
  float dMouth = max(dEll + 0.068, y - ytop);
  // Mound dome rising above the back rim.
  float dDome = max(max(y - ytop, (yBack - 0.060) - y), abs(x) - 0.845);
  float d = min(dMouth, dDome);

  // Staggered rows of oval shells, one cell lookup (no loop).
  float rowF = (y + 1.2) / 0.235;
  float rj = floor(rowF);
  float fy = fract(rowF) - 0.5;
  float colF = x / 0.40 + mod(rj, 2.0) * 0.5;
  float ci = floor(colF);
  float fx = fract(colF) - 0.5;
  float h1 = hash21(vec2(ci, rj));
  float h2 = hash21(vec2(ci + 7.3, rj + 3.1));
  float h3 = hash21(vec2(ci + 1.7, rj + 9.2));
  vec2 lp = vec2(fx * 0.40 - (h1 - 0.5) * 0.050, fy * 0.235 - (h2 - 0.5) * 0.030);
  float ang = (h3 - 0.5) * 0.9;
  vec2 rl = rot2(ang) * lp;
  vec2 rn = rl / vec2(0.155, 0.092);
  float rad = length(rn);
  float dShell = (rad - 1.0) * 0.092;

  vec3 toneA = c0;
  vec3 toneB = c2;
  vec3 toneC = mix(c2, c1, 0.24);
  vec3 tone = mix(mix(toneA, toneB, step(0.36, h2)), toneC, step(0.70, h2));
  vec3 shell = mix(tone * 0.80, tone, 0.35 + 0.65 * smoothstep(-0.95, 0.45, rn.y));
  shell = mix(shell, tone * 0.46, (1.0 - smoothstep(0.11, 0.26, abs(rn.y))) * (1.0 - smoothstep(0.46, 0.76, abs(rn.x))));
  shell = mix(shell, c0, 0.72 * (1.0 - smoothstep(0.10, 0.46, length(rn - vec2(-0.28, 0.36)))));
  shell *= mix(1.0, 0.78, smoothstep(0.72, 1.0, rad));

  vec3 gap = c1 * 0.48;
  float mask = fillw(dShell, 0.16);
  vec3 col = mix(gap, shell, mask);
  return vec4(inked(col, d), fill(d));
}`,
});
