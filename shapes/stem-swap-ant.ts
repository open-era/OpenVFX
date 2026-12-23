import { defineShape } from '../core/define.ts';

/** A forager seen from above with its head up, for climbing a stem: banded gaster, pinched waist, feelers and tripod legs. */
export const stemSwapAnt = defineShape({
  name: 'stem-swap-ant',
  about: 'An ant from above, head up: three body plates with a pinched waist, two jointed feelers and six legs in alternating tripods.',
  params: { stepPhase: 0, feel: 0 },
  glsl: `float legLine(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
float plate(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float side = uv.x < 0.0 ? -1.0 : 1.0;
  vec2 q = vec2(abs(uv.x), uv.y);
  float limbW = max(0.06, 0.62 * PIXEL);
  float stride = p_stepPhase;
  float leg = 2.0;
  for (int i = 0; i < 3; i++) {
    float row = float(i) - 1.0;
    float swing = (row == 0.0 ? -1.0 : 1.0) * side * stride;
    vec2 root = vec2(0.10, -0.135 + 0.125 * (row + 1.0));
    vec2 knee = vec2(0.355 + 0.02 * swing, root.y + 0.105 * row + 0.035 * swing);
    vec2 foot = vec2(0.655 + 0.048 * swing, root.y + 0.205 * row + 0.085 * swing);
    leg = min(leg, legLine(q, root, knee) - limbW * 1.12);
    leg = min(leg, legLine(q, knee, foot) - limbW);
  }
  vec2 elbow = vec2(0.205 + 0.028 * p_feel, 0.685);
  vec2 tip = vec2(0.105 + 0.095 * p_feel, 0.86 + 0.02 * p_feel);
  float feeler = min(legLine(q, vec2(0.085, 0.555), elbow), legLine(q, elbow, tip)) - limbW * 0.86;
  float tipBead = length(q - tip) - max(0.046, limbW * 0.95);
  float gaster = plate(q, vec2(0.0, -0.535), vec2(0.248, 0.315));
  float thorax = plate(q, vec2(0.0, -0.02), vec2(0.165, 0.222));
  float head = plate(q, vec2(0.0, 0.445), vec2(0.196, 0.182));
  float waist = legLine(q, vec2(0.0, 0.175), vec2(0.0, 0.305)) - 0.072;
  float mandible = legLine(q, vec2(0.052, 0.585), vec2(0.082, 0.675)) - limbW * 0.82;
  float shell = min(min(gaster, thorax), min(head, waist));
  float legAll = min(min(leg, feeler), min(tipBead, mandible));
  float d = min(shell, legAll);
  vec3 paint = mix(c1, c0, smoothstep(0.0, 0.04, -shell));
  if (gaster < 0.0) {
    float rear = (1.0 - smoothstep(-0.70, -0.30, uv.y));
    paint = mix(paint, c2, 0.42 * (1.0 - smoothstep(0.0, 0.026, abs(uv.y + 0.52))));
    paint = mix(paint, c0, 0.28 * rear * smoothstep(0.02, 0.12, -gaster));
  }
  if (thorax < 0.0) {
    paint = mix(paint, c1, 0.24 * (1.0 - smoothstep(0.0, 0.04, abs(uv.y + 0.01))));
  }
  if (head < 0.0) {
    paint = mix(paint, c0, 0.25 * (1.0 - smoothstep(0.0, 0.05, abs(uv.y - 0.5))));
  }
  float eye = length(q - vec2(0.128, 0.492)) - 0.05;
  if (eye < 0.0) paint = c2;
  if (min(feeler, min(tipBead, mandible)) < 0.0) paint = c1;
  if (leg < 0.0) paint = c1;
  return vec4(inked(paint, d * 2.0), fillw(d, 0.09));
}`,
});
