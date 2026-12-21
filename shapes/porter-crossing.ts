import { defineShape } from '../core/define.ts';

// All three layers share the same patch of ground. A sett's height breaks the
// projected outline at its lip; the stones themselves never follow the walker.
const street = `
float pcBox(vec2 q, vec2 halfSize, float r) {
  vec2 d = abs(q) - halfSize + r;
  return length(max(d, 0.0)) + min(max(d.x,d.y),0.0) - r;
}
vec4 pcTile(vec2 p) {
  vec2 road = vec2(p.x + 0.085*p.y, p.y - 0.125*p.x*p.x + 0.07*p.x);
  road += 0.016 * vec2(sin(8.0*road.y + 3.0*road.x),sin(7.0*road.x + 5.0*road.y));
  vec2 t = road * vec2(0.71,1.0) * p_rows + vec2(p_seed,0.43);
  float row = floor(t.y);
  t.x += 0.5 * mod(row,2.0) + 0.22 * hash21(vec2(row,p_seed));
  vec2 id = floor(t);
  float h = hash21(id + p_seed);
  vec2 v = fract(t) - 0.5;
  v.x += v.y * (h - 0.5) * 0.085;
  v.y += v.x * (hash21(id + 3.1) - 0.5) * 0.13;
  v.x *= 1.64;
  float d = pcBox(v,vec2(0.77,0.45) - p_joint,0.14 + h*0.16);
  return vec4(v,d,h);
}
float pcPool(vec2 p) {
  return length(p * vec2(1.0,1.12)) - p_open * 0.965;
}
`;
const pavement = { rows: 5, seed: 1, joint: 0.02, open: 1 };

export const porterSetts = defineShape({
  name: 'porter-setts', about: 'Rounded, staggered cobbles in a pool of street light.',
  params: { ...pavement },
  glsl: street + `
vec4 shape(vec2 uv) {
  vec4 s = pcTile(uv);
  float d = pcPool(uv) + (0.5-s.w)*0.044;
  float warmth = smoothstep(0.22,0.86,s.w + uv.x * 0.2);
  vec3 stone = mix(c1,c0,warmth);
  float lamp = 1.0 - smoothstep(0.18,1.0,length(uv*vec2(0.95,1.16)));
  stone = mix(stone,c2,0.32*lamp + 0.23*max(s.y,0.0));
  float bevel = smoothstep(-0.14,-0.035,s.z);
  float shade = 0.56 + lamp*0.38 + s.w*0.07 + bevel*(s.y-0.28*s.x-0.16)*0.55;
  vec3 joints = mix(c1,c0,0.4)*(0.34+0.15*lamp);
  vec3 road = mix(joints,stone*shade,fillw(s.z/p_rows,0.063));
  return vec4(inked(road,d*4.0),fillw(d,0.09));
}`,
});

export const porterLips = defineShape({
  name: 'porter-lips', about: 'Small, wet catches of light along the raised edges of the stones.',
  params: { ...pavement, polish: 1 },
  glsl: street + `
vec4 shape(vec2 uv) {
  vec4 s = pcTile(uv);
  float ridge = abs(s.z + 0.076) - 0.067*p_polish;
  float cut = 0.21 - s.y + 0.14*s.x + 0.15*sin(7.0*s.x + s.w*9.0);
  float d = max(max(ridge,cut)/p_rows,pcPool(uv)+0.049);
  return vec4(mix(c0,c1,s.w),fillw(d,0.045));
}`,
});

