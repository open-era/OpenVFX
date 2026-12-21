import { defineShape } from '../core/define.ts';

export const apertureLight = defineShape({
  name: 'telescope-aperture-light',
  about: 'A raking pool of light with soft concentric fringes from the dome opening.',
  params: { slant: 0, softness: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - uv.y*p_slant, uv.y*1.06);
  float r = length(q);
  float d = r - 0.935;
  float haze = smoothstep(0.42, 0.94, r);
  float rim = smoothstep(0.78, 0.91, r);
  float sun = 1.0 - smoothstep(0.02, 0.9, length(q - vec2(0.23, 0.25)));
  vec3 floorLight = mix(c0, c2, 0.18 + 0.74*sun);
  floorLight = mix(floorLight, c1, 0.68*haze);
  float slit = abs(q.x + 0.42*q.y + 0.03);
  floorLight = mix(floorLight, c1, 0.32*smoothstep(0.57, 0.62, slit));
  float cover = EDGE > 0.2 ? 1.0 - smoothstep(-0.16-p_softness, 0.035, d) : fill(d);
  return vec4(mix(floorLight, c1, 0.3*rim), cover);
}`,
});

export const tripodCast = defineShape({
  name: 'telescope-tripod-cast',
  about: 'Three tapered shadows from fixed feet to a raised, projected fork joint.',
  params: { stance: 0.43, lightX: 0, softness: 0.04 },
  glsl: `float legCast(vec2 q, vec2 foot) {
  float t = clamp(dot(q, foot)/dot(foot, foot), 0.0, 1.0);
  return length(q - foot*t) - mix(0.047, 0.021, t);
}
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(p_lightX, 0.58);
  vec2 a = vec2(-p_stance, 0.012);
  vec2 b = vec2(p_stance, 0.048);
  vec2 c = vec2(0.14*p_stance, -0.17);
  vec2 hub = vec2(p_lightX, 0.58);
  float d = min(legCast(uv, a-hub), min(legCast(uv, b-hub), legCast(uv, c-hub)));
  d = min(d, min(length(q-a), min(length(q-b), length(q-c))) - 0.038);
  d = min(d, length(uv - vec2(0.0,-0.064)) - 0.117);
  float spread = p_softness*clamp(1.0 + uv.y*1.2, 0.18, 1.0);
  float edge = smoothstep(-spread, spread, d);
  vec3 shade = mix(c0*0.23, mix(c1,c2,0.34)*0.52, edge);
  float cover = EDGE > 0.2 ? 1.0-edge : fillw(d, 0.09);
  return vec4(inked(shade, d), cover);
}`,
});

export const telescopeCast = defineShape({
  name: 'telescope-tube-cast',
  about: 'Projected refractor with a stepped drawtube, eyecup, finder and flared lens hood.',
  params: { axisX: 1, axisY: 0, reach: 0.68, bore: 0.105, softness: 0.04 },
  glsl: `float tubeSection(vec2 q, float lo, float hi, float radius) {
  vec2 d = vec2(max(lo-q.x, q.x-hi), abs(q.y)-radius);
  return length(max(d, vec2(0.0))) + min(0.0, max(d.x,d.y)) - 0.006;
}
vec4 shape(vec2 uv) {
  vec2 axis = vec2(p_axisX, p_axisY);
  float len = length(axis);
  vec2 along = axis/len;
  vec2 q = vec2(dot(uv,along), dot(uv,vec2(-along.y,along.x)));
  float l = p_reach*len;
  float r = p_bore;
  float d = tubeSection(q, -0.52*l, 0.84*l, r);
  d = min(d, tubeSection(q, 0.73*l, 0.98*l, 1.27*r));
  d = min(d, tubeSection(q, 0.94*l, l, 1.46*r));
  d = min(d, tubeSection(q, -0.6*l, -0.48*l, 1.11*r));
  d = min(d, tubeSection(q, -0.8*l, -0.55*l, 0.42*r));
  d = min(d, tubeSection(q, -0.88*l, -0.79*l, 0.68*r));
  d = min(d, tubeSection(q, -0.09*l, 0.09*l, 1.23*r));
  float clearance = max(0.0, 0.104-r);
  vec2 finder = q - vec2(0.0, 1.95*r + clearance);
  d = min(d, tubeSection(finder, -0.49*l, -0.01*l, 0.29*r));
  d = min(d, tubeSection(finder, -0.08*l, -0.01*l, 0.4*r));
  d = min(d, tubeSection(q-vec2(0.0, 1.41*r+0.5*clearance), -0.34*l, -0.27*l, 0.52*r+0.5*clearance));
  float spread = p_softness*(1.0 + 0.39*clamp(q.x/l, -1.0, 1.0));
  float edge = smoothstep(-spread, spread, d);
  vec3 shade = mix(c0*0.17, mix(c1,c2,0.3)*0.56, edge);
  float cover = EDGE > 0.2 ? 1.0-edge : fillw(d, 0.13);
  return vec4(inked(shade, d), cover);
}`,
});
