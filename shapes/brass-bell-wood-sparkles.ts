import { defineShape } from '../core/define.ts';

export const counterPlank = defineShape({
  name: 'bell-counter-plank',
  about: 'A beveled board with grain bending around a knot and a narrow front fascia.',
  params: { grain: 4, knot: 0.6, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x / (0.93 - 0.115 * clamp(y + 0.4, 0.0, 1.0));
  vec2 box = abs(vec2(x, y + 0.08)) - vec2(0.945, 0.676);
  float d = length(max(box, vec2(0.0))) + min(max(box.x, box.y), 0.0) - 0.043;
  vec2 k = vec2((x + p_knot) * 1.75, y + 0.11);
  float burl = exp(-7.0 * dot(k,k));
  float bend = y + 0.047 * sin(6.0*x + 3.0*y) + 0.026 * sin(13.0*x - y) + 0.25 * burl;
  float fibre = sin(bend * p_grain * 4.0 + 1.4 * sin(3.0*x));
  float grain = smoothstep(0.63, 0.99, fibre) * (0.49 + 0.4 * sin(x * 7.0 + y * 13.0));
  float knot = length(k * vec2(1.0, 0.78));
  grain = max(grain, max(1.0 - smoothstep(0.04,0.08,knot), stroke(knot-0.15,0.035)));
  vec3 wood = mix(c0, c1, 0.04 + 0.65 * p_tint);
  vec3 top = wood * (0.47 + 0.09 * bend - 0.22 * grain + 0.04 * fibre);
  top = mix(top, c2 * 0.65, p_tint * grain * 0.6);
  vec3 front = wood * (0.22 + 0.035 * sin(21.0*y + 1.8 * sin(x*8.0)));
  vec3 paint = mix(front, top, smoothstep(-0.46,-0.43,y));
  paint = mix(paint, wood * 0.77, stroke(y + 0.43,0.04));
  return vec4(inked(paint,d), fillw(d,0.36));
}`,
});

export const brassHandbell = defineShape({
  name: 'sparkling-brass-handbell',
  about: 'A cast bell with a suspension eye, convex shoulder, engraved waist and rolled foot.',
  params: { flare: 0.28, sweep: -0.38, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float down = clamp((0.05 - y) / 0.64, 0.0, 1.0);
  float r = 0.405 + p_flare * down * down * down;
  float foot = 0.405 + p_flare;
  float shoulder = length(vec2(x, max(y-0.025, 0.0))) - r;
  float arch = 0.095 * pow(abs(min(abs(x)/foot, 1.0)), 2.0);
  float v = y - arch;
  float body = max(shoulder, -0.675 - v);
  float lip = length(vec2(max(abs(x)-foot+0.036,0.0), v+0.633))-0.073;
  float neck = max(abs(x)-0.16, abs(y-0.437)-0.059);
  float eye = abs(length(uv - vec2(0.0,0.653))-0.161)-0.052;
  float rim = min(body,lip);
  float d = min(rim,min(eye,neck));
  float side = x / r;
  float stripe = side - p_sweep + 0.19 * y;
  float shine = 1.0-smoothstep(0.045,0.28,abs(stripe));
  float fine = 1.0-smoothstep(0.016,0.048,abs(stripe+0.29));
  float edge = smoothstep(0.69,0.98,abs(side));
  vec3 shade = mix(c0*0.34,c1*0.64,0.07+0.93*p_tint);
  vec3 lightMetal = mix(c0,c2,0.16+0.66*p_tint);
  vec3 metal = mix(shade,c0,0.57 - 0.33*clamp(side,-1.0,1.0) + 0.1*sin(y*7.0));
  metal = mix(metal,lightMetal,edge * 0.81);
  metal = mix(metal,lightMetal,0.77*shine + 0.22*fine);
  metal += c2 * (0.29*shine*shine + 0.31*fine);
  float trim = max(stroke(v+0.448,0.024),stroke(v+0.386,0.013));
  metal = mix(metal,shade,trim);
  metal = mix(metal,lightMetal,stroke(v+0.414,0.024));
  if (lip < body) {
    metal *= 0.53 + 0.62 * smoothstep(-0.69,-0.61,v);
    metal += lightMetal * 0.39 * stroke(v+0.606,0.026);
  }
  if (min(neck,eye) < rim) {
    metal = mix(shade,lightMetal,0.52+0.44*sin(17.0*y-6.0*x));
  }
  return vec4(inked(metal,d*1.65), fillw(d,0.26));
}`,
});

export const brassTwinkle = defineShape({
  name: 'brass-counter-twinkle',
  about: 'A pin of reflected light with tapering cross rays and a soft corona.',
  params: { breadth: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) / vec2(p_breadth,1.0);
  float r = length(uv);
  float d = (q.x+q.y+5.5*q.x*q.y-0.88)*0.4;
  float star = fillw(d,0.4);
  float haze = halo(r,0.76)*EDGE;
  vec3 pin = c0 * 1.53 + c1 * 0.89;
  vec3 ray = mix(c0,pin,1.0-smoothstep(0.12,0.58,r));
  return vec4(mix(mix(c0,c2,0.18),inked(ray,d*2.0),star), max(star,haze*0.82));
}`,
});
