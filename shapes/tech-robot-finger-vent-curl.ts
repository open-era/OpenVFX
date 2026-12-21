import { defineShape } from '../core/define.ts';

// Local coordinates for each machined piece; c0 is the face, c1 the shaded or recessed metal, c2 the trim.
export const fingerPlate = defineShape({
  name: 'robot-finger-plate',
  about: 'A tapered metal phalanx shell with a shaded belly, a recessed spine rail, end seams and rivets.',
  params: { taper: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float h = 0.88 - p_taper * uv.x;
  vec2 q = max(a - vec2(0.70, h - 0.24), 0.0);
  float d = length(q) - 0.24;
  vec3 col = mix(c0, c1, fillw(uv.y + h * 0.22, 0.34));
  float rail = max(abs(uv.x) - 0.48, abs(uv.y) - 0.19);
  col = mix(col, c1, fillw(rail, 0.16));
  col = mix(col, c2, fillw(max(abs(uv.x) - 0.36, abs(uv.y) - 0.065), 0.06));
  float seams = max(abs(a.x - 0.66) - 0.045, a.y - h * 0.82);
  col = mix(col, c2, fillw(seams, 0.07));
  float riv = min(length(uv - vec2(-0.36, 0.0)), length(uv - vec2(0.36, 0.0))) - 0.075;
  col = mix(col, c2, fillw(riv, 0.08));
  col = mix(col, c2, fillw(abs(uv.y - h * 0.56) - 0.04, 0.05));
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});

export const fingerTip = defineShape({
  name: 'robot-finger-tip',
  about: 'A rounded metal fingertip cap with a ribbed grip pad underneath, a vent nozzle above and a polished highlight.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = length(vec2(uv.x * 0.98, uv.y * 1.08)) - 0.90;
  vec3 col = mix(c0, c1, fillw(uv.y + 0.22, 0.34));
  float pad = max(uv.x - 0.52, max(-0.34 - uv.x, uv.y + 0.30));
  col = mix(col, c1, fillw(pad, 0.18));
  float grip = max(pad + 0.02, abs(fract(uv.x * 7.0 - uv.y * 2.0) - 0.5) - 0.16);
  col = mix(col, c0, fillw(grip, 0.05));
  float nozzle = max(abs(uv.x - 0.14) - 0.20, abs(uv.y - 0.34) - 0.10);
  col = mix(col, c2, fillw(nozzle, 0.09));
  col = mix(col, c1, fillw(nozzle + 0.05, 0.05));
  col = mix(col, c2, fillw(abs(uv.y - 0.56) - 0.045, 0.05));
  return vec4(inked(col, d), fillw(d, 0.18));
}`,
});

export const fingerJoint = defineShape({
  name: 'robot-finger-joint',
  about: 'A knuckle bearing hub with a rim flange, bright index ring, four mounting bolts and two vent slots.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.92;
  vec3 col = mix(c0, c1, fillw(0.70 - r, 0.14));
  col = mix(col, c2, fillw(r - 0.32, 0.12));
  col = mix(col, c0, fillw(abs(r - 0.52) - 0.045, 0.05));
  vec2 diag = vec2(uv.x + uv.y, uv.x - uv.y) * 0.70711;
  float bolts = min(min(length(diag - vec2(0.64, 0.0)), length(diag + vec2(0.64, 0.0))), min(length(diag - vec2(0.0, 0.64)), length(diag + vec2(0.0, 0.64)))) - 0.07;
  col = mix(col, c2, fillw(bolts, 0.08));
  float vents = max(abs(uv.x) - 0.055, abs(abs(uv.y) - 0.80) - 0.09);
  col = mix(col, c2, fillw(vents, 0.06));
  return vec4(inked(col, d), fillw(d, 0.15));
}`,
});

export const fingerMount = defineShape({
  name: 'robot-finger-mount',
  about: 'A bolted socket bracket with a lower flange, corner bolts and a slotted exhaust grille.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  vec2 q = max(a - vec2(0.62, 0.64), 0.0);
  float d = length(q) - 0.26;
  vec3 col = mix(c0, c1, fillw(uv.y + 0.18, 0.30));
  col = mix(col, c1, fillw(abs(uv.y + 0.62) - 0.15, 0.12));
  float region = max(uv.y - 0.46, max(0.02 - uv.y, abs(uv.x) - 0.46));
  float bars = abs(fract(uv.x * 5.5 + 0.5) - 0.5) - 0.26;
  col = mix(col, c2, fillw(max(region, bars), 0.05));
  vec2 bolt = abs(uv) - vec2(0.70, 0.58);
  col = mix(col, c2, fillw(length(bolt) - 0.10, 0.09));
  return vec4(inked(col, d), fillw(d, 0.18));
}`,
});
