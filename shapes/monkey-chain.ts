import { defineShape } from '../core/define.ts';

// Hand centres are on the link axis, 0.84 either side of the origin.
export const hangingMonkey = defineShape({
  name: 'hanging-monkey',
  about: 'A monkey reaching in opposite directions, with a heart-shaped mask, curled tail and kicking feet.',
  params: { side: 1, lean: 0, kick: 0, curl: 1, shine: 0.5 },
  glsl: `float monkeyLimb(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b-a;
  return length(q-a-v*clamp(dot(q-a,v)/dot(v,v),0.0,1.0))-r;
}
vec4 shape(vec2 uv) {
  float cs = cos(p_lean), sn = sin(p_lean);
  vec2 q = vec2((cs*uv.x+sn*uv.y)*p_side,cs*uv.y-sn*uv.x);
  vec2 h = (q-vec2(0.018,0.252))*0.866;
  vec2 m = vec2(abs(h.x),h.y);
  float head = length(h*vec2(0.94,1.0))-0.306;
  float ear = length(m-vec2(0.305,0.012))-0.133;
  float tuft = monkeyLimb(h,vec2(0.0,0.25),vec2(0.085,0.335),0.048);
  float face = min(head,min(ear,tuft));
  float torso = length((q-vec2(-0.025,-0.177))*vec2(1.0,0.76))-0.214;
  float arms = min(monkeyLimb(q,vec2(-0.13,-0.025),vec2(-0.485,0.258),0.088),
                   monkeyLimb(q,vec2(-0.485,0.258),vec2(-0.49,0.482),0.082));
  arms = min(arms,monkeyLimb(q,vec2(-0.49,0.482),vec2(0.0,0.84),0.08));
  arms = min(arms,monkeyLimb(q,vec2(0.13,-0.04),vec2(0.452,-0.28),0.09));
  arms = min(arms,monkeyLimb(q,vec2(0.452,-0.28),vec2(0.469,-0.51),0.082));
  arms = min(arms,monkeyLimb(q,vec2(0.469,-0.51),vec2(0.0,-0.84),0.08));
  float hands = length(vec2(q.x,abs(q.y)-0.84))-0.111;
  vec2 foot = vec2(-0.43,-0.57+p_kick);
  vec2 knee = vec2(-0.16,-0.56+p_kick*0.4);
  float legs = min(monkeyLimb(q,vec2(-0.10,-0.30),knee,0.079),monkeyLimb(q,knee,foot,0.073));
  vec2 heel = vec2(0.27,-0.55-p_kick*0.45);
  legs = min(legs,monkeyLimb(q,vec2(0.075,-0.29),vec2(0.08,-0.49),0.09));
  legs = min(legs,monkeyLimb(q,vec2(0.08,-0.49),heel,0.068));
  float feet = min(length(q-foot)-0.094,length(q-heel)-0.09);
  vec2 t = (q-vec2(-0.16,-0.30))/p_curl;
  float tail = monkeyLimb(t,vec2(0.0),vec2(-0.42,-0.035),0.065);
  vec2 loopPt = t-vec2(-0.42,0.16);
  float hook = max(abs(length(loopPt)-0.195)-0.065,min(loopPt.x,-loopPt.y));
  tail = min(tail,min(hook,monkeyLimb(loopPt,vec2(0.195,0.0),vec2(0.085,-0.044),0.05)))*p_curl;
  float body = min(min(torso,arms),min(legs,tail));
  float d = min(min(face,body),min(hands,feet));
  float faceMask = min(length(m-vec2(0.103,0.035))-0.123,length((h+vec2(0.0,0.096))*vec2(0.71,1.0))-0.148);
  float bib = length((q+vec2(0.008,0.18))*vec2(1.0,0.79))-0.132;
  float pads = min(min(feet,hands)+0.017,min(ear+0.055,bib));
  vec3 fur = mix(c1,c0,0.38+0.58*smoothstep(-0.67,0.38,q.y));
  fur = mix(fur,c0,fillw(face,0.2));
  fur = mix(fur,c2,fillw(min(faceMask,pads),0.09));
  float eyes = length((m-vec2(0.109,0.045))*vec2(1.0,0.8))-max(0.044,0.53*PIXEL);
  float smile = max(abs(length(h+vec2(0.0,0.043))-0.120)-0.018,h.y+0.114);
  float nose = length((h+vec2(0.0,0.054))*vec2(0.72,1.0))-0.032;
  vec3 features = mix(c0,c1*0.16,smoothstep(0.14,0.35,max(c2.r,max(c2.g,c2.b))));
  fur = mix(fur,features,fillw(min(eyes,min(nose,smile)),0.045));
  float rim = 1.0-smoothstep(0.0,0.06,-d);
  fur = mix(fur,c2,rim*(0.27+0.46*p_shine));
  return vec4(inked(fur,d*1.85),fillw(d,0.17));
}`,
});

export const gripLight = defineShape({
  name: 'monkey-grip-light',
  about: 'A four-point spark with a soft pool of light around a handhold.',
  params: { gleam: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = sqrt(q.x)+sqrt(q.y)-0.81;
  float star = fillw(d,0.12);
  float bloom = halo(length(q),0.47)*EDGE*p_gleam;
  return vec4(mix(c0,c1,star),max(star,bloom));
}`,
});
