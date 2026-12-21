import { defineShape } from '../core/define.ts';

/** End-on view of two bevelled levers turning around a common coil. */
export const clothespin = defineShape({
  name: 'clothespin',
  about: 'A spring peg with split handles, a circular line grip and a hollow wire hinge.',
  params: { open: 0, coil: 0.17, press: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = vec2(abs(uv.x) * 0.56, uv.y);
  float cs = cos(p_open), sn = sin(p_open);
  vec2 q = vec2(cs * pt.x + sn * pt.y, cs * pt.y - sn * pt.x);
  // The inner edge splays at the handles but closes flush below the pivot.
  float inner = 0.009 + 0.204 * max(0.0, q.y + 0.12);
  float outer = 0.252 + 0.126 * max(0.0, q.y) + 0.067 * min(0.0, q.y);
  float side = max(inner - q.x, q.x - outer);
  float endCap = max(q.y - 0.92, -0.89 - q.y);
  float d = max(max(side, endCap), (side + endCap + 0.048) * 0.707);
  float notch = length(q - vec2(0.0, -0.57)) - 0.095;
  d = max(d, -notch);
  d = max(d, 0.042 - length(q - vec2(0.0, -0.31)));
  float rim = smoothstep(0.0, 0.037, outer - q.x);
  float stripe = 1.0 - smoothstep(0.012, 0.025, abs(q.x - inner - 0.039));
  vec3 wood = mix(c0, c2, step(0.0, uv.x));
  wood = mix(c1, wood, 0.48 + 0.52 * rim);
  wood = mix(wood, c2, stripe * 0.38 + p_press * 0.42);
  float grooves = min(abs(q.y - 0.69), min(abs(q.y - 0.76), abs(q.y - 0.83)));
  wood = mix(wood, c1, 0.74 * fillw(grooves - 0.013, 0.035));
  float r = length(pt);
  float wire = abs(r - p_coil * 0.69) - p_coil * 0.31;
  float arm = max(abs(q.x - outer + 0.035) - 0.025, abs(q.y + 0.091) - 0.133);
  float staple = max(abs(q.x - 0.151) - 0.075, abs(q.y + 0.208) - 0.023);
  float metal = min(wire, min(arm, staple));
  vec3 spring = mix(c1, c2, smoothstep(0.46, 0.73, pt.y / p_coil));
  vec3 body = mix(inked(wood, 1.9 * d), inked(spring, 2.9 * metal), fillw(metal, 0.085));
  return vec4(body, fillw(max(min(d, metal), 0.38 * p_coil - r), 0.19));
}`,
});
