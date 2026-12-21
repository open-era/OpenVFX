import { defineShape } from '../core/define.ts';

// Orthographic ray through a tapered finger. The chord gives optical thickness;
// the centre depth lets a curled tip move closer to or farther from the light.
export const dawnPalm = defineShape({
  name: 'dawn-palm',
  about: 'A cupped palm with sunlight transmitted through thin skin at the fingertips.',
  params: { sunX: 0, sunY: 0.4, spread: 1, warmth: 1, scatter: 0.13 },
  glsl: `vec3 digit(vec2 q, vec3 a, vec3 b, float r) {
  vec2 axis = b.xy - a.xy;
  float t = clamp(dot(q-a.xy, axis) / dot(axis,axis), 0.0, 1.0);
  vec3 centre = mix(a,b,t);
  float radius = r * (1.0 - 0.19*t + 0.04*sin(12.5*t));
  float d = length(q-centre.xy);
  float h = sqrt(max(0.0, radius*radius-d*d)) * length(b-a)/length(axis);
  return vec3(d-radius, h, centre.z);
}
vec3 joinSkin(vec3 a, vec3 b, float k) {
  float f = clamp(0.5+0.5*(b.x-a.x)/k,0.0,1.0);
  vec3 v = mix(b,a,f);
  return vec3(v.x-k*f*(1.0-f),v.y+k*f*(1.0-f),v.z);
}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.06,0.0);
  vec2 mid = (q-vec2(0.0,-0.20))/vec2(0.365,0.43);
  float l = length(mid);
  vec3 skin = vec3((l-1.0)*0.36,0.18*sqrt(max(0.0,1.0-l*l)),0.0);
  skin = joinSkin(skin,digit(q,vec3(0.02,-0.41,0.0),vec3(0.085,-0.83,0.05),0.244),0.10);
  skin.x = max(skin.x,-0.84-q.y+0.09*q.x);
  skin = joinSkin(skin,digit(q,vec3(-0.20,-0.37,0.04),vec3(-0.405,-0.16,0.12),0.149),0.10);
  skin = joinSkin(skin,digit(q,vec3(-0.405,-0.16,0.12),vec3(-0.655,0.105,0.175),0.104),0.058);
  float f = p_spread;
  skin = joinSkin(skin,digit(q,vec3(-0.248,0.015,0.0),vec3(-0.248-0.164*f,0.657,0.058),0.103),0.047);
  skin = joinSkin(skin,digit(q,vec3(-0.081,0.074,-0.01),vec3(-0.081-0.033*f,0.80,-0.087),0.106),0.042);
  vec2 ringBase = vec2(0.092,0.063);
  skin = joinSkin(skin,digit(q,vec3(ringBase,0.0),vec3(ringBase.x+0.104*f,0.713,-0.032),0.097),0.046);
  skin = joinSkin(skin,digit(q,vec3(0.247,-0.005,0.012),vec3(0.247+0.21*f,0.49,0.106),0.084),0.052);
  vec3 source = vec3(p_sunX,p_sunY,-0.33);
  float reach = length(vec3(uv,skin.z)-source);
  float light = p_warmth*exp(-2.4*max(0.0,reach-0.27));
  float through = exp(-1.65*skin.y/p_scatter);
  float rim = exp(23.0*min(skin.x,0.0));
  float crease = abs(q.y+0.125-0.33*q.x+0.8*q.x*q.x);
  float line = stroke(crease,0.012)*(1.0-smoothstep(0.19,0.3,abs(q.x)));
  float arc = abs(length((q+vec2(0.35,0.44))*vec2(1.05,0.87))-0.36);
  line += stroke(arc,0.012)*(1.0-smoothstep(0.18,0.27,abs(q.y+0.34)));
  float bulge = exp(-14.0*dot(q+vec2(0.2,0.26),q+vec2(0.2,0.26)));
  float scattering = clamp(0.05+0.26*rim+0.24*bulge+light*(0.42+1.35*through)-0.25*line,0.0,1.0);
  float shade = 0.49+0.24*smoothstep(-0.82,0.12,q.y)+0.21*bulge;
  vec3 tone = mix(c0*shade,c1,scattering);
  tone = mix(tone,c2,clamp(light*(1.46*through+0.72*rim+0.13),0.0,1.0));
  tone *= 1.0-0.24*line;
  float coverage = fillw(skin.x,0.10);
  return vec4(inked(tone,skin.x*3.0),coverage*(1.0-0.13*EDGE*light));
}`,
});

export const morningDisc = defineShape({
  name: 'morning-disc',
  about: 'A low sun with a pearl centre, a broad penumbra and tapered shafts.',
  params: { angle: 0, rays: 8, bloom: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y,uv.x+0.00001) + p_angle;
  float beam = pow(max(0.0,cos(a*p_rays)),8.0);
  float reach = 0.43+0.2*sin(3.0*a+0.9)+0.24*p_bloom;
  float d = r - 0.29;
  float shine = halo(max(d,0.0),0.12+0.34*p_bloom);
  float streak = beam*(1.0-smoothstep(0.22,reach+0.1,r));
  float body = fillw(d,0.19);
  float cover = max(body,max(shine*0.78,streak));
  if (EDGE < 0.2) cover = max(fillw(d-0.055*p_bloom,0.12),fillw(0.29-streak,0.06));
  vec3 color = mix(c0,c1,clamp(shine+0.45*streak,0.0,1.0));
  return vec4(mix(color,c2,body*(1.0-smoothstep(0.19,0.31,r))),cover*(1.0-smoothstep(0.88,0.99,r)));
}`,
});
