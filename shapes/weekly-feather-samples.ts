import { defineShape } from '../core/define.ts';

export const weeklyPlume = defineShape({
  name: 'weekly-plume',
  about: 'A bowed flight feather with a tapered shaft and alternating clefts between bundles of barbs.',
  params: { bend: 0.4, flutes: 6, spread: 1, gleam: -1, phase: 0, cap: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float t = clamp((y + 0.61) / 1.52, 0.0, 1.0);
  float x = uv.x - p_bend * (y + 0.48*y*y - 0.12);
  float ax = abs(x);
  float stem = max(ax - max(0.018, 0.055 - 0.037*t), abs(y + 0.045) - 0.87);
  vec3 quill = mix(c1, c2, smoothstep(-0.85, 0.1, y));
  float side = step(0.0,x);
  float breadth = pow(max(0.0,4.0*t*(1.0-t)), 0.62) * (0.84 - 0.37*t);
  float w = breadth * mix(1.04,0.77,side) * p_spread;
  float line = (y - ax*(0.55 + 0.25*t) + 0.095*x*x) * p_flutes + side*0.43 + p_phase;
  float cut = abs(fract(line*0.5)-0.5);
  float cleft = max(0.0, 1.0 - cut*(PIXEL > 0.0 ? 6.0 : 10.0)) * mix(0.56,0.29,side);
  float d = max(ax - w*(1.0-cleft), max(-0.61-y,y-0.91));
  float stripe = 0.5 + 0.5*cos(6.2831853*line);
  float tint = 0.09 + 0.35*side + 0.13*stripe + 0.13*(1.0-t);
  vec3 vane = mix(c0,c1,tint);
  float band = smoothstep(p_cap,p_cap+0.045,t-ax*0.23);
  vane = mix(vane,c1,band*0.78);
  float glint = 1.0-smoothstep(0.01,0.18,abs(y-ax*0.44-p_gleam));
  vane = mix(vane,c2,0.5*glint + 0.13*t*stripe);
  float shaft = fillw(stem,0.055);
  float body = fillw(d,0.26);
  vec3 color = mix(inked(vane,d*1.4),inked(quill,stem*3.5),max(shaft,1.0-body));
  return vec4(color,max(body,shaft));
}`,
});

export const weekIndex = defineShape({
  name: 'feather-week-index',
  about: 'A small week number above a seven-day dotted rule.',
  params: { week: 1 },
  glsl: `float pen(vec2 pt, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(pt-a-v*clamp(dot(pt-a,v)/dot(v,v),0.0,1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*1.65,uv.y-0.23);
  vec2 a = vec2(abs(q.x+0.54),q.y);
  float letter = min(pen(a,vec2(0.0,0.14),vec2(0.22,-0.45)),pen(a,vec2(0.22,-0.45),vec2(0.48,0.45)));
  vec2 n = q-vec2(0.61,0.0);
  float digit = 2.0;
  if (p_week < 1.5) {
    digit = min(pen(n,vec2(-0.2,0.25),vec2(0.06,0.45)),pen(n,vec2(0.06,0.45),vec2(0.06,-0.45)));
  } else if (p_week < 3.5) {
    digit = min(pen(n,vec2(-0.29,0.45),vec2(0.29,0.45)),pen(n,vec2(-0.29,-0.45),vec2(0.29,-0.45)));
    digit = min(digit,pen(n,vec2(0.29,0.45),vec2(0.29,0.0)));
    digit = min(digit,pen(n,vec2(-0.29,0.0),vec2(0.29,0.0)));
    float lower = p_week < 2.5 ? -0.29 : 0.29;
    digit = min(digit,pen(n,vec2(lower,0.0),vec2(lower,-0.45)));
  } else if (p_week < 4.5) {
    digit = min(pen(n,vec2(0.21,0.45),vec2(0.21,-0.45)),pen(n,vec2(-0.32,-0.1),vec2(0.36,-0.1)));
    digit = min(digit,pen(n,vec2(-0.32,-0.1),vec2(0.02,0.45)));
  } else {
    digit = min(pen(n,vec2(-0.29,0.45),vec2(0.29,0.45)),pen(n,vec2(-0.29,-0.45),vec2(0.29,-0.45)));
    digit = min(digit,pen(n,vec2(-0.29,0.45),vec2(-0.29,0.0)));
    digit = min(digit,pen(n,vec2(-0.29,0.0),vec2(0.29,0.0)));
    digit = min(digit,pen(n,vec2(0.29,0.0),vec2(0.29,-0.45)));
  }
  float dots = length(vec2(q.x-0.42*clamp(floor(q.x/0.42+0.5),-3.0,3.0),uv.y+0.67))-0.136;
  float label = min(letter,digit)-0.125;
  float d = min(dots,label);
  return vec4(inked(mix(c0,c1,step(dots,label)),d*0.75),fillw(d,0.1));
}`,
});
