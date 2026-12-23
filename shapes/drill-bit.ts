import { defineShape } from '../core/define.ts';

// An upright twist drill bit drawn for flat hosts as the 2D stand-in for the solid column and cone
// meshes: a cone point at the bottom, a straight shank above, and helical flutes whose stripes sweep
// across the face as p_spin turns, so the bit reads as spinning even in the flat projection.
export const drillBit = defineShape({
  name: 'drill-bit',
  about: 'An upright twist drill bit with a cone point, helical flutes and a bright cutting edge, turning about its axis.',
  params: { aspect: 0.34, spin: 0, flutes: 2, cone: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  // The bit fills q.y -0.86..0.86, cone point at the bottom, shank above.
  float t = (q.y + 0.86) / 1.72;
  float body = clamp(t, 0.0, 1.0);
  float tip = clamp(body / max(p_cone, 0.05), 0.0, 1.0);
  float rad = 0.19 * mix(pow(tip, 0.82), 1.0, step(p_cone, body));
  float sx = clamp(q.x / max(rad, 0.001), -1.0, 1.0);
  float d = max(abs(q.x) - rad, abs(q.y) - 0.86);
  // Helical flutes: a bright land and a dark groove sweeping across the face as the bit turns.
  float ph = p_spin + p_flutes * 3.2 * sx + body * 7.5;
  float land = 0.5 + 0.5 * cos(ph);
  float ridge = smoothstep(0.55, 0.95, land);
  float groove = (1.0 - smoothstep(0.05, 0.45, land));
  vec3 col = mix(c1, c0, 0.35 + 0.65 * land);
  col = mix(col, c2, 0.55 * ridge * (0.45 + 0.55 * smoothstep(-0.85, 0.3, sx)));
  col = mix(col, c1, 0.55 * groove);
  // A hot cone point and a darker turned collar at the top of the shank.
  col = mix(col, c2, 0.55 * (1.0 - smoothstep(0.0, 0.16, body)));
  col = mix(col, c1, 0.6 * smoothstep(0.83, 0.86, body));
  return vec4(inked(col, d), fill(d));
}`,
});
