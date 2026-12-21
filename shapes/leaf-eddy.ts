import { defineShape } from '../core/define.ts';

export const eddyLeaf = defineShape({
  name: 'eddy-leaf',
  about: 'A floating blade with a bent stalk, toothed edges and ribs picked out on its folded faces.',
  params: { bend: 0.1, breadth: 0.43, fold: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 local = uv * 1.18;
  float x = local.x;
  float t = (x + 0.61) / 1.54;
  float y = local.y - p_bend * (x*x - 0.35);
  float arch = max(0.0, 4.0*t*(1.0-t));
  float edge = p_breadth * pow(arch, 0.81) * (1.28-0.62*t);
  edge *= 0.96 + 0.04*cos(32.0*t + 1.5*y);
  float blade = max(abs(y - arch*p_fold) - edge, max(-0.61-x,x-0.93));
  float stem = length(vec2(x-clamp(x,-0.91,-0.53), y)) - 0.058;
  float d = min(blade,stem);
  vec3 face = mix(c1,c0,smoothstep(-0.045,0.045,y));
  float rib = abs(fract((x - 0.94*abs(y) + 0.45)*3.0 + 0.5)-0.5)/3.0;
  float branch = fillw(rib-0.03,0.06) * smoothstep(0.01,0.11,-blade);
  float line = fillw(abs(y)-0.048,0.07) * (1.0-smoothstep(0.47,0.86,x));
  vec3 paint = mix(face,c2,max(0.79*branch,line));
  return vec4(inked(paint,d*1.45),fillw(d,0.32));
}`,
});
