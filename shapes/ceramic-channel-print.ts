import { defineShape } from '../core/define.ts';

// Project the same oblique work plane for the platen and the slip. Inverse of
// (x + 0.48 y, 0.72 y - 0.13 x), before the vertical lift of each course.
const plane = `
vec2 onBed(vec2 q) {
  return vec2(0.72*q.x - 0.48*q.y, 0.13*q.x + q.y) / 0.7824;
}`;

export const channelBed = defineShape({
  name: 'ceramic-channel-bed',
  about: 'A bevelled build plate with a recessed work surface and edge graduations.',
  params: { box: 2, span: 1, turn: 0.27, flat: 0 },
  glsl: `${plane}
vec4 shape(vec2 uv) {
  vec2 q = mix(onBed(uv*p_box), uv*p_box, step(0.5, p_flat));
  vec2 halfBox = vec2(p_span + p_turn + 0.24, 3.0*p_turn + 0.25);
  vec2 b = abs(q) - halfBox + 0.105;
  float d = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.105;
  float foot = p_flat > 0.5 ? d : max(abs(q.x+0.05) - halfBox.x, abs(q.y+0.105) - halfBox.y);
  float outer = min(foot,d);
  vec3 col = mix(c1*0.24, c0*0.64, smoothstep(-0.02,0.02,-d));
  col = mix(col, c1*(0.38 + 0.10*q.y), smoothstep(0.07,0.11,-d));
  col = mix(col, c2, 0.78*stroke(d+0.048,0.032));
  float tick = abs(fract((q.x+0.025)*4.0)-0.5);
  float ruler = max(tick*0.25-0.012, abs(q.y+halfBox.y-0.12)-0.045);
  col = mix(col,c0,fillw(max(ruler,abs(q.x)-p_span),0.02));
  return vec4(inked(col,outer*1.5),fillw(outer/p_box,0.08));
}`,
});

export const channelCoil = defineShape({
  name: 'ceramic-channel-coil',
  about: 'A continuous rounded slip bead folded into four runs with open return bends.',
  params: { box: 2, span: 1, turn: 0.27, bead: 0.11, travel: 0, direction: 1, grain: 0, flat: 0 },
  glsl: `${plane}
vec4 shape(vec2 uv) {
  vec2 q = mix(onBed(uv*p_box), uv*p_box, step(0.5, p_flat));
  vec2 v = vec2(q.x,q.y*p_direction);
  float stride = 2.0*p_span + 3.14159265*p_turn;
  float d = 10.0;
  for (int i=0; i<4; ++i) {
    float row = float(i);
    float signX = 1.0 - 2.0*mod(row,2.0);
    vec2 t = vec2(v.x*signX, v.y - (3.0-2.0*row)*p_turn);
    float left = p_travel - row*stride;
    if (left>=0.0) {
      float endX = min(p_span,left-p_span);
      d = min(d,length(vec2(t.x-clamp(t.x,-p_span,endX),t.y)));
    }
    if (i<3 && left>2.0*p_span) {
      vec2 a = t - vec2(p_span,-p_turn);
      float theta = min(3.14159265,(left-2.0*p_span)/p_turn);
      float phi = clamp(atan(max(a.x,0.00001),a.y),0.0,theta);
      d = min(d,length(a - p_turn*vec2(sin(phi),cos(phi))));
    }
  }
  float speck = vnoise(q*30.0+p_grain);
  float h = d/p_bead + 0.065*(speck-0.5);
  float coarse = smoothstep(0.3,0.9,PIXEL*p_box/p_bead);
  vec3 clay = mix(c0,c1,(1.0-0.63*coarse)*smoothstep(0.4,0.86,h));
  clay *= (0.94+0.12*speck) * (1.0-(0.66-0.48*coarse)*smoothstep(0.5,0.94,h));
  clay = mix(clay,c2,(0.42-0.24*coarse)*(1.0-smoothstep(0.04,0.38,h)));
  float edge = (h-1.0)*p_bead;
  return vec4(inked(clay,edge*2.7),fillw(edge/p_box,0.045));
}`,
});

export const slipNozzle = defineShape({
  name: 'ceramic-slip-nozzle',
  about: 'An extrusion barrel with a metering window, retaining rings and a tapered tip.',
  params: { fillLevel: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float barrel = max(x-0.63, abs(y-0.38)-0.49);
  float cone = max(x-(0.12+0.71*(y+0.9)),abs(y+0.49)-0.41);
  float collar = max(x-0.84,min(abs(y+0.07),abs(y-0.76))-0.105);
  float d = min(min(barrel,cone),collar);
  float shine = 1.0-smoothstep(0.0,0.28,abs(uv.x+0.25));
  vec3 col = mix(c1,c0,0.58-0.35*uv.x+0.3*shine);
  if (y < -0.15) col = mix(c0,c2,0.38+shine*0.48);
  if (y < -0.61) col = c1*0.4;
  if (collar<0.0) col = mix(c1*0.38,c2,0.1+0.6*shine);
  float port = max(x-0.28,abs(y-0.34)-0.215);
  col = mix(col,mix(c2,c1*0.36,step(0.14+0.4*p_fillLevel,y)),fillw(port,0.1));
  return vec4(inked(col,d),fillw(d,0.16));
}`,
});
