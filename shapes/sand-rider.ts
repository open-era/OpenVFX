import { defineShape } from '../core/define.ts';

export const sandRider = defineShape({
  name: 'sand-rider',
  about: 'A crouched figure sculpted from stratified, stippled sand, with a leading heel and two balancing arms.',
  params: { bend: 0, balance: 0, grain: 1 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float r, float t) {
  vec2 v = b - a;
  float f = clamp(dot(q-a,v) / dot(v,v), 0.0, 1.0);
  return length(q-a-v*f) - mix(r,t,f);
}
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.82);
  vec2 hip = vec2(-0.12, 0.49 - p_bend);
  vec2 chest = hip + vec2(-0.19 + p_balance, 0.49 - 0.32*p_bend);
  vec2 head = chest + vec2(0.035, 0.365);
  vec2 knee = vec2(0.245, 0.51 - 0.28*p_bend);
  vec2 elbow = chest + vec2(0.36, -0.055 + p_balance);
  vec2 palm = elbow + vec2(0.30, 0.145 + 0.8*p_balance);
  vec2 back = chest + vec2(-0.31, -0.22);
  vec2 drag = vec2(-0.78, 0.39 - p_bend - p_balance);
  float arm = min(limb(q,chest,back,0.117,0.083),limb(q,back,drag,0.085,0.093));
  float leg = min(limb(q,hip,vec2(-0.44,0.33),0.16,0.115),limb(q,vec2(-0.44,0.33),vec2(-0.28,0.09),0.12,0.087));
  leg = min(leg,limb(q,vec2(-0.34,0.08),vec2(-0.13,0.075),0.078,0.075));
  float farSide = min(arm,leg);
  float body = limb(q,hip,chest,0.18,0.214);
  float face = length((q-head)*vec2(1.0,0.94))-0.224;
  body = min(body,min(face,limb(q,chest,head,0.115,0.105)));
  float reach = min(limb(q,chest,elbow,0.128,0.09),limb(q,elbow,palm,0.09,0.078));
  reach = min(reach,length(q-palm)-0.099);
  float lead = min(limb(q,hip,knee,0.16,0.125),limb(q,knee,vec2(0.59,0.09),0.126,0.083));
  lead = min(lead,limb(q,vec2(0.59,0.09),vec2(0.75,0.16),0.09,0.078));
  float front = min(min(reach,lead),body);
  vec2 cell = floor((q + PLAY) * (44.0 / p_grain));
  float grit = hash21(cell);
  float d = min(front,farSide) + (grit-0.5)*0.029*p_grain;
  float strata = sin(24.0*q.y + 3.4*sin(4.0*q.x+PLAY));
  float shade = smoothstep(-0.14,-0.025,front) * 0.38 + 0.12*strata;
  shade += 0.52*step(0.0,front) + 0.32*step(0.93,grit);
  vec3 sand = mix(c0,c1,clamp(shade,0.0,1.0));
  float rim = min(front,farSide) - min(limb(q-vec2(-0.035,0.046),hip,chest,0.18,0.214), length(q-head-vec2(-0.035,0.046))-0.224);
  sand = mix(sand,c2,0.62*step(0.033,rim) + 0.36*step(grit,0.095));
  vec2 eye = q-head-vec2(0.084,0.014);
  eye.x = abs(eye.x) - 0.069;
  float socket = length(eye*vec2(1.25,0.78))-max(0.044,PIXEL*0.64);
  sand = mix(sand,c1*0.32,fillw(socket,0.07));
  return vec4(inked(sand,d),fillw(d,0.28));
}`,
});
