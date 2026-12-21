import { defineShape } from '../core/define.ts';

// One revolution carries the windows and shaft key together. The polished edge
// catches the same overhead light regardless of the shaft angle.
export const driveSheave = defineShape({
  name: 'drive-sheave',
  about: 'Slotted pulley with a machined rim and a keyed hub.',
  params: { turn: 0, spokes: 5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv / 0.90;
  float r = length(p);
  float a = atan(p.y, p.x + 0.00001) + p_turn;
  float sector = 6.2831853 / p_spokes;
  float spoke = abs(mod(a + 0.5 * sector, sector) - 0.5 * sector);
  float slot = max(abs(r - 0.54) - 0.23, 0.067 - r * sin(spoke));
  float d = max(r - 0.98, -slot);
  float top = clamp(0.5 + 0.46 * p.y - 0.24 * p.x, 0.0, 1.0);
  vec3 face = mix(c1, c0, 0.26 + 0.74 * top);
  face = mix(face, c1, fillw(abs(r - 0.825) - 0.034, 0.05));
  face = mix(face, mix(c0, c2, top), fillw(abs(r - 0.91) - 0.046, 0.08));
  face = mix(face, c2, fillw(r - 0.30, 0.25));
  float key = r * cos(mod(a, 1.0471976) - 0.5235988);
  face = mix(face, c1, fillw(key - 0.17, 0.16));
  face = mix(face, c0, fillw(r - 0.074, 0.09));
  return vec4(inked(face, d * 1.55), fillw(d, 0.14));
}`,
});

export const driveBelt = defineShape({
  name: 'drive-belt',
  about: 'An endless belt with moving edge stitches around two equal pulleys.',
  params: { travel: 0, thickness: 0.21 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 2.7;
  float x = clamp(p.x, -1.325, 1.325);
  vec2 q = p - vec2(x, 0.0);
  float radius = length(q);
  float offset = radius - 1.0 - p_thickness * 0.36;
  float d = abs(offset) - 0.5 * p_thickness;
  float along = x + atan(q.x, abs(q.y) + 0.00001);
  float track = (p.y < 0.0 ? -along + 5.79159265 : along) - p_travel;
  float lug = abs(fract(track * (36.0 / 11.5831853)) - 0.5);
  float tread = max(lug - 0.31, abs(offset / p_thickness - 0.14) - 0.19);
  vec3 belt = mix(c0, c1, fillw(tread, 0.12));
  belt = mix(belt, c2, fillw(abs(offset / p_thickness + 0.31) - 0.057, 0.08));
  return vec4(inked(belt, d * 1.3), fillw(d / 2.7, 0.065));
}`,
});
