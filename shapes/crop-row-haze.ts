import { defineShape } from '../core/define.ts';

// Each raised bed narrows into the distance. Paired shoots are staggered down its spine.
export const seedBeds = defineShape({
  name: 'crop-seed-beds',
  about: 'Planted ridges fanning from a short horizon, with alternating pairs of leaves.',
  params: { rows: 5, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float back = uv.y * 0.5 + 0.5;
  float breadth = 0.96 - 0.28 * back;
  float lane = uv.x / breadth * p_rows * 0.5;
  float row = floor(lane + 0.5);
  float x = lane - row;
  float beat = back * (4.2 + 2.4 * back) + hash21(vec2(row, p_seed));
  float y = fract(beat) - 0.5;
  float bed = abs(x) - (0.23 + 0.046 * cos(beat * 6.28));
  float edge = max(abs(row) - floor(p_rows * 0.5) - 0.1, abs(uv.y) - 0.96 + 0.28*x*x);
  float leaf = length(vec2((abs(x)-0.18)*0.76, (y-abs(x)*0.96+0.16)*0.74)) - 0.138;
  vec3 ridge = mix(c1, c0, 0.1 + 0.28 * back - 0.35 * x);
  vec3 paint = mix(ridge, mix(c0,c2,0.28+0.64*back), fillw(leaf,0.08));
  float d = min(leaf,bed);
  return vec4(inked(paint, d*2.1), fillw(max(edge,d),0.075));
}`,
});

export const grainStand = defineShape({
  name: 'crop-grain-stand',
  about: 'A stand of bent stalks with pointed flag leaves and paired kernels.',
  params: { sway: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 local = uv * vec2(1.48, 1.36);
  float y = (local.y + 0.97)*0.5;
  float d = 1.0;
  float light = 0.0;
  for (int i=0; i<5; ++i) {
    float n = float(i) - 2.0;
    float h = 0.94 - abs(n)*0.095 - 0.15*hash21(vec2(n,p_seed));
    float t = y / h;
    float x = local.x - n*(0.24 + 0.115*t) - p_sway*t*t;
    float stalk = max(abs(x)-0.035, max(-y,t-0.92));
    float a = abs(x);
    float v = t - 0.15 - a*(1.8-2.3*a) - 0.13*step(0.0,x);
    float blade = max(abs(v)-0.079*sin(clamp(a*2.9,0.0,1.0)*3.14159), a-0.342);
    float ear = (t-0.79)*4.8;
    float grain = length(vec2(x*7.6,ear)) - 0.89 + 0.13*cos(ear*12.0-6.0*a);
    float part = min(stalk, min(blade, grain*0.14));
    if (part < d) {
      d = part;
      light = 0.29 + 0.38*t + 0.31*step(0.57,t) - 0.17*step(0.0,x);
    }
  }
  vec3 paint = mix(mix(c1,c0,smoothstep(0.1,0.6,light)),c2,smoothstep(0.56,1.0,light));
  return vec4(inked(paint,d*3.4),fillw(d,0.08));
}`,
});

export const dawnDisk = defineShape({
  name: 'crop-dawn-disk',
  about: 'The upper arc of the sun cut by a horizon and two narrow cloud breaks.',
  params: { rise: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0,p_rise-0.47);
  float r = length(q);
  float d = max(r-0.53,-uv.y-0.46);
  float cuts = min(max(abs(uv.y+0.26)-0.024,uv.x-0.23),max(abs(uv.y+0.1)-0.014,-uv.x-0.17));
  d = max(d,-cuts);
  vec3 sun = mix(c0,c1,smoothstep(-0.4,0.39,uv.y));
  float aureole = EDGE*0.54*halo(max(0.0,r-0.42),0.51)*smoothstep(-0.48,-0.28,uv.y);
  return vec4(mix(c2,inked(sun,d*2.2),fillw(d,0.16)),max(fillw(d,0.16),aureole));
}`,
});
