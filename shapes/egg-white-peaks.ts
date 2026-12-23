// Shapes for ambient.egg-white-peaks: the swirled foam pool lying on the ground, the rounded mound of whipped
// whites, and the stiff pointed peaks that stand in for the 3D cones on hosts without meshes.
import { defineShape } from '../core/define.ts';

/** A swirled pool of whipped whites lying on the floor, with spiral ridges and a bright wet lip. */
export const whiteSwirl = defineShape({
  name: 'egg-white-swirl',
  about: 'An uneven pool of whipped egg white with spiral whisk ridges and a bright wet lip.',
  params: { phase: 0, turn: 0, ridges: 2.3 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float rim = 0.86 + 0.05 * sin(a * 3.0 + p_phase * 6.2832) + 0.035 * sin(a * 5.0 - p_turn * 6.2832);
  float d = r - rim;
  // Whipped ridges wind inward across the pool.
  float swirl = a * 2.0 - r * p_ridges * 6.2832 + p_turn * 6.2832;
  float ridge = 0.5 + 0.5 * sin(swirl);
  float crest = smoothstep(0.55, 1.0, ridge) * smoothstep(0.08, 0.24, r) * smoothstep(0.02, 0.15, rim - r);
  float trough = (1.0 - smoothstep(0.0, 0.50, ridge));
  vec3 col = mix(c0, c1, 0.25 + 0.55 * smoothstep(0.08, 0.92, r / rim));
  col = mix(col, c1, 0.42 * trough);
  col = mix(col, c2, 0.86 * crest);
  col = mix(col, c0, 0.55 * smoothstep(0.84, 0.98, r / rim));
  col = mix(col, c0, 0.38 * (1.0 - smoothstep(0.05, 0.30, r)));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A rounded mound of whipped whites with spiral ridges, the flat stand-in for the 3D dome. */
export const whiteMound = defineShape({
  name: 'egg-white-mound',
  about: 'A rounded dome of whipped egg white with spiral ridges and a glossy patch on the lit shoulder.',
  params: { turn: 0, shine: 0.65 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float top = 0.94;
  float halfW = 0.94 * pow(clamp(1.0 - max(uv.y, 0.0) / top, 0.0, 1.0), 0.52);
  float d = max(abs(uv.x) - halfW, max(uv.y - top, -uv.y - 0.80));
  vec2 c = vec2(uv.x, uv.y + 0.30);
  float rr = length(c);
  float a = atan(c.y, c.x);
  float swirl = a * 2.0 - rr * 5.2 + p_turn * 6.2832;
  float ridge = 0.5 + 0.5 * sin(swirl);
  float crest = smoothstep(0.50, 1.0, ridge) * smoothstep(0.30, 1.00, rr) * smoothstep(0.05, 0.24, -d);
  float trough = (1.0 - smoothstep(0.0, 0.50, ridge));
  float lit = clamp(0.52 - 0.42 * uv.x - 0.10 * uv.y, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.86, lit));
  col = mix(col, c1, 0.40 * trough);
  col = mix(col, c2, (0.45 + 0.45 * p_shine) * crest);
  float shine = 1.0 - smoothstep(0.0, 0.34, length(vec2(uv.x + 0.34, (uv.y - 0.34) * 1.35)));
  col = mix(col, c2, 0.55 * p_shine * shine);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A stiff pointed peak pulled up by a whisk, with fluted ridges and a wet gloss down the lit flank. */
export const whitePeak = defineShape({
  name: 'egg-white-peak',
  about: 'A tall stiff meringue peak with a bulbous foot, a pointed tip that leans and curls, fluted ridges and a gloss streak.',
  params: { lean: 0, curl: 0.15, width: 0.46, ridges: 2.6, twist: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float x0 = p_lean * (0.34 * t * t + 0.20 * t * t * t) + p_curl * 0.28 * t * t * t * t;
  float prof = pow(1.0 - t * 0.992, 0.66) * (0.50 + 0.50 * sin(3.14159 * pow(t, 0.55)));
  float w = max(0.03, p_width * prof);
  float s = (uv.x - x0) / w + p_twist * (t - 0.35);
  float d = max(abs(uv.x - x0) - w, uv.y - 0.985);
  float flute = 0.5 + 0.5 * cos(s * p_ridges * 3.14159);
  float shade = clamp(0.5 - 0.5 * s, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.04, 0.92, shade));
  col = mix(col, c2, 0.66 * smoothstep(0.58, 1.0, flute) * (0.35 + 0.65 * t));
  col = mix(col, c1, 0.30 * (1.0 - smoothstep(0.0, 0.42, flute)));
  float streak = exp(-pow(abs((s + 0.42) / 0.30), 2.0)) * smoothstep(0.06, 0.28, t) * (1.0 - smoothstep(0.55, 0.90, t));
  col = mix(col, c2, 0.85 * streak);
  col *= 1.0 - 0.20 * smoothstep(0.94, 1.0, t);
  col *= 1.0 - 0.12 * (1.0 - smoothstep(0.0, 0.10, t));
  return vec4(inked(col, d), fill(d));
}`,
});
