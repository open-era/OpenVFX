import { defineShape } from '../core/define.ts';

// All distances in the instrument are measured in half-heights, including the bevels.
export const levelCase = defineShape({
  name: 'level-case',
  about: 'Chamfered spirit level body with rubber end boots and slotted fasteners.',
  params: { bevel: 0.17 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv * vec2(3.36, 1.12));
  float outer = max(max(q.x - 2.94, q.y - 0.91), (q.x + q.y - 3.85 + p_bevel)*0.7071);
  float well = length(max(q - vec2(1.94, 0.18), 0.0)) - 0.49;
  float d = max(outer, -well);
  vec3 metal = mix(c0, c1, 0.48 + 0.32*uv.y);
  metal *= 0.68 + 0.32*fillw(0.78-q.y, 0.12);
  metal = mix(metal, c2, 0.68*fillw(abs(uv.y*1.12-0.82)-0.026, 0.05));
  metal = mix(metal, c0*0.32, fillw(well-0.055, 0.08));
  float boot = q.x-2.53 + 0.14*max(q.y-0.48,0.0);
  metal = mix(metal, c0*(0.3 + 0.21*fillw(outer+0.08,0.08)), fillw(-boot,0.06));
  float screw = length(q - vec2(2.726,0.0));
  metal = mix(metal,c2,fillw(screw-0.106,0.1));
  metal = mix(metal,c0*0.24,fillw(max(screw-0.082,abs(q.x-2.726+uv.y)-0.025),0.045));
  return vec4(inked(metal,d),fillw(d,0.22));
}`,
});

export const levelVial = defineShape({
  name: 'level-vial',
  about: 'Tinted curved glass, a bright lower caustic and a broken reflection across the top.',
  params: { shine: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(3.0,1.0);
  float d = length(max(abs(q)-vec2(1.94,0.18),0.0))-0.483;
  float side = smoothstep(1.84,2.48,abs(q.x));
  float depth = smoothstep(-0.59,0.52,q.y);
  vec3 fluid = mix(c0,c1,0.22+0.66*depth);
  fluid *= 1.0-0.4*side-0.33*smoothstep(-0.18,-0.06,d);
  float rim = fillw(abs(d+0.085)-0.031,0.06);
  fluid = mix(fluid,c2,rim*(0.46-0.4*q.y));
  float stripe = max(abs(q.y-0.402)-0.044,abs(q.x+0.36)-p_shine);
  float dash = max(abs(q.y-0.402)-0.044,abs(q.x-1.62)-0.23);
  fluid = mix(fluid,c2,0.76*fillw(min(stripe,dash),0.07));
  return vec4(inked(fluid,d),fillw(d,0.18));
}`,
});

export const levelAir = defineShape({
  name: 'level-air',
  about: 'One air pocket with a refracted dark rim, a crescent and a moving pin highlight.',
  params: { glint: 0.32 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv*vec2(1.4,1.0);
  float d = length(vec2(max(abs(q.x)-0.42,0.0),q.y))-0.88;
  float lens = smoothstep(-0.8,-0.1,d);
  vec3 air = mix(c0,c1,0.32 + 0.41*lens + 0.25*q.y);
  air *= 1.0 - 0.4 * smoothstep(0.04,0.55,q.y);
  air = mix(air,c1*0.115,fillw(-d-0.178,0.12));
  float arc = max(abs(d+0.286)-0.09, q.y+0.35);
  float glint = length((q-vec2(-p_glint,0.34))*vec2(0.44,1.0))-0.164;
  float pin = length(q-vec2(0.64,0.26))-0.118;
  air = mix(air,c0,fillw(arc,0.09));
  air = mix(air,c2,fillw(min(glint,pin),0.1));
  return vec4(inked(air,d),fillw(d,0.22));
}`,
});

export const levelScale = defineShape({
  name: 'level-scale',
  about: 'Two etched center lines, graduation ticks and a pair of index points.',
  params: { gap: 0.67, count: 4, lock: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv*vec2(3.0,1.0));
  float w = max(0.049, PIXEL*1.45);
  float lines = max(abs(q.x-p_gap)-w, q.y-0.658);
  float pitch = (2.08-p_gap)/p_count;
  float n = clamp(floor((q.x-p_gap)/pitch+0.5),1.0,p_count);
  float ticks = max(abs(q.x-p_gap-pitch*n)-w*0.63,abs(q.y-0.49)-0.114);
  float point = max(0.57-q.y+1.1*q.x-0.085*p_lock,q.y-0.8);
  float d = min(lines,min(point,ticks));
  vec3 paint = mix(c0*0.19,c1,fillw(point,0.12));
  paint = mix(paint,c2,0.85*p_lock*fillw(max(lines,0.4-q.y),0.1));
  return vec4(paint,fillw(d,0.08));
}`,
});