export const porterCast = defineShape({
  name: 'porter-cast', about: 'Ground projection of a walking porter with a peaked cap, high pack and hand case.',
  params: { ...pavement, pass: 0, stride: 1, phase: 0, reach: 1, slant: 0, load: 1, softness: 1 },
  glsl: street + `
float pcLimb(vec2 v, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b-a;
  float t = clamp(dot(v-a,ab)/max(dot(ab,ab),0.00001),0.0,1.0);
  return length(v-a-t*ab) - mix(ra,rb,t);
}
float pcLeg(vec2 q, float stepX, float lift, float side, float bob) {
  vec2 hip = vec2(0.035*side,0.51+bob);
  vec2 foot = vec2(stepX+0.025*side,0.045+lift+0.019*side);
  vec2 knee = mix(hip,foot,0.51) + vec2(0.036+lift*0.78,0.015);
  float d = min(pcLimb(q,hip,knee,0.081,0.058),pcLimb(q,knee,foot,0.06,0.041));
  return min(d,pcLimb(q,foot-vec2(0.018,0.012),foot+vec2(0.104,-0.019),0.045,0.031));
}
vec4 shape(vec2 uv) {
  vec4 tile = pcTile(uv);
  float edge = smoothstep(-0.14,0.02,tile.z);
  float relief = (tile.w-0.5)*0.022 - edge*0.017;
  vec2 q = vec2(uv.x-p_pass,(uv.y+0.583*p_reach+relief)/p_reach);
  q.x -= p_slant*q.y + relief*0.52;
  float swing = sin(p_phase);
  float lift = cos(p_phase);
  float bob = 0.035*(1.0-swing*swing);
  // A supporting boot travels back at constant speed relative to the hips.
  // The free boot catches up in a shorter, bent-knee arc.
  float planted = 0.63662*asin(clamp(swing,-1.0,1.0));
  float dx = mix(planted,swing,step(0.0,lift))*p_stride*0.238;
  float other = -mix(swing,planted,step(0.0,lift))*p_stride*0.238;
  float legs = min(pcLeg(q,dx,0.12*max(lift,0.0),1.0,bob),pcLeg(q,other,0.12*max(-lift,0.0),-1.0,bob));
  vec2 v = q-vec2(0.0,bob);
  float coat = pcLimb(v,vec2(0.005,0.52),vec2(0.093,0.838),0.136,0.145);
  float neck = pcLimb(v,vec2(0.10,0.85),vec2(0.15,0.995),0.079,0.068);
  float head = length((v-vec2(0.174,1.024))*vec2(1.03,0.92))-0.102;
  head = min(head,pcLimb(v,vec2(0.25,1.03),vec2(0.282,1.002),0.028,0.017));
  float cap = pcBox(v-vec2(0.17,1.107),vec2(0.116,0.051),0.033);
  cap = min(cap,pcLimb(v,vec2(0.126,1.078),vec2(0.34,1.07),0.028,0.016));
  float d = min(legs,min(min(coat,neck),min(head,cap)));
  vec2 bag = rot2(0.13)*(v-vec2(-0.066-0.103*p_load,0.805));
  float pack = pcBox(bag,vec2(0.138,0.176)*p_load,0.029);
  float roll = pcBox(bag-vec2(0.014,0.205)*p_load,vec2(0.162,0.045)*p_load,0.039);
  d = min(d,min(pack,roll));
  vec2 hand = vec2(0.347-0.067*swing,0.542+0.029*lift);
  vec2 elbow = vec2(0.267-0.04*swing,0.712);
  d = min(d,min(pcLimb(v,vec2(0.119,0.841),elbow,0.075,0.053),pcLimb(v,elbow,hand,0.053,0.041)));
  vec2 lug = rot2(-0.17*lift)*(v-hand);
  float handle = abs(pcBox(lug+vec2(0.0,0.055),vec2(0.077,0.05),0.023))-0.016;
  float trunk = pcBox(lug+vec2(0.0,0.086+0.112*p_load),vec2(0.168,0.122)*p_load,0.029);
  d = min(d,min(handle,trunk));
  float pen = p_softness*(0.006+0.023*max(q.y,0.0));
  float a = mix(fillw(d,0.13),1.0-smoothstep(-pen,pen,d),min(1.0,EDGE*1.3));
  vec3 shade = mix(c0,c1,0.18+0.18*tile.w+0.08*edge);
  shade = mix(shade,c2,0.22*smoothstep(-0.047,0.006,d));
  return vec4(inked(shade*(0.15+0.055*tile.w),d*3.0),a*fillw(pcPool(uv),0.12)*(1.0-EDGE*0.12));
}`,
});
