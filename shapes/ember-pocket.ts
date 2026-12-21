import { defineShape } from '../core/define.ts';

/** Three broken flakes in one pocket, with a glowing seam across the largest flake. */
export const emberPocket = defineShape({
  name: 'ember-pocket',
  about: 'A cluster of angular cinders with a chipped edge and a hot split through the crust.',
  params: { heat: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.14, 0.04);
  float d = max(abs(q.y + 0.22*q.x) - 0.34, abs(q.x - 0.18*q.y) - 0.47);
  d = max(d, abs(q.x*0.68 - q.y*0.74) - 0.39);
  d = max(d, abs(q.x*0.78 + q.y*0.63) - 0.44);
  vec2 a = uv - vec2(0.51, 0.3);
  float chip = max(abs(a.x + 0.38*a.y) - 0.145, abs(a.y - 0.34*a.x) - 0.245);
  vec2 b = uv - vec2(0.31, -0.53);
  float grit = max(abs(b.x) + 0.5*abs(b.y) - 0.22, abs(b.y - 0.4*b.x) - 0.11);
  float edge = min(d, min(chip, grit));
  float crack = abs(q.x - 0.45*q.y + 0.075*sin(q.y*14.0 + PLAY*6.28));
  float seam = 1.0-smoothstep(0.045, 0.10 + 0.19*p_heat, crack);
  float heat = clamp(-edge*2.5 + p_heat*0.36 + (chip < d ? 0.32 : 0.0), 0.0, 1.0);
  vec3 coal = mix(c0, c1, heat);
  coal = mix(coal, c2, max(seam * (0.52 + 0.48*p_heat), smoothstep(0.78, 1.0, heat)*p_heat));
  return vec4(inked(coal, edge), fillw(edge, 0.26));
}`,
});
