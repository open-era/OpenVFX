import { defineShape } from '../core/define.ts';

// All poses share the shoulder's coordinate system. Tapered strokes make a continuous
// silhouette across joints, even when the projected wing reverses direction.
const strokes = `
float plume(vec2 q, vec2 a, vec2 b, float root, float tip) {
  vec2 axis = b - a;
  float t = clamp(dot(q-a,axis) / max(0.00001,dot(axis,axis)),0.0,1.0);
  return length(q-a-t*axis) - mix(root,tip,t);
}
float ovalBird(vec2 q, vec2 radii) {
  return (length(q / radii) - 1.0) * min(radii.x,radii.y);
}
`;

export const runner = defineShape({
  name: 'runner-plumage',
  about: 'Streamlined breast, swept tail, pale cheek and pointed bill of a shorebird.',
  params: { reach: 0, tilt: 0 },
  glsl: strokes + `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y - p_tilt*uv.x);
  vec2 skull = vec2(0.47+0.09*p_reach,0.335-0.115*p_reach);
  vec2 h = q-skull;
  float tail = min(plume(q,vec2(-0.24,0.03),vec2(-0.79,0.16),0.128,0.019),
                   plume(q,vec2(-0.28,0.02),vec2(-0.74,0.05),0.105,0.016));
  float chest = ovalBird(q,vec2(0.415,0.222));
  float neck = plume(q,vec2(0.215,0.038),skull,0.175,0.101);
  float head = ovalBird(h,vec2(0.155,0.139));
  float bill = plume(h,vec2(0.103,-0.015),vec2(0.365,-0.047),0.058,0.006);
  float d = min(min(chest,tail),min(bill,min(neck,head)));
  vec3 col = mix(c0,c1,fillw(q.y+0.067-0.45*q.x,0.09));
  col = mix(col,c2,fillw(tail,0.09));
  col = mix(col,c0,fillw(head,0.11));
  col = mix(col,c1,fillw(ovalBird(h-vec2(-0.01,-0.044),vec2(0.124,0.074)),0.08));
  col = mix(col,c2,fillw(bill,0.052));
  float eye = length(h-vec2(0.045,0.028));
  col = mix(col,c1,fillw(eye-0.056,0.04));
  col = mix(col,0.13*c2,fillw(eye-max(0.038,PIXEL*0.53),0.035));
  col = mix(col,c1,fillw(length(h-vec2(0.056,0.041))-0.011,0.012));
  return vec4(inked(col,d*2.4),fillw(d,0.14));
}`,
});

export const flightFan = defineShape({
  name: 'runner-flight-fan',
  about: 'A folding wrist and five separated flight feathers with a contrasting wing bar.',
  params: { spread: 0, beat: 0, span: 1, farSide: 0 },
  glsl: strokes + `vec4 shape(vec2 q) {
  float f = p_farSide;
  float lift = p_spread*p_beat;
  vec2 root = vec2(0.103,0.04);
  vec2 wrist = vec2(-0.19+(0.24+0.23*f)*p_spread,0.075+0.43*lift);
  vec2 end = vec2(-0.65+(0.19+0.45*f)*p_spread,0.11+0.73*lift);
  wrist = root+(wrist-root)*p_span;
  end = root+(end-root)*p_span;
  float cover = plume(q,root,wrist,0.131,0.138);
  float fan = 1.0;
  for (int i=0; i<5; i++) {
    float t = float(i)*0.25;
    vec2 base = mix(wrist,root,t*0.77);
    vec2 tip = end + p_span*vec2(0.235*t-0.15*sin(3.14159*t)*p_spread,
                                -0.134*t-0.48*t*lift);
    fan = min(fan,plume(q,base,tip,0.106,0.017+0.007*t));
  }
  float d = min(cover,fan);
  float bar = plume(q,mix(root,end,0.36),mix(wrist,end,0.39),0.095,0.07);
  vec3 col = mix(c0,c1,fillw(bar,0.08));
  col = mix(col,c2,fillw(cover+0.022,0.14));
  return vec4(inked(col,d*2.6),fillw(d,0.105));
}`,
});

export const runningLeg = defineShape({
  name: 'runner-stride',
  about: 'A bent hock and splayed toes that sweep behind the tail in flight.',
  params: { footX: 0, footY: -0.5, tuck: 0, side: 0 },
  glsl: strokes + `vec4 shape(vec2 q) {
  vec2 foot = vec2(p_footX,p_footY);
  vec2 hip = vec2(-0.04+0.09*p_side,-0.106);
  vec2 hock = mix(hip,foot,0.51) + vec2(-0.115*(1.0-p_tuck),0.04);
  vec2 toe = foot+vec2(0.145-0.262*p_tuck,0.011+0.024*p_tuck);
  float shin = min(plume(q,hip,hock,0.055,0.036),plume(q,hock,foot,0.037,0.031));
  float pad = plume(q,foot,toe,0.039,0.022);
  float d = min(shin,pad);
  return vec4(inked(mix(c0,c1,fillw(pad,0.04)),d*4.0),fillw(d,0.047));
}`,
});
