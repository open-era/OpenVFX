import { defineShape } from '../core/define.ts';

export const basaltHex = defineShape({
  name: 'basalt-hex',
  about: 'A six-sided column fragment with a chipped bevel and a waterline cut across its foot.',
  params: { turn: 0, cut: -1, depth: 0.25, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float cs = cos(p_turn), sn = sin(p_turn);
  vec2 q = vec2(cs*uv.x + sn*uv.y, cs*uv.y - sn*uv.x);
  vec2 a = vec2(q.x, (q.y - p_depth*0.5) / 0.86);
  vec2 b = vec2(abs(q.x), abs(q.y) / (0.86 + 0.62*p_depth));
  float grit = vnoise(q*14.0 + vec2(p_grain, 2.0));
  float chip = 0.048 * max(0.0, 2.0*grit-0.8);
  float body = max(b.y, abs(b.x)*0.8660254 + b.y*0.5) - 0.70 + chip;
  float face = max(abs(a.y), abs(a.x)*0.8660254 + abs(a.y)*0.5) - 0.70 + chip;
  float d = max(body, p_cut-uv.y);
  float plane = step(-0.40, q.x) + step(0.40, q.x);
  vec3 side = mix(c1, c0, 0.14 + 0.15*plane) * (0.56 + 0.12*plane);
  vec3 rock = mix(c0, c1, 0.26 + 0.22*step(a.x + 0.27*a.y, -0.12));
  float vein = abs(a.x + 0.45*a.y + 0.27 + 0.10*sin(11.0*a.y + p_grain));
  rock = mix(rock, c1, 0.62 * (1.0-smoothstep(0.008,0.026,vein)) * smoothstep(-0.10,0.25,a.y));
  vec3 bevel = mix(c1, c2, smoothstep(-0.22,0.48,a.y-a.x*0.6));
  vec3 col = mix(rock, bevel, smoothstep(-0.12,-0.09,face + chip));
  col = mix(col, side, smoothstep(-0.02,0.0,face));
  return vec4(inked(col * (0.86+0.19*grit), d), fillw(d, 0.32));
}`,
});

export const seaSwell = defineShape({
  name: 'hex-drop-swell',
  about: 'A tapered patch of passing swells with broken lines of foam and deeper troughs.',
  params: { phase: 0, chop: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, t = p_phase;
  float wave = p_chop * (0.092*sin(12.0*x-t) + 0.054*sin(23.0*x+1.3*t));
  float h = uv.y - wave;
  float span = 0.93 - 0.32*abs(h) + 0.046*sin(16.0*h+t);
  float d = max(abs(x)-span, abs(h) - 0.69 + 0.5*x*x);
  float lip = h - 0.69 + 0.5*x*x;
  float nearWave = uv.y + 0.16 + 0.09*sin(14.0*x-1.4*t) + 0.07*cos(7.0*x+t);
  vec3 col = mix(c1, c0, 0.24+0.62*smoothstep(-0.025,0.03,nearWave));
  float lines = abs(fract(2.4*nearWave+0.13*sin(17.0*x+t))-0.5);
  float foam = max(smoothstep(-0.12,-0.065,lip), (1.0-smoothstep(0.045,0.09,lines))*smoothstep(0.3,0.55,cos(22.0*x+9.0*h+t)));
  col = mix(col, c2, foam);
  return vec4(inked(col, d*2.0), fillw(d, 0.24));
}`,
});
