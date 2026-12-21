import { defineShape } from '../core/define.ts';

export const frostStaff = defineShape({
  name: 'frost-staff',
  about: 'A fluted staff with two sleeve clasps and a faceted ice finial.',
  params: { height: 0.54 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(0.26,1.86);
  float cap = 0.63 + p_height;
  float shaft = max(abs(p.x)-0.05, max(-1.46-p.y,p.y-cap));
  float sleeve = max(abs(p.x)-0.078, abs(p.y-0.48)-p_height);
  float clasp = max(abs(p.x)-0.11, abs(abs(p.y-0.48)-p_height+0.06)-0.043);
  float tip = abs(p.x) + abs(p.y-cap)*0.68 - 0.124;
  float d = min(min(shaft,sleeve),min(clasp,tip));
  float gleam = 1.0 - smoothstep(0.0,0.048,abs(p.x+0.018));
  vec3 paint = mix(c1,c0,gleam);
  if (clasp < 0.0) paint = mix(c0,c2,gleam);
  if (tip < 0.0) paint = p.x > 0.0 ? c0 : c2;
  return vec4(inked(paint,4.0*d),fillw(4.0*d,0.16));
}`,
});

// Project a radial strip of cloth onto the view. The far corner rises with depth.
export const frostStandard = defineShape({
  name: 'frost-standard',
  about: 'A forked, frost-bound flag with a six-armed crystal sewn into the folds.',
  params: { turn: 0, wave: 0, ripple: 0.1, height: 0.55, length: 1.5, notch: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float face = cos(p_turn);
  float side = face < 0.0 ? -1.0 : 1.0;
  float proj = max(0.008, abs(face));
  float s = side * uv.x * 1.06 / proj;
  float t = clamp(s, 0.0, 1.0);
  float fold = 7.8*t - p_wave;
  float lift = t * (0.16 * p_length * sin(p_turn) + p_ripple * sin(fold));
  float v = (uv.y * 1.2 - lift) / p_height;
  float edge = 1.0 - p_notch * max(0.0, 1.0 - abs(v));
  float hem = (abs(v) - 1.0) * p_height / 1.2;
  float fly = (s - edge) * proj;
  float d = max(hem, max(-s * proj, fly));
  float shade = 0.48 + 0.38*cos(fold) + 0.1*sin(p_turn);
  vec3 cloth = mix(c1, c0, shade);
  float seam = max(abs(v), 1.0 - (edge - s) * 2.6);
  float teeth = 0.12 * abs(fract(s * 11.0 + 0.27) * 2.0 - 1.0);
  cloth = mix(cloth, c2, smoothstep(0.79,0.83,seam + teeth));
  cloth = mix(cloth, c1, 1.0 - smoothstep(0.075,0.09,s));
  vec2 q = vec2((s - 0.414) * p_length / p_height, v);
  float a = abs(mod(atan(q.y, q.x + 0.00001) + 0.523599, 1.047198) - 0.523599);
  vec2 b = length(q) * vec2(cos(a),sin(a));
  float arm = max(b.y-0.054, b.x-0.63);
  float fork = max(abs(b.x-b.y-0.31)-0.062, b.y-0.17);
  float ice = min(arm, fork);
  cloth = mix(cloth, c2, 1.0-smoothstep(-0.012,0.018,ice));
  return vec4(inked(cloth, d*1.7), fillw(d,0.28));
}`,
});
