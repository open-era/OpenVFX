import { defineShape } from '../core/define.ts';

/** Side view of a banked swimmer. The limbs scull on opposite sides of the spine. */
export const glassSwimmer = defineShape({
  name: 'glass-swimmer',
  about: 'A swimmer with translucent limbs, a racing cap and a reflected stripe on the goggles.',
  params: { curl: 0, kick: 0, bank: 0.4, scull: 0, glass: 0.48, solid: 0, phase: 0 },
  glsl: `
vec2 swimView(vec3 j) {
  float y = cos(p_bank)*j.y + sin(p_bank)*j.z;
  float z = cos(p_bank)*j.z - sin(p_bank)*j.y;
  return vec2(j.x + 0.105*z, y) * (1.0 + 0.055*z);
}
float swimBone(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b-a;
  float t = clamp(dot(q-a, ab)/max(0.0001,dot(ab,ab)),0.0,1.0);
  return length(q-a-t*ab)-mix(ra,rb,t);
}
vec2 swimLimbs(vec2 q, float side) {
  float c = p_curl;
  float k = side*p_kick;
  float thigh = 0.045 + c*1.94 + k*(1.0-0.64*c);
  float shin = thigh - 0.27 - 1.89*c - 0.14*side;
  vec3 hip = vec3(-0.25,0.0,side*0.105);
  vec3 knee = hip + vec3(-0.575*cos(thigh),-0.575*sin(thigh),side*0.034);
  vec3 ankle = knee + vec3(-0.535*cos(shin),-0.535*sin(shin),side*0.027);
  vec3 toe = ankle + vec3(-0.234*cos(shin+0.42),-0.234*sin(shin+0.42),side*0.013);
  float leg = min(swimBone(q,swimView(hip),swimView(knee),0.119,0.074),
    swimBone(q,swimView(knee),swimView(ankle),0.081,0.041));
  leg = min(leg,swimBone(q,swimView(ankle),swimView(toe),0.051,0.029));
  float pull = p_scull + side*(0.19+0.18*(1.0-c));
  vec3 shoulder = vec3(0.40,-0.105*c,side*0.187);
  vec3 elbow = shoulder + vec3(0.432*cos(pull),-0.432*sin(pull),side*0.083);
  float reach = pull + 0.31 + c*0.49;
  vec3 wrist = elbow + vec3(0.397*cos(reach),-0.397*sin(reach),-side*0.072);
  vec3 finger = wrist + vec3(0.188*cos(reach-0.19),-0.188*sin(reach-0.19),-side*0.018);
  float arm = min(swimBone(q,swimView(shoulder),swimView(elbow),0.091,0.057),
    swimBone(q,swimView(elbow),swimView(wrist),0.063,0.032));
  arm = min(arm,swimBone(q,swimView(wrist),swimView(finger),0.044,0.018));
  return vec2(leg,arm);
}
vec4 shape(vec2 uv) {
  vec2 q = uv*vec2(1.88,1.34);
  float c = p_curl;
  vec2 hip = swimView(vec3(-0.25,0.0,0.0));
  vec2 waist = swimView(vec3(0.016,0.037*c,0.0));
  vec2 chest = swimView(vec3(0.356,-0.072*c,0.0));
  vec2 neck = swimView(vec3(0.54-0.033*c,-0.043-0.165*c,0.0));
  vec2 head = swimView(vec3(0.726-0.127*c,-0.058-0.294*c,0.0));
  float body = min(swimBone(q,hip,waist,0.158,0.128),swimBone(q,waist,chest,0.128,0.191));
  body = min(body,swimBone(q,chest,neck,0.15,0.084));
  body = min(body,swimBone(q,neck,head,0.079,0.092));
  vec2 h = q-head;
  float nod = c*0.69;
  h = vec2(h.x*cos(nod)-h.y*sin(nod),h.x*sin(nod)+h.y*cos(nod));
  float skull = length(h*vec2(0.91,1.035))-0.153;
  float jaw = swimBone(h,vec2(-0.054,-0.06),vec2(0.007,-0.112),0.08,0.054);
  float face = min(min(skull,jaw),length(h-vec2(0.078,-0.137))-0.035);
  vec2 farPair = swimLimbs(q,-1.0);
  vec2 nearPair = swimLimbs(q,1.0);
  float back = min(farPair.x,farPair.y);
  float front = min(nearPair.x,nearPair.y);
  float torso = min(body,face);
  float d = min(min(back,front),torso);
  float surface = back;
  vec3 dye = c1;
  if (torso<0.002 || torso<surface) {
    surface = torso;
    dye = mix(c1,c0,smoothstep(-0.18,0.09,q.y+0.12*c));
    float seam = abs(q.y+0.04+0.072*sin(7.0*q.x+1.4*c));
    if (q.x<0.435 && q.x>-0.28) dye=mix(dye,c2,1.0-smoothstep(0.013,0.025,seam));
    if (face<body) {
      dye = mix(c0,c2,smoothstep(-0.04,-0.023,h.y+0.35*h.x));
      float strap = abs(h.y+0.071+0.21*h.x);
      float lens = length((h-vec2(0.082,-0.083))*vec2(0.77,1.19));
      dye = mix(dye,c1,1.0-smoothstep(0.0,0.01,min(strap-0.013,lens-0.041)));
      dye = mix(dye,c0,1.0-smoothstep(0.011,0.022,lens));
    }
  }
  if (front<0.0 || front<surface) {
    surface=front;
    dye = nearPair.y<nearPair.x ? c2 : c0;
  }
  float rim = 1.0-smoothstep(0.003,0.027,abs(surface));
  float ripple = 0.5+0.5*sin(16.0*q.x+9.0*q.y+p_phase+2.7*sin(6.0*q.y+p_phase));
  float shine = pow(ripple,6.0);
  vec3 col = mix(dye,c0,0.24*shine);
  col = mix(col,c2,0.44*rim);
  float opacity = mix(p_glass,0.96,max(rim,shine*0.51));
  return vec4(inked(col,d*2.4),fillw(d/1.88,0.055)*mix(opacity,1.0,p_solid));
}`,
});
