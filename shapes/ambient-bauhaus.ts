// One flat block of a modernist composition: a circle, a triangle or a square in a single colour.
import { defineShape } from '../core/define.ts';

export const bauhausBlock = defineShape({
  name: 'bauhaus-block',
  about:
    'A flat geometric block in one colour (c0, no gradient, no highlight): sides 0 is a circle, 3 an equilateral triangle ' +
    'pointing up (centred on its middle), 4 a square. radius is the block as a fraction of the quad half-size. round ' +
    'softens the corners of the triangle and the square, 0 sharp and 1 as round as it can be.',
  params: { sides: 0, radius: 0.8, round: 0, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv / p_radius;
  float sides = floor(p_sides + 0.5);
  float rr = clamp(p_round, 0.0, 1.0) * 0.3;
  float d;
  if (sides < 2.5) {
    d = length(p) - 1.0;
  } else if (sides < 3.5) {
    // Three half-planes round a middle point; the circumradius is 0.95 and the inradius half of it.
    vec3 dd = vec3(dot(p, vec2(0.8660254, 0.5)), dot(p, vec2(-0.8660254, 0.5)), -p.y) - (0.475 - rr * 0.5);
    d = min(max(max(dd.x, dd.y), dd.z), 0.0) + length(max(dd, vec3(0.0))) - rr * 0.5;
  } else {
    vec2 b = abs(p) - vec2(0.82 - rr);
    d = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - rr;
  }
  float du = d * p_radius;
  return vec4(inked(c0 * p_shade, du), fill(du));
}`,
});
