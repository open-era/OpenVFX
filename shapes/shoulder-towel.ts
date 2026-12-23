import { defineShape } from '../core/define.ts';

/** A shirt and neck between the back roll and the two free ends. */
export const towelWearer = defineShape({
  name: 'towel-wearer',
  about: 'Front view of a resting player in a crew neck shirt.',
  params: { dip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y + p_dip);
  float head = (length((q - vec2(0.0, 0.526)) * vec2(1.24, 1.0)) - 0.286) * 0.84;
  float ear = length((q - vec2(0.217, 0.484)) * vec2(1.3, 1.0)) - 0.061;
  float neck = max(q.x - 0.137, abs(q.y - 0.215) - 0.196);
  float chin = min(min(head, ear), neck);
  float top = 0.17 - 0.31*q.x - 0.22*q.x*q.x;
  float shoulder = max(q.y - top, q.x - 0.73 + 0.18*(q.y + 0.42));
  float base = -0.595 + 0.24*q.x*q.x;
  float shirt = max(shoulder, base - q.y);
  float collar = length(vec2(q.x, (q.y - 0.158)*1.2)) - 0.206;
  float seam = abs(q.x - 0.505 + 0.10*(q.y + 0.36)) - 0.011;
  vec3 fabric = mix(c0, c1, 0.21 + 0.14*uv.x);
  fabric *= 0.40 + 0.13*smoothstep(-0.57, 0.0, q.y) - 0.15*fillw(seam, 0.1);
  fabric = mix(fabric, c1*0.78, fillw(abs(collar) - 0.024, 0.15));
  float face = min(chin, max(shirt, collar));
  vec3 skin = mix(c0, c2, 0.25 + 0.19*smoothstep(-0.18, 0.19, -uv.x));
  skin *= 0.61 + 0.32*fillw(head, 0.25);
  vec3 col = mix(fabric, skin, fillw(face, 0.26));
  float d = min(chin, shirt);
  return vec4(inked(col, d*1.55), fillw(d, 0.28));
}`,
});

export const towelRoll = defineShape({
  name: 'towel-roll',
  about: 'A soft rolled edge behind the neck curves down over both shoulders.',
  params: { loft: 1, spread: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float span = 0.36 + 0.16*p_spread;
  float h = uv.y - 0.249 + 0.158*pow(abs(min(1.0, x/span)), 2.0);
  float nap = vnoise(uv*52.0 + p_phase);
  float d = length(vec2(max(x-span, 0.0), h)) - 0.138*p_loft - 0.032*(nap-0.5);
  vec3 cloth = mix(c0, c1, smoothstep(-0.09, 0.108, h));
  cloth = mix(cloth, c2, 0.48*fillw(abs(h-0.068) - 0.019, 0.12));
  return vec4(inked(cloth, 1.8*d), fillw(d, 0.22));
}`,
});

/** Follow one material coordinate from each shoulder to its hem so the nap and
 * woven borders move with the cloth as the two sides unroll. */
export const towelEnds = defineShape({
  name: 'towel-ends',
  about: 'Two terry panels with rounded shoulders, longitudinal folds and a woven border.',
  params: { reach: 1, loft: 1, spread: 0, swing: 0, stagger: 0, phase: 0, folds: 3, trim: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float side = sign(uv.x);
  float span = p_reach + side*p_stagger;
  float t = clamp((0.314 - uv.y)/span, 0.0, 1.0);
  float unroll = smoothstep(0.0, 0.88, t);
  float axis = 0.283 + 0.082*sin(4.1*t + 0.07) + 0.12*t*t;
  axis += p_spread*(0.105 + 0.073*unroll) + p_swing*t*t*(1.0 + 0.18*side);
  float w = p_loft*(0.146 + 0.049*sin(3.14159*t) + 0.023*t + 0.013*cos(t*12.0));
  float x = abs(uv.x) - axis;
  float s = x/w;
  float fold = p_folds*3.14159*(s*0.92 + 0.08*sin(5.0*t+side)) + side*0.6 + 1.65*t;
  float edge = 0.314 - span + 0.035*s*side + 0.012*sin(fold);
  float bottom = uv.y - edge;
  float top = uv.y - 0.321 + x*0.54;
  float r = mix(0.119, 0.038, smoothstep(0.08, 0.55, t));
  vec2 box = vec2(abs(x) - w, max(top, -bottom)) + r;
  float panel = min(max(box.x,box.y),0.0) + length(max(box, vec2(0.0))) - r;
  vec2 yarn = vec2(s*6.2 + side*p_phase, t*37.0);
  float nap = vnoise(yarn) - 0.5;
  float loops = vnoise(yarn*2.1 + 1.3) - 0.5;
  float d = panel - p_loft*(0.028*nap + 0.009*loops);
  float ridge = 0.5 + 0.5*cos(fold);
  float light = clamp(0.61 - 0.27*s + 0.38*ridge - 0.32*s*s + 0.26*nap, 0.0, 1.0);
  vec3 cloth = mix(c1, c0, light);
  cloth = mix(cloth, c2, 0.52*smoothstep(0.52, 1.0, light)*ridge + 0.19*smoothstep(0.68, 0.87, t));
  cloth *= 0.91 + 0.20*loops + 0.16*nap + 0.07*ridge;
  if (p_trim > 0.5) {
    float stripe = min(abs(bottom - 0.153) - 0.034, abs(bottom - 0.075) - 0.014);
    float border = max(panel + 0.012, stripe);
    vec3 thread = mix(c0, c1, 0.32*ridge + 0.14*nap + 0.16);
    return vec4(thread, fillw(border, 0.072));
  }
  return vec4(inked(cloth, d*1.92), fillw(d, 0.15));
}`,
});
