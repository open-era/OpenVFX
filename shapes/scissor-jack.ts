import { defineShape } from '../core/define.ts';

export const scissorJack = defineShape({
  name: 'scissor-jack',
  about: 'A folding diamond lift with pivot pins, threaded spindle and a slotted saddle.',
  params: { rise: 0.4, foot: 0.48 },
  glsl: `float jackBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(0.0, 0.65);
  float h = p_rise;
  float w = sqrt(0.36 - h*h);
  float y = p.y - 0.14 - h;
  vec2 q = vec2(abs(p.x), abs(y));
  vec2 axis = vec2(w, -h) / 0.6;
  vec2 a = q - vec2(0.07, h);
  float bevel = dot(a, vec2(-axis.y, axis.x));
  float arm = length(a - axis * clamp(dot(a, axis), 0.0, 0.6)) - 0.067;
  float plate = jackBox(p - vec2(0.0, 0.054), vec2(p_foot - 0.028*p.y/0.1, 0.042)) - 0.012;
  float shoe = jackBox(vec2(p.x, y - h - 0.079), vec2(0.245, 0.048)) - 0.013;
  shoe = max(shoe, -jackBox(vec2(p.x, y-h-0.14), vec2(0.046, 0.038)));
  float cradle = jackBox(q - vec2(0.0, h), vec2(0.16, 0.066)) - 0.016;
  float screw = jackBox(vec2(p.x - 0.056, y), vec2(w + 0.148, 0.026));
  float eye = abs(length(vec2(p.x - w - 0.255, y)) - 0.074) - 0.026;
  float pin = length(q - vec2(w + 0.07, 0.0));
  float d = min(min(min(arm, plate), min(shoe, cradle)), min(min(screw, eye), pin - 0.092));
  vec3 paint = mix(c1, c0, smoothstep(-0.038, -0.029, bevel));
  paint = mix(paint, c2, 0.64*smoothstep(0.026, 0.036, bevel));
  if (min(plate, min(shoe, cradle)) < 0.0) paint = mix(c1, c0, step(0.057, p.y)*step(h + 0.01, q.y));
  if (screw < 0.0) paint = mix(c1, c2, 0.4 + 0.33*sin(105.0*p.x + 40.0*y + h*55.0));
  if (eye < 0.0) paint = c0;
  if (pin < 0.093) paint = mix(c1, c2, 1.0 - smoothstep(0.034, 0.043, pin));
  return vec4(inked(paint, d*3.4), fillw(d, 0.14));
}`,
});
