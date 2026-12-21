import { defineShape } from '../core/define.ts';

const hinge = { breadth: 1, swing: 0 };
const inside = { ...hinge, dx: 0, dy: 0, shine: 0.75 };
const chamber = `
vec2 lampSpace(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.96);
  float cs = cos(p_swing);
  float sn = sin(p_swing);
  return vec2((cs*q.x + sn*q.y) / p_breadth, cs*q.y - sn*q.x + 1.12);
}
float lampBox(vec2 p, vec2 b) {
  vec2 a = abs(p) - b;
  return length(max(a, vec2(0.0))) + min(max(a.x,a.y),0.0);
}
`;

export const lanternGlass = defineShape({
  name: 'moth-lantern-glass', about: 'Tinted, faceted panes lit from a moving point inside the lamp.',
  params: inside,
  glsl: `${chamber}
vec4 shape(vec2 uv) {
  vec2 q = lampSpace(uv);
  float side = 0.497 + q.y*0.063;
  float d = lampBox(q,vec2(side,0.462));
  float r = length(q - vec2(p_dx,p_dy));
  float panel = abs(q.x)/side;
  float bevel = smoothstep(0.75,0.78,panel);
  float hot = clamp(p_shine*(1.0-smoothstep(0.0,0.64,r)),0.0,1.0);
  vec3 col = mix(c0*0.26,c1*0.68,hot + 0.17*bevel);
  col += c2*(0.12*hot*hot + 0.09*bevel);
  return vec4(inked(col,d*2.0),fillw(d,0.2));
}`,
});

export const mothLight = defineShape({
  name: 'moth-lantern-light', about: 'A pool of wing light with short tapered rays in flat styles.',
  params: { ...inside, span: 0.37 },
  glsl: `${chamber}
vec4 shape(vec2 uv) {
  vec2 p = lampSpace(uv) - vec2(p_dx,p_dy);
  float r = length(p);
  float hot = min(p_shine,1.4);
  float range = 0.19 + 0.24 * hot;
  vec3 col = mix(c0,c1,1.0-smoothstep(0.0,range,r));
  col = mix(col,c2,0.65*(1.0-smoothstep(0.0,0.15,r)));
  float a = min(1.0,hot)*halo(r,range) * (1.0-smoothstep(0.61,0.78,r));
  if (EDGE < 0.2) {
    float angle = atan(p.y,p.x + 0.00001);
    float ray = pow(abs(cos(5.0*angle)),8.0);
    float d = r - min(0.345,range)*(0.4+0.52*ray)*min(1.0,p_span/0.37);
    a = fillw(d,0.13);
  }
  return vec4(col,a);
}`,
});

export const lanternMoth = defineShape({
  name: 'moth-lantern-wings', about: 'Paired swept forewings, rounded hindwings, eyespots and forked antennae.',
  params: { ...inside, span: 0.37, fold: 0, tilt: 0 },
  glsl: `${chamber}
vec4 shape(vec2 uv) {
  vec2 local = lampSpace(uv) - vec2(p_dx,p_dy);
  vec2 q = rot2(p_tilt)*local/p_span;
  q.x = abs(q.x);
  vec2 w = vec2(q.x/(1.0-0.56*p_fold),q.y-0.28*p_fold*q.x);
  float leading = w.y - (0.055 + 0.92*w.x - 0.4*w.x*w.x);
  float trailing = -w.y - 0.145 + 0.39*pow(w.x,3.0);
  float tip = w.x + 0.32*abs(w.y-0.44) - 0.98;
  float fore = max(max(leading,trailing),max(tip,0.025-w.x))-0.012;
  vec2 h = vec2(w.x-0.34,w.y+0.24+0.28*(w.x-0.34));
  float hind = length(h*vec2(0.84,1.07))-0.285 + 0.022*sin(w.x*30.0);
  float wing = min(fore,hind);
  float thorax = length(vec2(2.9*q.x,q.y+0.065))-0.41;
  float head = length(q-vec2(0.0,0.28))-0.124;
  float feeler = max(abs(q.x-0.18-1.1*(q.y-0.46))-0.036,abs(q.y-0.47)-0.135);
  float body = min(min(thorax,head),feeler);
  float d = min(wing,body)*p_span;
  float rim = smoothstep(-0.105,-0.085,wing);
  vec3 col = mix(c0,c2,clamp(0.82-0.87*w.x+0.18*p_shine,0.0,1.0));
  if (hind < fore && fore > 0.0) col = mix(c0,c1,0.32);
  col = mix(col,c0*0.68,rim);
  float spot = length((w-vec2(0.64,0.23))*vec2(1.0,1.16));
  col = mix(col,c1,fillw(spot-0.124,0.25));
  col = mix(col,c2,fillw(spot-0.059,0.12));
  if (body < 0.0) col = mix(c1,c2,0.88*fillw(thorax+0.19,0.35));
  // Keep the lantern's own light legible even when the scene palette darkens the core.
  float peak = max(max(col.r,col.g),col.b);
  col *= 1.0 + min(0.85,p_shine)*max(0.0,0.96-peak);
  return vec4(inked(col,d*4.0),fillw(d,0.065));
}`,
});

