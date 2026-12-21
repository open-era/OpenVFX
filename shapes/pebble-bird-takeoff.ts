import { defineShape } from '../core/define.ts';

export const riverBird = defineShape({
  name: 'river-bird',
  about: 'A rounded stone songbird and its fan of three overlapping agate flight stones.',
  params: { wing: 0, gleam: 0, polish: 1, grain: 0, spread: 0 },
  glsl: `
vec3 agate(vec2 q, float phase) {
  float r = length(q);
  float z = sqrt(max(0.0, 1.0-r*r));
  float lightSide = 0.55*z + dot(q, vec2(-0.22,0.49));
  float fold = q.y + 0.23*q.x + 0.22*q.x*q.x + 0.048*sin(6.0*q.x+phase) + 0.19;
  float stripe = 1.0-smoothstep(0.02,0.07,abs(fold));
  float thread = 1.0-smoothstep(0.006,0.035,abs(fold+0.145));
  vec3 base = mix(c1*0.49, c0, smoothstep(-0.38,0.64,lightSide));
  base = mix(base,c2,0.34*stripe+0.22*thread);
  base = mix(base,c0,0.36*smoothstep(0.81,0.98,r));
  vec2 h = q-vec2(-0.32+0.30*p_gleam,0.54);
  float spot = length(vec2(h.x+0.42*h.y,h.y*2.35));
  float shine = 0.68*(1.0-smoothstep(0.18,0.28,spot)) + 0.26*(1.0-smoothstep(0.14,0.62,spot));
  shine += 0.64*(1.0-smoothstep(0.05,0.11,length(h-vec2(0.34,-0.105))));
  vec3 reflection = max(c2, 1.48*base + 0.36*c0);
  return mix(base,reflection,clamp(shine*p_polish,0.0,1.0));
}
vec4 shape(vec2 uv) {
  if (p_wing > 0.5) {
    float d = 2.0;
    vec3 rgb = c0;
    for (int i=0; i<3; i++) {
      float f = float(i);
      float a = (f-1.0)*(0.19+0.125*p_spread);
      vec2 v = vec2(uv.x*cos(a)-uv.y*sin(a),uv.y*cos(a)+uv.x*sin(a));
      float len = 0.61 + f*0.10;
      vec2 q = (v + vec2(0.5*len,0.0))/vec2(0.5*len+0.09,0.184+0.025*f);
      q.y *= 1.0 + 0.09*q.x;
      float e = (length(q)-1.0)*0.18;
      vec3 stone = agate(q,p_grain+f)* (0.69+0.155*f);
      rgb = mix(rgb,stone*smoothstep(-0.002,0.03,-e),1.0-smoothstep(-0.012,0.0,e));
      d = min(d,e);
    }
    return vec4(inked(rgb,d*1.7),fillw(d,0.32));
  }
  vec2 tail = uv + vec2(0.61,-0.02);
  tail = vec2(tail.x-0.3*tail.y,0.3*tail.x+tail.y)/vec2(0.31,0.108);
  float dt = (length(tail)-1.0)*0.11;
  vec2 belly = (uv+vec2(0.045,0.016))/vec2(0.568,0.401);
  belly.y *= 1.0-0.16*belly.x;
  vec2 crown = (uv-vec2(0.381,0.267))/vec2(0.321,0.308);
  float db = (length(belly)-1.0)*0.406;
  float dh = (length(crown)-1.0)*0.31;
  float seam = clamp(0.5+0.5*(db-dh)/0.135,0.0,1.0);
  float body = mix(db,dh,seam)-0.135*seam*(1.0-seam);
  vec2 bill = uv-vec2(0.60,0.231);
  float beak = max(-bill.x, abs(bill.y-0.07*bill.x)-0.113+0.37*bill.x);
  vec3 rgb = mix(agate(belly,p_grain),agate(crown,p_grain),seam);
  rgb = mix(rgb,mix(c1,c2,0.68*step(0.0,bill.y)),smoothstep(-0.018,0.0,body)*step(beak,dt));
  rgb = mix(rgb,agate(tail,p_grain)*0.76,smoothstep(-0.022,0.0,body)*step(dt,beak));
  vec2 eye = uv-vec2(0.503,0.316);
  float radius = max(0.076,PIXEL*0.78);
  rgb = mix(rgb,c2,fillw(length(eye)-1.25*radius,0.08));
  rgb = mix(rgb,c1*0.075,fillw(length(eye)-radius,0.08));
  rgb = mix(rgb,c2,fillw(length(eye-vec2(0.022,0.028))-0.026,0.025));
  float d = min(min(body,dt),beak);
  return vec4(inked(rgb,d*1.36),fillw(d,0.33));
}`,
});
