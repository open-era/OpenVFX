import { defineShape } from '../core/define.ts';

// Orthographic projection of a sheared deck. Each horizontal surface is sampled
// back in its own right/away coordinates; the vertical faces bridge the heights.
const plane = `
vec2 deckPlane(vec2 q, float h) {
  float away = (q.y - h) / p_view;
  return vec2(q.x + 0.16 * away, away);
}
float deckBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
`;

export const turntableCase = defineShape({
  name: 'turntable-case',
  about: 'Spring-mounted rounded chassis with a beveled nose, speed switch and stereo level meter.',
  params: { view: 0.6, thickness: 0.26, beat: 0 },
  glsl: plane + `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.68, 1.25);
  vec2 top = deckPlane(q, 0.0);
  float h = clamp(q.y + 0.86 * p_view, -p_thickness, 0.0);
  vec2 wall = deckPlane(q, h);
  float body = deckBox(wall, vec2(1.32, 1.0), 0.11);
  float face = deckBox(top, vec2(1.32, 1.0), 0.11);
  float front = -q.y - p_view;
  vec3 side = c1 * (0.28 + 0.32 * smoothstep(0.0, 0.12, front));
  float rail = abs(front - 0.18 * p_thickness);
  side = mix(side, c2, 0.85 * fillw(rail - 0.016, 0.04));
  vec2 meter = vec2(q.x + 0.56, front - 0.6 * p_thickness);
  float lamps = deckBox(meter, vec2(0.43, 0.18 * p_thickness), 0.014);
  float steps = step(0.23, fract((meter.x + 0.43) * 11.6));
  side = mix(side, mix(c0, c2, step(0.16, meter.x)), steps * fillw(lamps, 0.08) * (1.0 - step(0.04 + 0.37 * p_beat, meter.x)));
  vec3 enamel = mix(c0, c1, clamp(0.31 - 0.19 * top.y + 0.13 * top.x, 0.0, 1.0));
  enamel = mix(enamel, c2, 0.56 * stroke(face + 0.052, 0.023));
  float strip = deckBox(top - vec2(1.025, 0.0), vec2(0.202, 0.875), 0.072);
  enamel = mix(enamel, mix(c2, c1, 0.16), fillw(strip, 0.17));
  float button = length(top - vec2(-1.11, -0.76));
  enamel = mix(enamel, c1 * 0.32, fillw(button - 0.136, 0.2));
  enamel = mix(enamel, c2, fillw(button - 0.094, 0.13));
  vec2 fader = top - vec2(1.105, -0.41);
  enamel = mix(enamel, c1 * 0.28, fillw(deckBox(fader, vec2(0.035, 0.4), 0.025), 0.09));
  enamel = mix(enamel, c2, fillw(deckBox(fader - vec2(0.0, 0.09), vec2(0.113, 0.068), 0.028), 0.1));
  vec3 rgb = mix(side, enamel, fillw(face, 0.12));
  return vec4(inked(rgb, body), fillw(body, 0.18));
}`,
});

export const turntableVinyl = defineShape({
  name: 'turntable-vinyl',
  about: 'Raised platter with a strobe rim, cut grooves, reflected wedges and a rotating two-tone paper label.',
  params: { view: 0.6, angle: 0, label: 0.31, grooves: 6 },
  glsl: plane + `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.68, 1.25);
  vec2 v = deckPlane(q, 0.105) + vec2(0.245, 0.065);
  float r = length(v);
  float a = atan(v.y, v.x + 0.00001);
  float spin = a - p_angle;
  float base = length(deckPlane(q, 0.016) + vec2(0.245, 0.065)) - 0.927;
  float rim = min(base, r - 0.927);
  float gleam = pow(abs(cos(a - 0.84 - 0.085 * sin(p_angle))), 14.0);
  float groove = smoothstep(0.4, 0.94, cos(6.2831853 * p_grooves * (r - p_label) / (0.86 - p_label)));
  vec3 wax = mix(0.22 * c0, c1, 0.045 + 0.11 * groove + gleam * (0.32 + 0.13 * groove));
  wax = mix(wax, c1, 0.62 * stroke(r - 0.841, 0.014));
  vec3 edge = mix(c2, c1, 0.72 * smoothstep(0.2, 0.52, cos(36.0 * spin)));
  vec3 rgb = mix(edge, wax, fillw(r - 0.872, 0.15));
  vec3 label = mix(c2, c1, smoothstep(0.27, 0.32, sin(spin) * r / p_label));
  label = mix(label, c0, 0.65 * stroke(r - 0.82 * p_label, 0.016));
  rgb = mix(rgb, label, fillw(r - p_label, 0.14));
  rgb = mix(rgb, c0 * 0.27, fillw(r - 0.082, 0.08));
  rgb = mix(rgb, c1, fillw(r - 0.046, 0.05));
  return vec4(inked(rgb, rim * 1.7), fillw(rim, 0.11));
}`,
});

export const turntableArm = defineShape({
  name: 'turntable-arm',
  about: 'Weighted pivot and dogleg pickup with the cartridge riding above the grooves.',
  params: { view: 0.6, skip: 0 },
  glsl: plane + `
float armLine(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.68, 1.25);
  vec2 v = deckPlane(q, 0.19);
  vec2 pivot = vec2(0.923, 0.602);
  vec2 elbow = vec2(0.743, -0.31 + p_skip);
  vec2 tip = elbow - vec2(0.35, 0.21);
  float shaft = min(armLine(v, pivot, elbow), armLine(v, elbow, tip));
  float hub = length(v - pivot);
  vec2 toe = v - tip;
  vec2 along = vec2(0.857, 0.515);
  float head = deckBox(vec2(dot(toe, along), dot(toe, vec2(-along.y, along.x))), vec2(0.163, 0.094), 0.025);
  float d = min(min(hub - 0.197, shaft - 0.068), head);
  vec3 rgb = mix(c0 * 0.25, c1, fillw(shaft - 0.038, 0.045));
  rgb = mix(rgb, c0 * 0.42, fillw(hub - 0.193, 0.18));
  rgb = mix(rgb, c1, fillw(hub - 0.143, 0.12));
  rgb = mix(rgb, c2, fillw(hub - 0.087, 0.08));
  rgb = mix(rgb, c2, fillw(head + 0.022, 0.13));
  return vec4(inked(rgb, d * 2.5), fillw(d, 0.07));
}`,
});
