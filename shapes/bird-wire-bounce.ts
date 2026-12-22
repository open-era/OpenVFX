import { defineShape } from '../core/define.ts';

/**
 * A small side-view songbird drawn around its feet: the anchor (uv 0, -0.78) sits on the wire.
 * `face` mirrors it left or right; `flap` (-1 down .. 1 up) beats the spread wings, `fold` (1) tucks them
 * along the body, `head` bobs the head and `tail` flicks the tail.
 */
export const wireBird = defineShape({
  name: 'wire-bird',
  about: 'Small side-view songbird with beating spread wings, folded perch wings, tail flick and head bob.',
  params: { face: 1, flap: 0, fold: 1, head: 0, tail: 0 },
  glsl: `float ovalD(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
float segD(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec2 spin2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_face, uv.y);
  // Trunk: plump tilted body and a round head.
  vec2 bc = vec2(0.0, -0.08);
  vec2 bq = spin2(p - bc, 0.3);
  float bodyD = ovalD(bq, vec2(0.5, 0.33));
  vec2 hc = vec2(0.42 + 0.05 * p_head, 0.4 - 0.04 * p_head);
  float headD = length(p - hc) - 0.26;
  float trunkD = min(bodyD, headD);
  float breastD = ovalD(p - vec2(0.26, -0.13), vec2(0.3, 0.3));
  // Beak, eye and cheek.
  float beakD = segD(p, hc + vec2(0.17, -0.02), hc + vec2(0.5, -0.09), 0.095, 0.01);
  vec2 ep = hc + vec2(0.09, 0.055);
  float eyeD = length(p - ep) - 0.058;
  float gleamD = length(p - ep - vec2(0.018, 0.02)) - 0.019;
  float cheekD = ovalD(p - (hc + vec2(-0.08, -0.11)), vec2(0.14, 0.09));
  // Tail: two tapered feathers flicking with p_tail.
  float ta = 3.34 - 0.5 * p_tail;
  vec2 tb = vec2(-0.3, -0.1);
  vec2 tt = tb + 0.56 * vec2(cos(ta), sin(ta));
  vec2 tt2 = tb + 0.48 * vec2(cos(ta + 0.16), sin(ta + 0.16));
  float tailD = min(segD(p, tb, tt, 0.14, 0.045), segD(p, tb, tt2, 0.12, 0.038));
  // Legs and toes reaching the wire.
  float legD = min(segD(p, vec2(-0.03, -0.34), vec2(-0.05, -0.78), 0.036, 0.028),
                   segD(p, vec2(0.1, -0.34), vec2(0.1, -0.78), 0.036, 0.028));
  float toeD = min(segD(p, vec2(-0.05, -0.8), vec2(0.09, -0.81), 0.028, 0.022),
                   segD(p, vec2(-0.05, -0.8), vec2(-0.17, -0.81), 0.026, 0.02));
  float footD = min(legD, toeD);
  // Near wing: shoulder pivot; flight tip spins with flap, folded tip lies back along the body.
  vec2 sh = vec2(0.07, 0.1);
  float th = 2.6 - 1.25 * p_flap;
  vec2 flyTip = sh + 0.88 * vec2(cos(th), sin(th));
  vec2 foldTip = sh + vec2(-0.5, -0.12);
  vec2 tip = mix(flyTip, foldTip, p_fold);
  float wingD = segD(p, sh, tip, mix(0.25, 0.2, p_fold), mix(0.05, 0.07, p_fold));
  vec2 q1 = mix(sh + 0.72 * vec2(cos(th + 0.34), sin(th + 0.34)), sh + vec2(-0.4, -0.26), p_fold);
  vec2 q2 = mix(sh + 0.62 * vec2(cos(th + 0.55), sin(th + 0.55)), sh + vec2(-0.26, -0.3), p_fold);
  float secD = min(segD(p, sh + (tip - sh) * 0.5, q1, 0.12, 0.036),
                   segD(p, sh + (tip - sh) * 0.44, q2, 0.105, 0.032));
  wingD = min(wingD, secD);
  // Far wing behind the body while flying.
  float th2 = th + 0.28;
  vec2 tip2 = mix(sh + 0.74 * vec2(cos(th2), sin(th2)), sh + vec2(-0.42, -0.16), p_fold);
  float farD = segD(p, sh + vec2(0.02, 0.03), tip2, mix(0.2, 0.14, p_fold), mix(0.042, 0.05, p_fold));
  float flying = 1.0 - smoothstep(0.55, 1.0, p_fold);

  float d = 1e5;
  vec3 col = c0;
  // Far wing is hidden once the wings fold.
  col = mix(col, mix(c1, c0, 0.2), fillw(farD, 0.22) * flying);
  // Feet and tail.
  col = mix(col, c2, fillw(footD, 0.2));
  col = mix(col, c1, fillw(tailD, 0.22));
  d = min(d, min(footD, tailD));
  // Trunk: darker back fading to a bright belly, accent breast patch.
  vec3 bodyCol = mix(c1, c0, 1.0 - smoothstep(-0.2, 0.16, bq.y));
  col = mix(col, bodyCol, fillw(trunkD, 0.26));
  col = mix(col, c2, fillw(breastD, 0.26) * 0.9);
  d = min(d, trunkD);
  // Head shading, cheek, beak and eye.
  col = mix(col, mix(c1, c0, 1.0 - smoothstep(hc.y - 0.14, hc.y + 0.14, p.y)), fillw(headD, 0.22));
  col = mix(col, c2, fillw(cheekD, 0.18) * 0.75);
  d = min(d, headD);
  col = mix(col, c2, fillw(beakD, 0.18));
  d = min(d, beakD);
  col = mix(col, c1 * 0.22, fillw(eyeD, 0.16));
  col = mix(col, c0, fillw(gleamD, 0.08) * 0.95);
  // Near wing on top: brighter at the shoulder, deeper toward the tips.
  float along = clamp(length(p - sh) / 0.9, 0.0, 1.0);
  col = mix(col, mix(c0, c1, smoothstep(0.3, 1.0, along) * 0.9), fillw(wingD, 0.26));
  d = min(d, wingD);
  return vec4(inked(col, d), fill(d));
}`,
});
