import { defineShape } from '../core/define.ts';

// Tapered strokes give the twigs, primaries and tail feathers a common cut-paper edge.
const strokes = `
float quill(vec2 q, vec2 a, vec2 b, float r, float tip) {
  vec2 v = b - a;
  float f = clamp(dot(q-a, v) / max(dot(v,v), 0.0001), 0.0, 1.0);
  return length(q-a-f*v) - mix(r,tip,f);
}
float oval(vec2 q, vec2 radii) {
  return (length(q/radii)-1.0)*min(radii.x,radii.y);
}`;

export const flitTwig = defineShape({
  name: 'flit-twig', about: 'Forked perch with a springy tip and paired lanceolate leaves.',
  params: { side: 1, curl: 0.1, leaf: 1 },
  glsl: `${strokes}
float blade(vec2 q, vec2 a, vec2 v, float w) {
  vec2 axis = normalize(v);
  vec2 p = vec2(dot(q-a,axis), dot(q-a,vec2(-axis.y,axis.x)));
  float t = p.x/length(v);
  return max(abs(p.y - w*t*(1.0-t)) - 4.0*w*t*(1.0-t), max(-p.x,p.x-length(v)));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*p_side, uv.y);
  vec2 fork = vec2(-0.42,-0.12);
  vec2 bud = vec2(0.49,0.075+p_curl);
  float wood = quill(q, vec2(-0.83,-0.62),fork,0.1,0.065);
  wood = min(wood,quill(q, fork,vec2(-0.16,-0.055),0.07,0.051));
  wood = min(wood,quill(q, vec2(-0.16,-0.055),vec2(0.24,-0.043),0.064,0.054));
  wood = min(wood,quill(q, vec2(0.24,-0.043),bud,0.054,0.033));
  wood = min(wood,quill(q, fork, vec2(-0.64,0.17),0.052,0.028));
  wood = min(wood,quill(q, vec2(-0.22,-0.08), vec2(0.03,-0.34),0.046,0.029));
  float leaves = blade(q, vec2(-0.56,0.065),vec2(-0.34,0.12)*p_leaf,0.087*p_leaf);
  leaves = min(leaves,blade(q, vec2(-0.61,0.13),vec2(-0.05,0.3)*p_leaf,0.09*p_leaf));
  leaves = min(leaves,blade(q, vec2(-0.07,-0.245),vec2(0.36,-0.04)*p_leaf,0.092*p_leaf));
  leaves = min(leaves,blade(q, vec2(0.01,-0.32),vec2(0.17,-0.29)*p_leaf,0.096*p_leaf));
  float tips = blade(q,bud,vec2(0.31,0.1)*p_leaf,0.078*p_leaf);
  tips = min(tips,blade(q,bud,vec2(0.08,0.26)*p_leaf,0.077*p_leaf));
  float d = min(wood,min(leaves,tips));
  vec3 col = mix(c0,c1,fillw(leaves,0.12));
  col = mix(col,c2,fillw(tips,0.12));
  return vec4(inked(col,d*2.6),fillw(d,0.17));
}`,
});

export const flitBird = defineShape({
  name: 'flit-bird', about: 'Round songbird with a bib, eye stripe, split tail and feet that tuck up in flight.',
  params: { tuck: 0, tail: 0.7, dip: 0, nod: 0, flick: 0 },
  glsl: `${strokes}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y += p_dip - q.x*p_nod;
  vec2 end = vec2(-p_tail,0.062-0.095*p_tuck+p_flick);
  float tail = quill(q,vec2(-0.2,-0.06),end,0.08,0.035);
  tail = min(tail,quill(q,vec2(-0.17,-0.08),end+vec2(0.08,-0.095),0.071,0.031));
  float foot = 1.0;
  for(int i=0;i<2;i++) {
    vec2 ankle = vec2(0.17*float(i)-0.082-0.16*p_tuck,-0.40+0.32*p_tuck);
    foot = min(foot,quill(uv,vec2(0.14*float(i)-0.057,-0.13-p_dip),ankle,0.025,0.018));
    foot = min(foot,quill(uv,ankle-vec2(0.04,0.01),ankle+vec2(0.078,-0.02),0.022,0.014));
  }
  vec2 h = q - vec2(0.21+0.066*p_tuck,0.19-0.085*p_tuck);
  float bill = quill(h,vec2(0.155,-0.018),vec2(0.36,-0.035),0.066,0.005);
  float body = oval(q,vec2(0.355,0.247));
  float head = length(h)-0.217;
  float plumage = min(body,head);
  float d = min(min(foot,tail),min(bill,plumage));
  vec3 col = mix(c1,c2,fillw(min(foot,bill),0.08));
  float bib = oval(q-vec2(0.162,-0.16),vec2(0.27,0.255));
  vec3 coat = mix(c0,c2,fillw(bib,0.22));
  float mask = quill(h,vec2(-0.14,-0.023),vec2(0.168,0.024),0.078,0.046);
  coat = mix(coat,c1,fillw(mask,0.085));
  vec2 eye = h-vec2(0.064,0.044);
  coat = mix(coat,c2,fillw(length(eye)-0.069,0.06));
  coat = mix(coat,c1*0.14,fillw(length(eye)-max(0.049,0.54*PIXEL),0.044));
  coat = mix(coat,c2,fillw(length(eye-vec2(0.015,0.016))-0.016,0.018));
  col = mix(col,coat,fillw(plumage,0.18));
  return vec4(inked(col,d*2.2),fillw(d,0.17));
}`,
});

export const flitWing = defineShape({
  name: 'flit-wing', about: 'A shoulder swings a fan of four staggered flight feathers around its wrist.',
  params: { angle: 0, spread: 0, reach: 0.7, dip: 0 },
  glsl: `${strokes}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-0.016,0.026-p_dip);
  float a = p_angle;
  vec2 axis = vec2(-cos(a),sin(a));
  vec2 crossAxis = vec2(axis.y,-axis.x);
  vec2 v = vec2(dot(q,axis),dot(q,crossAxis));
  float l = mix(0.47,p_reach,p_spread);
  float w = 0.123 + 0.038*p_spread;
  vec2 wrist = vec2(0.39*l,0.08*p_spread);
  float fan = quill(v,vec2(0.0),wrist,w,w*0.96);
  for(int i=0;i<4;i++) {
    float j = float(i)/3.0;
    vec2 tip = vec2(l*(0.97-0.31*j*j),wrist.y+(0.08-0.32*j)*(0.28+0.72*p_spread));
    fan = min(fan,quill(v,wrist+vec2(0.0,(0.36-j)*w),tip,0.098,0.042));
  }
  float covert = quill(v,vec2(0.0),wrist,0.116,0.075);
  vec3 col = mix(c0,c1,fillw(covert,0.1));
  float bar = abs(v.x-0.41*l+0.35*(v.y-wrist.y))-0.026;
  col = mix(col,c2,fillw(bar,0.05));
  return vec4(inked(col,fan*1.8),fillw(fan,0.14));
}`,
});
