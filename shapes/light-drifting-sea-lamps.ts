import { defineShape } from '../core/define.ts';

export const seaLamp = defineShape({
  name: 'sea-lamp',
  about: 'A vented lantern with curved glass, a bail, a cork float and an optional scalloped umbrella.',
  params: { shade: 0, wick: 0.5 },
  glsl: `float slab(vec2 q, vec2 b, float r) {
  vec2 v = abs(q) - b + r;
  return length(max(v, 0.0)) + min(max(v.x,v.y),0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * (p_shade > 0.0 ? 2.24 : 1.52) - vec2(0.0,0.55);
  float x = abs(q.x), y = q.y;
  float glass = slab(q,vec2(0.37-0.36*y*y,0.44),0.14);
  float brim = slab(q-vec2(0.0,0.396),vec2(0.43,0.052),0.045);
  float roof = max(x-0.34+0.92*(y-0.43), abs(y-0.52)-0.1);
  float top = slab(q-vec2(0.0,0.635),vec2(0.135,0.066),0.025);
  float bail = abs(length(q-vec2(0.0,0.69))-0.153)-0.032;
  float foot = slab(q+vec2(0.0,0.43),vec2(0.41,0.076),0.054);
  float raft = slab(q+vec2(0.0,0.55),vec2(0.63+0.56*(y+0.55),0.095),0.083);
  float metal = min(min(min(brim,roof),min(top,bail)), min(foot,raft));
  float d = min(metal,glass);
  float pane = max(0.0,1.0-length(q*vec2(2.65,2.15)));
  vec3 rgb = mix(c0*0.44,c2,0.18+p_wick*pane);
  float rail = abs(x-0.263+0.32*y*y)-0.032;
  float frame = min(metal,min(rail, -glass-0.04));
  vec3 iron = mix(c1*0.24,c1*0.73,0.5-0.45*sin(8.0*q.x));
  iron = mix(iron,c0*0.82,fillw(abs(y+0.515)-0.018,0.06));
  iron = mix(iron,c2*0.62,fillw(abs(y-0.426)-0.015,0.05));
  rgb = mix(rgb,iron,fillw(frame,0.09));
  if (p_shade > 0.0) {
    float w = 0.55+0.56*p_shade;
    float t = x/w;
    float crown = 0.89 + (0.36+0.26*p_shade)*sqrt(max(0.0,1.0-t*t));
    float hem = 0.89 + 0.075*abs(sin(6.283185*t));
    float dome = max(max(y-crown,hem-y),x-w);
    float pin = slab(q-vec2(0.0,1.11+0.13*p_shade),vec2(0.032,0.36+0.13*p_shade),0.025);
    float seam = abs(t-0.52*sqrt(max(0.0,(crown-y+0.13)/0.56)));
    vec3 cloth = mix(c1,c0,0.35+0.55*step(0.48,t));
    cloth *= 0.52+0.40*smoothstep(0.92,1.48,y);
    cloth = mix(cloth,c2*0.82,fillw(min(seam-0.016,abs(y-hem)-0.03),0.08));
    rgb = mix(rgb,iron,fillw(pin,0.1));
    rgb = mix(rgb,cloth,fillw(dome,0.3));
    d = min(d,min(pin,dome));
  }
  return vec4(inked(rgb,d*1.6),fillw(d,0.23));
}`,
});

export const seaWick = defineShape({
  name: 'sea-wick',
  about: 'An asymmetric little flame with a bright seed and a pool of diffuse light.',
  params: { power: 0.5, bend: 0 },
  glsl: `vec4 shape(vec2 uv) {
  uv = (uv * 1.18 - vec2(0.0,0.49)) / (0.4+0.36*p_power);
  vec2 q = uv;
  q.x -= p_bend*q.y*q.y;
  float d = length(vec2(q.x*(1.45+q.y),q.y*0.84+0.06))-0.22-p_power*0.1;
  float a = fillw(d,0.3);
  vec3 flame = mix(c0,c1,0.38+0.58*fillw(d+0.12,0.22));
  float shine = halo(length(uv),0.78)*p_power;
  return vec4(mix(c0,flame,a),max(a,shine*EDGE));
}`,
});

export const seaGlints = defineShape({
  name: 'sea-glints',
  about: 'Broken receding lines of reflected light responding to a passing swell.',
  params: { phase: 0, power: 0.5, swell: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= vec2(1.3,1.2);
  float d = 2.0;
  float tint = 0.0;
  for (int i=0;i<7;i++) {
    float f = float(i)/6.0;
    float a = p_phase+float(i)*2.4;
    float y = 0.78-1.55*f + p_swell*sin(a+uv.x*4.2);
    float x = uv.x-0.19*sin(a*2.0)-0.11*cos(a);
    float w = (0.62-0.36*f)*(0.86+0.21*cos(a));
    float v = length(vec2(max(0.0,abs(x)-w),uv.y-y))-0.035-0.038*(1.0-f);
    if (v<d) { d=v; tint=f; }
  }
  vec3 rgb = mix(c0,c1,tint*0.86)*(0.4+0.57*p_power);
  return vec4(rgb,fillw(d,0.15));
}`,
});

export const seaSwell = defineShape({
  name: 'sea-swell',
  about: 'Tapered ribbons of water with curling crests and short foam highlights.',
  params: { phase: 0, height: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 2.0;
  vec3 rgb = c0;
  for (int i=0;i<4;i++) {
    float f = float(i);
    float x = uv.x + 0.04*sin(f*4.0+p_phase);
    float a = x*10.0+f*0.65-p_phase;
    float y = 0.55-0.375*f+p_height*(sin(a)+0.28*sin(2.0*a+1.1));
    float span = 0.92-0.07*f;
    float h = (0.137+0.045*sin(a*1.8+f))*max(0.0,1.0-pow(abs(abs(x)/span),4.0));
    float v = max(abs(uv.y-y)-h,abs(x)-span);
    if (v<d) {
      d = v;
      float foam = smoothstep(0.35,0.89,sin(a))*smoothstep(0.0,0.07,uv.y-y);
      rgb = mix(mix(c0,c1,0.19+0.11*f)*(0.38+0.1*sin(a)),c2,foam*0.82);
    }
  }
  return vec4(rgb,fillw(d,0.13));
}`,
});
