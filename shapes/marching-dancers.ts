import { defineShape } from '../core/index.ts';

export const chorusStep = defineShape({
  name: 'chorus-step',
  about: 'A plumed dancer in profile with a flared tunic, gloves and pointed boots.',
  params: { x: 0, height: 1, phase: 0, lift: 0.62, arms: 1, hem: 0.34, bounce: 0.06, stride: 0.36 },
  glsl: `float strokeLimb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 v = b - a;
  float t = clamp(dot(p-a,v) / max(dot(v,v),0.0001), 0.0, 1.0);
  return length(p-a-v*t) - mix(ra,rb,t);
}
vec4 shape(vec2 uv) {
  float h = max(p_height,0.0001);
  vec2 q = (uv*vec2(ASPECT,1.0)-vec2(p_x,-0.75))/h - vec2(0.0,0.92);
  if (abs(q.x)>1.18 || q.y>1.5 || q.y< -1.12 || p_height<0.001) return vec4(c0,0.0);
  float swing = cos(p_phase);
  float kick = sin(p_phase);
  vec2 hip = vec2(-0.03,p_bounce);
  float body = 3.0;
  vec3 paint = c1;
  for (int j=0; j<2; j++) {
    float side = j==0 ? -1.0 : 1.0;
    float up = max(-kick*side,0.0);
    float point = smoothstep(0.64,0.99,up);
    vec2 heel = vec2(side*swing*p_stride + up*0.42 + point*0.32,-0.92 + up*p_lift);
    vec2 knee = mix(hip,heel,0.49) + vec2(0.055+0.27*up,0.14*up)*(1.0-0.86*point);
    float thigh = strokeLimb(q,hip,knee,0.118,0.084);
    float shin = strokeLimb(q,knee,heel,0.084,0.064);
    vec2 toe = heel + vec2(0.16,-0.018-0.048*up);
    float boot = min(strokeLimb(q,heel,toe,0.081,0.05),strokeLimb(q,heel,mix(heel,knee,0.68),0.067,0.10));
    float leg = min(thigh,min(boot,shin));
    if (leg<0.0 || leg<body) paint = boot<0.0 ? c1 : mix(c0,c2,j==0 ? 0.12 : 0.58);
    body = min(body,leg);
  }
  vec2 p = q-hip;
  vec2 shoulder = vec2(0.048,0.405);
  for (int j=0; j<2; j++) {
    float side = j==0 ? -1.0 : 1.0;
    float sweep = (0.54 + 0.40*side*swing)*p_arms;
    vec2 elbow = shoulder+vec2(side*0.31,0.27*sweep-0.17);
    vec2 hand = elbow+vec2(side*(0.24-0.13*sweep),0.45*sweep-0.10);
    float sleeve = strokeLimb(p,shoulder,elbow,0.11,0.074);
    float glove = min(strokeLimb(p,elbow,hand,0.064,0.053),length(p-hand)-0.084);
    if (sleeve<0.0 || sleeve<body) paint = c0;
    body = min(body,sleeve);
    if (glove<0.0 || glove<body) paint = c2;
    body = min(body,glove);
  }
  float head = length((p-vec2(0.085,0.679))*vec2(1.03,0.93))-0.143;
  float neck = strokeLimb(p,shoulder,vec2(0.081,0.605),0.074,0.062);
  float face = min(neck,min(head,length(p-vec2(0.211,0.667))-0.044));
  if (face<0.0 || face<body) paint = c2;
  body = min(body,face);
  float hat = min(strokeLimb(p,vec2(0.06,0.784),vec2(0.038,0.902),0.154,0.168),
                  strokeLimb(p,vec2(-0.08,0.762),vec2(0.303,0.762),0.043,0.026));
  float plume = strokeLimb(p,vec2(0.074,0.976),vec2(-0.171-0.046*swing,1.19),0.033,0.093);
  if (hat<0.0 || hat<body) paint = abs(p.y-0.812)<0.034 ? c2 : c0;
  body = min(body,hat);
  if (plume<0.0 || plume<body) paint = c2;
  body = min(body,plume);
  float jacket = strokeLimb(p,vec2(0.0,0.04),shoulder,0.112,0.154);
  float fold = p.y + 0.11*p.x + 0.16*p.x*p.x;
  float skirt = max(abs(p.x+0.045)-mix(p_hem,0.098,clamp((fold+0.185)/0.28,0.0,1.0)),abs(fold+0.045)-0.14);
  float dress = min(jacket,skirt);
  if (dress<0.0 || dress<body) {
    paint = fold < -0.119 || abs(p.y-0.106)<0.033 ? c2 : c0;
    if (abs(p.y-0.332+0.75*p.x)<0.048) paint = c1;
  }
  body = min(body,dress);
  return vec4(inked(paint,body*1.55), fillw(body*h,0.09*h));
}`,
});
