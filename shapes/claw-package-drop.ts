import { defineShape } from '../core/define.ts';

export const grabber = defineShape({
  name: 'parcel-grabber',
  about: 'Two bevelled, hooked fingers swing from pinned joints under a striped hoist.',
  params: { open: 0, gauge: 1, shine: 0 },
  glsl: `float bar(vec2 p, vec2 a, vec2 b, float w, float tip) {
  vec2 v = b - a;
  float t = clamp(dot(p-a,v)/dot(v,v),0.0,1.0);
  return length(p-a-t*v)-mix(w,tip,t);
}
float housing(vec2 p, vec2 b, float bevel) {
  vec2 q = abs(p)-b;
  return max(max(q.x,q.y),(q.x+q.y+bevel)*0.707);
}
vec4 shape(vec2 point) {
  vec2 uv = point*1.17;
  vec2 p = vec2(abs(uv.x),uv.y);
  vec2 h = vec2(0.18,0.29);
  vec2 q = p-h;
  float a = cos(p_open), b = sin(p_open);
  q = h + vec2(a*q.x+b*q.y,a*q.y-b*q.x);
  vec2 knee = vec2(0.565,0.025);
  vec2 heel = vec2(0.553,-0.555);
  vec2 toe = vec2(0.314,-0.733);
  float w = p_gauge;
  float upper = bar(q,h,knee,0.102*w,0.09*w);
  float lower = bar(q,knee,heel,0.09*w,0.083*w);
  float hook = bar(q,heel,toe,0.084*w,0.032*w);
  float jaw = min(upper,min(lower,hook));
  float pin = length(q-knee);
  float hinge = length(p-h);
  float body = housing(p-vec2(0.0,0.435),vec2(0.344,0.158),0.062);
  float piston = housing(p-vec2(0.0,0.747),vec2(0.087,0.219),0.012);
  float collar = housing(p-vec2(0.0,0.635),vec2(0.161,0.065),0.024);
  float d = min(min(jaw,pin-0.108*w),min(hinge-0.107,min(body,min(piston,collar))));
  float edge = smoothstep(0.012,0.031,-jaw);
  float streak = 1.0-smoothstep(0.018,0.095,abs(q.y-0.36*uv.x-p_shine));
  vec3 steel = mix(c1,c0,0.24+0.62*step(q.x,0.546));
  steel = mix(steel,c2,max(streak,0.91*step(-0.044*w,jaw)));
  vec3 col = mix(c1,steel,edge);
  if (piston<0.0) col = mix(c1,c2,0.74*step(abs(uv.x+0.026),0.031));
  if (collar<0.0) col = mix(c0,c2,0.7*step(0.65,p.y));
  if (body<0.0) {
    float stripe = step(0.5,fract((uv.x-0.68*p.y)*6.3));
    col = mix(c0,c2,0.75*step(0.53,p.y));
    if (abs(p.y-0.448)<0.06) col = mix(c1,c2,0.82*stripe);
  }
  float bolt = min(pin/w,hinge);
  if (bolt<0.107) {
    col = mix(c1,c2,step(bolt,0.067));
    col = mix(col,c0,step(bolt,0.036));
  }
  return vec4(inked(col,2.1*d),fillw(d,0.13));
}`,
});

export const parcel = defineShape({
  name: 'taped-parcel',
  about: 'A folded carton with a foreshortened lid, sealing tape and a printed address label.',
  params: { tape: 0.13, label: 0.44 },
  glsl: `vec4 shape(vec2 uv) {
  float lid = clamp((uv.y-0.36)/0.28,0.0,1.0);
  float x = uv.x/(1.0-0.19*lid);
  float d = max(abs(uv.x)-0.82*(1.0-0.19*lid),abs(uv.y)-0.64);
  vec3 paper = mix(c0,c1,0.28+0.16*uv.x);
  if (uv.y>0.36) paper = mix(c0,c2,0.35);
  if (uv.y< -0.54 || abs(x)>0.746) paper = mix(paper,c1,0.64);
  if (abs(x+0.12)<p_tape) {
    paper = mix(c2,c0,0.17+0.3*lid);
    if (abs(x+0.12)<0.014) paper = mix(c1,c2,0.48);
  }
  if (abs(uv.y-0.36)<0.026) paper = c1;
  vec2 label = uv-vec2(p_label,-0.186);
  if (abs(label.x)<0.221 && abs(label.y)<0.161) {
    paper = c2;
    if (abs(label.x)<0.166 && abs(label.y+0.041)<0.068 && fract(label.x*12.0)<0.48) paper = c1;
    if (abs(label.x+0.056)<0.113 && abs(label.y-0.082)<0.02) paper = c1;
  }
  return vec4(inked(paper,d),fillw(d,0.2));
}`,
});
