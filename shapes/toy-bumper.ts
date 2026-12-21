import { defineShape } from '../core/define.ts';

// A spring strip on a playfield. Both sides and the inlaid stripe follow the same
// bent spine. The contact patch flattens while the two shoulders roll outward.
export const toyBumper = defineShape({
  name: 'toy-bumper',
  about: 'A bowed rubber rail with a compressible face and an inset racing stripe.',
  params: { hit: 0, dent: 0, span: 0.32, thickness: 0.23, stripe: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float q = (x - p_hit) / p_span;
  float pressure = exp(-q*q);
  float bow = max(0.0, 1.0 - x*x / 0.49);
  float spine = bow * (0.13 - p_dent * pressure);
  float pinch = max(0.0, p_dent) * pressure;
  float r = p_thickness * (1.0 + pinch * (1.25*q*q - 0.48));
  float y = uv.y - spine;
  float cap = max(abs(x) - 0.68, 0.0);
  float d = length(vec2(cap, y)) - r;
  float h = y / r;
  float slope = p_dent * pressure * q * 2.0 / p_span;
  float light = clamp(0.68 + 0.55*h - 0.22*slope - 0.48*pinch, 0.0, 1.0);
  vec3 rubber = mix(c1 * 0.54, c0, light);
  float bevel = smoothstep(-0.075, -0.012, d);
  rubber = mix(rubber, c1 * 0.48, bevel * 0.8);
  float line = abs(h + 0.08) - p_stripe;
  float cleat = abs(abs(x) - 0.46 + h*0.055) - 0.035;
  float trim = min(line*r, max(cleat, (abs(h) - 0.68)*r));
  rubber = mix(rubber, c2 * (0.66 + 0.34*light), fillw(trim, 0.13));
  float streak = max(abs(h - 0.61)*r - 0.015, abs(x+0.09) - 0.55);
  rubber = mix(rubber, c0 + 0.42*c2, fillw(streak, 0.08));
  float socket = length(vec2(abs(x) - 0.68, uv.y)) - 0.76*p_thickness * (1.0 - smoothstep(0.54, 0.8, U));
  rubber = mix(rubber, c1 * 0.37, fillw(socket, 0.2));
  return vec4(inked(rubber, d), fillw(d, 0.52));
}`,
});