export const lanternCase = defineShape({
  name: 'moth-lantern-case', about: 'Pendant ring, peaked vented roof, tapered corner bars and a drop finial.',
  params: hinge,
  glsl: `${chamber}
vec4 shape(vec2 uv) {
  vec2 q = lampSpace(uv);
  float x = abs(q.x);
  float y = q.y;
  float cord = lampBox(q-vec2(0.0,1.024),vec2(0.02,0.099));
  float hanger = abs(length(q-vec2(0.0,0.84))-0.114)-0.022;
  float neck = lampBox(q-vec2(0.0,0.705),vec2(0.136,0.049))-0.012;
  float roof = max(y-0.74+0.46*x,0.454-y);
  float eave = lampBox(q-vec2(0.0,0.45),vec2(0.569,0.03))-0.015;
  float post = max(abs(x-0.494-0.063*y)-0.029,abs(y)-0.46);
  float foot = lampBox(q+vec2(0.0,0.468),vec2(0.503,0.045))-0.016;
  float pan = max(-y-0.652+0.31*x,y+0.5);
  float drop = abs(y+0.674)+1.26*x-0.113;
  float d = min(min(min(cord,hanger),neck),min(min(roof,eave),min(post,min(foot,min(pan,drop)))));
  float edge = min(abs(y-0.469),abs(y+0.452));
  float trim = min(max(edge-0.011,x-0.505),abs(x-0.48-0.063*y)-0.007);
  float vent = abs(x-0.158)+abs(y-0.566)*0.76-0.041;
  float ridge = abs(x-0.75*(0.74-y))-0.012;
  float pane = q.x-sign(q.x)*0.063*y;
  float gloss = max(abs(pane+0.417)-0.013,abs(y-0.202)-0.137);
  float band = max(abs(pane+0.417)-0.01,abs(y+0.015)-0.038);
  float glint = max(abs(pane-0.408)-0.009,abs(y+0.235)-0.087);
  float gleam = min(glint,min(gloss,band));
  vec3 metal = mix(c0*0.54,c1,0.27+0.26*q.x+0.15*cos(x*16.0));
  if (roof < 0.0) metal = mix(c0*0.42,c1,0.26+0.33*step(x,0.75*(0.74-y)));
  float gold = min(trim,max(roof,min(vent,ridge)));
  if (drop < 0.0 || hanger < 0.0) gold = min(gold,min(drop,hanger));
  metal = mix(metal,c2,fillw(gold,0.05));
  vec3 front = mix(inked(metal,d*3.4),mix(c1,c2,0.74),fillw(gleam,0.035));
  return vec4(front,fillw(min(d,gleam),0.065));
}`,
});
