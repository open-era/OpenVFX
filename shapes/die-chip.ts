import { defineShape } from '../core/define.ts';

// Orthographic projections of the three visible faces, joined at the upper front corner.
export const nickedDie = defineShape({
  name: 'nicked-die',
  about: 'Three bevelled faces of a die with a bite taken from the lower right edge.',
  params: { bite: 0, pip: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.21, 0.25);
  float side = step(0.0, q.x);
  float a = abs(q.x) / mix(1.01, 0.59, side);
  float b = (a * mix(0.25, 0.42, side) - q.y) / 1.08;
  vec2 top = vec2(0.59*q.y - 0.42*q.x, 1.01*q.y + 0.25*q.x) / 0.5717;
  vec2 f = b < 0.0 ? top : vec2(a,b);
  vec2 e = abs(f - 0.5) - 0.43;
  float d = length(max(e, 0.0)) + min(max(e.x,e.y),0.0) - 0.07;
  vec2 tip = uv - vec2(0.80, -0.41);
  float cut = p_bite - max(-tip.x * 1.22 + tip.y * 0.36, tip.y - tip.x * 0.32);
  d = max(d, cut);
  vec2 h = f - 0.5;
  float pip = length(h);
  if (b >= 0.0) {
    vec2 pair = side > 0.5 ? h : abs(h);
    pip = min(pip, length(pair - 0.272));
    if (side > 0.5) pip = min(pip, length(pair + 0.272));
  }
  vec3 paint = b < 0.0 ? c0 : mix(mix(c0,c1,0.27), mix(c1,c2,0.46), side);
  paint = mix(paint, c0, 0.54 * stroke(d + 0.042, 0.035));
  paint = mix(paint, c2 * 0.32, fillw(pip - p_pip, 0.12));
  if (p_bite > 0.0 && cut > -0.047) paint = mix(c0,c2,0.42);
  return vec4(inked(paint,d), fillw(d,0.32));
}`,
});

export const dieFlake = defineShape({
  name: 'die-flake',
  about: 'A broken wedge with one polished edge and a shaded fracture face.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = max(max(-uv.y-0.54, uv.x+0.28*uv.y-0.64), max(uv.y-0.49*uv.x-0.43, -uv.x-0.7*uv.y-0.68));
  vec3 face = mix(c0, c1, smoothstep(0.22,0.25,uv.x-uv.y*0.3));
  return vec4(inked(mix(face,c2,stroke(d+0.08,0.09)),d),fill(d));
}`,
});
