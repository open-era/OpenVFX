import { defineShape } from '../core/define.ts';

const tools = `
float bar(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b-a;
  return length(q-a-v*clamp(dot(q-a,v)/dot(v,v),0.0,1.0))-r;
}
float boxD(vec2 q, vec2 halfBox) {
  vec2 d = abs(q)-halfBox;
  return length(max(d,0.0))+min(max(d.x,d.y),0.0);
}
`;

export const muleSpan = defineShape({
  name: 'mule-span', about: 'A suspended plank road with paired timber anchors, rope and lashings.',
  params: { span: 3.6, sag: 0.55, rail: 1.1, boards: 22 },
  glsl: `${tools}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv.x)*vec2(p_span,0.0)+vec2(0.0,uv.y*2.0);
  float t = q.x/(0.88*p_span);
  float y = q.y+0.65-p_sag*min(1.0,t*t);
  float outer = q.x-0.965*p_span;
  float dx = q.x-0.88*p_span;
  float postY = q.y+0.65-p_sag;
  float tower = boxD(vec2(dx,postY-0.32*p_rail),vec2(0.105,0.85*p_rail));
  float brace = bar(vec2(dx,postY),vec2(0.0,-0.5*p_rail),vec2(-0.53,-0.15),0.056);
  float rail = p_rail*(0.26+0.74*t*t);
  float rope = max(abs(y-rail)-max(0.056,1.12*PIXEL),dx);
  float knot = abs(fract(t*6.0+0.5)-0.5)*0.147*p_span;
  float ties = max(max(knot-max(0.033,0.54*p_span*PIXEL),abs(y-rail*0.5)-rail*0.5),dx);
  float beam = max(abs(y+0.155)-0.085,outer);
  float seam = abs(fract((uv.x+1.0)*0.5*p_boards)-0.5);
  float planks = max(max(abs(y+0.045)-0.065,outer), (seam-0.45)*2.0*p_span/p_boards);
  float wraps = max(abs(dx)-0.145,min(abs(postY-p_rail)-0.064,abs(postY+0.2)-0.06));
  float d = min(min(beam,planks),min(min(tower,brace),min(min(ties,rope),wraps)));
  vec3 rgb = mix(c0,c1,fillw(ties,0.04));
  rgb = mix(rgb,c2,fillw(rope,0.06));
  rgb = mix(rgb,c0,fillw(tower,0.08));
  rgb = mix(rgb,c1,fillw(planks,0.07));
  rgb = mix(rgb,c2,fillw(min(wraps,max(planks,abs(y)-0.025)),0.04));
  return vec4(rgb,fillw(d*0.43,0.035));
}`,
});

export const packMule = defineShape({
  name: 'pack-mule', about: 'A long-eared mule with a nodding muzzle and four alternating, jointed legs.',
  params: { beat: 0, bob: 0, stride: 0.17 },
  glsl: `${tools}
vec4 shape(vec2 uv) {
  vec2 q = uv-vec2(0.0,p_bob);
  float body = bar(q,vec2(-0.38,-0.015),vec2(0.29,0.0),0.222);
  float neck = bar(q,vec2(0.32,0.0),vec2(0.54,0.39),0.133);
  float withers = bar(q,vec2(0.20,0.12),vec2(0.49,0.37),0.10);
  float tail = bar(q,vec2(-0.50,0.08),vec2(-0.70,-0.09),0.046);
  tail = min(tail,bar(q,vec2(-0.70,-0.09),vec2(-0.76-0.085*sin(p_beat),-0.39),0.052));
  vec2 h = q-vec2(0.54,0.39+0.038*sin(p_beat));
  float head = min(length(h)-0.168,bar(h,vec2(0.06,0.0),vec2(0.25,-0.15),0.108));
  float ears = min(bar(h,vec2(-0.065,0.09),vec2(-0.20,0.39),max(0.049,0.56*PIXEL)),
                   bar(h,vec2(0.018,0.10),vec2(0.071,0.36),max(0.043,0.51*PIXEL)));
  float front = 2.0;
  float back = 2.0;
  float shoes = 2.0;
  for(int i=0;i<4;i++) {
    float side = i<2 ? -1.0 : 1.0;
    float phase = p_beat + (i==0 || i==3 ? 0.0 : 3.141593) + side*0.42;
    float lift = max(0.0,cos(phase));
    vec2 hip = vec2(side*0.35,-0.11);
    vec2 foot = vec2(hip.x+p_stride*sin(phase),-0.736-p_bob+0.135*lift);
    vec2 knee = mix(hip,foot,0.53)+vec2(side*(0.045+lift*0.08),0.0);
    float leg = min(bar(q,hip,knee,max(0.076,0.56*PIXEL)),bar(q,knee,foot,max(0.055,0.51*PIXEL)));
    if(i==0 || i==2) front=min(front,leg); else back=min(back,leg);
    shoes = min(shoes,boxD(q-foot-vec2(0.022,0.0),vec2(0.068,0.044)));
  }
  float coat = min(min(min(neck,withers),min(body,front)),min(head,ears));
  float d = min(coat,min(tail,min(back,shoes)));
  vec3 rgb = mix(c1,c0,fillw(coat,0.14));
  float nose = bar(h,vec2(0.20,-0.11),vec2(0.255,-0.155),0.103);
  rgb = mix(rgb,c2,fillw(min(shoes,nose),0.08));
  float eye = length(h-vec2(0.072,0.037))-0.038;
  rgb = mix(rgb,c1,fillw(min(eye,abs(h.x+0.58*h.y-0.096)-0.018),0.04));
  return vec4(inked(rgb,d*1.65),fillw(d,0.12));
}`,
});

export const muleCargo = defineShape({
  name: 'mule-cargo', about: 'A saddle blanket, deep pannier and buckled bedroll.',
  params: { load: 1 },
  glsl: `${tools}
vec4 shape(vec2 uv) {
  vec2 q = (uv-vec2(-0.06,0.065))/vec2(0.95,p_load);
  float cloth = boxD(q+vec2(0.0,0.035),vec2(0.338,0.196))-0.025;
  float bag = boxD(q,vec2(0.249,0.176))-0.037;
  float roll = bar(q,vec2(-0.237,0.29),vec2(0.21,0.29),0.095);
  float straps = min(abs(abs(q.x)-0.145)-0.025,abs(q.y-0.042)-0.026);
  float d = min(cloth,min(bag,roll));
  vec3 rgb = mix(c1,c0,fillw(bag,0.12));
  rgb = mix(rgb,c2,fillw(roll,0.11));
  rgb = mix(rgb,c1,fillw(straps,0.05));
  return vec4(inked(rgb,d*1.6),fillw(d,0.16));
}`,
});
