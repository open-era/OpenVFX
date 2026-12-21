import { defineShape } from '../core/define.ts';

// The wrist leads the outer primaries. Each quill swings around the same shoulder.
export const owlWings = defineShape({
  name: 'owl-flight-wings',
  about: 'Arched wings with a lagging fan of barred flight feathers.',
  params: { beat: 0, curl: 0, span: 1 },
  glsl: `float quill(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  float k = clamp(dot(q-a,v)/dot(v,v),0.0,1.0);
  return length(q-a-k*v)-r*(1.0-0.57*k*k);
}
vec4 shape(vec2 uv) {
  float side = sign(uv.x);
  vec2 q = vec2(abs(uv.x)/p_span, uv.y);
  q.x *= 1.0 + 0.09*side + 0.09*p_beat*p_beat;
  q.y -= 0.06*side*q.x;
  float d = 2.0;
  vec3 col = c0;
  for (int i=0; i<7; i++) {
    float f = float(i)/6.0;
    vec2 tip = vec2(0.34 + 0.49*f, -0.29 + 0.39*f + 0.10*sin(3.14*f));
    tip.y += tip.x*(0.61*p_beat + 0.21*p_curl*f);
    vec2 root = vec2(0.09 + 0.27*f, 0.015 + 0.16*f);
    root.y += root.x*0.49*p_beat;
    float feather = quill(q,root,tip,0.105);
    float band = length(q-root)/length(tip-root);
    float bars = smoothstep(0.66,0.69,band)-smoothstep(0.78,0.81,band);
    vec3 vane = mix(c0,c1,0.24+0.60*bars);
    vane = mix(vane,c2,0.78*smoothstep(0.91,0.97,band));
    col = mix(col,vane,fillw(feather,0.13));
    d = min(d,feather);
  }
  float x = q.x;
  float y = q.y - 0.49*x*p_beat - 0.145*sin(5.4*x);
  float mantle = (length(vec2((x-0.245)/0.34,y/0.153))-1.0)*0.153;
  vec3 cover = mix(c1,c2,smoothstep(0.05,0.15,y));
  col = mix(col,cover,fillw(mantle,0.24));
  d = min(d,mantle);
  return vec4(inked(col,2.2*d),fillw(d,0.25));
}`,
});

export const owlMask = defineShape({
  name: 'owl-flight-mask',
  about: 'A short fan tail, spotted breast, ear tufts and paired facial discs with a hooked bill.',
  params: { gaze: 0 },
  glsl: `float ovalOwl(vec2 p, vec2 r) {
  return (length(p/r)-1.0)*min(r.x,r.y);
}
vec4 shape(vec2 uv) {
  vec2 t = uv + vec2(0.49,0.28);
  t.y -= 0.33*t.x;
  float tail = ovalOwl(t,vec2(0.38,0.16));
  vec2 b = uv + vec2(0.09,0.19);
  float breast = ovalOwl(b,vec2(0.53,0.35));
  float d = min(breast,tail);
  vec3 col = mix(c0,c1,fillw(breast,0.38));
  float bib = ovalOwl(b-vec2(0.1,-0.04),vec2(0.33,0.28));
  col = mix(col,c2,fillw(bib,0.25));
  vec2 spot = vec2(abs(b.x-0.07)-0.12,b.y+0.19);
  col = mix(col,c0,fillw(ovalOwl(spot,vec2(0.045,0.063)),0.06));
  vec2 h = uv - vec2(0.18,0.095);
  vec2 q = vec2(abs(h.x),h.y);
  float head = ovalOwl(q,vec2(0.52,0.46));
  float tuft = max(abs(q.x-0.32-0.26*q.y)-0.38*(0.61-q.y),0.20-q.y);
  head = min(head,tuft);
  d = min(d,head);
  col = mix(col,c0,fillw(head,0.42));
  vec2 eye = q-vec2(0.207,0.0);
  float mask = min(ovalOwl(eye,vec2(0.244,0.30)),ovalOwl(q+vec2(0.0,0.18),vec2(0.26,0.20)));
  col = mix(col,c2,fillw(mask,0.26));
  float iris = length(eye)-0.158;
  col = mix(col,c0,fillw(iris,0.15));
  col = mix(col,c1,fillw(iris+0.032,0.12));
  vec2 pupil = eye - vec2(sign(h.x)*p_gaze,0.01);
  col = mix(col,c0*0.12,fillw(length(pupil)-0.090,0.09));
  col = mix(col,c2,fillw(length(pupil-vec2(-0.024,0.038))-0.032,0.035));
  float bill = max(q.x-0.50*(0.30+q.y),q.y+0.11);
  col = mix(col,c0,fillw(bill,0.09));
  return vec4(inked(col,d*1.6),fillw(d,0.45));
}`,
});
