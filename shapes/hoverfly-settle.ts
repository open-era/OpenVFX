import { defineShape } from '../core/define.ts';

// One mirrored pair with a fixed hinge. In wing coordinates x runs from the root to the tip.
export const hoverflyWings = defineShape({
  name: 'hoverfly-wings',
  about: 'Paired tapered flight membranes with a leading spar and branching veins.',
  params: { sweep: 0.4, chord: 0.2, span: 0.74 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x) - 0.085, uv.y - 0.025);
  vec2 axis = vec2(cos(p_sweep), sin(p_sweep));
  float x = dot(p, axis) / p_span;
  float y = dot(p, vec2(-axis.y, axis.x));
  float t = clamp(x, 0.0, 1.0);
  float width = p_chord * (0.42 + 0.72*t);
  float v = (y - 0.12*t*(1.0-t)) / width;
  float d = (length(vec2(2.0*x-1.0, v))-1.0)*width;
  float spar = abs(v - 0.38*sin(3.14159*t)) * width;
  float fork = abs(v + 1.65*(t-0.36))*width;
  float veins = min(spar, max(fork, (0.36-t)*p_span));
  vec3 membrane = mix(c1, c0, smoothstep(0.13,0.86,t));
  membrane = mix(membrane, c2, 0.78*fillw(veins-0.009,0.065));
  membrane = mix(membrane, c2, 0.85*smoothstep(0.47,0.68,v));
  membrane = mix(membrane, c0, smoothstep(-0.031,-0.01,d));
  return vec4(inked(membrane, d*2.6), fillw(d, 0.22));
}`,
});

export const hoverflyBody = defineShape({
  name: 'hoverfly-body',
  about: 'A striped tapering abdomen, rounded thorax, jointed feet and two clubbed feelers.',
  params: { length: 0.54, feeler: 0.25, stripes: 3 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.0,1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 tip = vec2(0.11 + p_feeler*0.62, 0.35+p_feeler);
  vec2 elbow = vec2(0.14, 0.37+p_feeler*0.68);
  float stem = min(limb(q, vec2(0.075,0.29),elbow),limb(q,elbow,tip));
  float wire = max(0.024, PIXEL*0.59);
  float bulb = length(q-tip)-0.047;
  float legA = min(limb(q,vec2(0.09,0.0),vec2(0.255,-0.075)),limb(q,vec2(0.255,-0.075),vec2(0.29,-0.19)));
  float legB = min(limb(q,vec2(0.10,-0.09),vec2(0.216,-0.205)),limb(q,vec2(0.216,-0.205),vec2(0.229,-0.324)));
  float limbs = min(bulb,min(stem,min(legA,legB))-wire);
  float t = (-q.y+0.055)/p_length;
  float waist = 0.205-0.078*clamp(t,0.0,1.0);
  float belly = (length(vec2(q.x/waist,2.0*t-1.0))-1.0)*waist;
  float thorax = length(q-vec2(0.0,0.014))-0.177;
  float head = (length((q-vec2(0.0,0.23))*vec2(0.82,1.0))-0.187);
  float shell = min(head,min(thorax,belly));
  float d = min(shell,limbs);
  float bands = sin((t-0.37*q.x*q.x/(waist*waist)*0.27)*p_stripes*6.283185);
  vec3 col = mix(c1,c0,smoothstep(-0.21,0.05,bands));
  col = mix(col,c1,0.55*smoothstep(0.06,0.17,q.x));
  col = mix(col,c0,fillw(thorax,0.2));
  col = mix(col,c1,0.65*fillw(head,0.19));
  col = mix(col,c2,0.72*fillw(length((uv-vec2(-0.034,0.024))*vec2(0.8,1.6))-0.052,0.06));
  col = mix(mix(c1,c2,fillw(bulb,0.06)), col, fillw(shell,0.13));
  return vec4(inked(col,d*2.8),fillw(d,0.098));
}`,
});

export const hoverflyEyes = defineShape({
  name: 'hoverfly-eyes',
  about: 'Two oval compound eyes with inset pupils and paired reflections.',
  params: { eye: 0.098 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x)-0.119, uv.y-0.242);
  float d = length(q*vec2(1.06,0.81))-p_eye;
  float pupil = length((q+vec2(0.014,0.009))*vec2(1.0,0.83))-p_eye*0.68;
  vec2 glint = q - vec2(-0.026*sign(uv.x),0.043);
  vec3 col = mix(c0,0.38*c1,fillw(pupil,0.09));
  col = mix(col,c2,fillw(length(glint)-max(0.024,0.58*PIXEL),0.045));
  return vec4(inked(col,d*3.2),fillw(d,0.09));
}`,
});
