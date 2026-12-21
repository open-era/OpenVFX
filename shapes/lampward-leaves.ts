import { defineShape } from '../core/define.ts';

export const reachingLeaf = defineShape({
  name: 'reaching-leaf',
  about: 'A bent blade with a folded underside, branching ribs and a rim that lights from the tip.',
  params: { breadth: 0.4, bend: 0.12, lit: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.x + 0.9) / 1.8, 0.0, 1.0);
  float bow = 4.0*t*(1.0-t);
  float y = uv.y - p_bend*bow;
  float w = p_breadth*pow(bow, 0.78)*(1.24-0.53*t);
  float d = max(abs(y)-w, abs(uv.x)-0.9);
  float h = abs(y)/max(w,0.01);
  float rib = abs(fract(4.7*t - 1.05*abs(y)+0.5)-0.5);
  float veins = fillw(rib-0.046,0.12)*(1.0-smoothstep(0.38,0.91,h));
  vec3 blade = mix(c1,c0,0.24+0.76*smoothstep(-0.02,0.02,y));
  float rim = smoothstep(0.69,0.96,h)*smoothstep(-0.22,0.22,y);
  float wash = smoothstep(0.97-0.63*p_lit,1.25-0.58*p_lit,t);
  float mid = fillw(abs(y)-0.025*(1.12-t),0.07);
  blade = mix(blade,c2,max(mid,0.33*veins)+p_lit*(1.0-mid)*(0.48*wash+0.31*rim));
  return vec4(inked(blade,d),fillw(d,0.42));
}`,
});

export const pendantShade = defineShape({
  name: 'lampward-pendant',
  about: 'Flared pendant shade with folded panels, a rolled lip and an inset glowing bulb.',
  params: { power: 1, height: 1.54 },
  glsl: `vec4 shape(vec2 uv) {
  uv.y *= p_height;
  float ax = abs(uv.x);
  float shell = max(abs(uv.y-0.22)-0.30,ax+0.84*uv.y-0.73);
  float lip = max(ax-0.86,abs(uv.y+0.08)-0.065);
  float neck = max(ax-0.17,abs(uv.y-0.59)-0.135);
  float bulb = length(uv-vec2(0.0,-0.13))-0.37;
  float cord = max(ax-0.048,max(0.66-uv.y,uv.y-0.95*p_height));
  float metal = min(min(shell,lip),min(neck,cord));
  float d = min(metal,bulb);
  float facet = smoothstep(-0.02,0.02,0.32-abs(uv.x+0.09)-0.38*uv.y);
  vec3 shade = mix(c0,c1,0.22+0.48*facet-0.19*uv.x);
  shade = mix(shade,c1,fillw(lip,0.12));
  vec3 glass = mix(c1,c2,p_power*(1.0-smoothstep(0.16,0.39,bulb+0.37)));
  vec3 paint = mix(glass,shade,fillw(metal,0.25));
  return vec4(inked(paint,d),fillw(d,0.44));
}`,
});

export const pendantPool = defineShape({
  name: 'lampward-pool',
  about: 'Lamplight widens under the shade into a soft cone or three tapered shafts.',
  params: { spread: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (0.92-uv.y)*0.54;
  float x = uv.x/(0.12+p_spread*max(t,0.0));
  float cone = max(abs(x)-1.0,max(-t,t-1.0));
  float w = 0.095*(1.0-smoothstep(0.24,0.79,t));
  float rays = max(min(abs(x),abs(abs(x)-0.78))-w,max(0.12-t,t-0.79));
  float a = EDGE > 0.2 ? fillw(cone,0.6)*(1.0-smoothstep(0.0,1.0,t))*(1.0-smoothstep(0.08,1.0,abs(x))) : fillw(rays,0.13);
  return vec4(mix(c0,c1,smoothstep(0.0,0.82,t)),a);
}`,
});
