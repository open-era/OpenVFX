import { defineShape } from '../core/define.ts';

/** An L-shaped metal lever handle: a straight bar with a perpendicular ball grip at its working end. */
export const handleBar = defineShape({
  name: 'sparking-handle-bar',
  about: 'A rounded metal lever bar bent into a hanging grip with a ball end, shaded along its lit face.',
  params: { bar: 0.16, grip: 0.19, knob: 0.26, elbowX: 0.36, gripLen: 0.62, shine: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(-0.82, 0.0);
  vec2 b = vec2(p_elbowX, 0.0);
  vec2 c = vec2(p_elbowX, -p_gripLen);
  vec2 pa = uv - a;
  vec2 ba = b - a;
  float h1 = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dBar = length(pa - ba * h1) - p_bar;
  pa = uv - b;
  ba = c - b;
  float h2 = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dGrip = length(pa - ba * h2) - p_grip;
  float dKnob = length(uv - c) - p_knob;
  float d = min(dBar, min(dGrip, dKnob));
  float tBar = clamp(uv.y / max(p_bar, 0.001), -1.0, 1.0);
  float tGrip = clamp(-(uv.x - p_elbowX) / max(p_grip, 0.001), -1.0, 1.0);
  float t = dBar <= min(dGrip, dKnob) ? tBar : tGrip;
  vec3 body = mix(c0, c1, smoothstep(-0.95, 0.25, t));
  body = mix(body, c2, smoothstep(-0.25, 0.3, t) * (1.0 - smoothstep(0.6, 0.95, t)) * p_shine);
  body = mix(body, c0, smoothstep(0.82, 1.0, t) * 0.45);
  float ball = 1.0 - smoothstep(-1.0, 0.0, dKnob / max(p_knob, 0.001));
  body = mix(body, c2, 0.55 * ball * (0.35 + 0.65 * smoothstep(-0.85, 0.25, t)));
  body = mix(body, c0, 0.22 * ball * smoothstep(0.45, 1.0, -t));
  return vec4(inked(body, d), fill(d));
}`,
});

/** The handle's cast shadow on the floor: pivot stub, straight bar, bent grip and ball end. */
export const handleCast = defineShape({
  name: 'sparking-handle-cast',
  about: 'The cast shadow of a pivoting lever handle on the floor: pivot stub, bar, bent grip and ball end.',
  params: {
    footX: -0.5, footY: 0, jointX: -0.3, jointY: -0.1, elbowX: 0.7, elbowY: -0.2, endX: 0.8, endY: -0.4,
    boss: 0.22, gauge: 0.14, gripGauge: 0.16, knob: 0.2, soft: 0.022,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 foot = vec2(p_footX, p_footY);
  vec2 joint = vec2(p_jointX, p_jointY);
  vec2 elbow = vec2(p_elbowX, p_elbowY);
  vec2 end = vec2(p_endX, p_endY);
  float dFoot = length(uv - foot) - p_boss;
  vec2 pa = uv - foot;
  vec2 ba = joint - foot;
  float h1 = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dStub = length(pa - ba * h1) - mix(p_boss, p_gauge, h1);
  pa = uv - joint;
  ba = elbow - joint;
  float h2 = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dBar = length(pa - ba * h2) - mix(p_gauge, p_gripGauge, h2);
  pa = uv - elbow;
  ba = end - elbow;
  float h3 = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dGrip = length(pa - ba * h3) - p_gripGauge;
  float dKnob = length(uv - end) - p_knob;
  float d = min(min(dFoot, dStub), min(min(dBar, dGrip), dKnob));
  float wide = p_soft * (0.5 + 0.9 * EDGE);
  float cov = EDGE > 0.2 ? smoothstep(wide, -wide, d) : fill(d);
  vec3 body = mix(c0, c1, (1.0 - smoothstep(-wide * 4.0, wide * 0.5, d)) * 0.22);
  return vec4(body, cov);
}`,
});
