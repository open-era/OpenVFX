import { defineShape } from '../core/define.ts';

// Each segment stores projected distance and the height of its front surface.
// The thumb and the pads curl forward out of the plane of the palm.
export const thermalHand = defineShape({
  name: 'thermal-hand',
  about: 'A cupped hand with a moving isotherm over its palm and five pads.',
  params: { fan: 1, front: 0, spread: 0.3, warmth: 1, phase: 0, heat: 0 },
  glsl: `
vec2 pad(vec2 q, vec3 a, vec3 b, float r, float taper) {
  vec2 v = b.xy - a.xy;
  float t = clamp(dot(q - a.xy, v) / dot(v,v), 0.0, 1.0);
  float w = r * (1.0 - taper*t);
  float h = length(q - a.xy - v*t);
  return vec2(h - w, mix(a.z,b.z,t) + sqrt(max(0.0,w*w-h*h)));
}
vec2 joinPad(vec2 a, vec2 b, float k) {
  float h = clamp(0.5 + 0.5*(b.x-a.x)/k,0.0,1.0);
  return vec2(mix(b.x,a.x,h)-k*h*(1.0-h),mix(b.y,a.y,h));
}
vec4 shape(vec2 uv) {
  float f = p_fan;
  vec2 q = uv - vec2(0.084,0.0);
  vec2 palm = (q-vec2(0.0,-0.202)) / vec2(0.363,0.409);
  float oval = length(palm);
  vec2 hand = vec2((oval-1.0)*0.36, 0.159*sqrt(max(0.0,1.0-oval*oval)));
  vec2 knuckle = pad(q,vec3(-0.207,0.028,0.0),vec3(0.222,-0.01,-0.012),0.154,0.09);
  hand = joinPad(hand,knuckle,0.096);
  vec2 wrist = pad(q,vec3(0.014,-0.436,0.0),vec3(0.034,-0.786,0.0),0.224,0.035);
  wrist.x = max(wrist.x,-0.854-q.y+0.52*q.x*q.x);
  hand = joinPad(hand,wrist,0.103);
  vec3 indexTip = vec3(-0.247-0.113*f,0.696,0.098);
  vec3 middleTip = vec3(-0.076-0.028*f,0.805,0.062);
  vec3 ringTip = vec3(0.092+0.068*f,0.722,0.089);
  vec3 smallTip = vec3(0.251+0.176*f,0.523,0.136);
  vec3 thumbTip = vec3(-0.479-0.197*f,0.083,0.214);
  vec2 digits = pad(q,vec3(-0.24,0.056,0.0),indexTip,0.093,0.21);
  digits = joinPad(digits,pad(q,vec3(-0.075,0.073,0.0),middleTip,0.095,0.20),0.026);
  vec2 ringBase = vec2(0.094,0.078);
  vec2 smallBase = vec2(0.24,0.036);
  digits = joinPad(digits,pad(q,vec3(ringBase,0.0),ringTip,0.089,0.21),0.027);
  digits = joinPad(digits,pad(q,vec3(smallBase,0.0),smallTip,0.077,0.22),0.022);
  hand = joinPad(hand,digits,0.055);
  vec2 thumb = pad(q,vec3(-0.171,-0.36,0.08),vec3(-0.481,-0.081,0.162),0.164,0.38);
  thumb = joinPad(thumb,pad(q,vec3(-0.462,-0.104,0.152),thumbTip,0.105,0.20),0.048);
  hand = joinPad(hand,thumb,0.084);
  float d = hand.x;
  vec3 skin = vec3(q,hand.y);
  float tips = min(min(distance(skin,indexTip),distance(skin,middleTip)),
                   min(distance(skin,ringTip),min(distance(skin,smallTip),distance(skin,thumbTip))));
  float grain = vnoise(q*8.0 + vec2(p_phase,p_front*0.65))-0.5;
  float thick = smoothstep(0.0,0.096,-d);
  float pads = 1.0-smoothstep(0.07,0.198,tips);
  vec2 heel = q-vec2(-0.151,-0.264);
  float mound = 1.0-smoothstep(0.04,0.335,length(vec2(heel.x+0.33*heel.y,0.79*heel.y)));
  float joints = smoothstep(0.14,0.26,q.y)*(1.0-pads)*pow(0.5+0.5*cos(31.0*q.y+4.2*q.x),4.0);
  float hollow = 1.0-smoothstep(0.0,0.203,length(q-vec2(0.038,-0.072)));
  float fold = abs(q.y-0.015+0.57*(q.x-0.086)*(q.x-0.086));
  float crease = 1.0-smoothstep(0.0,0.027,fold);
  float body = 0.32*thick + 0.20*hand.y + 0.25*pads + 0.33*mound - 0.12*hollow + 0.13*grain - 0.12*crease - 0.14*joints;
  float reach = distance(skin,vec3(-0.052,-0.679,0.155)) - 0.138*body + 0.11*grain;
  float wave = 1.0-smoothstep(0.0,p_spread,abs(reach-p_front));
  float behind = 1.0-smoothstep(p_front-0.1,p_front+0.12,reach);
  float heat = p_warmth*(body + 0.51*wave + 0.21*behind);
  float shade = 0.57+0.43*smoothstep(0.0,0.062,-d);
  if (p_heat < 0.5) {
    vec3 cold = mix(c0,c1,smoothstep(0.04,0.65,body+0.19*behind));
    return vec4(inked(cold*shade,d*2.5),fillw(d,0.18));
  }
  float edge = max(d+0.009,(0.43-heat)*0.16);
  vec3 warm = mix(c0,c1,smoothstep(0.43,0.83,heat));
  warm = mix(warm,c2,smoothstep(0.81,1.29,heat));
  float contour = 1.0-smoothstep(0.008,0.046,abs(heat-0.81));
  return vec4(mix(warm,c2,0.28*contour),fillw(edge,0.17));
}`,
});
