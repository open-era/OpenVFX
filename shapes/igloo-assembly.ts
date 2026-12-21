import { defineShape } from '../core/define.ts';

// Each course uses the same coordinates on the shell. Curving the joints up at the
// ends gives the front edge of the snow a little depth without tilting the horizon.
export const snowCourse = defineShape({
  name: 'igloo-course',
  about: 'A staggered row of packed snow blocks with a bevel on the upper cut.',
  params: { level: 0.1, half: 0.1, span: 0.4, pitch: 0.36, shift: 0, flight: 0.2, phase: 1, gap: 0.01, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * 1.08;
  float edgeX = x * (1.0 + 0.24*x*x);
  float slot = edgeX / p_pitch + p_shift;
  float brick = floor(slot);
  float grain = hash21(vec2(brick + 8.0, p_seed));
  float delay = clamp(0.3 + 0.25 * brick * p_pitch + 0.08 * grain, 0.0, 0.62);
  float t = smoothstep(delay, delay + 0.38, p_phase);
  float y = uv.y * p_span - 0.13*x*x - p_flight * (1.0 - t);
  float z = y + p_level;
  float side = (abs(fract(slot) - 0.5) - 0.5*t) * p_pitch / (1.0 + 0.72*x*x);
  float top = abs(y) - p_half*t;
  float rim = length(vec2(x, max(0.0, z))) - 1.0;
  float bevel = mix(0.017,0.006,t);
  vec2 cut = vec2(max(side, rim), top) + bevel;
  float d = length(max(cut, 0.0)) + min(max(cut.x, cut.y), 0.0) - bevel;
  float key = clamp(0.62 - 0.44*x + 0.24*z - 0.32*x*x + 0.14*(grain - 0.5), 0.0, 1.0);
  vec3 snow = mix(c1, c0, smoothstep(0.0, 0.65, key));
  snow = mix(snow, c2, 0.8*smoothstep(0.25, 1.0, key));
  float cap = max(y - p_half*t, rim);
  snow = mix(snow, c2, 0.76*smoothstep(-0.042,-0.012,cap));
  snow = mix(snow, c1, 0.64*smoothstep(-0.036,-0.01,-y - p_half*t));
  snow = mix(snow, c1*0.54, smoothstep(-p_gap-0.007,-p_gap,d));
  return vec4(inked(snow, d*3.0), fillw(d,0.12)*step(0.001,t));
}`,
});

export const snowBank = defineShape({
  name: 'igloo-bank',
  about: 'A bank of drifted snow cupping the lower course at both ends.',
  params: { roll: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.93;
  float y = uv.y - p_roll*x*x;
  float drift = 0.05*sin(14.0*x+PLAY*5.0) + 0.035*sin(23.0*x);
  float d = length(vec2(x, (y-drift)/0.6))-1.0;
  vec3 snow = mix(c1,c0,smoothstep(-0.5,0.16,y));
  snow = mix(snow,c2,smoothstep(0.02,0.24,y-drift));
  return vec4(inked(snow,d),fillw(d,0.45));
}`,
});

export const snowGlint = defineShape({
  name: 'igloo-glint',
  about: 'A four-point ice reflection with a bright diamond centre.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv)*vec2(1.24,1.0);
  float d = (q.x+q.y+5.5*q.x*q.y-0.88)*0.35;
  return vec4(mix(c0,c1,fillw(length(q)-0.17,0.16)),fillw(d,0.24));
}`,
});

export const snowEntry = defineShape({
  name: 'igloo-entry',
  about: 'A short projecting entry tunnel with a recessed arch and radial keystones.',
  params: { mouth: 0.46, progress: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.13,-0.16);
  float base = -0.77 - q.y;
  float r = length(vec2(q.x,max(0.0,q.y)));
  float arch = max(r - 0.72, base);
  float behind = length(vec2(q.x+0.24,max(0.0,q.y-0.16)));
  float shell = max(behind - 0.72, base+0.16);
  float d = max(min(arch,shell), uv.y+0.98-1.96*p_progress);
  float a = atan(q.x,max(0.0001,q.y));
  float joint = abs(fract(a*2.22817)-0.5)*r*0.45;
  if (q.y < 0.0) joint = abs(fract(q.y*2.6+0.5)-0.5)*0.385;
  vec3 face = mix(c0,c2,clamp(0.48+0.55*q.y-0.38*q.x,0.0,1.0));
  face = mix(c1*0.56,face,smoothstep(0.009,0.032,joint));
  face = mix(face, c1*0.45, smoothstep(-0.045,-0.016,arch));
  vec3 tunnel = mix(c1,c0,0.32+0.38*q.y);
  vec3 col = mix(tunnel,face,fillw(arch,0.2));
  vec3 shade = c1*(0.12+0.32*smoothstep(0.15,p_mouth,r)+0.22*smoothstep(0.45,0.77,-q.y));
  col = mix(col,shade,fillw(r-p_mouth,0.2));
  return vec4(inked(col,d),fillw(d,0.4));
}`,
});
