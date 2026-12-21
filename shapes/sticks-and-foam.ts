import { defineShape } from '../core/define.ts';

export const riverStick = defineShape({
  name: 'river-stick',
  about: 'A knuckled twig with a broken fork, bark ridges and exposed ends.',
  params: { fork: 0.4, bend: 0.1, girth: 1, grain: 0 },
  glsl: `float limb(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 axis = b - a;
  float t = clamp(dot(p-a,axis)/dot(axis,axis),0.0,1.0);
  return length(p-a-t*axis) - mix(r0,r1,t)*p_girth;
}
vec4 shape(vec2 coord) {
  vec2 uv = coord * 1.2;
  vec2 a = vec2(-0.79, -0.07);
  vec2 b = vec2(-0.18, p_bend);
  vec2 c = vec2(0.34, -0.04);
  vec2 e = vec2(0.84, 0.06);
  vec2 f = vec2(0.18, p_bend+p_fork*0.78);
  vec2 g = f+vec2(0.27,p_fork*0.15);
  vec2 h = c+vec2(0.14,-p_fork*0.51);
  float stem = min(limb(uv,a,b,0.113,0.092),min(limb(uv,b,c,0.092,0.076),limb(uv,c,e,0.076,0.052)));
  float branch = min(limb(uv,b,f,0.072,0.052),min(limb(uv,f,g,0.052,0.034),limb(uv,c,h,0.054,0.04)));
  float d = min(stem,branch);
  float grain = 0.01*sin(uv.x*21.0+p_grain);
  float lit = min(limb(uv-vec2(0.0,0.034+grain),a,b,0.04,0.026),limb(uv-vec2(0.0,0.034),b,c,0.026,0.017));
  float tip = min(length(uv-a)-0.064*p_girth,min(length(uv-e)-0.033*p_girth,length(uv-g)-0.025*p_girth));
  vec3 bark = mix(c0,c1,0.16+0.84*fillw(lit,0.06));
  bark = mix(bark,c2,fillw(tip,0.08));
  return vec4(inked(bark,2.3*d),fillw(d,0.14));
}`,
});

export const riverRipple = defineShape({
  name: 'river-ripple',
  about: 'Pairs of tapered surface reflections travelling down neighbouring lanes of the river.',
  params: { phase: 0, start: 0, lanes: 5, span: 2.55, breadth: 3.6, sway: 0.27, pace: 1, radius: 3.25 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv*p_radius;
  float crest = 2.0;
  float echo = 2.0;
  for (int i = 0; i < 8; i++) {
    float k = float(i);
    if (k < p_lanes) {
      float t = fract(p_phase + p_start + k*0.618 + 0.68);
      float wave = 6.283185*t + k*2.4;
      float x0 = p_span*(2.0*t-1.0-(p_pace-1.0)*sin(6.283185*t)/3.14159);
      float y0 = p_breadth*((k+0.5)/p_lanes-0.5) + p_sway*sin(wave);
      float x = (p.x-x0)/0.86;
      float v = p.y-y0-0.07*sin(3.8*x+wave)-0.12*x*cos(wave);
      float w = smoothstep(0.0,0.18,min(t,1.0-t));
      crest = min(crest,abs(v) - 0.065*(w-x*x*1.35));
      echo = min(echo,abs(v+0.12) - 0.035*(w-4.0*(x+0.19)*(x+0.19)));
    }
  }
  float d = max(min(crest,echo),p_radius*(max(abs(uv.x),abs(uv.y))-0.92));
  return vec4(mix(c0,c1,fillw(echo,0.05)),fillw(d,0.075));
}`,
});

export const riverFroth = defineShape({
  name: 'river-froth',
  about: 'A scalloped island of overlapping, perforated bubbles, with loose pearls at its edges.',
  params: { drift: 0, seed: 0, lace: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float edge = 2.0;
  float holes = 2.0;
  float pearls = 2.0;
  for (int i = 0; i < 8; i++) {
    float k = float(i);
    float phase = p_seed + k*2.4;
    vec2 center = vec2(-0.69+0.194*k,0.19*sin(phase)+0.05*cos(p_drift+phase));
    float r = 0.155 + 0.16*sin(0.44*k) + 0.039*cos(phase+p_drift);
    vec2 v = uv-center;
    edge = min(edge,length(v)-r);
    holes = min(holes,length(v-vec2(0.034,0.028))-r*(0.19+0.105*cos(phase))*p_lace);
    vec2 bead = center + vec2(0.07*cos(phase), (0.39+0.085*sin(phase+p_drift))*cos(k*3.14159));
    pearls = min(pearls,length(uv-bead)-0.052-0.026*sin(phase));
  }
  float d = min(max(edge,-holes),pearls);
  vec3 froth = mix(c0,c1,fillw(edge+0.063,0.11));
  froth = mix(froth,c2,fillw(holes-0.037,0.065));
  return vec4(inked(froth,3.0*d),fillw(d,0.12));
}`,
});
