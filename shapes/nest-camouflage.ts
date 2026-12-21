import { defineShape } from '../core/define.ts';

// All three surfaces use the same coordinates so the furrows meet across the seam.
const wood = `
float axisY(float x) {
  return -0.52 + 0.13*x + 0.065*sin(x*3.1 + p_phase);
}
float ridge(float x) {
  float w = x/(1.36*p_radius);
  return pow(max(0.0,1.0-w*w),2.0);
}
vec3 grain(vec2 q, float relief) {
  float y = (q.y-axisY(q.x)-relief*0.55)/p_bark;
  float wave = 6.4*y+0.38*sin(5.0*q.x+3.0*y+p_phase)+0.18*sin(11.0*q.x-7.0*y);
  float furrow = smoothstep(0.48,0.78,sin(wave)+0.29*sin(9.0*q.x+wave*0.5));
  float gleam = smoothstep(0.77,0.97,cos(wave-0.3))*smoothstep(-0.6,0.9,sin(q.x*4.0-wave));
  float knot = length(vec2((q.x+0.13)/p_radius,(q.y-axisY(q.x)-relief*0.78)/p_bark*0.4));
  float ripple = (1.0-smoothstep(0.12,0.46,knot))*smoothstep(0.05,0.31,relief);
  float curl = smoothstep(0.08,0.82,cos(knot*37.0));
  return mix(mix(mix(c1,c0,0.23+0.52*smoothstep(-0.9,1.1,y)-0.22*furrow),c0,gleam),mix(c1,c0,curl),ripple);
}
vec4 shape(vec2 uv) {
  vec2 q = uv*vec2(p_span,1.95);
  float x = q.x;
  float a = axisY(x);
  float thick = p_bark*(0.93-0.32*x/p_span+0.05*sin(x*8.0));
  float top = a+thick;
  float edge = abs(x)-p_span*0.96;
  float bough = max(edge,abs(q.y-a)-thick);
  float z = x/p_radius;
  float arc = sqrt(max(0.0,1.0-z*z));
  float lip = -0.39+p_depth+0.045*x;
  float bottom = lip-p_depth*arc;
  float cup = max(abs(x)-p_radius,max(q.y-lip-0.235*arc,bottom-q.y));
  float relief = (p_depth*0.44+0.17)*ridge(x);
  float boundary = top-0.26 + p_cover*(p_depth+1.36) - 0.31*z
    + 0.07*sin(9.0*x+p_phase)+0.043*sin(17.0*x);
  float beyond = q.y-boundary;
  float sink = smoothstep(0.57,1.0,p_cover);
  float roof = mix(lip+0.235*arc,top+relief,sink);
  if (p_layer < 0.5) {
    return vec4(inked(grain(q,0.0),bough),fillw(bough,0.22));
  }
  if (p_layer < 1.5) {
    float d = max(cup,-beyond-0.09);
    vec3 body = mix(c1,c2,0.67+0.24*sin((q.y-bottom)*19.0+z*4.0));
    float hollow = length(vec2(z,(q.y-lip)/0.235));
    body = mix(body,c1,1.0-smoothstep(0.76,0.88,hollow));
    return vec4(inked(body,d*1.3),fillw(d,0.17));
  }
  // Extend the grain from the contact patch, following the bowl's curvature.
  float shoulder = smoothstep(0.28,0.69,p_cover);
  float bridge = mix(top + relief*0.5,roof,shoulder);
  float shoulderMask = smoothstep(0.62,1.25,abs(z));
  bridge = mix(bridge,top+relief,shoulderMask);
  float cap = max(q.y-bridge,max(a-q.y,abs(x)-p_radius*1.36));
  float wrap = max(beyond,min(cup,cap));
  float sealed = smoothstep(0.0,0.13,boundary-lip-0.235*arc);
  float settle = sealed*mix(sink,1.0,shoulderMask*shoulder);
  wrap = max(wrap,q.y-mix(lip+0.235*arc,top+relief,settle));
  float seam = (1.0-smoothstep(0.01,0.095,abs(beyond)))*smoothstep(0.05,0.29,p_cover)*(1.0-sink);
  vec3 color = mix(grain(q,relief*sink),c2,seam);
  return vec4(inked(color,(q.y-roof)*1.5),fillw(wrap,0.14));
}`;

export const hiddenBough = defineShape({
  name: 'hidden-bough', about: 'A fork support, hollow nest and creeping bark with continuous growth lines.',
  params: { span: 2.6, radius: 1.15, depth: 1, phase: 0, bark: 0.32, cover: 0, layer: 0 },
  glsl: wood,
});

export const clutchEgg = defineShape({
  name: 'clutch-egg', about: 'A tapered, speckled egg with a crescent of reflected light.',
  params: { spots: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv*vec2(1.15+0.22*uv.y,1.08);
  float d = length(q)-0.93;
  vec2 cell = q*3.4+SEED*7.0;
  float fleck = length(fract(cell)-0.5)-0.21*hash21(floor(cell))*p_spots;
  vec3 shell = mix(c1,c0,smoothstep(-0.7,0.3,q.y-q.x));
  shell = mix(shell,c2,1.0-smoothstep(0.0,0.055,fleck));
  return vec4(inked(shell,d),fillw(d,0.35));
}`,
});
