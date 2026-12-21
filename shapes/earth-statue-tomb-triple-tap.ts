import { defineShape } from '../core/define.ts';

// Distances in the carving's own units, measured from the point of contact.
const stone = `
float bevel(vec2 q, vec2 halfSize, float cut) {
  vec2 b = abs(q) - halfSize;
  return max(max(b.x,b.y), (b.x+b.y+cut)*0.7071);
}
float lintel(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b-a;
  float t = clamp(dot(p-a,v)/dot(v,v),0.,1.);
  return length(p-a-v*t)-mix(ra,rb,t);
}
vec3 hewn(vec3 paint, vec2 p) {
  float grain = vnoise(p*19.+p_vein);
  float fleck = hash21(floor(p*54.)+p_vein);
  float low = min(paint.r,min(paint.g,paint.b));
  float high = max(paint.r,max(paint.g,paint.b));
  vec3 mineral = vec3((low+high)*0.5);
  return mix(paint,mineral,p_grey)*(0.84+0.21*grain+0.12*step(0.9,fleck));
}
`;

export const mourner = defineShape({
  name: 'tomb-mourner', about: 'A faceted funerary guardian with a cowled head and articulated stone fist.',
  params: { vein: 1, grey: 0, hood: 1, fist: 1, handX: 0, handY: 0.17, handZ: 0, bow: 0 },
  glsl: `${stone}
vec4 shape(vec2 uv) {
  vec2 p = uv*1.78+vec2(-0.68,0.36);
  vec2 q = p-vec2(-1.34,0.0);
  float foot = min(bevel(q-vec2(0.,-1.09),vec2(0.68,0.105),0.045),
                   bevel(q-vec2(0.,-0.94),vec2(0.59,0.07),0.035));
  float sweep = clamp((q.y+0.89)/1.83,0.,1.);
  q.x -= (0.12+0.085*p_bow)*sweep;
  float cape = max(max(-q.y-0.905,q.y-0.97+abs(q.x)*0.36),abs(q.x)-0.55+0.21*sweep);
  float fold = abs(fract((q.x+0.07)*(4.1+1.65*sweep)+0.27*q.y)-0.5);
  vec3 rgb = mix(c1*0.45,c0,0.12+0.63*fold+0.25*step(0.,q.x));
  if (foot<0.) rgb = mix(c1*0.44,c0,step(0.023,fract((p.y+1.12)*6.4)*0.13)*0.56);
  float d = min(foot,cape);
  vec2 h = (p-vec2(-1.16+0.12*p_bow,1.37-0.13*p_bow))/p_hood;
  h.x += 0.23*h.y;
  float hood = max(max(abs(h.x)-0.44+0.27*h.y, h.y-0.55+0.54*abs(h.x+0.05)),
                   max(-h.y-0.64+0.53*abs(h.x-0.12), -h.x-0.49-0.21*h.y));
  float opening = max(abs(h.x-0.13)-0.288+0.14*h.y,max(h.y-0.31+abs(h.x-0.18)*0.63,-h.y-0.43+0.7*abs(h.x-0.15)));
  if (hood<0.) {
    rgb = mix(c1*0.58,c0,0.2+0.56*step(-0.25,h.x+0.26*h.y)+0.22*step(0.34,h.y));
    if (opening<0.055) rgb = c2*0.86;
    if (opening<0.) rgb = c1*0.22;
    float mask = max(abs(h.x-0.2)-0.16-0.13*h.y,max(h.y-0.11+0.4*abs(h.x-0.2),-h.y-0.31+0.8*abs(h.x-0.25)));
    if (mask<0.) rgb = mix(c1*0.7,c0,step(0.2,h.x)*0.54+0.16);
    if (abs(h.y+0.032+0.25*(h.x-0.16))<0.025 && abs(h.x-0.15)<0.077) rgb = c2;
  }
  d = min(d,hood*p_hood);
  vec2 shoulder = vec2(-1.12+0.1*p_bow,0.76-0.11*p_bow);
  vec2 elbow = vec2(-0.68+0.04*p_bow,0.43+0.17*(p_handY-0.175*p_fist));
  float robe = lintel(p,shoulder,elbow,0.315,0.223);
  if (robe<0.) {
    rgb = mix(c1*0.43,c0,0.13+0.45*step(0.49,p.y)+0.39*step(-0.38,p.y+p.x*0.9));
    if (abs(p.x-p.y*0.55+1.11)<0.05) rgb = c2*0.82;
  }
  d = min(d,robe);
  // Project the swinging wrist and bevel the cuff perpendicular to the forearm.
  vec2 hand = vec2(p_handX,p_handY)+vec2(0.22,-0.13)*p_handZ;
  vec2 axis = normalize(hand-elbow);
  vec2 arm = vec2(dot(p-elbow,axis),dot(p-elbow,vec2(-axis.y,axis.x)));
  float span = length(hand-elbow);
  float forearm = lintel(p,elbow,hand,0.167,0.106*p_fist);
  float cuff = bevel(arm-vec2(span-0.235*p_fist,0.),vec2(0.078,0.178)*p_fist,0.036);
  if (forearm<0.) rgb = mix(c1*0.57,c0,0.17+0.48*step(-0.044,arm.y)+0.33*step(0.064,arm.y));
  if (cuff<0.) rgb = mix(c1,c2,0.43+0.52*step(-0.01,arm.y));
  vec2 palm = (p-hand)/p_fist;
  float fist = bevel(palm,vec2(0.192,0.175),0.065);
  float thumb = bevel(palm-vec2(0.064,0.096),vec2(0.122,0.085),0.046);
  if (fist<0.) {
    rgb = mix(c1*0.44,c0,0.24+0.49*step(-0.105,palm.y)+0.25*step(0.12,palm.x));
    if (palm.y<0.02 && abs(palm.x)<0.103 && abs(fract(palm.x*10.+0.5)-0.5)<0.1) rgb *= 0.48;
  }
  if (thumb<0.) rgb = mix(c0,c2,0.35);
  d = min(d,min(min(forearm,cuff),min(fist,thumb)*p_fist));
  return vec4(inked(hewn(rgb,p),d*1.55),fillw(d/1.78,0.13));
}`,
});

