import { defineShape } from '../core/define.ts';

/** The apex and root stay fixed as pressure flexes the shaft between them. */
export const ventQuill = defineShape({
  name: 'vent-quill',
  about: 'A ridged, tapering quill with two oblique bands and a hot pinprick at its point.',
  params: { band: 0.5, flex: 0, heat: 1, thickness: 1 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point*1.5;
  float s = clamp(uv.y/1.68 + 0.5,0.0,1.0);
  float x = uv.x - p_flex * (4.0*s*(1.0-s));
  float radius = (0.023+(1.0-s)*(0.51+0.75*s))*p_thickness;
  float d = max(abs(x)-radius, max(uv.y-0.84, -0.84-uv.y-0.045*(1.0-x*x)) * 3.0);
  float stripe = s - p_band + 0.085*x;
  float bands = max(1.0-smoothstep(0.031,0.042,abs(stripe)),1.0-smoothstep(0.011,0.021,abs(stripe-0.103)));
  float side = x/max(radius,0.001);
  float ridge = 1.0-smoothstep(0.01,0.27,abs(side+0.36));
  vec3 col = mix(c2, c1, 0.13+0.77*smoothstep(-0.11,0.05,-side));
  col = mix(col,c0,0.84*bands + (1.0-bands)*ridge*0.74);
  float tip = length(vec2(uv.x,(uv.y-0.825)*4.2))-0.19*p_heat*p_thickness;
  col = mix(col,c0, max(smoothstep(0.78,0.99,s),1.0-smoothstep(-0.03,0.03,tip)));
  d = min(d,tip);
  return vec4(inked(col,d*1.7),fillw(d,0.19));
}`,
});

/** A narrow jet opens into alternating, rolling lobes. Phase wraps by whole turns. */
export const quillSmoke = defineShape({
  name: 'quill-smoke',
  about: 'A smoke thread that folds over itself and frays into wisps as it widens.',
  params: { phase: 0, curl: 0.4, supply: 1, seed: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((uv.y + 0.944) / 1.83, 0.0, 1.0);
  float wave = 14.0*h - p_phase + p_seed;
  float bend = p_curl * h * (0.42*sin(wave) + 0.28*sin(7.2*h - p_phase + 2.0*p_seed));
  float x = uv.x - bend - p_drift*h*h;
  vec2 orbit = vec2(cos(p_phase), sin(p_phase));
  vec2 q = vec2(x*3.2, h*5.5 + p_seed) + 0.51*orbit;
  float fold = vnoise(q + vec2(0.4*sin(wave), 0.0));
  float lace = vnoise(2.35*q + vec2(fold, -fold) - 0.86*orbit);
  float roll = sin(wave*2.0 + 3.4*fold + 1.4*x);
  float radius = p_supply * (0.078 + 0.48*pow(h,0.83)) * (1.0 + 0.19*roll + 0.61*(fold-0.5));
  float edge = abs(x + h*0.18*(lace-0.5)) - radius * (1.0-smoothstep(0.61,1.0,h));
  float d = max(edge + h*0.29*(0.49-lace) + (1.0-p_supply)*(0.08+0.38*h), max(-uv.y-0.95, uv.y-0.87+0.19*(0.54-fold)));
  float light = clamp(0.45 + 0.76*(fold-0.5) + 0.47*(lace-0.5) + 0.21*roll - 0.29*x + 0.17*h,0.0,1.0);
  vec3 col = mix(c2, c1, smoothstep(0.14,0.58,light));
  col = mix(col,c0,smoothstep(0.58,0.98,light));
  float coverage = fillw(d, 0.23);
  if (EDGE > 0.2) coverage *= (0.87-0.35*h)*(1.0-smoothstep(0.56,1.0,h));
  return vec4(inked(col,d*2.8),coverage);
}`,
});
