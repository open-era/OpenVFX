import { defineShape } from '../core/define.ts';

// A horse in profile. Local zero is the barrel; the soles are at -0.67 at rest.
export const jumpingHorse = defineShape({
  name: 'jumping-horse',
  about: 'A leaping horse with jointed legs, a streaming tail and a blaze down its face.',
  params: { tuck: 0, reach: 0, flick: 0, nod: 0 },
  glsl: `float ovalHorse(vec2 v, vec2 r) {
  return (length(v / r) - 1.0) * min(r.x, r.y);
}
float horseBone(vec2 v, vec2 a, vec2 b, float root, float tip) {
  vec2 axis = b - a;
  float t = clamp(dot(v - a, axis) / max(dot(axis, axis), 0.0001), 0.0, 1.0);
  return length(v - a - axis * t) - mix(root, tip, t);
}
float horseLeg(vec2 v, float front, float side) {
  float x = mix(-0.32, 0.29, front) + side * 0.062;
  vec2 hip = vec2(x, -0.045);
  vec2 knee = vec2(x + mix(0.075, 0.012, front), -0.278);
  vec2 joint = vec2(x + mix(-0.07, 0.023, front), -0.415);
  vec2 foot = vec2(x + side * 0.038, -0.604);
  float fold = p_tuck * (1.0 - 0.11 * side);
  knee += mix(vec2(-0.11, 0.05), vec2(0.19, 0.145), front) * fold;
  joint += mix(vec2(-0.2, 0.141), vec2(0.079, 0.15), front) * fold;
  foot += mix(vec2(-0.39, 0.254), vec2(-0.09, 0.29), front) * fold;
  foot += vec2(0.25, 0.1) * p_reach * front;
  joint += vec2(0.15, 0.05) * p_reach * front;
  float d = horseBone(v, hip, knee, mix(0.131, 0.1, front), 0.056);
  d = min(d, horseBone(v, knee, joint, 0.054, 0.041));
  d = min(d, horseBone(v, joint, foot, 0.041, 0.036));
  vec2 toe = foot + vec2(0.041 - 0.063 * fold, -0.031);
  return min(d, horseBone(v, foot, toe, 0.038, 0.045));
}
vec4 shape(vec2 uv) {
  vec2 v = uv;
  float farLeg = min(horseLeg(v, 0.0, -1.0), horseLeg(v, 1.0, -1.0));
  float nearLeg = min(horseLeg(v, 0.0, 1.0), horseLeg(v, 1.0, 1.0));
  float rump = ovalHorse(v - vec2(-0.316, 0.008), vec2(0.197, 0.207));
  float chest = ovalHorse(v - vec2(0.274, -0.001), vec2(0.18, 0.213));
  float barrel = ovalHorse(v - vec2(-0.016, -0.015), vec2(0.424, 0.183));
  float torso = min(barrel, min(rump, chest));
  vec2 poll = vec2(0.521 + p_nod * 0.043, 0.47 - p_nod * 0.093);
  vec2 withers = vec2(0.245, 0.088);
  float neck = horseBone(v, withers, poll, 0.18, 0.106);
  vec2 h = v - poll;
  float head = horseBone(h, vec2(0.057, -0.025), vec2(0.281, -0.2), 0.127, 0.072);
  head = min(head, ovalHorse(h - vec2(0.262, -0.218), vec2(0.083, 0.057)));
  head = min(head, horseBone(h, vec2(0.001, 0.045), vec2(-0.028, 0.197), 0.042, 0.004));
  head = min(head, horseBone(h, vec2(0.065, 0.059), vec2(0.108, 0.18), 0.035, 0.004));
  float coat = min(torso, min(head, neck));
  float mane = horseBone(v, poll - vec2(0.05, 0.005), vec2(0.129, 0.214), 0.079, 0.027);
  mane = min(mane, horseBone(v, poll - vec2(0.075, 0.048), vec2(0.213, 0.405), 0.082, 0.003));
  mane = min(mane, horseBone(v, poll - vec2(0.145, 0.135), vec2(0.067, 0.3), 0.077, 0.004));
  vec2 t = v - vec2(-0.436, 0.095);
  float sway = clamp(-t.x * 2.06, 0.0, 1.0);
  t.y += (0.44 - 0.38 * p_tuck) * sway * sway - 0.071 * sin(5.7 * sway + p_flick) * sway;
  float tail = horseBone(t, vec2(0.0), vec2(-0.26, 0.015), 0.045, 0.088);
  tail = min(tail, horseBone(t, vec2(-0.26, 0.015), vec2(-0.507, 0.077), 0.088, 0.004));
  tail = min(tail, horseBone(t, vec2(-0.24, 0.0), vec2(-0.426, -0.065), 0.078, 0.004));
  float hair = min(mane, tail);
  float body = min(coat, nearLeg);
  float d = min(min(body, farLeg), hair);
  vec3 rgb = mix(c1, c2, fillw(hair, 0.12));
  float shade = min(ovalHorse(v - vec2(-0.078, 0.143), vec2(0.42, 0.246)), neck + 0.055);
  vec3 paint = mix(c1, c0, 0.34 + 0.66 * fillw(min(shade, head), 0.23));
  paint = mix(paint, c0, fillw(nearLeg, 0.08));
  float rim = min(horseBone(v, vec2(-0.406, 0.128), vec2(-0.277, 0.171), 0.008, 0.024),
                  horseBone(v, vec2(0.253, 0.124), poll - vec2(0.042, 0.023), 0.034, 0.007));
  float blaze = horseBone(h, vec2(0.154, -0.013), vec2(0.29, -0.162), 0.031, 0.009);
  // A broken pinto patch wraps from the back onto the flank, with a matching shoulder stocking.
  float flank = horseBone(v, vec2(-0.235, 0.172), vec2(-0.162, -0.056), 0.108, 0.059);
  flank = min(flank, ovalHorse(v - vec2(-0.271, 0.046), vec2(0.071, 0.086)));
  float shoulder = horseBone(v, vec2(0.305, -0.179), vec2(0.397, 0.034), 0.063, 0.04);
  paint = mix(paint, c2, fillw(min(min(flank, shoulder), min(blaze, rim)), 0.085));
  float eye = length(h - vec2(0.102, -0.043)) - max(0.026, PIXEL * 0.53);
  float nose = length(h - vec2(0.297, -0.209)) - 0.019;
  paint = mix(paint, c1 * 0.18, fillw(min(eye, nose), 0.034));
  rgb = mix(rgb, paint, fillw(body, 0.14));
  return vec4(inked(rgb, d * 2.9), fillw(d, 0.13));
}`,
});
