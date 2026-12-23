import { defineShape } from '../core/index.ts';

const ELLIPSE = `float sdEllipse(vec2 p, vec2 c, vec2 r, float rot) {
  vec2 q = rot2(-rot) * (p - c);
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
`;

const SEGMENT = `float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
`;

// A top-down crayfish: wide carapace, banded abdomen, scalloped tail fan, two open pincers, six legs and long
// antennae. `flick` bends the rear half (tail-flip), `claws` opens both pincers, `dash` trails short speed strokes.
export const crayfishFlee = defineShape({
  name: 'crayfish-flee',
  about: 'A top-down crayfish with two open pincers, a segmented tail fan and long antennae, flicking as it darts.',
  params: { claws: 0.55, flick: 0, dash: 1 },
  glsl: `${ELLIPSE}${SEGMENT}vec4 shape(vec2 uv) {
  vec2 p = uv;
  float bend = clamp((-p.x - 0.10) / 0.78, 0.0, 1.0);
  p.y -= p_flick * bend * bend * 0.22;
  float cl = clamp(p_claws, 0.0, 1.0);
  float dBody = sdEllipse(p, vec2(0.10, 0.0), vec2(0.40, 0.235), 0.0);
  float dAbd = sdEllipse(p, vec2(-0.30, 0.0), vec2(0.34, 0.18), 0.0);
  float dFan = sdEllipse(p, vec2(-0.74, 0.0), vec2(0.19, 0.115), 0.0);
  dFan = min(dFan, sdEllipse(p, vec2(-0.70, 0.145), vec2(0.18, 0.085), 0.52));
  dFan = min(dFan, sdEllipse(p, vec2(-0.70, -0.145), vec2(0.18, 0.085), -0.52));
  float legs = sdSeg(p, vec2(0.16, 0.16), vec2(0.10, 0.36), 0.038, 0.018);
  legs = min(legs, sdSeg(p, vec2(0.00, 0.17), vec2(-0.09, 0.37), 0.038, 0.018));
  legs = min(legs, sdSeg(p, vec2(-0.16, 0.16), vec2(-0.27, 0.34), 0.038, 0.018));
  legs = min(legs, sdSeg(p, vec2(0.16, -0.16), vec2(0.10, -0.36), 0.038, 0.018));
  legs = min(legs, sdSeg(p, vec2(0.00, -0.17), vec2(-0.09, -0.37), 0.038, 0.018));
  legs = min(legs, sdSeg(p, vec2(-0.16, -0.16), vec2(-0.27, -0.34), 0.038, 0.018));
  float armT = sdSeg(p, vec2(0.28, 0.13), vec2(0.53, 0.26), 0.07, 0.058);
  float armB = sdSeg(p, vec2(0.28, -0.13), vec2(0.53, -0.26), 0.07, 0.058);
  float palmT = sdEllipse(p, vec2(0.64, 0.335), vec2(0.17, 0.11 + 0.02 * cl), 0.30 - 0.35 * cl);
  float palmB = sdEllipse(p, vec2(0.64, -0.335), vec2(0.17, 0.11 + 0.02 * cl), -0.30 + 0.35 * cl);
  vec2 fA0 = vec2(0.71, 0.30);
  vec2 fB0 = vec2(0.70, 0.37);
  vec2 fA1 = vec2(0.95, 0.26 - 0.10 * cl);
  vec2 fB1 = vec2(0.94, 0.40 + 0.16 * cl);
  float claw = min(min(armT, armB), min(palmT, palmB));
  claw = min(claw, sdSeg(p, fA0, fA1, 0.056, 0.026));
  claw = min(claw, sdSeg(p, fB0, fB1, 0.056, 0.026));
  claw = min(claw, sdSeg(p, vec2(fA0.x, -fA0.y), vec2(fA1.x, -fA1.y), 0.056, 0.026));
  claw = min(claw, sdSeg(p, vec2(fB0.x, -fB0.y), vec2(fB1.x, -fB1.y), 0.056, 0.026));
  float ant = sdSeg(p, vec2(0.40, 0.075), vec2(0.62, 0.16), 0.026, 0.018);
  ant = min(ant, sdSeg(p, vec2(0.62, 0.16), vec2(0.88 + 0.05 * cl, 0.24 + 0.08 * cl), 0.018, 0.008));
  ant = min(ant, sdSeg(p, vec2(0.40, -0.075), vec2(0.62, -0.16), 0.026, 0.018));
  ant = min(ant, sdSeg(p, vec2(0.62, -0.16), vec2(0.88 + 0.05 * cl, -0.24 - 0.08 * cl), 0.018, 0.008));
  float dash = 1.0;
  if (p_dash > 0.02) {
    float len = 0.11 * clamp(p_dash, 0.0, 1.0);
    dash = sdSeg(p, vec2(-0.84, 0.13), vec2(-0.84 - len, 0.19), 0.028, 0.010);
    dash = min(dash, sdSeg(p, vec2(-0.85, -0.09), vec2(-0.85 - len * 0.8, -0.15), 0.025, 0.009));
  } else {
    dash = 1.0;
  }
  float d = min(min(min(dBody, dAbd), dFan), min(min(claw, legs), ant));
  vec3 col = c0;
  col = mix(col, c1, fillw(claw, 0.28) * 0.92);
  col = mix(col, c2, fillw(claw, 0.28) * smoothstep(0.74, 0.95, p.x) * 0.95);
  float grooves = 0.5 + 0.5 * cos((p.x + 0.10) * 32.0);
  col = mix(col, c1, fillw(dAbd, 0.26) * smoothstep(0.66, 0.96, grooves) * 0.9);
  float ridge = fillw(sdEllipse(p, vec2(0.14, 0.025), vec2(0.28, 0.10), 0.0), 0.2);
  col = mix(col, c2, ridge * 0.32);
  col = mix(col, c1, fillw(dFan, 0.24) * 0.55);
  col = mix(col, c1, fillw(legs, 0.18) * 0.88);
  col = mix(col, c2, fillw(ant, 0.14));
  float eye = min(length(p - vec2(0.34, 0.155)) - 0.052, length(p - vec2(0.34, -0.155)) - 0.052);
  col = mix(col, c2, fillw(eye, 0.12));
  col = mix(col, INK, fillw(eye + 0.024, 0.08));
  float dAll = min(d, dash);
  vec3 outc = mix(col, c2, fillw(dash, 0.15) * (1.0 - fillw(d, 0.26)) * 0.85);
  return vec4(inked(outc, dAll), fillw(dAll, 0.26));
}`,
});

