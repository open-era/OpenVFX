import { defineShape } from '../core/define.ts';

// Project a slit of light from the lamp to the back edge of the floor ellipse.
export const paperSpotBeam = defineShape({
  name: 'paper-spot-beam',
  about: 'A slanted theatre beam split into a penumbra and a streaked inner fan.',
  params: { radius: 0.58, slant: 0.45, power: 1, inner: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((0.79 - uv.y) / 1.53, 0.0, 1.0);
  float x = uv.x - (t - 0.69) * p_slant;
  float r = mix(0.095, p_radius, t) * mix(0.76, 1.0, p_power);
  float s = x / r;
  float edge = mix(1.0, 0.70, p_inner);
  float endcap = -0.74 - uv.y - 0.14 * p_radius * sqrt(max(0.0, 1.0 - s*s));
  float d = max(max(uv.y - 0.79, endcap), abs(x) - r * edge);
  float ribs = smoothstep(0.01, 0.05, abs(s + 0.34)) * smoothstep(0.04, 0.11, abs(s - 0.42));
  float lobe = 1.0 - smoothstep(0.08, 0.68, abs(s + 0.09));
  vec3 paint = mix(c0, c1, (0.15 + 0.38*lobe + 0.22*(1.0-ribs)) * (1.0-t));
  float a = fillw(d, 0.25);
  if (EDGE > 0.2) {
    a *= (1.0-smoothstep(edge-0.29,edge,abs(s))) * (0.63-0.38*t) * (0.68+0.32*ribs) * p_power;
  } else {
    paint *= 0.47 + 0.42*p_power - 0.19*t;
    if (p_inner > 0.5 && ribs < 0.5) paint = mix(paint,c1,0.34*p_power);
  }
  return vec4(paint,a);
}`,
});

export const paperSpotLens = defineShape({
  name: 'paper-spot-lens',
  about: 'Foreshortened illuminated disc with a narrow bright lip.',
  params: { power: 1, slant: 0.45, radius: 0.58, lamp: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 centre = mix(vec2(0.31*p_slant,-0.74),vec2(-0.69*p_slant,0.79),p_lamp);
  vec2 radii = mix(p_radius*vec2(1.0,0.17),vec2(0.108,0.039),p_lamp) * mix(0.76,1.0,p_power);
  vec2 q = (uv-centre)/radii;
  float r = length(q);
  float d = r - 1.0;
  float edge = stroke(r-0.91,0.081);
  vec3 paint = mix(c0,c1,0.70*(1.0-smoothstep(0.1,0.93,r)));
  paint = mix(paint,c2,edge*(0.5-0.42*q.y));
  float a = fillw(d,0.4);
  if (EDGE > 0.2) a *= (0.97-0.56*r+0.28*edge)*p_power;
  else paint *= 0.33+0.67*p_power;
  return vec4(inked(paint,d),a);
}`,
});
