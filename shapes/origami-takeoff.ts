import { defineShape } from '../core/define.ts';

// Each folded face keeps its hinge while its free corner travels. Opposite
// windings are intentional: the near wing turns over on the downstroke.
export const flightFold = defineShape({
  name: 'flight-fold',
  about: 'A creased paper lozenge opens into a crane with a turned beak and two folding wings.',
  params: { open: 1, beat: 0, span: 1, facing: 1 },
  glsl: `float foldEdge(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return dot(q - a, vec2(v.y, -v.x)) / max(length(v), 0.0001);
}
float faceD(vec2 q, vec2 a, vec2 b, vec2 c) {
  float height = foldEdge(c, a, b);
  if (abs(height) < 0.0001 || length(b - a) < 0.0001) return 2.0;
  float side = height > 0.0 ? -1.0 : 1.0;
  return max(side * foldEdge(q, a, b), max(side * foldEdge(q, b, c), side * foldEdge(q, c, a)));
}
vec4 shape(vec2 point) {
  vec2 uv = vec2(point.x * p_facing, point.y);
  float o = p_open;
  float flap = p_beat * o;
  vec2 rear = mix(vec2(-0.48, 0.0), vec2(-0.42, 0.03), o);
  vec2 keel = mix(vec2(0.0, -0.39), vec2(0.04, -0.19), o);
  vec2 chest = mix(vec2(0.48, 0.0), vec2(0.32, 0.015), o);
  vec2 ridge = mix(vec2(0.0, 0.39), vec2(0.075, 0.16), o);
  vec2 hinge = vec2(0.02, -0.025);
  vec2 tail = mix(rear, vec2(-0.92, 0.21 - flap * 0.055), o);
  vec2 crown = mix(chest, vec2(0.58, 0.49), o);
  vec2 chin = mix(chest, vec2(0.59, 0.335), o);
  vec2 bill = mix(chest, vec2(0.87, 0.255), o);
  vec2 farTip = mix(ridge, vec2((-0.24 + flap * 0.24) * p_span, (0.64 + flap * 0.19) * p_span), o);
  vec2 farKnee = mix(chest, vec2(0.23, 0.37 + flap * 0.14), o);
  float back = faceD(uv, rear, farTip, farKnee);
  float pleat = faceD(uv, rear, farKnee, chest);
  float d = min(back, pleat);
  vec3 paper = mix(c1, c0, 0.27 + 0.18 * flap);
  paper = mix(paper, c1, step(pleat, 0.0));
  float train = faceD(uv, tail, ridge, keel);
  float neck = faceD(uv, ridge, crown, chest);
  float throat = faceD(uv, chest, crown, chin);
  float beak = faceD(uv, crown, chin, bill);
  float hull = faceD(uv, rear, chest, keel);
  float deck = faceD(uv, rear, chest, ridge);
  d = min(d, min(min(train, neck), min(throat, beak)));
  d = min(d, min(hull, deck));
  paper = mix(paper, c2, step(min(train, neck), 0.0));
  paper = mix(paper, c1, step(min(throat, hull), 0.0));
  paper = mix(paper, c0, step(min(beak, deck), 0.0));
  float reach = 0.76 - 0.14 * flap * flap;
  vec2 tip = mix(keel, vec2(-reach * p_span, (0.54 * flap - 0.23) * p_span), o);
  vec2 elbow = mix(rear, vec2(-0.15 + 0.09 * flap, 0.29 * flap - 0.4), o);
  float wing = faceD(uv, tip, rear, hinge);
  float leaf = faceD(uv, tip, hinge, elbow);
  float lip = faceD(uv, hinge, elbow, keel);
  d = min(d, min(wing, min(leaf, lip)));
  paper = mix(paper, c0, step(wing, 0.0));
  paper = mix(paper, mix(c2, c0, 0.19 - 0.15 * flap), step(leaf, 0.0));
  paper = mix(paper, c1, step(lip, 0.0));
  return vec4(inked(paper, d * 1.8), fillw(d, 0.22));
}`,
});
