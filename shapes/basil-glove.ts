import { defineShape } from '../core/define.ts';

export const basilGlove = defineShape({
  name: 'basil-glove',
  about: 'A gardening glove under the moving silhouette of opposite pairs of basil leaves.',
  params: { layer: 0, cuff: 0.24, blade: 1, breadth: 0.32, shade: 0.8, bare: 0, slide: 0, lean: 0.52, flex: 0, curl: 0 },
  glsl: `
float gloveBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float gloveLine(vec2 p, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.0,1.0));
}
// The broad shoulder is near the petiole. The two sides meet at a drawn-out point.
vec2 basilBlade(vec2 p, vec2 base, float angle, float span, float bend) {
  vec2 axis = vec2(cos(angle),sin(angle));
  vec2 v = p-base;
  float t = dot(v,axis)/span;
  float s = clamp(t,0.0,1.0);
  float y = dot(v,vec2(-axis.y,axis.x)) - bend*span*s*s;
  float w = p_breadth * span * sqrt(max(0.0,4.0*s*(1.0-s))) * (1.26-0.74*s);
  w *= 1.0+0.036*sin(29.0*s+3.0*y);
  float d = max(abs(y)-w,span*max(-t,t-1.0));
  return vec2(d,abs(y)+0.012*s+max(0.0,d+0.014));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(0.984*uv.x-0.178*uv.y,0.178*uv.x+0.984*uv.y)-vec2(0.055,0.0);
  float palm = gloveBox(vec2(q.x*(1.0-0.27*q.y),q.y+0.19),vec2(0.426,0.454),0.186);
  float fingers = gloveLine(q,vec2(-0.294,0.10),vec2(-0.35,0.675))-0.099;
  fingers = min(fingers,gloveLine(q,vec2(-0.075,0.14),vec2(-0.088,0.786))-0.105);
  fingers = min(fingers,gloveLine(q,vec2(0.141,0.13),vec2(0.164,0.69))-0.098);
  fingers = min(fingers,gloveLine(q,vec2(0.327,0.085),vec2(0.399,0.512))-0.087);
  float thumb = gloveLine(q,vec2(-0.235,-0.361),vec2(-0.716,0.076))-0.125;
  float band = gloveBox(q-vec2(0.0,-0.86+0.5*p_cuff),vec2(0.361,0.5*p_cuff),0.045);
  float wrist = gloveBox(q+vec2(0.0,0.561),vec2(0.318,0.195),0.078);
  float cloth = min(min(palm,wrist),min(fingers,thumb));
  float edge = min(cloth,band);
  float caps = min(1.0-smoothstep(0.145,0.17,length(q-vec2(-0.716,0.076))),1.0);
  caps = max(caps,smoothstep(0.45,0.47,q.y+0.06*abs(q.x)+0.145*step(0.278,q.x)));
  float ridge = smoothstep(0.46,0.93,cos(106.0*q.x));
  vec3 canvas = mix(c0,c2,0.32+0.16*q.y+0.07*sin(97.0*q.x)*sin(92.0*q.y));
  float pad = gloveBox(q+vec2(0.0,0.18),vec2(0.303,0.302),0.145);
  float stitch = step(0.0,cos(42.0*atan(q.y+0.18,q.x+0.0001)));
  canvas = mix(canvas,c2,0.36*fillw(pad,0.08));
  canvas = mix(canvas,c1,0.62*stitch*stroke(pad+0.028,0.012));
  canvas = mix(canvas,c1,0.78*caps);
  canvas = mix(canvas,c1,0.51*smoothstep(-0.095,-0.012,cloth));
  vec3 knit = mix(c1,c0,0.16+0.38*ridge);
  knit = mix(knit,c2,stroke(band+0.041,0.014));
  canvas = mix(canvas,knit,fillw(band,0.06));
  if (p_layer < 0.5) return vec4(inked(canvas,edge*2.2),fillw(edge,0.095));

  // The palm stands just proud of the bench, bending the shadow at its rolled edge.
  float relief = (1.0-p_bare)*(1.0-smoothstep(-0.16,0.0,edge));
  vec2 v = uv-vec2(p_slide,0.035+p_slide*0.29)+relief*vec2(0.031,-0.025);
  vec2 b = vec2(cos(p_lean)*v.x-sin(p_lean)*v.y,sin(p_lean)*v.x+cos(p_lean)*v.y);
  b.x -= b.y*b.y*0.17;
  float d = gloveLine(b,vec2(0.0,-0.69),vec2(0.0,0.285))-0.016;
  float vein = 1.0;
  if (p_layer < 1.5) {
    d = min(d,gloveLine(b,vec2(0.0,-0.342),vec2(-0.091,-0.286))-0.011);
    d = min(d,gloveLine(b,vec2(0.0,-0.342),vec2(0.086,-0.27))-0.011);
    d = min(d,gloveLine(b,vec2(0.0,0.04),vec2(-0.077,0.09))-0.011);
    d = min(d,gloveLine(b,vec2(0.0,0.04),vec2(0.081,0.098))-0.011);
  } else {
    vec2 a = basilBlade(b,vec2(-0.081,-0.292),2.97+p_flex,0.51*p_blade,-0.13+p_curl);
    vec2 h = basilBlade(b,vec2(0.075,-0.28),0.21+p_curl,0.5*p_blade,0.12-p_flex);
    vec2 j = basilBlade(b,vec2(-0.067,0.083),2.67-p_curl,0.44*p_blade,0.09+p_flex);
    vec2 k = basilBlade(b,vec2(0.069,0.087),0.54+p_flex,0.405*p_blade,-0.13+p_curl);
    vec2 m = basilBlade(b,vec2(0.0,0.249),1.66+p_curl,0.371*p_blade,0.12+p_flex);
    d = min(min(a.x,h.x),min(min(j.x,k.x),m.x));
    vein = min(min(a.y,h.y),min(min(j.y,k.y),m.y));
  }
  float onCloth = (1.0-p_bare)*fillw(edge,0.06);
  float midrib = (1.0-smoothstep(0.006,0.017,vein));
  vec3 umbra = mix(mix(c1,c0,0.19),canvas,onCloth*0.66);
  umbra *= 1.0-p_shade*(0.89-0.24*midrib);
  float cover = fillw(d,0.076)*(1.0-smoothstep(0.83,0.972,length(uv)));
  float density = mix(0.56+0.25*p_bare,1.0,onCloth);
  if (EDGE < 0.2) density = 1.0;
  return vec4(umbra,cover*density);
}`,
});
