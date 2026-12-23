import { defineShape } from '../core/define.ts';

/** Separate passes share one pendulum, so the flame stays on its lip even under a style change. */
export const lampProjection = defineShape({
  name: 'clay-lamp-projection',
  about: 'A suspended earthen oil bowl projected on staggered stone courses.',
  params: { pass: 0, phase: 0, swing: 0.32, lamp: 1, drop: 1.06, cycles: 1, bend: 0.12, ribs: 0.037, flame: 1, motion: 1 },
  glsl: `float lampLine(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q-a,v)/dot(v,v),0.0,1.0));
}
float lampOval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x,r.y);
}
vec4 shape(vec2 uv) {
  float t = U * 6.2831853 * p_cycles + p_phase;
  // Foreshorten the swing as the projected bowl approaches the edge of the light.
  float reach = 0.805 - 0.46*p_lamp;
  float a = p_swing * sin(t);
  float travel = p_drop*sin(a);
  float projected = travel / sqrt(sqrt(1.0+pow(abs(abs(travel)/reach),4.0)));
  vec2 down = vec2(projected/p_drop, -cos(a));
  vec2 pivot = vec2(0.0, 0.86);
  vec2 base = pivot + p_drop * down;
  float tilt = 0.58 * a - 0.15 * p_swing * cos(t);
  vec2 axis = vec2(cos(tilt), sin(tilt));
  vec2 up = vec2(-axis.y,axis.x);
  vec2 q = vec2(dot(uv-base,axis),dot(uv-base,up)) / p_lamp;
  vec2 lip = base + p_lamp * (axis * 0.418 + up * 0.084);
  float gust = p_motion * (0.07*sin(t*5.0) + 0.045*cos(t*7.0));
  vec2 light = vec2(base.x * 0.32, 0.03 + 0.08 * base.y);
  float r = length((uv-light)*vec2(1.0,0.94));
  float stone = vnoise(uv*12.0+PLAY*5.0);
  float edge = length(uv*vec2(1.0,0.96)) - 0.889 + 0.045*(stone-0.5);
  float mask = fill(edge);
  float hot = clamp(1.0-r*1.1+0.09*(stone-0.5)+0.18*gust,0.0,1.0);
  vec3 plaster = mix(c1,c0,smoothstep(0.0,0.56,hot));
  plaster = mix(plaster,c2,smoothstep(0.32,0.92,hot));
  if (p_pass < 0.5) {
    float fade = EDGE > 0.2 ? 1.0-smoothstep(0.57,0.91,length(uv)) : 1.0;
    return vec4(plaster*(0.66+hot*0.28),mask*fade);
  }
  if (p_pass < 1.5) {
    vec2 wall = uv + 0.013*(stone-0.5);
    float row = floor(wall.y/0.264);
    vec2 grid = fract(wall/vec2(0.59,0.264)+vec2(row*0.47,0.0));
    vec2 gap = min(grid,1.0-grid)*vec2(0.59,0.264);
    float d = min(gap.x,gap.y)-0.008;
    return vec4(plaster*0.52,fillw(d,0.09)*fill(edge+0.092));
  }
  if (p_pass < 2.5) {
    float x = uv.x - 0.83*base.x;
    float bow = p_bend * (uv.y+0.35)*(uv.y+0.35);
    float d = abs(abs(x+uv.y*a*0.45) + bow - 0.715) - p_ribs;
    vec3 vault = mix(c1,plaster,0.38)*0.55;
    return vec4(vault,fillw(d,0.32)*fill(edge+0.085));
  }
  if (p_pass < 3.5) {
    vec2 joint = pivot + down*(p_drop-0.56*p_lamp);
    float line = lampLine(uv,pivot,joint)-max(0.022,0.58*PIXEL);
    line = min(line,length(uv-joint)-0.041);
    float cord = max(0.016,0.56*PIXEL);
    line = min(line,lampLine(uv,joint,base-0.25*p_lamp*axis)-cord);
    line = min(line,lampLine(uv,joint,base+0.23*p_lamp*axis)-cord);
    float pot = max(lampOval(q-vec2(0.0,0.006),vec2(0.315,0.207)),q.y-0.012);
    float rim = lampOval(q-vec2(0.0,0.012),vec2(0.333,0.044));
    float foot = lampOval(q+vec2(0.0,0.191),vec2(0.149,0.033));
    float handle = abs(length(q-vec2(-0.327,0.021))-0.099)-0.028;
    float nose = lampLine(q,vec2(0.217,-0.044),vec2(0.421,0.07)) - (0.058-0.035*smoothstep(0.24,0.42,q.x));
    float body = min(min(pot,rim),min(foot,min(nose,handle)));
    float d = min(line,body*p_lamp);
    vec3 shade = mix(c1,c0,0.08) * (0.16 + 0.24*smoothstep(-0.044,0.018,d));
    float band = max(abs(q.y+0.068-0.53*q.x*q.x)-0.013,abs(q.x)-0.262);
    shade = mix(shade,plaster*0.49,fillw(band,0.07));
    return vec4(shade,fillw(d,0.105)*mask);
  }
  vec2 f = (uv-lip)/p_lamp;
  f.y /= p_flame * (1.0+gust);
  f.x += f.y * (0.28*cos(t)*p_motion + gust + 0.09);
  float h = clamp(f.y/0.215,0.0,1.0);
  float wick = lampOval(vec2(f.x/(1.25-0.94*h),f.y-0.104),vec2(0.065,0.115));
  vec3 fire = mix(c2,c0,h);
  fire = mix(fire,c2,0.7*fillw(wick+0.029,0.08));
  return vec4(fire*1.26,mask*max(fillw(wick,0.13),EDGE*0.5*halo(max(0.0,wick),0.09)));
}`,
});
