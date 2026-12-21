import { defineShape } from '../core/define.ts';

/** A standing seal. The left edge is the strike point, independent of the turning inscription. */
export const boltbreakerSeal = defineShape({
  name: 'boltbreaker-seal',
  about: 'A ring of forked runes around two interlocked squares, lit in sequence from the point of impact.',
  params: { turn: 0, runes: 12, width: 0.035, wave: -1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float w = max(p_width * (EDGE < 0.2 ? 1.55 : 1.24), PIXEL * 0.73);
  float rim = min(abs(r - 0.86) - w * 0.75, abs(r - 0.612) - w * 0.5);

  // Fold each sector into a local frame. A fork opens towards the outer rim.
  float sector = 6.2831853 / p_runes;
  float theta = mod(a - p_turn + sector * 0.5, sector) - sector * 0.5;
  vec2 q = vec2(abs(theta) * 0.74, r - 0.735);
  float tine = max(abs(q.x - q.y * 0.94) * 0.73 - w * 0.52, abs(q.y - 0.03) - 0.041);
  float stem = max(q.x - w * 0.48, abs(q.y + 0.03) - 0.044);
  float glyph = min(min(tine, stem), length(vec2(q.x - sector * 0.37, q.y)) - w * 0.74);

  vec2 axis = vec2(cos(p_turn * 0.5), sin(p_turn * 0.5));
  vec2 v = abs(vec2(dot(uv, axis), dot(uv, vec2(-axis.y, axis.x))));
  float square = max(v.x, v.y);
  float corner = (v.x + v.y) * 0.707107;
  float star = min(abs(square - 0.39), abs(corner - 0.39)) - w * 0.46;
  float eye = min(abs(v.x + v.y - 0.24) * 0.707107 - w * 0.55, r - w * 1.7);
  float filigree = min(star, eye);
  float d = min(min(rim, glyph), filigree);
  vec3 pigment = rim < glyph ? c0 : c1;
  if (filigree < min(rim, glyph)) pigment = c2;
  float wave = 1.0 - smoothstep(0.0, 0.68, abs(3.141593 - abs(a) - p_wave));
  float edge = d - wave * w * 0.55;
  float cover = max(fillw(edge, 0.32), EDGE * (0.36 + 0.4 * wave) * halo(max(edge, 0.0), 0.085));
  return vec4(inked(mix(pigment, c1, wave * 0.7), edge * 4.5), cover);
}`,
});
