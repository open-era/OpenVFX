import { defineShape } from '../core/define.ts';

export const bandedWorld = defineShape({
  name: 'ring-wake-world',
  about: 'A gas giant with bowed cloud belts, a cool night limb and a reflected ring shadow.',
  params: { depth: 0.4, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.94;
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  float lat = q.y + p_depth * z;
  float swirl = sin(q.x * 6.0 + lat * 9.0 + p_phase);
  float belt = sin(15.0 * lat + 0.25 * swirl) + 0.34 * sin(37.0 * lat + 0.65 * swirl);
  float day = smoothstep(-0.25, 0.72, dot(vec3(q,z),vec3(-0.63,0.64,0.44)));
  float clouds = 0.32 + 0.38 * smoothstep(-0.5,0.35,belt) + 0.24 * smoothstep(0.7,1.0,belt);
  float shade = smoothstep(0.035,0.095,abs(lat - 0.17));
  vec3 paint = mix(c1 * 0.38, mix(c1,c0,clouds), (0.18 + 0.82 * day) * (0.6 + 0.4 * shade));
  paint = mix(paint, c2, day * (0.16 * smoothstep(0.87,1.12,belt) + 0.77 * (1.0 - smoothstep(0.0,0.38,z))));
  float d = length(uv) - 0.94;
  return vec4(inked(paint,d),fillw(d,0.25));
}`,
});

// Work in the unprojected ring plane. A shared longitude keeps the channel,
// its curved pressure fronts and the shepherd moon locked together at any tilt.
export const shepherdBand = defineShape({
  name: 'ring-wake-band',
  about: 'Split orbital belt, with lanes pushed aside by a passing moon and curved compression waves in its wake.',
  params: { depth: 0.4, halfBand: 0.16, angle: 0, span: 2.5, waves: 6, bend: 0.2, moon: 0.06, side: 1, layer: 0, tilt: 0 },
  glsl: `vec4 shape(vec2 point) {
  vec2 axis = vec2(cos(p_tilt),sin(p_tilt));
  vec2 uv = vec2(dot(point,axis),dot(point,vec2(-axis.y,axis.x)));
  if (uv.y * p_side < 0.0 || (uv.y == 0.0 && p_side < 0.0)) return vec4(0.0);
  vec2 q = vec2(uv.x, uv.y / p_depth);
  float r = length(q);
  float orbit = 0.73;
  vec2 center = orbit * vec2(cos(p_angle),p_depth * sin(p_angle));
  if (p_layer > 1.5) {
    vec2 m = (uv - center) / p_moon;
    float d = length(m) - 1.0;
    float lit = smoothstep(-0.6,0.15, dot(m, vec2(-0.7,0.7)) + 0.26);
    vec3 paint = mix(c1, c0, lit);
    paint = mix(paint,c2,1.0 - smoothstep(0.0,0.45,length(m-vec2(-0.3,0.35))));
    return vec4(inked(paint,d * 0.23),fillw(d * p_moon,p_moon));
  }
  float lag = mod(p_angle - atan(q.y,q.x + 0.00001),6.2831853);
  float age = lag / p_span;
  float lane = (r - orbit) / p_halfBand;
  float wake = smoothstep(0.0,0.09,lag) * (1.0 - smoothstep(0.27,1.0,age));
  float phase = 6.2831853 * (age * p_waves - 0.62 * lane * lane);
  float ripple = sin(phase);
  float shifted = lane - p_bend * wake * sin(6.2831853 * age * p_waves) * (0.9 - 0.44 * smoothstep(0.3,1.0,abs(lane)));
  float edge = abs(shifted);
  float unit = p_halfBand * mix(p_depth,1.0,abs(q.x) / max(0.01,r));
  if (p_layer > 0.5) {
    float crest = max(abs(fract(phase / 6.2831853 + 0.5) - 0.5) - 0.155 * wake, (abs(lane) - 1.05 * sqrt(wake)) * 0.5);
    vec3 paint = mix(c1, c0, wake);
    paint = mix(paint,c2,smoothstep(0.78,1.0,cos(phase)) * wake);
    return vec4(paint,fillw(crest * unit,0.045) * step(0.04,wake));
  }
  float gap = 0.063 - abs(shifted + 0.52);
  float channel = 0.055 + 0.06 * wake - abs(shifted);
  float d = max(max(edge - 1.0,gap),channel) * unit;
  float ridge = 0.5 + 0.5 * cos(shifted * 23.0 + 0.5 * ripple * wake);
  float stripe = smoothstep(0.35,0.6,shifted) + 0.6 * (1.0 - smoothstep(-0.9,-0.6,shifted));
  vec3 paint = mix(c1,c0,0.18 + 0.34 * ridge + 0.34 * stripe);
  float rim = 1.0 - smoothstep(0.075,0.23,abs(shifted + 0.79));
  paint = mix(paint,c2,max(0.62 * smoothstep(0.77,0.94,edge),0.86 * rim));
  paint *= 0.68 + 0.32 * smoothstep(-0.3,0.15,-uv.y) + 0.08 * ripple * wake;
  return vec4(inked(paint,d * 6.0),fillw(d,0.065));
}`,
});
