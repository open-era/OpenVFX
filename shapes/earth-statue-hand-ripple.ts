import { defineShape } from '../core/define.ts';

// Orthographic relief: each tapered stone segment contributes its front surface.
// Store silhouette distance, depth, key light and the position along the carving.
export const statueHand = defineShape({
  name: 'statue-hand-relief',
  about: 'A carved wrist with a fluted cuff and four flexing fingers, viewed across the knuckles.',
  params: { lift: 0.15, curl: 0.1, grain: 1, vein: 1, gleam: 0 },
  glsl: `vec4 stoneJoint(vec2 q, vec3 a, vec3 b, float r, float endR) {
  vec3 axis = b - a;
  float t = clamp(dot(q-a.xy,axis.xy) / dot(axis.xy,axis.xy),0.0,1.0);
  vec3 centre = a + axis*t;
  float radius = mix(r,endR,t);
  vec2 delta = q-centre.xy;
  float d = length(delta)-radius;
  float dz = sqrt(max(0.0,radius*radius-dot(delta,delta)));
  vec3 n = vec3(delta,dz)/radius;
  float key = dot(n,vec3(-0.52,0.58,0.62));
  return vec4(d,centre.z+dz-20.0*max(0.0,d),key,t);
}
vec4 joinStone(vec4 a, vec4 b) {
  vec4 s = a.y > b.y ? a : b;
  return vec4(min(a.x,b.x),s.yzw);
}
vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(-0.32,0.83);
  float h = p_lift;
  float k = p_curl;
  vec4 hand = stoneJoint(p,vec3(-0.97,1.47,-0.09),vec3(-0.63,1.14,0.0),0.235,0.214);
  hand = joinStone(hand,stoneJoint(p,vec3(-0.67,1.1,0.0),vec3(-0.18,0.945,0.02),0.296,0.256));
  hand = joinStone(hand,stoneJoint(p,vec3(-0.39,1.18,-0.08),vec3(0.12,1.06,-0.14),0.174,0.122));
  hand = joinStone(hand,stoneJoint(p,vec3(0.12,1.06,-0.14),vec3(0.33,0.73+k*0.24,-0.17),0.122,0.088));
  // The outer digits curl away from the viewer, with the little finger highest.
  for (int i=0; i<4; i++) {
    float f = float(i);
    float lead = 1.0-step(0.5,f);
    float bend = mix(k,h,lead);
    float x = -0.045 - 0.219*f;
    float y = 0.93 - 0.022*f;
    float z = 0.105-0.065*f;
    float w = 0.116-0.008*f;
    vec3 root = vec3(x,y,z);
    vec3 mid = vec3(x+0.115-0.014*f+bend*0.38,0.489+0.026*f+bend*0.28,z+0.018);
    vec3 tip = vec3(-0.23*f-0.035*(1.0-lead)+bend*0.62,0.083+0.13*f+bend,-0.10*f-bend*0.46);
    vec3 joint = mix(mid,tip,0.55)+vec3(0.017,-0.025,0.035);
    vec4 finger = stoneJoint(p,root,mid,w,w*0.84);
    finger = joinStone(finger,stoneJoint(p,mid,joint,w*0.84,w*0.71));
    finger = joinStone(finger,stoneJoint(p,joint,tip,w*0.72,w*0.72));
    float groove = abs(dot(p-mid.xy,normalize(mid.xy-root.xy))+0.028);
    finger.z -= 0.38*(1.0-smoothstep(0.002,0.015,groove));
    hand = joinStone(hand,finger);
  }
  vec2 cuff = vec2(p.x+p.y-0.50,p.y-p.x-2.23)*0.707107;
  vec2 block = abs(cuff)-vec2(0.304,0.148);
  float edge = max(block.x,block.y);
  float bevel = smoothstep(-0.045,-0.009,edge);
  float flute = cos(cuff.x*52.0);
  float band = 1.0-smoothstep(0.007,0.018,abs(abs(cuff.y)-0.084));
  float lit = 0.58-0.86*cuff.x+0.18*flute-0.36*band-0.42*bevel;
  hand = joinStone(hand,vec4(edge,0.31-8.0*max(edge,0.0),lit,0.0));
  float d = max(hand.x,cuff.y-0.148);
  vec2 stone = p + vec2(p_vein,PLAY);
  float grain = vnoise(stone*41.0)-0.5;
  float vein = abs(sin(13.0*stone.y+7.0*stone.x+4.8*vnoise(stone*5.0)));
  float seam = 1.0-smoothstep(0.016,0.12,vein);
  float value = 0.31 + 0.61*hand.z + 0.32*hand.y;
  value = floor(value*6.0+0.5)/6.0 + p_grain*(0.085*grain-0.18*seam);
  vec3 rock = mix(c1,c0,smoothstep(0.31,0.77,value));
  rock = mix(rock,c2,0.79*smoothstep(0.68,1.06,value));
  float inlay = (1.0-smoothstep(-0.012,0.0,edge))*(1.0-band);
  rock = mix(rock,c1,inlay*(0.78+0.18*flute));
  rock = mix(rock,c2,p_gleam*(1.0-smoothstep(0.0,0.56,length(p))));
  rock *= 0.53+0.47*smoothstep(0.06,0.83,value);
  return vec4(inked(rock,d*1.85),fillw(d,0.15));
}`,
});

export const stoneRipple = defineShape({
  name: 'statue-hand-meniscus',
  about: 'A water ridge with a shaded trough and a broken reflection along the crest.',
  params: { radius: 0.5, width: 0.04, phase: 0, erode: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.y,uv.x+0.00001)+p_phase;
  float glint = sin(a*3.0+0.7)+0.37*sin(a*9.0+U*3.0);
  float wave = length(uv)-p_radius-0.006*glint;
  float w = p_width*(0.89+0.19*glint);
  float d = abs(wave)-w;
  d = max(d,(p_erode*2.9-1.46-glint)*0.08);
  vec3 water = mix(c1,c0,smoothstep(-w,0.0,wave));
  water = mix(water,c2,smoothstep(0.0,0.75,glint)*(1.0-smoothstep(0.0,w,abs(wave))));
  return vec4(inked(water,d*5.0),fillw(d,0.06));
}`,
});
