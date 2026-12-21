import { defineShape } from '../core/define.ts';

export const lidWall = defineShape({
  name: 'lid-wall',
  about: 'Broken end of a short masonry wall with staggered mortar joints.',
  params: { rows: 7, offset: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 masonry = uv * 1.2;
  vec2 p = vec2((masonry.x + 1.0) * 0.5, masonry.y * p_rows * 0.5);
  float row = floor(p.y + 0.5);
  float seam = abs(fract(p.y + 0.5) - 0.5);
  float depth = 0.93 - 0.24 * masonry.y * masonry.y - 0.11 * sin(8.0 * row + p_offset);
  float joint = abs(p.x - 0.36 - 0.32 * mod(row, 2.0));
  float face = max(max(0.045 - p.x, p.x - depth), abs(masonry.y) - 0.985);
  float bevel = max(seam - 0.435, 0.028 - joint);
  vec3 brick = mix(c0, c1, 0.18 + 0.73 * p.x + 0.085 * cos(row * 7.5));
  brick = mix(brick, c2, 0.65 * fillw(p.x - 0.148, 0.09));
  vec3 col = mix(c1 * 0.58, brick, fillw(bevel, 0.12));
  return vec4(inked(col, face), fillw(face, 0.2));
}`,
});

/** Side view of a pressed metal lid. The rolled lip reaches x = ±0.9 at y = 0. */
export const kettleLid = defineShape({
  name: 'kettle-lid',
  about: 'A domed cover with a rolled lip, turned underside and open bridge grip.',
  params: { dome: 0.4, lip: 0.1, gleam: -0.32 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float h = p_dome;
  float arch = h * (1.0 - 1.55 * ax * ax);
  float crown = max((uv.y - arch) * 0.79, -uv.y);
  float foot = max(ax - 0.75, abs(uv.y + p_lip) - 0.068);
  vec2 band = vec2(max(0.0, ax - 0.9 + p_lip), uv.y - 0.045 * (ax * ax - 0.8));
  float rolled = length(band) - p_lip;
  vec2 q = vec2(ax, uv.y - h);
  vec2 b = abs(vec2(q.x, q.y - 0.05)) - vec2(0.19, 0.115);
  float grip = max(abs(length(max(b, vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.074) - 0.055, -q.y - 0.06);
  float rivet = length(vec2(ax - 0.258, q.y + 0.028)) - 0.083;
  float handle = min(rivet, grip);
  float body = min(crown, foot);
  float d = min(min(body, rolled), handle);
  float sweep = uv.x - p_gleam + 0.4 * (uv.y - arch);
  vec3 metal = mix(c0, c1, 0.68 * smoothstep(0.06, 0.58, uv.x));
  metal = mix(metal, c2, 0.85 * fillw(abs(sweep) - 0.106, 0.16));
  metal = mix(metal, c2, 0.76 * fillw(abs(sweep + 0.19) - 0.026, 0.08));
  metal = mix(metal, c1, 0.78 * fillw(uv.y - 0.13 + 0.09 * ax * ax, 0.12));
  metal = mix(metal, c1, fillw(foot, 0.12));
  vec3 edge = mix(c1, c2, smoothstep(-0.6, 0.44, band.y / p_lip));
  edge = mix(edge, c0, 0.66 * smoothstep(0.22, 0.8, uv.x));
  metal = mix(metal, edge, fillw(rolled, 0.16));
  vec3 knob = mix(c1, c2, 0.82 * smoothstep(0.21, 0.28, q.y));
  metal = mix(metal, knob, fillw(handle, 0.12));
  return vec4(inked(metal, d * 1.45), fillw(d, 0.32));
}`,
});
