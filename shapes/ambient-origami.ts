// A paper crane in side view, folded out of one flat square, drawn as two shapes that share one geometry: `paperCrane` is
// the paper (body, neck and beak, tail and two wings) and `paperCreases` the crease lines on its body. Every fold is a
// number from 0 to 1 that the effect animates: `fold` turns the square into the crane's flat body, `neck` and `tail`
// pull those two corners out, `wing` lifts the wings on their hinges. At 0 each part has no area and is not drawn, so
// all zero is just the square (set on its corner, as a diamond). The crane faces left.
import { defineShape } from '../core/define.ts';

const CRANE_GLSL = `
const float BASE_Y = -0.12;
// Distance to a triangle (negative inside). A triangle with no area is far away, so a fold at 0 draws nothing.
float sdTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a, e1 = c - b, e2 = a - c;
  float area = e0.x * e2.y - e0.y * e2.x;
  if (abs(area) < 0.0006) return 1.0;
  vec2 v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(area);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))),
               vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
// The body: a diamond (the square on its corner) that flattens to the crane's rhombus as it folds.
vec2 bodyHalf() { return vec2(mix(0.46, 0.34, p_fold), mix(0.46, 0.17, p_fold)); }
float sdBody(vec2 p) {
  vec2 h = bodyHalf();
  vec2 c = vec2(0.0, BASE_Y);
  return min(sdTri(p, c + vec2(-h.x, 0.0), c + vec2(h.x, 0.0), c + vec2(0.0, h.y)),
             sdTri(p, c + vec2(-h.x, 0.0), c + vec2(h.x, 0.0), c + vec2(0.0, -h.y)));
}
// The tilt: the whole crane sways about its tail-down balance point.
vec2 tilted(vec2 uv) { return rot2(p_tilt) * (uv - vec2(0.0, -0.32)) + vec2(0.0, -0.32); }`;

const PARAMS = {
  /** The square turns into the crane's flat body, 0..1. */
  fold: 0,
  /** The neck is pulled out of the left corner, 0..1 (a little over 1 for a spring). */
  neck: 0,
  /** The tail is pulled out of the right corner, 0..1. */
  tail: 0,
  /** The wings rise on their hinges, 0..1 (a little over 1 for a spring). */
  wing: 0,
  /** Length of the neck, 0.5..1.5. */
  neckLen: 1,
  /** Length of the tail, 0.5..1.5. */
  tailLen: 1,
  /** How far the wings reach, 0.3..1.3. */
  spread: 1,
  /** Sway of the whole crane, radians. */
  tilt: 0,
  /** Which part to draw (0 all, 1 far wing, 2 body, 3 neck and beak, 4 near wing, 5 tail). */
  part: 0,
};

