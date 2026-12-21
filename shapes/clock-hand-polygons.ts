import { defineShape } from '../core/define.ts';

export const clockIndices = defineShape({
  name: 'clock-polygon-indices',
  about: 'A watch bezel with long quarter marks and a fine minute track.',
  params: { weight: 1, marks: 60, withdraw: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float hour = floor(a * 1.9098593 + 0.5);
  float da = a - hour * 0.52359878;
  float quarter = 1.0 - step(0.5, mod(hour + 6.0, 3.0));
  float w = p_weight * (1.0 - 0.32 * p_withdraw);
  float h = (0.116 + 0.047 * quarter) * (1.0 - 0.55 * p_withdraw);
  float baton = max(abs(r - 0.851 + h * 0.5) - h * 0.5,
                    abs(sin(da)) * r - max(PIXEL * 0.55, w * (0.029 + 0.012 * quarter)));
  float pitch = 6.2831853 / p_marks;
  float tick = max(abs(r - 0.831) - 0.019, abs(mod(a + pitch * 0.5, pitch) - pitch * 0.5) * r - w * 0.009);
  float track = max(tick, p_withdraw - 0.27);
  float rim = abs(r - 0.90) - max(PIXEL * 0.55, 0.019 * w);
  float arc = abs(mod(a + 0.78539816, 1.57079633) - 0.78539816);
  float retreat = smoothstep(0.42, 1.0, p_withdraw);
  float d = max(min(rim, min(track, baton)), arc - 0.86 + 0.98 * retreat);
  vec3 pigment = mix(c0, c1, step(baton, min(rim, track)));
  pigment = mix(pigment, c2, step(baton, min(rim, track)) * quarter);
  return vec4(pigment, fillw(d, 0.08));
}`,
});

export const polygonPointer = defineShape({
  name: 'clock-polygon-pointer',
  about: 'A tapered pointer whose flanks unfold into a cut polygon around a growing aperture.',
  params: { reach: 0.7, breadth: 0.05, radius: 0.32, sides: 6, open: 0, cut: 0, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_open;
  float halfX = mix(0.5 * p_reach, p_radius, t);
  float halfY = mix(p_breadth, p_radius, t);
  vec2 v = uv * 0.5;
  vec2 q = vec2(dot(v, vec2(cos(p_turn), sin(p_turn))), dot(v, vec2(-sin(p_turn), cos(p_turn)))) / vec2(halfX, halfY);
  float sector = 6.2831853 / p_sides;
  float ang = atan(q.y, q.x + 0.00001);
  float face = floor(ang / sector);
  float folded = ang - (face + 0.5) * sector;
  float rho = length(q) * cos(folded) / cos(0.5 * sector);
  float blade = max(abs(q.x), max(abs(q.y) - 0.24 * q.x + 0.12, abs(q.y) + 3.6 * (q.x - 1.0) + 1.0));
  float relief = mix(blade, rho, t);
  float d = max(relief - 1.0, p_cut - relief) * halfY;
  float glint = 0.5 + 0.5 * cos((face + 0.5) * sector + p_turn + 1.0);
  vec3 facet = mix(c1, c0, mix(step(0.0, q.y), glint, t));
  float band = 1.0 - max(p_cut, 0.0);
  float ridge = mix(abs(q.y), abs(relief - 1.0 + 0.3 * band) / band, t);
  vec3 pigment = mix(facet, c2, 1.0 - smoothstep(0.045, 0.145, ridge));
  return vec4(inked(pigment, d * 3.5), fillw(d * 2.0, 0.36));
}`,
});
