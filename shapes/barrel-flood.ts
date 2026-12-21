import { defineShape } from '../core/define.ts';

// The plane cuts a body of revolution. Project the near side of each hoop down
// by the depth of the stave, and fold the same profile back over its wet edge.
export const wetCask = defineShape({
  name: 'wet-cask',
  about: 'Bowed staves, iron hoops and a recessed lid clipped at a moving waterline, or their broken mirror image.',
  params: { cut: 0.2, height: 2.6, phase: 0, grain: 0, mirror: 0, chop: 0.1, bands: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.6, 1.92) + vec2(0.0, 1.45);
    if (p_mirror > 0.5) q.y = 2.9 - q.y;
    float t = p_phase;
    float wave = sin(q.y * 22.0 + t) + 0.47 * sin(q.y * 43.0 - 1.7 * t + q.x);
    if (p_mirror > 0.5) q.x += p_chop * wave * smoothstep(0.0, 1.2, q.y);
    float h = p_height;
    float level = p_cut + p_chop * 0.14 * sin(5.0*q.x + t);
    float wetR = 1.0 - 0.18 * pow(abs(2.0 * level/h - 1.0), 2.0);
    float wet = -0.25 * sqrt(max(0.0, wetR * wetR - q.x * q.x));
    float edge = wet + level - p_cut;
    float y = q.y;
    if (p_mirror > 0.5) y = q.y + 2.0*edge + 0.27 * p_chop * wave * smoothstep(0.25,1.0,q.y);
    float depth = sqrt(max(0.0, 1.0 - q.x*q.x));
    float v = clamp((y + p_cut + depth * 0.25) / h, 0.0, 1.0);
    float r = 1.0 - 0.18 * (2.0*v - 1.0) * (2.0*v - 1.0);
    float nx = clamp(q.x / r, -1.0, 1.0);
    float nz = sqrt(max(0.0, 1.0-nx*nx));
    float z = y + p_cut + 0.25 * nz * r;
    float wood = asin(nx) * 2.55 + p_grain;
    float seam = 1.0 - smoothstep(0.016, 0.062, abs(fract(wood)-0.5));
    float fibre = sin(wood*24.0 + 0.9*sin(z*3.0+wood));
    float key = clamp(0.70*nz - 0.38*nx + 0.12, 0.05, 1.0);
    vec3 body = c0 * (0.42 + 0.53 * key + 0.06*sin(floor(wood+0.5)*13.0) + 0.029*fibre);
    body *= 1.0 - 0.54 * seam;
    float hoop = min(abs(z-0.21*h), abs(z-0.79*h)) - p_bands;
    hoop = min(hoop, abs(z-h+0.082)-0.076);
    vec3 iron = mix(c1*0.28, c1, key*key);
    iron = mix(iron, c2, 0.78*stroke(hoop + 0.025, 0.033)*key);
    body = mix(body, iron, fillw(hoop, 0.15));
    float d = max(abs(q.x)-r-0.026*fillw(hoop,0.1), z-h);
    vec2 lid = vec2(q.x, (y+p_cut-h)*4.0);
    float cap = length(lid)-0.83;
    if (p_mirror < 0.5) {
      float board = stroke(abs(fract((lid.x+0.23*lid.y)*2.7)-0.5),0.06);
      vec3 top = mix(c0, c2, 0.23)*(0.87-0.23*board);
      top = mix(top, c1*0.34, stroke(cap+0.135, 0.078));
      top = mix(top, c2, stroke(cap+0.043, 0.07));
      top = mix(top, c1*0.37, fillw(length(lid-vec2(0.31,0.12))-0.115,0.1));
      body = mix(body, top, fillw(cap,0.2));
      d = min(d, cap*0.5);
    } else {
      float broken = sin(q.y*17.0 + t + 0.9*sin(q.x*3.1+t)) + 0.27*sin(q.y*41.0-1.2*t);
      d = max(d, (broken - 1.56 + 1.67*p_chop + 0.37*smoothstep(0.4,2.5,q.y))*0.5);
      body = mix(body, c1*0.55, 0.18+0.12*v) * (0.78+0.07*wave);
    }
    d = max(d, edge-y);
    return vec4(inked(body,d*1.7), fillw(d,0.26));
  }`,
});

export const floodPool = defineShape({
  name: 'barrel-flood-pool', about: 'An irregular sheet of water with banks of travelling specular streaks.',
  params: { phase: 0, chop: 0.1, deep: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float t = p_phase;
    vec2 q = uv;
    float row = q.y*17.0 + 0.36*sin(5.0*q.x + t*0.4) - t*0.75;
    float w = sin(row*2.1) * sin(6.0*q.x + row*0.6 + t);
    q.x += 0.22*p_chop*w;
    float d = length(vec2(q.x, q.y*(0.84+0.16*abs(q.y)))) - 0.87 + p_chop*0.10*sin(1.6*row+q.x*6.0);
    float sheen = smoothstep(0.33,0.94,sin(row)*cos(q.x*4.1+sin(t+row)));
    vec3 water = mix(c1*0.38,c0,0.33+0.15*q.y+0.065*w+0.28*sheen);
    water = mix(water,c2,0.7*stroke(d+0.028,0.026)*smoothstep(-0.1,0.4,w+q.y));
    if (p_deep > 0.5) {
      float shelf = q.y + 0.23 + 0.11*sin(q.x*5.0+t*0.45) + 0.08*w;
      vec3 shade = mix(c0*0.78,c1,0.10+0.42*sheen+0.08*w);
      shade = mix(shade,c2,0.46*stroke(shelf+0.035,0.022));
      return vec4(inked(shade,d*2.5),fillw(max(d,shelf),0.22));
    }
    return vec4(inked(water, d*2.5),fillw(d,0.28));
  }`,
});

export const floodWake = defineShape({
  name: 'barrel-flood-wake', about: 'A meniscus and two expanding broken wavelets on the water plane.',
  params: { phase: 0, radius: 1, chop: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.95, 2.1);
    float a = atan(q.y,q.x);
    float dist = length(q) - p_radius + p_chop*0.26*sin(6.0*a+p_phase);
    float front = smoothstep(-0.06,0.14,-q.y);
    float foam = stroke(dist-0.024,0.09) * front;
    float band = fract(dist*1.55 - p_phase*0.29);
    float wake = stroke(band-0.5,0.092)*smoothstep(0.06,0.17,dist)*(1.0-smoothstep(0.57,0.85,dist));
    wake *= smoothstep(0.04,0.33, sin(4.0*a+dist*4.0-p_phase*0.55)+0.6*front);
    return vec4(mix(c0,c1,foam), max(foam,wake));
  }`,
});
