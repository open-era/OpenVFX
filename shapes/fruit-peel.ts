import { defineShape } from '../core/define.ts';

// Unroll a circular shaving into coordinates along the cut and across the skin.
export const fruitPeel = defineShape({
  name: 'fruit-peel',
  about: 'A torn curl of fruit rind with a dimpled skin and a strip of exposed pith.',
  params: { arc: 1.6, breadth: 0.19, roll: 0, tilt: 0.8, grain: 0, hand: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_hand, uv.y / p_tilt + 0.21);
  float a = atan(q.x, q.y + 0.00001);
  float s = clamp(a / p_arc, -1.0, 1.0);
  float phase = p_roll + s * 1.87;
  float face = cos(phase);
  float spine = 0.60 + 0.065 * s + 0.036 * sin(phase * 1.7 + p_grain);
  float r = length(q) - spine;
  float rag = vnoise(vec2(s * 17.0, p_grain)) - 0.5;
  float wide = p_breadth * (0.81 + 0.19 * cos(2.5 * s + 0.54) + 0.22 * rag);
  float tip = smoothstep(0.55, 1.0, s) * (0.4 + 0.14 * sin(p_grain));
  float halfBand = max(0.58 * PIXEL, wide * (1.0 - tip) * (0.43 + 0.57 * abs(face)));
  float across = r / max(0.001, halfBand);
  float torn = 0.032 * sin(across * 6.0 + p_grain) + 0.045 * across;
  float endCut = (abs(a) - p_arc) * spine + clamp(torn, -0.09, 0.09);
  float d = max(abs(r) - halfBand, endCut) * p_tilt;
  float under = smoothstep(-0.19, 0.19, -face);
  float lip = smoothstep(0.43, 0.56, across + 0.14 * rag);
  vec2 cell = vec2(a * 10.0, r * 15.0) + p_grain;
  cell.x += 0.5 * floor(cell.y);
  float pore = 1.0 - smoothstep(0.08, 0.21, length(fract(cell) - 0.5));
  vec3 flesh = mix(c2, c0, 0.18 + 0.11 * sin(19.0 * a + p_grain));
  vec3 skin = mix(c0, c1, clamp(0.19 - 0.37 * across + 0.45 * pore + 0.12 * rag, 0.0, 1.0));
  vec3 paint = mix(skin, flesh, under);
  paint = mix(paint, mix(c2, c1, under), lip);
  paint = mix(paint, c1, 0.46 * (1.0 - smoothstep(0.0, 0.32, abs(face))));
  return vec4(inked(paint, d * 2.2), fillw(d, 0.22));
}`,
});
