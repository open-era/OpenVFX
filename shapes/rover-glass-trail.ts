import { defineShape } from '../core/define.ts';

export const surveyRover = defineShape({
  name: 'survey-rover',
  about: 'A rocker bogie, three treaded wheels and a raised stereo camera in profile.',
  params: { roll: 0, mast: 0.4, phase: 0, far: 0 },
  glsl: `
float roverBox(vec2 q, vec2 b) {
  vec2 d = abs(q) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float roverRod(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q-a, v) / dot(v,v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.65);
  float deck = max(roverBox(q - vec2(-0.03, 0.65), vec2(0.77, 0.18)), abs(q.x+0.03) - 0.72 - (q.y-0.65)*0.6);
  float pack = roverBox(q - vec2(-0.29, 0.89), vec2(0.31, 0.075)) - 0.02;
  vec2 eye = vec2(0.38, 0.91 + p_mast);
  float top = step(0.5, 1.0 - p_far);
  float stem = mix(10.0, roverRod(q, vec2(0.24, 0.77), eye) - 0.054, top);
  float camera = mix(10.0, roverBox(q-eye, vec2(0.225, 0.115)) - 0.036, top);
  float aerial = mix(10.0, min(roverRod(q, vec2(-0.6, 0.8), vec2(-0.78, 1.21)) - 0.025, length(q-vec2(-0.78, 1.21))-0.058), top);
  float axle = roverRod(vec2(abs(q.x),q.y), vec2(0.59,0.24), vec2(0.29,0.52)) - 0.068;
  axle = min(axle, roverRod(q, vec2(0.0,0.23), vec2(0.29,0.52))-0.061);
  float body = min(min(min(deck,pack), min(stem,camera)), min(aerial,axle));
  vec3 paint = mix(c1, c0, fillw(deck, 0.25));
  paint = mix(paint, c2, fillw(min(pack, camera), 0.23));
  paint = mix(paint, c1, fillw(roverBox(q-eye-vec2(0.076,0.0),vec2(0.151,0.081)), 0.18));
  paint = mix(paint, c0, fillw(length(q-eye-vec2(0.15,0.0))-0.056,0.08));
  paint = mix(paint, c2, fillw(roverBox(q-vec2(0.56,0.705),vec2(0.103,0.058)),0.16));
  float vent = roverBox(q-vec2(-0.32,0.65),vec2(0.25,0.09));
  paint = mix(paint, c1, fillw(max(vent, abs(fract((q.x-0.25*q.y)*8.0)-0.5)-0.25), 0.12));
  vec2 w = q - vec2(clamp(floor(q.x/0.605+0.5),-1.0,1.0)*0.605, 0.248);
  float r = length(w);
  float angle = atan(w.y,w.x+0.00001) + p_roll + p_phase;
  float tyre = r - 0.242 - 0.017 * smoothstep(-0.3,0.3,cos(angle*10.0));
  vec3 hub = mix(c1, c0, fillw(r-0.147,0.18));
  hub = mix(hub, c1, fillw(max(r-0.116, abs(sin(3.0*angle))*r-0.021),0.1));
  hub = mix(hub, c2, fillw(r-0.055,0.08));
  paint = mix(paint, hub, fillw(tyre,0.25));
  float d = min(body,tyre);
  return vec4(inked(paint,d),fillw(d,0.28));
}`,
});

export const fusedTrack = defineShape({
  name: 'fused-track',
  about: 'A cut glass road with a bevel, diagonal internal reflections and an irregular broken edge.',
  params: { span: 4, offset: 0, count: 6, phase: 0, sweep: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Leave sampling room past both beveled ends without stretching the reflections.
  float along = uv.x * 1.16;
  float x = p_offset + (along+1.0)*0.5*p_span;
  float y = uv.y;
  float cell = x*p_count + 0.35*y + p_phase;
  float cut = abs(fract(cell)-0.5)*2.0;
  float edge = -0.72 + 0.19*cut + 0.06*sin(5.7*cell);
  float ends = max(-along - 0.95 + 0.046*y, along - 0.982 - 0.019*y);
  float d = max(max(y-0.75, edge-y), ends);
  float facet = smoothstep(-0.04,0.04, y + 0.55 - cut*1.07);
  vec3 glass = mix(c1,c0,0.14+0.58*facet+0.16*(y+0.6));
  glass = mix(glass, c1, fillw(y-edge-0.18,0.22));
  glass = mix(glass, c2, fillw(abs(y-0.61)-0.104,0.14));
  float mirror = fract(x*3.25 - y*0.135 + p_phase - p_sweep);
  float gleam = min(abs(mirror-0.27)-0.059, abs(mirror-0.394)-0.018);
  glass = mix(glass,c2,0.86*fillw(max(gleam,abs(y-0.18)-0.39),0.13));
  return vec4(inked(glass,d),fillw(d,0.12));
}`,
});

export const glassStar = defineShape({
  name: 'glass-track-star',
  about: 'A sharp four-point reflection with a short crossbar.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv)*vec2(1.22,1.0);
  float d = max(q.x, q.y) + 3.0*min(q.x,q.y) - 0.93;
  return vec4(mix(c0,c1,fillw(d+0.24,0.4)),fillw(d,0.42));
}`,
});
