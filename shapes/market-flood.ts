import { defineShape } from '../core/define.ts';

export const marketBooth = defineShape({
  name: 'market-booth',
  about: 'A slatted produce counter under a striped awning with a scalloped hem.',
  params: { panels: 7, flutter: 0 },
  glsl: `float timber(vec2 q, vec2 b) {
  vec2 f = abs(q) - b;
  return length(max(f, vec2(0.0))) + min(max(f.x, f.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_flutter * max(q.y, 0.0);
  float post = timber(vec2(abs(q.x) - 0.61, q.y + 0.15), vec2(0.052, 0.69));
  float bin = timber(q - vec2(0.0,-0.47), vec2(0.69,0.24));
  float lip = timber(q - vec2(0.0,-0.225), vec2(0.76,0.064));
  float plank = abs(fract(q.x*5.0+0.5)-0.5);
  vec3 wood = mix(c2*0.42,c2*0.83,step(0.0,q.y+0.59)*step(plank,0.435));
  vec3 rgb = mix(c2*0.58,wood,step(bin,0.0));
  float fruit = length(vec2(mod(q.x+0.1,0.2)-0.1,q.y+0.113))-0.103;
  fruit = min(fruit,length(vec2(mod(q.x,0.2)-0.1,q.y+0.006))-0.093);
  fruit = max(fruit,abs(q.x)+0.55*q.y-0.475);
  rgb = mix(rgb,mix(c0,c1,step(0.0,sin(q.x*15.7+1.4)))*0.96,fillw(fruit,0.09));
  rgb = mix(rgb,c1*0.89,fillw(lip,0.08));
  float w = 0.88-0.54*clamp(q.y-0.425,0.0,0.39);
  float stripe = (q.x/w+1.0)*0.5*p_panels;
  float lobe = length(vec2((fract(stripe)-0.5)*1.76/p_panels,q.y-0.397))-0.87/p_panels;
  float roof = max(abs(q.x)-w, max(q.y-0.815,min(0.391-q.y,lobe)));
  vec3 cloth = mix(c0,c1,step(1.0,mod(floor(stripe),2.0)));
  cloth *= mix(0.71,1.0,step(0.426,q.y));
  cloth = mix(cloth,c1,0.57*step(0.76,q.y));
  rgb = mix(rgb,cloth,fillw(roof,0.18));
  float d = min(min(roof,post),min(fruit,min(bin,lip)));
  return vec4(inked(rgb,1.5*d), fillw(d,0.15));
}`,
});

export const floodBore = defineShape({
  name: 'market-flood-bore',
  about: 'A surging tongue of water with a curling lip and long broken seams of foam.',
  params: { scroll: 0, chop: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.93;
  float y = uv.y / 0.94;
  float t = x*8.0 - p_scroll + p_phase;
  float ripple = sin(t)*0.135 + sin(t*2.37+1.7)*0.059 + sin(t*4.3)*0.024;
  float crest = exp(-32.0*(x-0.68)*(x-0.68));
  float span = sqrt(max(0.0,1.0-x*x));
  float top = span*(0.48+0.44*crest+p_chop*ripple);
  float low = -span*(0.57+0.08*sin(t*1.4));
  float d = max(max(y-top,low-y),abs(x)-0.995);
  float lane = (y-low)/max(top-low,0.025);
  vec3 rgb = mix(c2*0.54,c0,smoothstep(0.07,0.77,lane));
  float eddy = y-0.04*sin(1.6*t)-0.18*crest;
  float cuts = abs(fract(eddy*3.1+0.5)-0.5);
  float glints = smoothstep(0.1,0.8,sin(t+floor(eddy*3.1+0.5)*4.6));
  rgb = mix(rgb,c1,0.84*fillw(cuts-0.075*glints,0.08)*glints);
  float foam = top-y-0.095-0.06*sin(t*3.2)-0.07*crest;
  rgb = mix(rgb,c1,fillw(foam,0.1));
  return vec4(inked(rgb,d*1.6),fillw(d,0.2));
}`,
});
