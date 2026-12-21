import { defineShape } from '../core/define.ts';

/** Looking into an open skiff: a pointed stem, broad transom and two thwarts. */
export const ebbSkiff = defineShape({
  name: 'ebb-skiff',
  about: 'Plan view of a beached rowing boat with inset gunwales and cross seats.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = abs(uv.y);
  float beam = 0.84 - 0.77 * (x - 0.12) * (x - 0.12);
  float d = max(max(y - beam, x - 0.83), -0.94 - x);
  float rim = fillw(d + 0.145, 0.12);
  float seat = min(abs(x + 0.24), abs(x - 0.41)) - 0.074;
  float boards = min(abs(y - 0.32), y) - 0.021;
  vec3 inside = mix(c1, c0, 0.28 * fillw(boards, 0.05));
  inside = mix(inside, c0, fillw(min(seat, x + 0.58), 0.1));
  inside = mix(inside, c2, fillw(abs(seat + 0.013) - 0.013, 0.03));
  vec3 paint = mix(c2, inside, rim);
  return vec4(inked(paint, d * 1.6), fillw(d, 0.24));
}`,
});

/** The wet edge moves right, exposing the narrower channels left behind it. */
export const ebbSheet = defineShape({
  name: 'ebb-sheet',
  about: 'A withdrawing sheet of water with a scalloped foam lip and broken streaks of reflected light.',
  params: { edge: 0, phase: 0, chop: 1, age: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_age;
  float y = uv.y;
  float x = uv.x;
  float scallop = sin(10.0*y + p_phase + 4.0*t) + 0.46*sin(23.0*y - 7.0*t) + 0.17*sin(46.0*y + p_phase);
  float shore = p_edge - x + 0.064*p_chop*scallop;
  float lobe = 0.047*sin(12.0*x - 10.0*t + p_phase) + 0.018*sin(28.0*x - 14.0*t);
  float bank = length(vec2(1.08*x, 1.17*y + lobe)) - 0.98 + 0.021*sin(17.0*y + p_phase);
  float d = max(shore, bank);
  float crest = y + 0.014*sin(9.0*x - 9.0*t + p_phase) + 0.027*sin(6.0*x + 8.0*y - 6.0*t);
  float glint = abs(fract(crest*7.0) - 0.5) - 0.066;
  float streaks = fillw(max(glint, 0.55-sin(13.0*x + 24.0*y - 12.0*t)), 0.12);
  float shelf = fillw(shore + 0.105 + 0.036*sin(20.0*y - t*8.0), 0.15);
  vec3 depth = mix(c0, c1, 0.25 + 0.66*shelf);
  depth = mix(depth, mix(c0, c2, 0.58), 0.88*streaks);
  float lip = 0.047 + 0.021*sin(32.0*y - t*11.0);
  vec3 sea = mix(depth, c2, fillw(-shore - lip, 0.05));
  return vec4(inked(sea, d * 3.0), fillw(d, 0.11));
}`,
});
