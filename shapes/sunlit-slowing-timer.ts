import { defineShape } from '../core/define.ts';

export const sunlitCase = defineShape({
  name: 'sunlit-case',
  about: 'A stopwatch with a fluted crown, side button, shaded enamel dial and raised chapter ring.',
  params: { ticks: 12, rim: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float crown = max(abs(uv.x)-0.147, abs(uv.y-0.883)-0.062);
  float stem = max(abs(uv.x)-0.075, abs(uv.y-0.79)-0.07);
  vec2 q = vec2(uv.x-uv.y,uv.x+uv.y)*0.707107;
  float key = max(abs(q.x)-0.104,abs(q.y-0.795)-0.070);
  float d = min(min(crown,stem),min(key,r-0.76));
  float shine = clamp(0.48+0.53*(uv.y-uv.x),0.0,1.0);
  vec3 metal = mix(c0,c2,shine*shine);
  metal *= 0.75+0.25*fillw(abs(r-0.728)-0.017,0.12);
  if (crown < 0.0) metal *= 0.8+0.2*cos(uv.x*95.0);
  float inner = 0.76-p_rim;
  vec3 face = c1*(0.23+0.28*shine+0.12*r);
  float a = atan(uv.x,uv.y+0.00001)*0.15915494;
  float stepDist = abs(fract(a*p_ticks+0.5)-0.5)*6.2831853/p_ticks;
  float major = 1.0-step(0.1,abs(mod(floor(a*p_ticks+0.5)+1.5,3.0)-1.5));
  float notch = max(stepDist*r-max(0.019+0.009*major,PIXEL*0.52),abs(r-inner+0.071+0.023*major)-0.042-0.023*major);
  face = mix(face,mix(c0,c2,0.48+0.52*major),fillw(notch,0.1));
  vec3 col = mix(metal,face,fillw(r-inner,0.14));
  return vec4(inked(col,d*2.3),fillw(d,0.35));
}`,
});

export const sunlitSweep = defineShape({
  name: 'sunlit-sweep',
  about: 'A diminishing annular countdown with a tapered hand, counterweight and raised axle.',
  params: { turn: 0, width: 0.08, length: 0.59, rim: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.x,uv.y+0.00001);
  float theta = p_turn*6.2831853;
  vec2 axis = vec2(sin(theta),cos(theta));
  vec2 h = vec2(dot(uv,vec2(axis.y,-axis.x)),dot(uv,axis));
  float band = abs(r-(0.49-p_rim*0.5))-p_width*0.5;
  float span = 3.14159265*(1.0-p_turn);
  float angle = abs(mod(a-theta-span+3.14159265,6.2831853)-3.14159265);
  float sector = max(band,(angle-span)*r);
  float w = mix(0.041,0.012,smoothstep(0.0,p_length,h.y));
  float needle = max(abs(h.x)-max(PIXEL*0.55,w),max(h.y-p_length,-h.y-0.18));
  float pin = min(needle,min(length(h+vec2(0.0,0.17))-0.055,r-0.092));
  vec3 hand = mix(c2,c1,fillw(r-0.049,0.11));
  vec3 arc = mix(c0,c1,0.45*smoothstep(0.35,0.55,r));
  vec3 col = mix(arc,inked(hand,pin*3.2),fillw(pin,0.09));
  return vec4(col,fillw(min(sector,pin),0.11));
}`,
});

export const sunlitWindow = defineShape({
  name: 'sunlit-window',
  about: 'A pale sun with feathered, widening shafts through gaps in the shade.',
  params: { tilt: 0.58, spread: 1, shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 dir = vec2(sin(p_tilt),-cos(p_tilt));
  vec2 offset = uv-vec2(-0.50,0.58);
  float along = dot(offset,dir);
  float across = dot(offset,vec2(-dir.y,dir.x))/(p_spread*(0.31+max(along,0.0)*0.36));
  float r = length(offset);
  float edge = 1.0-smoothstep(0.61,0.98,length(uv));
  float stripe = across + p_shift;
  float rays = max(0.85*halo(abs(stripe+0.52),0.35),halo(abs(stripe-0.17),0.21));
  rays = max(rays,0.6*halo(abs(stripe-0.71),0.095));
  rays *= smoothstep(-0.12,0.12,along)*(1.0-smoothstep(0.28,1.85,along));
  float sun = fillw(r-0.105,0.24);
  float veil = halo(r,0.43);
  float alpha = max(sun,edge*(veil+0.64*rays));
  if (EDGE < 0.2) alpha = max(sun,fillw(0.14-edge*rays,0.16));
  return vec4(mix(c0,c1,0.16+0.84*sun),min(1.0,alpha));
}`,
});