// A side-view otter gliding forward (+x) with a long tapering tail that sways, a rounded head, small ear and pale
// throat. `sway` bends the tail up and down.
export const otterSwimmer = defineShape({
  name: 'otter-swimmer',
  about: 'A sleek swimming otter in side view with a long swaying tail, small round ear, dark eye and pale throat.',
  params: { sway: 0 },
  glsl: `${ELLIPSE}${SEGMENT}vec4 shape(vec2 uv) {
  vec2 p = uv;
  float sw = p_sway;
  float dBody = sdEllipse(p, vec2(-0.02, 0.01), vec2(0.64, 0.28), 0.05);
  float dNeck = sdEllipse(p, vec2(0.48, 0.14), vec2(0.26, 0.20), 0.22);
  float dHead = sdEllipse(p, vec2(0.63, 0.205), vec2(0.20, 0.175), 0.14);
  float dSnout = sdEllipse(p, vec2(0.76, 0.13), vec2(0.10, 0.085), 0.06);
  float dEar = sdEllipse(p, vec2(0.52, 0.37), vec2(0.10, 0.085), 0.10);
  vec2 t0 = vec2(-0.58, 0.0);
  vec2 t1 = vec2(-0.77, -0.02 + 0.08 * sw);
  vec2 t2 = vec2(-0.90, 0.04 + 0.17 * sw);
  float dTail = sdSeg(p, t0, t1, 0.19, 0.13);
  dTail = min(dTail, sdSeg(p, t1, t2, 0.13, 0.055));
  float dPawF = sdEllipse(p, vec2(0.20, -0.25), vec2(0.15, 0.065), -0.15);
  float dPawH = sdEllipse(p, vec2(-0.30, -0.24), vec2(0.17, 0.07), 0.12);
  float paws = min(dPawF, dPawH);
  float d = min(min(min(dBody, dNeck), min(dHead, dSnout)), min(dEar, min(dTail, paws)));
  vec3 col = c0;
  float backLine = p.y - (0.015 + 0.10 * p.x);
  col = mix(col, c1, fillw(-backLine, 0.4) * 0.85);
  float belly = max(fillw(sdEllipse(p, vec2(0.44, 0.02), vec2(0.32, 0.105), 0.12), 0.3),
    fillw(sdEllipse(p, vec2(-0.10, -0.12), vec2(0.42, 0.08), 0.03), 0.3));
  col = mix(col, c2, clamp(belly, 0.0, 1.0) * 0.92);
  col = mix(col, c1, fillw(dTail, 0.3) * (1.0 - smoothstep(-0.90, -0.66, p.x)) * 0.75);
  col = mix(col, c1, fillw(paws, 0.2) * 0.85);
  col = mix(col, INK, fillw(length(p - vec2(0.84, 0.12)) - 0.036, 0.1));
  float eye = length(vec2((p.x - 0.70) * 0.8, p.y - 0.26)) - 0.048;
  col = mix(col, c2, fillw(eye, 0.1));
  col = mix(col, INK, fillw(length(vec2((p.x - 0.703) * 0.8, p.y - 0.26)) - 0.027, 0.08));
  return vec4(inked(col, d), fillw(d, 0.28));
}`,
});
