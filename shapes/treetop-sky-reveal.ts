import { defineShape } from '../core/define.ts';

export const crownSpray = defineShape({
  name: 'treetop-crown-spray',
  about: 'A bowed twig with staggered pairs of pointed, folded leaves and a terminal blade.',
  params: { fullness: 1, phase: 0, progress: 0, bend: 0.1, fork: 1, opening: 0.76, span: 0.39 },
  glsl: `vec4 sprig(vec2 q0, float angle, float span, float shed, float phase) {
  vec2 dir = vec2(cos(angle),sin(angle));
  vec2 p = vec2(dot(q0,dir),dot(q0,vec2(-dir.y,dir.x)))/span - vec2(0.88,0.0);
  float t = clamp((p.x + 0.88) / 1.2, 0.0, 1.0);
  float stem = length(p - vec2(1.2*t-0.88, p_bend*t*t)) - 0.058*(1.0-0.78*t);
  vec3 col = c1 * 0.52;
  float mask = fillw(stem, 0.04);
  for (int i=0; i<7; ++i) {
    float n = float(i);
    float side = mod(n, 2.0)*2.0-1.0;
    float r = hash21(vec2(n+0.17, phase));
    float a = 0.17 + 0.13*n;
    float angle = side * (1.43 - 0.11*n + 0.38*(r-0.5));
    if (i == 6) { a = 0.96; angle = p_bend*1.6; }
    vec2 axis = vec2(cos(angle),sin(angle));
    vec2 q = p - vec2(a*1.2-0.88, p_bend*a*a);
    float stay = 1.0-smoothstep(0.03+0.52*r, 0.43+0.57*r, shed);
    float len = (0.74-0.046*n+0.15*r) * stay;
    if (i == 6) { len = 0.61*stay; }
    float x = dot(q,axis);
    float v = clamp(x/max(len,0.001),0.0,1.0);
    float y = dot(q,vec2(-axis.y,axis.x)) - side*0.13*len*v*v;
    float blade = len*p_fullness*(0.32+0.055*r)*4.0*v*(1.0-v)*(1.15-0.38*v);
    float d = max(abs(y)-blade, max(-x,x-len));
    float cover = fillw(d,0.16)*smoothstep(0.01,0.09,len);
    vec3 leaf = mix(c1,c0,0.21+0.69*r);
    leaf = mix(leaf,c2,(0.12+0.31*v)*step(0.0,y));
    leaf = mix(leaf,c2,0.65*fillw(abs(y)-0.014*(1.0-v),0.02)*(1.0-v));
    col = mix(col,inked(leaf,d*2.3),cover);
    mask = max(mask,cover);
  }
  return vec4(col,mask);
}
vec4 shape(vec2 uv) {
  vec2 q = uv*0.91 + vec2(0.47,0.0);
  float x = clamp(q.x,0.0,0.42);
  float d = length(q-vec2(x,0.0))-0.048*(1.0-1.7*x);
  vec3 col = c1*0.51;
  float mask = fillw(d,0.05);
  for (int j=0; j<3; ++j) {
    float k = float(j);
    float root = j == 0 ? 0.40 : (j == 1 ? 0.24 : 0.10);
    float angle = j == 0 ? 0.0 : (j == 1 ? 1.09 : -1.09)*p_fork;
    float stepAt = 0.17*k + 0.22*fract(p_phase*0.71+0.37*k);
    float shed = smoothstep(stepAt,stepAt+0.56,p_progress);
    if(j != 0) { shed *= p_opening*(j == 1 ? 0.71 : 0.36); }
    float span = p_span*(j == 0 ? 1.0-0.9*shed*shed*shed : 0.81);
    vec4 tuft = sprig(q-vec2(root,0.0),angle,span,shed,p_phase+k);
    col = mix(col,tuft.rgb,tuft.a);
    mask = max(mask,tuft.a);
  }
  return vec4(col,mask);
}`,
});

export const crownDaylight = defineShape({
  name: 'treetop-daylight',
  about: 'A patch of graduated sky with a low bank of wispy cloud and a small sun.',
  params: { sun: 0.14, drift: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - 0.88 + 0.08*(vnoise(uv*5.0+p_phase)-0.5);
  vec3 sky = mix(c0,c1,smoothstep(-0.97,0.93,uv.y)*0.83);
  vec2 q = uv-vec2(0.18+0.08*sin(p_phase),0.22);
  float sun = length(q)-p_sun;
  sky = mix(sky,c2,0.28*halo(max(0.0,sun),0.42));
  sky = mix(sky,c1*0.64,fillw(sun-0.025,0.12));
  sky = mix(sky,c2,fillw(sun,0.12));
  vec2 cloud = vec2(uv.x-p_drift,uv.y+0.21+0.06*uv.x);
  float bank = min(length((cloud+vec2(0.34,0.0))*vec2(0.30,1.0))-0.12,
                   length((cloud+vec2(0.16,-0.06))*vec2(0.57,1.0))-0.11);
  bank = max(bank,-cloud.y-0.045);
  float wisp = length((cloud-vec2(0.42,0.1))*vec2(0.21,1.0))-0.064;
  sky = mix(sky,c0*0.68,fillw(min(bank,wisp)-0.021,0.1));
  sky = mix(sky,c2,fillw(min(bank,wisp),0.1));
  return vec4(sky,fill(d));
}`,
});
