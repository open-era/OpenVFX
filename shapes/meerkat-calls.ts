import { defineShape } from '../core/define.ts';

export const meerkat = defineShape({
  name: 'meerkat-sentry',
  about: 'Upright lookout with a sweeping tail, folded paws, dark eye patches and a calling muzzle.',
  params: { face: 1, call: 0, glance: 0, lean: 0 },
  glsl: `float oval(vec2 q, float x, float y, float w, float h) {
  return (length((q - vec2(x,y)) / vec2(w,h)) - 1.0) * min(w,h);
}
float limb(vec2 q, vec2 a, vec2 b, float r, float tip) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / dot(v,v), 0.0, 1.0);
  return length(q - a - t*v) - mix(r,tip,t);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_face, uv.y);
  q.x -= p_lean * (q.y + 0.88);
  vec3 mask = c1 * 0.25;
  vec3 cream = mix(c0,c2,0.85);
  // The tail braces the hindquarters. The dark tip turns up off the ground.
  float tail = limb(q,vec2(-0.1,-0.56),vec2(-0.46,-0.76),0.105,0.063);
  tail = min(tail,limb(q,vec2(-0.46,-0.76),vec2(-0.73,-0.81),0.064,0.041));
  tail = min(tail,limb(q,vec2(-0.73,-0.81),vec2(-0.88,-0.75),0.042,0.019));
  vec3 col = mix(mask,c1,smoothstep(-0.76,-0.64,q.x));
  float feet = min(oval(q,-0.116,-0.827,0.12,0.053),oval(q,0.147,-0.827,0.126,0.054));
  col = mix(col,mask,fillw(feet,0.08));
  float body = oval(q,-0.035,-0.39,0.239,0.424);
  body = min(body,limb(q,vec2(-0.024,-0.28),vec2(0.038,0.435),0.203,0.136));
  body = min(body,oval(q,-0.112,-0.596,0.158,0.207));
  float bib = oval(q,0.072,-0.17,0.147,0.54);
  float stripes = abs(fract((q.y - 0.53*q.x)*7.3)-0.5);
  vec3 fur = mix(c1,c0,smoothstep(-0.22,0.06,q.x));
  fur = mix(fur,mask,0.52*step(q.x,-0.11)*step(stripes,0.16)*step(-0.48,q.y));
  fur = mix(fur,cream,fillw(bib,0.3));
  col = mix(col,fur,fillw(body,0.36));
  // Two little bent forelegs, with the claws tucked towards the belly.
  vec2 paw = vec2(abs(q.x-0.023),q.y-0.054*p_call);
  float arm = limb(paw,vec2(0.128,0.069),vec2(0.195,-0.079),0.058,0.046);
  arm = min(arm,limb(paw,vec2(0.195,-0.079),vec2(0.096,-0.19),0.048,0.034));
  col = mix(col,mix(mask,c1,smoothstep(-0.17,-0.08,paw.y)),fillw(arm,0.1));
  float d = min(min(body,tail),min(arm,feet));
  vec2 h = q - vec2(0.047,0.51 + 0.066*p_call);
  h = rot2(-p_glance - 0.17*p_call) * h;
  float ear = min(oval(h,-0.254,0.099,0.077,0.092),oval(h,0.21,0.117,0.069,0.082));
  col = mix(col,mix(c1,mask,fillw(ear+0.024,0.05)),fillw(ear,0.09));
  float skull = min(oval(h,-0.013,0.04,0.268,0.211),oval(h,0.034,-0.047,0.228,0.157));
  float snout = oval(h,0.123,-0.079,0.168,0.099);
  float jaw = oval(h,0.105,-0.128-0.062*p_call,0.122,0.077);
  float head = min(skull,min(snout,jaw));
  vec3 face = mix(c1,c0,smoothstep(-0.26,0.025,h.x));
  face = mix(face,cream,fillw(min(jaw,snout),0.15));
  vec2 eye = vec2(abs(h.x-0.057),h.y);
  float eyeMask = oval(eye,0.136,0.028,0.09,0.084);
  face = mix(face,mask,fillw(eyeMask,0.13));
  float catchlight = oval(eye,0.121,0.045,0.026,0.031);
  face = mix(face,c2,fillw(catchlight,0.04));
  float nose = oval(h,0.184,-0.042,0.063,0.043);
  float mouth = oval(h,0.133,-0.116-0.024*p_call,0.073,0.012+0.052*p_call);
  face = mix(face,mask,fillw(min(nose,mouth),0.06));
  col = mix(col,face,fillw(head,0.31));
  d = min(d,min(ear,head));
  return vec4(inked(col,d*2.8),fillw(d,0.24));
}`,
});
