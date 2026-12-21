import { defineShape } from '../core/define.ts';

export const splitBark = defineShape({
  name: 'sprout-split-bark',
  about: 'A broken limb with furrowed bark, a widening split and rings in the cut face.',
  params: { split: 0, grain: 4, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y - 0.11*x + 0.05*sin(4.0*x);
  float wave = 0.06*sin(13.0*x+p_phase) + 0.04*sin(29.0*x);
  float edge = 0.76 - 0.075*x + wave;
  float crack = max(0.0, 1.0-abs(x+0.04*y)*4.8);
  float notch = p_split * crack * (0.43+0.09*cos(x*54.0));
  float left = -0.82 - x + 0.073*sin(9.0*y) + 0.04*sin(21.0*y+p_phase);
  vec2 cut = vec2((x-0.705)*4.05, y);
  float endD = length(cut)-0.72;
  float body = max(max(y-edge+notch, -y-edge), max(left, x-0.705));
  float d = min(body, endD);
  float knot = length(vec2((x+0.47)*3.9, y-0.03));
  float flow = y + 0.11*sin(5.2*x+2.0*y+p_phase) + wave*0.6;
  flow += 0.34*sign(y)*max(0.0,0.72-knot);
  float grainCell = flow*p_grain + 0.12*sin(20.0*x+3.0*y);
  float groove = fract(grainCell);
  float ridge = smoothstep(0.08,0.25,groove)*(1.0-smoothstep(0.72,1.0,groove));
  float splitLine = smoothstep(0.16,0.24,abs(sin(6.0*x+floor(grainCell)*4.3+p_phase)));
  float splinter = smoothstep(0.0,0.06,abs(groove-0.4-0.1*sin(15.0*x)));
  ridge *= (0.52+0.48*splitLine)*(0.58+0.42*max(splinter,splitLine*splitLine));
  float lit = (0.37+0.23*y+0.13*sin(9.0*x+floor(flow*p_grain)))*(0.35+0.65*ridge);
  lit += 0.16 * (1.0-smoothstep(0.0,0.12,abs(groove-0.72)));
  lit *= 1.0-0.82*smoothstep(0.12,0.45,crack)*smoothstep(0.12,0.46,y+notch);
  if (knot < 0.39) lit = 0.24+0.14*sin(knot*37.0);
  vec3 wood = mix(c0,c1,0.26*(1.0-ridge))*max(0.09,lit);
  vec2 heart = cut+vec2(0.065,-0.08);
  float ring = length(heart)+0.025*sin(11.0*heart.y+6.0*heart.x);
  float rings = smoothstep(-0.78,-0.35,sin(ring*31.0));
  vec3 face = mix(c0,c2,0.21)*(0.51+0.28*rings+0.11*y);
  wood = mix(wood,face,1.0-smoothstep(0.55,0.60,length(cut)));
  return vec4(inked(wood,d), fillw(d,0.29));
}`,
});

export const cotyledon = defineShape({
  name: 'sprout-cotyledon',
  about: 'A cupped leaf with a raised midrib and fine branching veins.',
  params: { side: 1, curl: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(uv.x/1.76+0.5,0.0,1.0);
  float bow = 4.0*t*(1.0-t);
  float y = uv.y*p_side*1.14-p_curl*bow;
  float blade = pow(max(0.0,sin(3.14159265*t)),0.82)*(0.78+0.44*t);
  float d = max(abs(y)-blade*0.65, abs(uv.x)-0.88);
  float branch = abs(fract((t-0.32*abs(y))*4.3+0.15)-0.5);
  float ribs = (1.0-smoothstep(0.01,0.064,branch))*(1.0-smoothstep(0.08,0.53,abs(y)));
  float rib = 1.0-smoothstep(0.014,0.047,abs(y)+0.044*t*t);
  vec3 shade = mix(c0*0.56,c1,0.28);
  vec3 leaf = mix(shade,c0,smoothstep(-0.025,0.015,y));
  leaf = mix(leaf,c2,0.17*t+0.4*ribs+0.69*rib);
  return vec4(inked(leaf,d),fillw(d,0.32));
}`,
});
