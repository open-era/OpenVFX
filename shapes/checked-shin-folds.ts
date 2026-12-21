import { defineShape } from '../core/index.ts';

export const checkedShinFolds = defineShape({
  name: 'checked-shin-folds',
  about: 'Checks follow the fabric around a shin as transverse folds stack above a moving hem.',
  params: { part: 0, side: 0, trim: 1, load: 0, lag: 0, folds: 3, checks: 4, depth: 1, lift: 0.42, stance: 0.36, panel: 0, phase: 0 },
  glsl: `float clothBox(vec2 q, vec2 halfSize, float r) {
  vec2 d = abs(q) - halfSize + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  // side +-1 draws one leg on its own card centred at the leg's stance; side 0 keeps both legs on one card.
  // trim is the card's half-width as a share of the full square, so a single-leg card can be cropped around its leg.
  float split = step(0.5, abs(p_side));
  float sg = p_side < 0.0 ? -1.0 : 1.0;
  vec2 q = uv;
  if (split > 0.5) q.x = sg * p_stance + p_trim * uv.x;
  float clip = mix(1.0, step(0.0, q.x * sg), split);
  float side = sign(q.x);
  float pull = mix(p_load, p_lag, step(0.0, q.x) * (1.0 - p_panel));
  float y = q.y;
  float centre = p_stance - 0.046*y;
  float x = abs(q.x) - centre;
  if (p_part < 0.5) {
    float leg = clothBox(vec2(x, y + 0.15), vec2(0.141 + 0.034*smoothstep(-0.58, 0.1, y), 0.61), 0.085);
    float cuff = y + 0.49 - 0.61*x*x;
    float shaft = clothBox(vec2(x, y + 0.65 - 0.61*x*x), vec2(0.172, 0.205), 0.042);
    float toe = clothBox(vec2(x - 0.094, y + 0.767 + 0.105*x), vec2(0.267, 0.117), 0.114);
    float instep = length(vec2(x - 0.085, (y + 0.743 + 0.46*x)*1.1)) - 0.171;
    float sole = clothBox(vec2(x - 0.094, y + 0.874), vec2(0.277, 0.038), 0.024);
    float boot = min(shaft, min(toe, max(instep, -y-0.84)));
    float d = min(leg, min(boot, sole));
    vec3 col = c0 * (0.54 + 0.4*smoothstep(-0.14, 0.06, x));
    vec3 leather = c1 * (0.42 + 0.38*smoothstep(-0.17, 0.1, x));
    leather = mix(leather, c2, fillw(abs(cuff) - 0.027, 0.09));
    leather = mix(leather, c0, fillw(abs(cuff + 0.052) - 0.009, 0.04));
    leather = mix(leather, c0, fillw(clothBox(vec2(x - 0.214, y + 0.745), vec2(0.076, 0.018), 0.016), 0.075));
    col = mix(col, leather, fillw(boot, 0.18));
    col = mix(col, c1*0.3, fillw(sole, 0.08));
    return vec4(inked(col, d*1.7), fillw(d, 0.29) * clip);
  }
  x = mix(x, q.x, p_panel);
  float span = mix(0.236, 0.67, p_panel);
  float s = x / span;
  float hip = 0.854 - 0.038*s*s;
  float bottom = mix(-0.59, -0.8, p_panel) + p_lift*pull + 0.035*s*s + 0.052*s*pull;
  float t = (y - bottom) / (hip - bottom);
  float bend = sin(7.4*t + p_phase + side*(1.0-p_panel)*0.74);
  float a = 6.2831853 * (p_folds*t + 0.21*s*bend + 0.105*s*s + 0.1);
  float pinch = pull * p_depth * smoothstep(0.0, 0.13, t) * (1.0 - smoothstep(0.64, 1.0, t));
  float ridge = sin(a);
  float breadth = span * (0.93 + 0.09*t + (0.115 + 0.153*ridge)*pinch*(1.0-0.55*p_panel));
  float across = x - pinch*0.026*bend;
  float d = max(abs(across) - breadth, max(bottom-y, y-hip));
  float local = across / breadth;
  if (p_part > 1.5) {
    float h = y - bottom;
    float hem = max(abs(across) - span*0.96, abs(h - 0.046) - 0.058);
    vec3 band = mix(c0*0.64, c1, fillw(abs(h - 0.066)-0.019, 0.09));
    float dash = abs(fract(local*5.0)-0.5) - 0.31;
    band = mix(band, c2, fillw(max(abs(h-0.025)-0.009, dash*0.06), 0.04));
    return vec4(inked(band, hem*2.6), fillw(hem, 0.11) * clip);
  }
  // A change in projected row spacing preserves the number of checks on the cloth.
  float warp = local + 0.1*local*local*local + 0.052*pinch*bend;
  float weft = t + 0.115*pinch*cos(a)/p_folds;
  vec2 grid = vec2(warp*(0.5 + p_panel), weft*3.0) * p_checks + vec2(0.5, 0.0);
  vec2 cell = abs(fract(grid*0.5) - 0.5);
  vec2 bar = 1.0 - smoothstep(vec2(0.225), vec2(0.275), cell);
  vec3 col = mix(c0, c1, 0.53*(bar.x+bar.y) - 0.06*bar.x*bar.y);
  col = mix(col, c2, bar.x*bar.y*0.82);
  float light = 0.95 - 0.31*local*local + 0.08*local;
  float shade = smoothstep(-0.95, 0.48, ridge - 0.5*cos(a));
  col *= light * mix(1.0, 0.36 + 0.86*shade, min(1.0, pinch));
  col = mix(col, c1*0.3, 0.7*fillw(abs(local-0.79)*span-0.009, 0.04));
  return vec4(inked(col, d*1.9), fillw(d, 0.27) * clip);
}`,
});
