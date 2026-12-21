import { defineShape } from '../core/define.ts';

/** The enamel case and its rolled lip. Distances here are in sign units. */
export const motelCase = defineShape({
  name: 'motel-blackout-case',
  about: 'A pillowed enamel sign with an inset pinstripe and a bevel along the lower rim.',
  params: { span: 2.6, corner: 0.32, trim: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_span + 0.1, 1.1);
  vec2 b = abs(q) - vec2(p_span, 1.0) + p_corner;
  float d = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - p_corner;
  float band = stroke(d + 0.105, p_trim + 0.046);
  vec3 enamel = c0 * (0.78 + 0.13*q.y - 0.15*abs(q.x)/p_span);
  vec3 lip = mix(c0, c2, 0.5 + 0.45*q.y) * (0.65 + 0.25*q.y);
  vec3 face = mix(lip, enamel, fillw(d + 0.065, 0.08));
  return vec4(inked(mix(face, c1, band), d*2.0), fillw(d, 0.12));
}`,
});

/** A single piece of glass, reused for both the cold tube and its discharge. */
export const motelTube = defineShape({
  name: 'motel-blackout-tube',
  about: 'Five bent tube designs, with a cold glass sleeve, coloured bloom and hot centre line.',
  params: { letter: 0, radius: 0.075, power: 1, spread: 0.16, glass: 0 },
  glsl: `float wire(vec2 q, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(q-a-v*clamp(dot(q-a,v)/dot(v,v), 0.0, 1.0));
}
float tubePath(vec2 q) {
  vec2 a = abs(q);
  float upright = length(vec2(q.x+0.29, max(0.0,a.y-0.48)));
  float crossbar = length(vec2(max(0.0,a.x-0.29), a.y-0.48));
  if (p_letter < 0.5) {
    float legs = length(vec2(a.x-0.29, max(0.0,a.y-0.48)));
    return min(legs, wire(vec2(a.x,q.y), vec2(0.29,0.48), vec2(0.0,-0.05)));
  }
  if (p_letter < 1.5) {
    return abs(length(vec2(q.x,max(0.0,a.y-0.19)))-0.29);
  }
  if (p_letter < 2.5) {
    return min(length(vec2(max(0.0,a.x-0.32),q.y-0.48)), length(vec2(q.x,max(0.0,a.y-0.48))));
  }
  if (p_letter < 3.5) {
    return min(min(upright,crossbar),wire(q,vec2(-0.29,0.0),vec2(0.18,0.0)));
  }
  return min(upright,length(vec2(max(0.0,a.x-0.29),q.y+0.48)));
}
vec4 shape(vec2 uv) {
  float d = tubePath(uv*vec2(0.65,0.83));
  float r = max(p_radius, 0.42*PIXEL);
  if (p_glass > 0.5) {
    vec3 glass = mix(c0,c1,0.32) * (0.21 + 0.18*stroke(d-r*0.8,0.023));
    return vec4(glass, fillw(d-r-0.048,0.09));
  }
  float live = clamp(p_power,0.0,1.0);
  float tube = fillw(d-r*(0.55+0.45*live),0.075);
  float core = fillw(d-0.46*r,0.045);
  float bloom = halo(max(0.0,d-r),p_spread)*0.48*EDGE;
  vec3 neon = mix(c0,c1,0.62*core)*(1.0+0.38*core);
  float energy = EDGE < 0.2 ? step(0.45,live) : live;
  return vec4(mix(c2,neon,tube), max(tube,bloom)*energy);
}`,
});

export const motelBulbs = defineShape({
  name: 'motel-blackout-bulbs',
  about: 'Two strips of inset bulbs wired to the same relay as one letter.',
  params: { count: 3, radius: 0.055, power: 1, pitch: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float stepX = p_pitch / p_count;
  vec2 q = vec2((fract(0.5*(uv.x+1.0)*p_count)-0.5)*stepX, abs(uv.y)*0.9-0.73);
  float d = length(q);
  float r = max(p_radius, 0.42*PIXEL);
  vec3 bulb = mix(c0, c1, fillw(d-r*0.55,0.04));
  float a = max(fillw(d-r,0.05),EDGE*0.42*halo(d,r*2.2));
  return vec4(bulb, a*(EDGE < 0.2 ? step(0.45,p_power) : p_power));
}`,
});
