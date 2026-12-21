import { defineShape } from '../core/define.ts';

export const counterScale = defineShape({
  name: 'ice-counter-scale', about: 'Flared enamel plinth with a graduated spring dial and rotating hand.',
  params: { reading: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.,0.04);
  float caseD = max(abs(q.x)-0.56+0.27*q.y,abs(q.y+0.09)-0.51)-0.07;
  float lip = max(abs(uv.x)-0.84,abs(uv.y+0.71)-0.06)-0.044;
  float stem = max(abs(uv.x)-0.18,abs(uv.y-0.64)-0.24);
  float r = length(q);
  float d = min(min(caseD,lip),min(stem,r-0.65));
  vec3 paint = mix(c1,c0,0.24+0.6*smoothstep(0.35,0.8,-uv.x));
  if(lip<0.) paint = mix(c1,c0,step(-0.69,uv.y));
  if(stem<0.) paint = mix(c0,c1,step(0.,uv.x));
  if(r<0.61) paint = mix(c0,c2,0.42+0.38*q.y);
  if(r<0.535) {
    float a = atan(q.x,q.y+0.0001);
    float tick = abs(fract(1.9*a+0.5)-0.5);
    float graduation = max(tick-0.105,max(0.38-r,abs(a)-2.23));
    paint = mix(c1,c2,fillw(graduation,0.09));
    float angle = p_reading-2.09;
    vec2 v = vec2(sin(angle),cos(angle));
    float hand = length(q-v*clamp(dot(q,v),-0.08,0.31))-0.052;
    paint = mix(paint,c0,fillw(min(hand-0.035,r-0.134),0.09));
    paint = mix(paint,c2,fillw(min(hand,r-0.112),0.07));
    paint = mix(paint,c0,fillw(r-0.05,0.08));
  }
  return vec4(inked(paint,d),fill(d));
}`,
});

export const weighPan = defineShape({
  name: 'ice-weigh-pan', about: 'Shallow metal pan with a rolled edge and polished underside.', params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float dish = max(max(x-0.87,uv.y-0.24),0.88*x*x-uv.y-0.72);
  float rim = length(vec2(max(x-0.87,0.),0.28*(uv.y-0.31)))-0.075;
  float d = min(dish,rim);
  vec3 paint = mix(c1,c0,smoothstep(-0.57,0.13,uv.y));
  if(rim<0.) paint = mix(c0,c2,0.32+0.48*step(0.26,uv.y));
  return vec4(inked(paint,d*1.9),fillw(d,0.28));
}`,
});

export const frozenBlock = defineShape({
  name: 'ice-tong-block', about: 'Chipped ice with an exposed top plane, prismatic corner and trapped bubbles.',
  params: { yaw: 0.18, grain: 0.5, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y-uv.x*0.055);
  vec2 b = abs(q)-vec2(0.85,0.78);
  float d = max(max(b.x,b.y),0.707*(b.x+b.y+0.19));
  float corner = 0.84-p_yaw+0.045*q.y;
  float top = 0.49+0.28*max(0.,q.x-corner);
  vec3 ice = mix(c0,c1,0.12+0.53*smoothstep(-0.3,0.79,-q.y));
  float band = q.x-0.52*q.y+0.16*p_grain-p_shine;
  ice = mix(ice,c2,0.56*(1.-smoothstep(0.1,0.145,abs(band+0.28))));
  ice = mix(ice,c2,0.65*(1.-smoothstep(0.02,0.045,abs(band+0.06))));
  if(q.x>corner) ice = mix(c1,c0,0.2+0.34*step(0.05,q.y));
  if(q.y>top) ice = mix(c2,c0,0.23+0.42*step(0.24,q.x+q.y));
  if(q.y< -0.52-0.16*q.x) ice = mix(ice,c0,0.56);
  vec2 p = q-vec2(0.19+0.15*p_grain,-0.23);
  float bubbles = min(abs(length(p)-0.085)-0.024,length(p-vec2(-0.15,0.17))-0.047);
  float facet = max(abs(q.x+0.71)-0.032,abs(q.y-0.12)-0.4);
  ice = mix(ice,c2,fillw(min(facet,bubbles),0.07));
  ice = mix(ice,c2,0.66*smoothstep(-0.085,-0.035,d));
  return vec4(inked(ice,d),fillw(d,0.45));
}`,
});

export const liftingTongs = defineShape({
  name: 'ice-lifting-tongs', about: 'Two loop handles, a riveted scissor hinge and bowed jaws hooked into the ice.',
  params: { gap: 0.44, gauge: 0.06 },
  glsl: `float tongBar(vec2 p, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x),uv.y);
  vec2 hub = vec2(0.,0.13);
  vec2 elbow = vec2(p_gap+0.083,-0.39);
  vec2 toe = vec2(p_gap+0.055,-0.68);
  vec2 grip = vec2(p_gap*0.59,0.66);
  float wire = min(tongBar(p,hub,grip*0.73),tongBar(p,hub,elbow));
  wire = min(wire,tongBar(p,elbow,toe));
  float hook = tongBar(p,toe,vec2(p_gap-0.065,-0.72));
  float metal = min(wire-p_gauge,hook-p_gauge*1.23);
  float loopD = abs(length((p-grip)*vec2(1.16,0.87))-0.154)-p_gauge;
  float rivet = length(p-hub);
  float d = min(min(loopD,metal),rivet-0.112);
  vec3 steel = mix(c1,c0,smoothstep(-0.38,0.16,p.y));
  steel = mix(steel,c2,0.85*fillw(wire-p_gauge*0.41,0.045));
  if(loopD<0.) steel = mix(c0,c1,0.47*step(p.y,grip.y));
  if(rivet<0.112) steel = mix(c1,c2,1.-smoothstep(0.047,0.061,rivet));
  return vec4(inked(steel,2.7*d),fillw(d,0.095));
}`,
});
