// A mirrored pair of slanted glowing eyes. c0 is the hot iris, c1 the coloured rim and halo, c2 the slit pupil.
// `open` squints them shut, `slant` tilts the outer corners, `pulse` breathes their brightness and `glow` scales the
// halo that the soft themes draw around them.
import { defineShape } from '../core/define.ts';

export const litEyes = defineShape({
  name: 'lit-eyes',
  about: 'A pair of slanted glowing eyes with a hot iris, a slit pupil and a soft halo; open 0 shuts them.',
  params: { open: 1, slant: 0.3, slit: 1, pulse: 1, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x) - 0.44, uv.y);
  float c = cos(p_slant);
  float s = sin(p_slant);
  vec2 e = vec2(c * q.x + s * q.y, c * q.y - s * q.x);
  float w = 0.26;
  float x = clamp(e.x / w, -1.0, 1.0);
  float h = max(0.025, 0.2 * p_open);
  float lid = h * (1.0 - x * x);
  float d = max(abs(e.y) - lid, abs(e.x) - w) * 0.9;
  float r = length(vec2(e.x / w, e.y / max(lid, 0.03)));
  float hot = clamp(1.0 - 0.55 * r, 0.0, 1.0) * (0.6 + 0.4 * p_pulse);
  vec3 body = mix(c1, c0, hot * hot);
  float slitD = max(abs(e.x) - 0.055 * p_slit * (0.35 + 0.65 * p_open), abs(e.y) - lid * 0.7);
  float pupil = fillw(slitD, 0.08);
  body = mix(body, c2, 0.85 * pupil);
  float glow = EDGE * p_glow * (0.4 + 0.55 * p_pulse) * halo(max(d, 0.0), 0.28);
  return vec4(inked(body, d), max(fill(d), glow));
}`,
});
