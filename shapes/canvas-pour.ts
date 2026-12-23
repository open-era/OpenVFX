import { defineShape } from '../core/define.ts';

export const pourCanvas = defineShape({
  name: 'pour-canvas',
  about: 'A foreshortened stretched canvas with a wrapped edge and woven threads.',
  params: { weave: 17 },
  glsl: `vec4 shape(vec2 uv) {
  float w = 0.81 - 0.13 * uv.y;
  vec2 q = vec2(uv.x / w, uv.y);
  vec2 b = abs(q - vec2(0.0,-0.06)) - vec2(0.96,0.78);
  float d = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.034;
  float front = max(abs(q.x)-0.984,abs(q.y-0.015)-0.728);
  vec2 yarn = sin(q * vec2(6.28,3.14) * p_weave);
  float thread = yarn.x * yarn.y;
  vec3 cloth = mix(c0,c1,0.17 + 0.095*thread + 0.08*(1.0-q.y));
  float seam = stroke(front+0.07,0.014) * smoothstep(0.28,0.45,fract((q.x+q.y)*10.0));
  cloth = mix(cloth,c2,0.43*seam);
  vec3 hem = mix(c2,c1,0.32 + 0.26*thread);
  return vec4(inked(mix(hem,cloth,fillw(front,0.2)),d),fillw(d,0.3));
}`,
});

export const pourStain = defineShape({
  name: 'pour-stain',
  about: 'A liquid silhouette with wicking lobes and a coil of lighter pigment at the wet edge.',
  params: { turns: 1, lobes: 6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y,uv.x+0.00001);
  float angle = a + p_phase - p_turns*(1.0-r)*3.6;
  float edge = 0.71 + 0.072*sin(p_lobes*angle) + 0.058*sin(3.0*angle+1.4) + 0.037*cos(9.0*angle-p_phase);
  float d = (r-edge) / (1.0+0.38*p_turns);
  float curl = sin(2.0*angle+6.0*r);
  float ripple = smoothstep(0.32,0.91,curl) * smoothstep(0.08,0.37,r);
  vec3 wet = mix(c0,c1,0.06 + 0.61*ripple + 0.12*smoothstep(0.22,0.69,r));
  float lip = smoothstep(-0.11,-0.055,d)*(0.62+0.38*cos(angle*3.0));
  wet = mix(wet,c2,max(lip,0.37*ripple*ripple));
  return vec4(inked(wet,d*3.0),fillw(d,0.12));
}`,
});

export const pourSpatter = defineShape({
  name: 'pour-spatter',
  about: 'A fan of ink beads wicking out from the impact, one in each angular sector.',
  params: { count: 11, phase: 0, reach: 1, size: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float stepAngle = 6.2831853/p_count;
  float cell = floor((atan(uv.y,uv.x+0.00001)-p_phase)/stepAngle+0.5);
  float index = mod(cell,p_count);
  float jitter = sin(index*16.4+p_phase);
  float a = p_phase + stepAngle*(cell + 0.12*jitter);
  float r = (0.725 + 0.07*cos(index*7.96+p_phase) - 0.047*sin(a))*p_reach;
  vec2 q = (uv-r*vec2(cos(a),sin(a))) * vec2(1.0,0.73);
  float radius = (0.041 + 0.014*jitter)*p_size;
  float d = length(q) - radius;
  return vec4(inked(mix(c0,c1,smoothstep(-0.02,0.0,d)),d*4.0),fillw(d,0.06));
}`,
});

export const pourThread = defineShape({
  name: 'pour-thread',
  about: 'A descending ribbon of ink, with a rounded leading drop and a sliding fold of pigment.',
  params: { head: 1, tail: 0, width: 0.2, twist: 0.3, phase: 0, slip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float v = (0.79-uv.y)/1.58;
  float s = clamp(v,p_tail,p_head);
  float wave = s*(3.5+6.0*p_twist)+p_phase-p_slip;
  float x = (1.0-s)*(-0.31+0.12*cos(p_phase)) + (0.095+0.27*p_twist)*sin(wave)*sin(3.14159*s);
  float radius = p_width*(0.63+0.74*pow(abs(1.0-s),4.0)+0.54*pow(abs(s),6.0)+0.14*cos(2.0*wave));
  radius += 0.06*exp(-50.0*(s-p_head)*(s-p_head));
  vec2 q = vec2(uv.x-x, (v-s)*3.98);
  float d = length(q)-radius;
  float fold = q.x/max(radius,0.001)+0.46*sin(wave);
  vec3 pigment = mix(c0,c1,0.08+0.53*smoothstep(0.25,0.86,fold));
  pigment = mix(pigment,c2,0.92*(1.0-smoothstep(0.07,0.19,abs(fold+0.55))));
  return vec4(inked(pigment,d*1.8),fillw(d,0.16));
}`,
});
