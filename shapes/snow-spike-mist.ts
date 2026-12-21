import { defineShape } from '../core/define.ts';

/** The snowline hangs over the facets in scallops; the crest stays at x = 0. */
export const snowNeedle = defineShape({
  name: 'snow-needle',
  about: 'A single fluted ice point mantled in wind-packed snow.',
  params: { mantle: 0.4, ridge: 0.1, stand: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = (uv.y + 0.9) / max(0.001, 1.8 * p_stand);
  float h = clamp(y, 0.0, 1.0);
  float x = (uv.x + (1.0-h) * p_ridge) / max(0.01, sqrt(p_stand));
  float w = 0.77 * (1.0-h) + 0.055 * sin(3.14159*h);
  float crest = 1.0 - p_mantle + 0.16*x - 0.105*cos(13.0*x + 0.7) - 0.048*sin(24.0*x);
  float cap = smoothstep(crest-0.01, crest+0.01, y);
  float rim = 0.032 * cap + 0.028 * max(0.0, 1.0-abs(h-0.24)*11.0);
  float edge = abs(x) - w - rim;
  float foot = -y + 0.085*abs(x);
  float d = max(max(edge, foot*1.8), (y-1.0)*1.8);
  float ridge = x + (0.14 + p_ridge)*w + 0.024*sin(9.0*h);
  float glint = 1.0-smoothstep(0.012, 0.043, abs(ridge));
  vec3 body = mix(c1, c2, smoothstep(-0.01, 0.01, ridge));
  body = mix(body, c1, 0.58*smoothstep(0.48*w, 0.48*w+0.018, x));
  body = mix(body, c0, 0.44*(1.0-smoothstep(-0.58*w, -0.58*w+0.028, x)) + 0.46*glint);
  float shelf = h-crest;
  vec3 snow = mix(c0, c1, 0.42*smoothstep(-0.03,0.03,ridge) + 0.33*(1.0-smoothstep(0.0,0.06,shelf)));
  vec3 col = mix(body, snow, cap);
  return vec4(inked(col,d), fillw(d,0.23));
}`,
});

export const snowFoot = defineShape({
  name: 'snow-needle-foot', about: 'Overlapping pillows of powder gathered against the foot of an ice spike.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float a = length(vec2((x+0.31)*1.48, y+0.31))-0.78;
  float b = length(vec2((x-0.26)*1.65, y+0.15))-0.84;
  float c = length(vec2((x-0.63)*2.2, y+0.34))-0.56;
  float low = -y - 0.66 + 0.55*x*x;
  float d = max(min(min(a,b),c), low);
  float lip = 0.27 + 0.22*sin(5.2*x) + 0.13*cos(9.0*x);
  vec3 col = mix(c0, c1, smoothstep(lip,lip+0.07,-y));
  col = mix(col, c2, 0.72*smoothstep(-0.19,-0.12,low));
  return vec4(inked(col,d), fillw(d,0.35));
}`,
});

/** Two counterturning folds travel through one stem, tearing into wisps near the top. */
export const summitMist = defineShape({
  name: 'summit-mist', about: 'A narrow source unfurling into a pair of rolling, feathered vapour folds.',
  params: { curl: 1, phase: 0, cycles: 2, breadth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp(0.5 + 0.5*uv.y, 0.0, 1.0);
  float t = 6.2831853*(U*p_cycles + p_phase);
  float a = 8.5*h - t;
  float b = 14.0*h - 2.0*t + 0.85;
  float x = uv.x - h*p_curl*(0.27*sin(a)+0.075*sin(b));
  float n = vnoise(vec2(5.0*x+sin(t), 8.0*h+cos(t)) + 7.0*PLAY);
  float lace = sin(b + 5.0*x) * 0.07 + 0.15*(n-0.5);
  float envelope = smoothstep(0.0,0.08,h)*(1.0-smoothstep(0.61,0.98,h));
  float r = (0.085 + 0.47*h + 0.105*sin(a+0.3)*h + lace*h) * envelope * p_breadth;
  float split = h*(0.18*cos(a+0.5)+0.08*sin(b));
  float da = abs(x + split) - r;
  float db = abs(x - 1.4*split) - r*0.67;
  float d = min(da,db) + 0.055*h*sin(26.0*h-2.0*t+8.0*x);
  float strand = 1.0-smoothstep(-0.04,0.12,db);
  vec3 col = mix(c1,c0,0.25+0.6*strand);
  col = mix(col,c2,0.58*smoothstep(0.24,0.96,h));
  float cover = fillw(d,0.26);
  if (EDGE > 0.2) {
    cover = (0.28*cover + 0.64*halo(max(0.0,d+0.5*r),0.16+0.36*h)) * (0.55+0.45*n) * envelope * p_breadth;
  } else {
    cover = fillw(d+0.22*r,0.2) * step(0.012,r);
  }
  return vec4(col,cover);
}`,
});