export const sarcophagus = defineShape({
  name: 'tomb-three-seals', about: 'Stepped sarcophagus with a bevelled slab, fluted corners and three inset seals.',
  params: { vein: 1, grey: 0, strikes: 0, kick: 0, seal: 1, inset: 0 },
  glsl: `${stone}
vec4 shape(vec2 uv) {
  vec2 p = uv*vec2(1.5,0.8)+vec2(0.,-0.54);
  vec2 q = p-vec2(0.0,0.054*abs(p.x));
  float plinth = bevel(p+vec2(0.,1.073),vec2(1.32,0.112),0.063);
  float body = bevel(p+vec2(0.,0.65),vec2(1.206+0.083*p.y,0.433),0.056);
  float base = min(plinth,body);
  vec3 rgb = c1*0.42;
  if (body<0.) {
    float frame = bevel(p+vec2(0.,0.65),vec2(0.924,0.271),0.1);
    rgb = mix(c1*0.48,c0,0.6*step(0.,frame)+0.24*step(0.98,abs(p.x)));
    if (abs(frame)<0.024) rgb = c2*0.77;
    if (abs(abs(p.x)-1.055)<0.04) rgb *= 0.45;
    float stepX = 0.54-0.5*p_inset;
    float slot = clamp(floor((p.x-p_inset)/stepX+0.5),-1.,1.);
    vec2 gem = (p-vec2(slot*stepX+p_inset,-0.65))/p_seal;
    float cut = abs(gem.x)+abs(gem.y)*0.88;
    float lit = smoothstep(slot+1.,slot+2.,p_strikes);
    if (cut<0.202) rgb = mix(c0*0.79,c2,lit);
    if (cut<0.164) rgb = c1*0.24;
    if (cut<0.136*lit) rgb = c2*(1.22+0.36*step(0.,gem.y));
  }
  if (plinth<0.) rgb = mix(c1*0.51,c0,0.25+0.58*step(-1.05,p.y));
  q.y += p_kick;
  float lid = bevel(q+vec2(0.,0.137),vec2(1.365,0.173),0.082);
  float top = bevel(q+vec2(0.,0.016),vec2(1.33,0.116),0.109);
  if (lid<0.) rgb = mix(c1*0.6,c0,0.12+0.52*step(-0.23,q.y));
  if (abs(q.y+0.18)<0.016 && lid<0.) rgb = c2;
  if (top<0.) rgb = mix(c0,c2,0.2+0.47*step(-0.094,q.y));
  float d = min(base,min(lid,top));
  return vec4(inked(hewn(rgb,p),d*1.8),fillw(d,0.1));
}`,
});
