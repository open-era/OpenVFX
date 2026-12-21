import { defineShape } from '../core/define.ts';

export const hullRope = defineShape({
  name: 'hull-rope-drop',
  about: 'A looped line projected onto a curved planked broadside, with a raised rail and rippling waterline.',
  params: { layer: 0, boards: 5, paid: 0, offset: 0.32, gauge: 0.024, eye: 0.079, swing: 0, drift: 0, twists: 12, tone: 0.12 },
  glsl: `float plankBox(vec2 v, vec2 h) {
    vec2 b = abs(v) - h;
    return length(max(b, vec2(0.0))) + min(max(b.x,b.y),0.0);
  }
  vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = uv.y;
    float sheer = x*x*(0.115 + 0.065*x);
    float rail = 0.36 + sheer;
    float down = rail - y;
    float bottom = 0.865 + 0.5*sheer;
    float depth = clamp(down / bottom,0.0,1.0);
    float side = max(x-0.94+0.41*depth*depth+0.09*depth,-x-0.89+0.16*depth*depth);
    float hull = max(side,max(-down,down-bottom));
    float plank = depth * p_boards;
    float joint = abs(fract(plank + 0.5)-0.5);
    if (p_layer < 0.5) {
      float band = 0.5 + 0.5*cos(floor(plank)*3.4);
      vec3 paint = mix(c0,c1,0.12+0.16*band+0.47*depth);
      float grain = sin(91.0*down+sin(8.0*x+floor(plank)*2.7));
      paint *= 0.86 + 0.07*grain + 0.08*cos(4.2*x);
      if (depth > 0.73) paint = c1*(0.67+0.21*band);
      if (down < 0.115 || abs(depth-0.7) < 0.035) paint = c2;
      if (down < 0.045) paint = mix(c0,c2,0.36)*0.43;
      if (joint < 0.036) paint *= 0.52;
      float rim = length(vec2(abs(x+0.018)-0.567,down-0.255));
      if (rim < 0.098) paint = c1*0.31;
      if (rim < 0.083) paint = c2;
      if (rim < 0.062) paint = mix(c1*0.25,c0*0.66,smoothstep(0.22,0.26,down));
      float house = plankBox(uv-vec2(-0.46,0.43),vec2(0.255,0.163))-0.027;
      float roof = plankBox(uv-vec2(-0.46,0.62),vec2(0.322,0.027))-0.012;
      float window = plankBox(vec2(abs(x+0.46)-0.118,y-0.505),vec2(0.084,0.051))-0.01;
      if (hull > 0.0) paint = window < 0.0 ? c1*0.45 : mix(c0,c2,0.6);
      if (roof < 0.0) paint = c1;
      float lip = max(abs(down)-0.033,max(x-0.956,-x-0.907));
      if (lip < 0.0) paint = mix(c0,c2,0.72);
      float cleat = min(plankBox(uv-vec2(-0.137,0.414),vec2(0.088,0.018)),
                        plankBox(uv-vec2(-0.137,0.38),vec2(0.047,0.036)))-0.008;
      if (cleat < 0.0) paint = c1*0.42;
      float d = min(cleat,min(min(hull,lip),min(house,roof)));
      return vec4(inked(paint,d*1.8),fillw(d,0.22));
    }
    if (p_layer > 2.5) {
      float a = x*12.0 + p_drift;
      float rip = 0.018*sin(a)+0.009*sin(23.0*x-p_drift);
      float wash = max(abs(y+0.481-rip)-0.026,abs(x+0.04)-0.834);
      float echo = max(abs(y+0.565+0.55*rip)-0.014,abs(x-0.11)-0.62);
      float glint = max(abs(y+0.628-rip*0.38)-0.011,abs(x+0.24)-0.4);
      float d = min(wash,min(echo,glint));
      return vec4(mix(c1,c0,0.52+0.43*cos(a)),fillw(d,0.055));
    }
    // The projected eye bends away from the line on the rounded bilge and steps over each plank edge.
    bool projected = p_layer < 1.5;
    float proj = projected ? p_offset*(0.67+0.32*sin(depth*2.5)) + 0.009*fract(plank) : 0.0;
    float v = 0.232 - p_paid - y - (projected ? 0.049 : 0.0);
    float bend = clamp((0.402-y)/(0.17+p_paid),0.0,1.0);
    float dx = x + 0.137 - proj - p_swing*bend*bend;
    float r = p_gauge*(projected ? 1.18 : 1.0);
    float lay = sin(6.283185*(v*p_twists + 0.24*dx/r));
    float cord = max(abs(dx)-r*(1.0+0.08*lay),max(y-0.407,v));
    vec2 q = vec2(dx,(v-1.41*p_eye)*0.76);
    float loop = abs(length(q)-p_eye)-r*0.89;
    float knot = plankBox(vec2(dx,v-0.009),vec2(1.36*r,1.38*r))-0.011;
    float d = min(cord,min(knot,loop));
    if (projected) {
      float blur = 0.017+depth*0.017;
      float cover = mix(0.86,0.51,smoothstep(-0.016,blur,d));
      vec3 shade = mix(c1,c0,0.24+0.23*depth)*p_tone;
      return vec4(shade,fillw(hull,0.15)*fillw(d-0.008,0.11)*(EDGE < 0.2 ? 1.0 : cover));
    }
    vec3 rope = mix(c2,c0,0.23+0.18*lay);
    if (v > 0.0) rope = mix(c2,c0,0.36+0.33*q.x/p_eye);
    if (knot < 0.0) rope = mix(c1,c2,0.52+0.43*cos(v*6.28/r));
    float edge = max(0.009,0.4*PIXEL);
    rope = mix(rope,c1*0.22,smoothstep(-0.005,0.003,d));
    return vec4(inked(rope,(d-edge)*5.0),fillw(d-edge,0.052));
  }`,
});
