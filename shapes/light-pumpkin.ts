// Shapes for a carved lantern: the body with its face, the lid with its stem, and the two beams it throws on the boards.
import { defineShape } from '../core/define.ts';

// Shared GLSL: a rough triangle distance (the largest of the three edge distances) and an ellipse distance.
const HELPERS = `float tri(vec2 p, vec2 a, vec2 b, vec2 c) {
  float s = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0.0 ? -1.0 : 1.0;
  vec2 ab = b - a;
  vec2 bc = c - b;
  vec2 ca = a - c;
  float d0 = s * dot(p - a, normalize(vec2(ab.y, -ab.x)));
  float d1 = s * dot(p - b, normalize(vec2(bc.y, -bc.x)));
  float d2 = s * dot(p - c, normalize(vec2(ca.y, -ca.x)));
  return max(d0, max(d1, d2));
}
float ell(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
`;

/**
 * A round, ribbed lantern seen from the side with its top open, its face carved out. `lit` is how brightly the
 * inside shines through the eyes, nose, mouth and the open top. c0 and c2 are the rind (light and deep shade), c1 the
 * light.
 */
export const lanternBody = defineShape({
  name: 'lantern-body',
  about: 'A ribbed carved lantern with an open top: the face and the top shine with `lit`.',
  params: { lit: 0, bloom: 1 },
  glsl: `${HELPERS}vec4 shape(vec2 uv) {
  vec2 q = uv;
  float dM = ell(q - vec2(0.0, -0.1), vec2(0.5, 0.62));
  float dL = ell(q - vec2(-0.3, -0.1), vec2(0.46, 0.58));
  float dR = ell(q - vec2(0.3, -0.1), vec2(0.46, 0.58));
  float dBody = min(dM, min(dL, dR));
  float rib = max((1.0 - smoothstep(0.0, 0.02, abs(dL - dM))), (1.0 - smoothstep(0.0, 0.02, abs(dR - dM)))) * step(dBody, 0.0);
  float edge = smoothstep(-0.3, 0.0, dBody);
  vec3 rind = mix(c0, c2, clamp(0.15 + 0.5 * rib + 0.45 * edge, 0.0, 1.0));

  // The face: two eyes, a nose and a toothy grin, cut through the rind.
  float eyeL = tri(q, vec2(-0.42, 0.04), vec2(-0.12, 0.04), vec2(-0.27, 0.3));
  float eyeR = tri(q, vec2(0.12, 0.04), vec2(0.42, 0.04), vec2(0.27, 0.3));
  float nose = tri(q, vec2(-0.07, -0.13), vec2(0.07, -0.13), vec2(0.0, -0.04));
  float ym = -0.3 - 0.1 * (1.0 - (q.x * q.x) / 0.25);
  float mouth = max(abs(q.y - ym) - 0.085, abs(q.x) - 0.5);
  float teeth = min(max(abs(q.x + 0.2) - 0.06, q.y - ym - 0.02), max(abs(q.x - 0.2) - 0.06, ym - q.y - 0.02));
  float dFace = min(min(eyeL, eyeR), min(nose, max(mouth, -teeth)));
  float dOpen = ell(q - vec2(0.0, 0.47), vec2(0.4, 0.085));

  float aBody = fill(dBody);
  float aFace = fillw(dFace, 0.25);
  float aOpen = fillw(dOpen, 0.2);
  vec3 dim = c2 * 0.25;
  vec3 col = mix(rind, mix(dim, c1, p_lit), aFace);
  col = mix(col, mix(dim, c1, 0.2 + 0.8 * p_lit), aOpen);
  col = inked(col, dBody);
  float cover = max(aBody, aOpen);
  // Soft styles also spill a glow round the carved face.
  float aBloom = EDGE * p_bloom * p_lit * 0.14 * halo(max(dFace, 0.0), 0.2);
  float a = cover + aBloom * (1.0 - cover);
  vec3 rgb = (col * cover + c1 * aBloom * (1.0 - cover)) / max(a, 0.0001);
  return vec4(rgb, a);
}`,
});

/**
 * The lid of the lantern: a shallow dome with a rim and a curled stem, drawn flat on its own centre line (the rim
 * sits at the bottom of the dome). c0 and c2 are the rind, c1 the stem.
 */
export const lanternLid = defineShape({
  name: 'lantern-lid',
  about: 'A shallow lantern lid with a rim and a curled stem on top.',
  params: { shade: 0.2 },
  glsl: `${HELPERS}vec4 shape(vec2 uv) {
  vec2 p = uv;
  float dDome = max(ell(p, vec2(0.62, 0.4)), -p.y);
  float dRim = max(abs(p.y + 0.03) - 0.05, abs(p.x) - 0.64);
  float dLid = min(dDome, dRim);
  float bend = p.y - 0.38;
  float dStem = max(abs(p.x - 0.03 - 0.22 * bend) - (0.075 + 0.04 * bend), max(0.3 - p.y, p.y - 0.66));
  float edge = smoothstep(-0.25, 0.0, dLid);
  vec3 rind = mix(c0, c2, clamp(p_shade + 0.55 * edge, 0.0, 1.0));
  float aLid = fill(dLid);
  float aStem = fillw(dStem, 0.2);
  vec3 col = inked(rind, dLid);
  col = mix(col, inked(c1, dStem), aStem);
  float a = max(aLid, aStem);
  return vec4(col, a);
}`,
});

/**
 * Two wedge-shaped beams of light fanning out from the middle of the quad (the lantern's foot) toward the bottom of
 * the picture, with the gaps between porch boards cutting across them. `ang` is the angle between the centre lines of
 * the beams, `spread` the half-width of each, `len` how far they reach (in uv), `boards` how many board rows run
 * across the beams (0 for smooth light) and `lit` how strongly they shine. c1 is the hot root, c0 the body of the
 * light and c2 its edge.
 */
export const lightWedges = defineShape({
  name: 'light-wedges',
  about: 'Two fanned wedges of light across floorboards, hot at the root and fading with distance.',
  params: { ang: 1.2, spread: 0.42, len: 0.9, boards: 6, lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.x, -uv.y);
  float dBest = 1000.0;
  float across = 0.0;
  for (int k = 0; k < 2; k++) {
    float centre = (k == 0 ? -0.5 : 0.5) * p_ang;
    float da = abs(turn - centre);
    float d = max(r - p_len, (da - p_spread) * max(r, 0.12));
    float better = step(d, dBest);
    dBest = mix(dBest, d, better);
    across = mix(across, clamp((turn - centre) / max(p_spread, 0.01), -1.0, 1.0), better);
  }
  float along = clamp(r / max(p_len, 0.01), 0.0, 1.0);
  float fall = 1.0 - along;
  // The gaps between boards: thin rows across the beams, at least one art pixel thick.
  float rows = p_boards * 0.5;
  float fv = fract(uv.y / max(p_len, 0.01) * rows);
  float gapW = max(0.09, PIXEL * rows / max(p_len, 0.01));
  float gap = step(fv, gapW) * step(0.5, p_boards);
  float a = fillw(dBest, 0.5) * mix(0.95, 0.2 + 0.75 * pow(fall, 1.2), EDGE) * (1.0 - 0.8 * gap) * mix(1.0, clamp(p_lit, 0.0, 1.0), EDGE);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.45, along));
  col = mix(col, c2, 0.35 * across * across * (1.0 - EDGE * 0.5));
  return vec4(col, a);
}`,
});
