import { defineShape } from '../core/define.ts';

// A rolled lip, deep inner wall and tapered, spun metal sides. The side stripes
// track the local radius so they turn the corner with the reflections at the foot.
export const rinseTumbler = defineShape({
  name: 'rinse-tumbler',
  about: 'Open steel tumbler with a brushed foot and a travelling reflection.',
  params: { gleam: 0, polish: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((uv.y + 0.74) / 1.36, 0.0, 1.0);
  float radius = mix(0.63, 0.81, h);
  float x = uv.x / radius;
  float arc = sqrt(max(0.0, 1.0 - x*x));
  float foot = uv.y + 0.74 + 0.13*arc;
  float wall = max(abs(uv.x) - radius, max(-foot, uv.y - 0.62));
  float lip = length(vec2(uv.x, (uv.y - 0.62)*3.6)) - 0.86;
  float d = min(wall, lip * 0.52);
  float a = x + 0.045*uv.y + p_gleam;
  float wide = 1.0 - smoothstep(0.04, 0.48, abs(a + 0.42));
  float narrow = 1.0 - smoothstep(0.03, 0.2, abs(a - 0.66));
  float rim = 1.0 - smoothstep(0.0, 0.045, abs(foot - 0.075));
  float brush = 0.03*sin(155.0*foot);
  float shine = clamp(0.19 + wide*0.69 + narrow*0.62 + 0.09*x + brush + rim*0.32, 0.0, 1.0);
  vec3 reflected = max(c0, c2);
  float value = (reflected.r + reflected.g + reflected.b) / 3.0;
  vec3 highlight = mix(c0, reflected / max(0.18, value), p_polish);
  vec3 steel = mix(c1 * (0.96 - 0.68*p_polish), highlight, shine);
  steel = mix(steel, c2, 0.24 + 0.15*h);
  steel = mix(steel, c0, 0.85*(1.0-smoothstep(0.025, 0.06, abs(a + 0.54))));
  vec3 cavity = mix(c1*0.15, c2*0.65, clamp(0.5 + 1.65*(uv.y-0.62) + 0.24*x, 0.0, 1.0));
  vec3 metal = mix(steel, mix(c0, cavity, 1.0-smoothstep(-0.15, -0.08, lip)), 1.0-smoothstep(-0.025, 0.0, lip));
  metal = mix(metal, vec3((metal.r + metal.g + metal.b) / 3.0), p_polish*0.87);
  return vec4(inked(metal, d), fillw(d, 0.18));
}`,
});
