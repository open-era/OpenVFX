import { defineShape } from '../core/define.ts';

export const houseBattery = defineShape({
  name: 'house-battery-flip',
  about: 'A pitched roof over a terminal-ended meter with independently hinged charge plates.',
  params: { layer: 0, cells: 5, gap: 0.14, height: 0.24, roof: 0.46, rim: 0.045, turn: 0.2, run: 0.5, grain: 0.5, calm: 0 },
  glsl: `
float boxD(vec2 v, vec2 b, float r) {
  vec2 q = abs(v) - b + r;
  return min(max(q.x,q.y),0.0) + length(max(q,vec2(0.0))) - r;
}
float rod(vec2 v, vec2 a, vec2 b) {
  vec2 e = b-a;
  return length(v-a-e*clamp(dot(v-a,e)/dot(e,e),0.0,1.0));
}
vec4 shape(vec2 uv) {
  float cy = 0.105 - p_height;
  float edge = p_height + 0.055 + p_rim*0.5;
  float rise = 0.26 + p_roof;
  float t = clamp((U-0.10)/(p_run+p_turn),0.0,1.0);
  if (p_layer < 0.5) {
    vec2 q = vec2(abs(uv.x),uv.y);
    float gable = rod(q,vec2(0.0,rise),vec2(0.86,0.26)) - p_rim*0.82;
    float post = rod(q,vec2(0.71,0.16),vec2(0.71,0.26+p_roof*0.174)) - p_rim*0.65;
    float chimney = boxD(uv-vec2(0.51,0.26+p_roof*0.63),vec2(0.075,p_roof*0.24),0.014);
    float d = min(min(gable,post),chimney);
    vec3 paint = mix(c0,c1,smoothstep(t-0.24,t+0.03,0.5+0.54*uv.x));
    return vec4(inked(paint,d*2.7),fillw(d,0.1));
  }
  if (p_layer < 1.5) {
    vec2 v = uv - vec2(-0.04,cy);
    float border = abs(boxD(v,vec2(0.785,edge),0.068))-0.5*p_rim;
    float tab = boxD(uv-vec2(0.845,cy),vec2(0.059,edge*0.43),0.024);
    float d = min(border,tab);
    vec3 paint = mix(c0,c1,smoothstep(-edge,edge,v.y));
    paint = mix(paint,c2,step(tab,border));
    return vec4(inked(paint,d*3.0),fillw(d,0.08));
  }
  if (p_layer < 2.5) {
    vec2 z = (uv-vec2(0.0,0.245+0.42*p_roof))/vec2(0.33*p_roof,p_roof*0.31);
    float upper = max(max(-z.y-0.14,z.y-1.0),abs(z.x-0.56*z.y+0.28)-0.36+0.25*z.y);
    float lower = max(max(z.y-0.14,-1.0-z.y),abs(z.x-0.56*z.y-0.28)-0.36-0.25*z.y);
    float d = min(upper,lower)*0.3*p_roof;
    return vec4(inked(mix(c0,c1,smoothstep(0.67,1.0,t)),d*2.7),fillw(d,0.08));
  }
  float pitch = 1.46/p_cells;
  float cell = clamp(floor((uv.x+0.77)/pitch),0.0,p_cells-1.0);
  vec2 v = uv - vec2(-0.77+(cell+0.5)*pitch,cy);
  float start = 0.10 + p_run*cell/(p_cells-1.0);
  float a = smoothstep(0.0,1.0,(U-start)/p_turn);
  float fillSide = mix(step(0.5,a),a,p_calm);
  float angle = 3.141593*a*(1.0-p_calm);
  float swing = sin(angle);
  float h = p_height*abs(cos(angle));
  float w = 0.5*pitch*(1.0-p_gap);
  float depth = swing*0.042;
  float slope = 0.11*swing*(1.0-2.0*fillSide);
  float side = v.x/(1.0+slope*clamp(v.y/max(h,0.01),-1.0,1.0));
  vec2 face = vec2(side,v.y);
  float radius = min(0.026,min(w,h)*0.4);
  float body = boxD(face,vec2(w,h+depth),radius);
  float lip = smoothstep(h-0.014,h+0.002,-face.y);
  float s = fract(p_grain + cell*0.618);
  float sheen = smoothstep(0.60,0.67,v.y/max(h,0.01)+0.24*v.x/w+0.23*s);
  vec3 paint = mix(c1*0.56,c0,fillSide);
  paint *= 0.78+0.22*smoothstep(-h-0.001,h+0.001,v.y);
  paint = mix(paint,c2,0.28*sheen+0.50*lip+0.18*swing);
  float weight = max(0.52*PIXEL,0.16*min(w,h));
  float arm = min(w*0.58,h*0.67);
  float bar = boxD(v,vec2(arm,weight),0.002);
  float stem = boxD(v,vec2(weight,arm),0.002);
  float mark = min(bar,stem+(1.0-fillSide)*0.3);
  vec3 symbol = mix(mix(c0,c2,0.4),c1*0.41,fillSide);
  paint = mix(paint,symbol,fillw(mark,0.035)*smoothstep(0.012,0.07,h));
  return vec4(inked(paint,body*3.0),fillw(body,0.12));
}`,
});