export const paperCrane = defineShape({
  name: 'paper-crane',
  about:
    'A paper crane seen from the side, folded from a square by animating fold, neck, tail and wing from 0 to 1: the body and the ' +
    'near wing in c0, the far wing and tail in c1, the neck and beak in c2.',
  params: PARAMS,
  glsl: `${CRANE_GLSL}
vec4 shape(vec2 uv0) {
  vec2 uv = tilted(uv0);
  vec2 h = bodyHalf();
  vec2 c = vec2(0.0, BASE_Y);
  // Corners of the body and the hinge the wings turn on.
  vec2 L = c + vec2(-h.x, 0.0);
  vec2 R = c + vec2(h.x, 0.0);
  vec2 Top = c + vec2(0.0, h.y);
  vec2 hinge = c + vec2(-0.1, h.y * 0.55);
  float wing = p_wing * p_spread;
  float ang = mix(0.3, 0.95, clamp(p_wing, 0.0, 1.2));
  float len = 0.62 * wing;
  vec2 tipN = hinge + len * vec2(cos(ang), sin(ang));
  vec2 tipF = hinge + vec2(-0.06, 0.0) + 0.88 * len * vec2(cos(ang + 0.3), sin(ang + 0.3));
  vec2 backN = c + vec2(h.x * 0.95, h.y * 0.05);
  vec2 backF = c + vec2(h.x * 0.55, h.y * 0.3);
  vec2 neckTip = mix(L, vec2(-0.3 - 0.26 * p_neckLen, 0.12 + 0.44 * p_neckLen), p_neck);
  vec2 neckSide = c + vec2(-h.x * 0.2, h.y * 0.85);
  vec2 beakA = neckTip + vec2(0.035, 0.05) * p_neck;
  vec2 beakB = neckTip + vec2(-0.2, -0.07) * p_neck;
  vec2 beakC = neckTip + vec2(0.0, -0.06) * p_neck;
  vec2 tailTip = mix(R, vec2(0.34 + 0.36 * p_tailLen, 0.05 + 0.4 * p_tailLen), p_tail);
  vec2 tailSide = c + vec2(h.x * 0.45, h.y * 0.62);

  float dFar = sdTri(uv, hinge + vec2(-0.06, 0.0), tipF, backF);
  float dTail = sdTri(uv, R, tailSide, tailTip);
  float dBody = sdBody(uv);
  float dNeck = sdTri(uv, L, neckSide, neckTip);
  float dBeak = sdTri(uv, beakA, beakB, beakC);
  float dNear = sdTri(uv, hinge, tipN, backN);

  vec3 nearCol = mix(c0, c2, 0.3);
  vec3 rgb = vec3(0.0);
  float a = 0.0;
  float k;
  float part = floor(p_part + 0.5);
  bool all = part < 0.5;
  if (all || part == 1.0) { k = fillw(dFar, 0.3);  rgb = mix(rgb, inked(c1, dFar), k);  a = max(a, k); }
  if (all || part == 5.0) { k = fillw(dTail, 0.3); rgb = mix(rgb, inked(c1, dTail), k); a = max(a, k); }
  if (all || part == 2.0) { k = fillw(dBody, 0.3); rgb = mix(rgb, inked(c0, dBody), k); a = max(a, k); }
  if (all || part == 3.0) {
    k = fillw(dNeck, 0.3); rgb = mix(rgb, inked(c2, dNeck), k); a = max(a, k);
    k = fillw(dBeak, 0.3); rgb = mix(rgb, inked(c2, dBeak), k); a = max(a, k);
  }
  if (all || part == 4.0) { k = fillw(dNear, 0.3); rgb = mix(rgb, inked(nearCol, dNear), k); a = max(a, k); }
  return vec4(rgb, a);
}`,
});

export const paperCreases = defineShape({
  name: 'paper-creases',
  about:
    'The crease lines on a crane\'s body (use the same fold, tilt and size as paperCrane): `snap` counts how many of the four ' +
    'creases have been folded, 0..4, a crease flashing c0 as it snaps and settling to c1; `glow` scales the flash.',
  params: {
    fold: 0,
    tilt: 0,
    /** Creases folded so far, 0..4: each one flashes as the count passes it. */
    snap: 0,
    /** Strength of the flash, 0..1.5. */
    glow: 1,
  },
  glsl: `${CRANE_GLSL}
vec4 shape(vec2 uv0) {
  vec2 uv = tilted(uv0);
  float body = sdBody(uv);
  if (body > 0.0) return vec4(0.0);
  vec2 q = uv - vec2(0.0, BASE_Y);
  float w = max(0.012, 1.2 * PIXEL);
  float best = 0.0;
  vec3 rgb = c1;
  float lines[4];
  lines[0] = abs(q.y);
  lines[1] = abs(q.x);
  lines[2] = abs(q.x - q.y) * 0.7071;
  lines[3] = abs(q.x + q.y) * 0.7071;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (p_snap > fi) {
      float lit = clamp(1.0 - (p_snap - fi) * 1.5, 0.0, 1.0) * p_glow;
      float ww = w * (1.0 + 1.6 * lit);
      float cov = stroke(lines[i], ww);
      if (cov > best) { best = cov; rgb = mix(c1, c0, clamp(lit, 0.0, 1.0)); }
    }
  }
  return vec4(rgb, best);
}`,
});
