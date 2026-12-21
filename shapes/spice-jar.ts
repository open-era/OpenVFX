import { defineShape } from '../core/define.ts';

export const spiceJar = defineShape({
  name: 'spice-jar',
  about: 'A fluted spice tin lid, a mound of ground spice in glass, and the light caught on its edges.',
  params: { layer: 0, level: 0.2, lid: 0.22, grain: 1, heat: 1, spice: 0 },
  glsl: `float jarBox(vec2 v, vec2 b, float r) {
  vec2 q = abs(v) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x,q.y),0.0) - r;
}
vec4 shape(vec2 uv) {
  if (p_layer < 0.5) {
    float d = length(uv * vec2(1.0,0.95));
    float a = halo(max(0.0,d-0.21),0.76) * (1.0-smoothstep(0.78,0.99,d));
    if (EDGE < 0.2) {
      float aura = jarBox(uv,vec2(0.51,0.692),0.22);
      a = fill(aura);
    }
    return vec4(mix(c0,c1,smoothstep(0.12,0.76,d)),a);
  }
  vec2 v = uv + vec2(0.0,0.04);
  float wall = jarBox(v-vec2(0.0,-0.125),vec2(0.565,0.625),0.155);
  float neck = jarBox(v-vec2(0.0,0.48),vec2(0.403,0.14),0.05);
  float cap = jarBox(v-vec2(0.0,0.56+p_lid*0.5),vec2(0.50,p_lid*0.5),0.05);
  float glass = min(wall,neck);
  if (p_layer > 1.5) {
    float streak = jarBox(v-vec2(-0.437,0.096),vec2(0.035,0.207),0.034);
    float fleck = length(v-vec2(-0.437,-0.197))-0.038;
    float base = jarBox(v-vec2(0.24,-0.659),vec2(0.134,0.022),0.021);
    vec2 s = abs(v-vec2(0.485,0.42));
    float star = min(s.x,s.y)*2.8+max(s.x,s.y)-0.19;
    return vec4(mix(c0,c1,step(0.0,v.x)),fillw(min(min(streak,fleck),min(base,star)),0.11));
  }
  float x = v.x;
  float y = v.y;
  float edge = abs(x);
  float mound = p_level - 0.24*edge + 0.036*sin(9.0*x+p_grain);
  float powder = max(wall+0.075,y-mound);
  float speck = hash21(floor(v*23.0)+p_grain);
  vec3 dye = mix(c0,c2,p_spice);
  vec3 body = mix(c1,c0,0.20 + 0.54*smoothstep(0.31,0.56,edge));
  vec3 spice = mix(c1,dye,0.45+0.48*smoothstep(-0.70,mound,y)+0.07*speck);
  spice = mix(spice,c2,0.52*step(0.88,speck));
  spice = mix(spice,c1,0.56*step(speck,0.12));
  body = mix(body,spice,fillw(powder,0.3));
  body = mix(body,c2,0.64*stroke(glass+0.048,0.035));
  // A star anise seal on the front of the jar.
  vec2 q = v+vec2(0.0,0.218);
  float r = length(q);
  float petals = 0.114 + 0.068*cos(6.0*atan(q.y,q.x+0.00001));
  body = mix(body,c1*0.42,fillw(r-0.257,0.28));
  float seal = max(stroke(r-0.235,0.031),fillw(r-petals,0.14));
  if (PIXEL > 0.065) seal = fillw(abs(q.x)+abs(q.y)-0.192,0.18);
  body = mix(body,c2,seal);
  if (PIXEL <= 0.065) body = mix(body,c1*0.42,fillw(r-0.045,0.05));
  float ribs = smoothstep(-0.35,0.35,cos(56.0*x));
  vec3 metal = mix(c1,c0,0.26+0.48*ribs);
  metal = mix(metal,c2,fillw(abs(y-0.56-p_lid+0.042)-0.022,0.06));
  metal = mix(metal,c1,fillw(0.602-y,0.08));
  body = mix(body,metal,fillw(cap,0.22));
  float d = min(glass,cap);
  return vec4(inked(body*(0.53+0.47*p_heat),d),fillw(d,0.54));
}`,
});
