// Shapes for a face cut in a trunk: the trunk with its notch, the wedge that pops out of it, and the saw that cuts it.
// The trunk and the wedge share one coordinate system and one triangle, so the wedge leaves exactly the pocket it
// came from. In both, x runs across the trunk (the notch opens toward +x) and y up it.
import { defineShape } from '../core/define.ts';

/** Half the trunk's width and half its length, in uv units, in the trunk's quad. */
const TRUNK = 'const vec2 TRUNK = vec2(0.42, 0.72);';

/**
 * The notch's triangle. `apex` is how far the notch reaches in from the trunk's face (x = TRUNK.x), `rise` how far the
 * sloping cut climbs above the flat cut over the whole depth. The flat cut lies at y = `floorY`. Negative inside.
 */
const TRIANGLE = `float notch(vec2 q, float apex, float rise, float floorY) {
  float len = max(TRUNK.x - apex, 0.001);
  float slope = rise / len;
  float up = (q.y - (floorY + (q.x - apex) * slope)) / sqrt(1.0 + slope * slope);
  return max(max(floorY - q.y, up), apex - q.x);
}
float rbox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}`;

/**
 * The standing trunk, seen from the side with its face to +x. c0 is the bark, c1 the pale wood of the pocket, c2 the
 * grooves in the bark, the kerf lines of the cuts and the growth rings. `cutU` and `cutL` are how far the sloping and
 * the flat cut have gone (0 to 1), `pop` is 0 until the wedge is out, then 1: the notch is then a pale pocket.
 */
export const logTrunk = defineShape({
  name: 'log-trunk',
  about: 'A bark-covered trunk with a face-cut notch: kerf lines as the saw cuts, a pale pocket once the wedge is gone.',
  params: { apex: 0.0, rise: 0.4, floorY: -0.05, cutU: 0, cutL: 0, pop: 0, bark: 1, kerf: 0.02, pocketOnly: 0 },
  glsl: `${TRUNK}
${TRIANGLE}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float dT = rbox(q, TRUNK, 0.04);
  float dN = notch(q, p_apex, p_rise, p_floorY);
  float pocket = step(0.5, p_pop);
  // A bite out of the face: past the pocket's outline there is air (only the pale pocket floor shows).
  float len = TRUNK.x - p_apex;
  vec2 A = vec2(TRUNK.x, p_floorY + p_rise);
  vec2 B = vec2(TRUNK.x, p_floorY);
  vec2 C = vec2(p_apex, p_floorY);
  float kw = max(p_kerf, 1.0 * PIXEL);
  float dKu = segD(q, A, mix(A, C, p_cutU)) - kw;
  float dKl = segD(q, B, mix(B, C, p_cutL)) - kw;
  float kerf = min(mix(9.0, dKu, step(0.001, p_cutU)), mix(9.0, dKl, step(0.001, p_cutL)));
  // Bark: vertical grooves that wander a little.
  float g = abs(fract(q.x * 6.5 + vnoise(vec2(q.x * 3.0, q.y * 2.2)) * 0.9) - 0.5);
  float groove = (1.0 - smoothstep(0.05, 0.16, g)) * p_bark;
  vec3 col = mix(c0, c2, 0.55 * groove);
  // The pale pocket: wood that fades a little deeper toward the apex, with growth rings seen on the cut faces.
  float deep = clamp((q.x - p_apex) / max(len, 0.01), 0.0, 1.0);
  vec3 wood = mix(mix(c1, c2, 0.28), c1, deep);
  float rings = 1.0 - smoothstep(0.03, 0.09, abs(fract(length(q - vec2(p_apex - 0.25, p_floorY + 0.08)) * 7.0) - 0.5) * 0.5);
  wood = mix(wood, c2, 0.3 * rings * p_bark);
  float inPocket = fill(dN) * pocket;
  col = mix(col, wood, inPocket);
  col = mix(col, c2, (1.0 - smoothstep(0.008, 0.03, abs(dN))) * pocket * step(dT, 0.0));
  // Separate the recessed end grain from the bark at the lip of the opening.
  float dBody = mix(dT, max(dT, -dN), pocket);
  if (p_pocketOnly > 0.5) dBody = max(dT, dN);
  col = mix(col, c2, (1.0 - step(0.0, kerf)) * fill(kerf) * (1.0 - pocket));
  return vec4(inked(col, dBody), fill(dBody));
}`,
});

/**
 * The wedge that pops free: the same triangle as the notch, turned about its own middle by `turn`, with a strip of bark
 * along its outer face (c0) and pale wood inside (c1); c2 for the rings on the cut face and the edge.
 */
export const logWedge = defineShape({
  name: 'log-wedge',
  about: 'The triangular wedge of bark and wood cut from the trunk, drawn where it sat and turned about its middle.',
  params: { apex: 0.0, rise: 0.4, floorY: -0.05, turn: 0, bark: 1 },
  glsl: `${TRUNK}
${TRIANGLE}
vec4 shape(vec2 uv) {
  float len = TRUNK.x - p_apex;
  vec2 mid = vec2(mix(p_apex, TRUNK.x, 0.62), p_floorY + p_rise * 0.28);
  float c = cos(p_turn);
  float s = sin(p_turn);
  vec2 d0 = uv - mid;
  vec2 q = vec2(c * d0.x + s * d0.y, -s * d0.x + c * d0.y) + mid;
  float d = notch(q, p_apex, p_rise, p_floorY);
  d = max(d, q.x - TRUNK.x);
  float outer = smoothstep(-0.07, -0.03, q.x - TRUNK.x);
  float g = abs(fract(q.y * 7.0 + 0.3) - 0.5);
  float groove = (1.0 - smoothstep(0.05, 0.16, g)) * p_bark;
  vec3 col = mix(c1, c2, 0.3 * (1.0 - smoothstep(0.0, 0.5, (q.x - p_apex) / max(len, 0.01))));
  col = mix(col, mix(c0, c2, 0.5 * groove), outer);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A hand saw, handle toward +x and the toothed edge along the bottom: the blade runs from x = -0.9 (its tip) to the
 * handle at x = 0.9. c0 is the steel, c1 the handle, c2 the teeth's shadow line.
 */
export const logSaw = defineShape({
  name: 'log-saw',
  about: 'A hand saw: a steel blade with teeth along its lower edge and a handle at its +x end.',
  params: { teeth: 12 },
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float n = max(p_teeth, 3.0);
  float tx = fract((uv.x + 0.9) * n * 0.5);
  // Blade: a band whose lower edge is cut into teeth, pointed at its tip.
  float edgeY = -0.08 - 0.1 * (1.0 - tx);
  float tipCut = (-0.9 - uv.x) + max(uv.y - 0.02, 0.0) * 0.0;
  float dB = max(max(uv.y - 0.1, edgeY - uv.y), max(tipCut, uv.x - 0.55));
  float dHandle = rbox(uv - vec2(0.74, 0.0), vec2(0.17, 0.17), 0.07);
  float hole = length(uv - vec2(0.74, 0.0)) - 0.06;
  float dH = max(dHandle, -hole);
  float d = min(dB, dH);
  vec3 col = c0;
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.03, abs(uv.y - 0.02))) * 0.5);
  col = mix(col, c1, step(dH, dB));
  return vec4(inked(col, d), fill(d));
}`,
});
