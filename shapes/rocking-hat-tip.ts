import { defineShape } from '../core/define.ts';

export const curledBrim = defineShape({
  name: 'rocking-hat-brim',
  about: 'An oval felt brim with turned-up ends and a rolled edge.',
  params: { span: 0.82, curl: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / p_span;
    float y = uv.y + 0.49 - p_curl*x*x - 0.032*x;
    float bowl = length(vec2(x, y / 0.177)) - 1.0;
    // A unit step in ellipse space covers more felt at the tips than at the front.
    float metric = 1.0 / max(1.0, length(vec2(x / p_span, y / (0.177*0.177))));
    float d = bowl * metric;
    float lip = (length(vec2(x, (y - 0.035) / 0.166)) - 1.0) * metric;
    vec3 felt = mix(c0*0.56, c0, smoothstep(-0.13, 0.11, y));
    felt = mix(felt, c1, 0.66 * fillw(lip, 0.18));
    felt = mix(felt, c2, 0.82 * fillw(abs(lip) - 0.012, 0.08));
    return vec4(inked(felt, d*1.8), fillw(d, 0.22));
  }`,
});

export const leaningCrown = defineShape({
  name: 'rocking-hat-crown',
  about: 'Bent felt cone with a soft crease, embroidered moon and scattered four-point stars.',
  params: { rise: 1.25, base: 0.46, swing: 0, lag: 0, stars: 3 },
  glsl: `float hatStar(vec2 q) {
    q = abs(q);
    return (max(q.x,q.y) + 2.4*min(q.x,q.y));
  }
  vec4 shape(vec2 uv) {
    float h = p_rise - 0.52*p_swing*p_swing;
    float t = clamp((uv.y + 0.49)/h, 0.0, 1.0);
    float f = max(0.0, (t - 0.21)/0.79);
    float axis = f*f*(p_swing*f + p_lag*(1.0-f));
    float x = uv.x - axis;
    float r = p_base*(1.0-t)*(1.0-0.16*sin(t*4.9));
    float fold = 0.016*exp(-pow(abs(t-0.42)*19.0, 2.0));
    float side = abs(x) - r + fold*smoothstep(-0.16,0.14,x);
    float bottom = -0.545 + 0.082*pow(abs(abs(x)/p_base), 2.0);
    float d = max(max(side, bottom-uv.y), uv.y+0.49-h);
    float a = x/max(r,0.001);
    float crease = t - 0.42 + 0.105*a;
    float bright = 0.14 + 0.82*(1.0-smoothstep(-0.58,0.58,a + 0.24*sin(6.0*t)));
    vec3 cloth = mix(c1,c0,bright);
    cloth *= 1.0 - 0.25*smoothstep(0.08,0.65,a) - 0.27*fillw(abs(crease)-0.022,0.12)*smoothstep(-0.5,0.95,a);
    cloth = mix(cloth,c2,0.32*fillw(abs(a+0.72)*r-0.024*(1.0-t),0.12));
    vec2 moon = vec2(x + 0.085*p_base, (t-0.39)*h);
    float radius = 0.219*p_base;
    float crescent = max(length(moon)-radius, radius*0.87-length(moon-vec2(0.42,0.29)*radius));
    float thread = fillw(crescent,0.12);
    for (int i=0; i<5; i++) {
      float n = float(i);
      float starY = 0.305 + n*0.099;
      float starX = (0.38 - 0.06*n)*p_base*cos(1.30*n);
      vec2 q = vec2(x-starX,(t-starY)*h);
      float star = hatStar(q*vec2(1.2,0.86)) - (0.064-0.005*n);
      thread = max(thread, step(n+0.5,p_stars)*fillw(star,0.09));
    }
    cloth = mix(cloth,c2,thread);
    return vec4(inked(cloth, d*2.0), fillw(d,0.32));
  }`,
});

export const hatSash = defineShape({
  name: 'rocking-hat-sash',
  about: 'A fitted ribbon with piping and a faceted diamond clasp.',
  params: { base: 0.46, rise: 1.25, band: 0.15, pin: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / p_base;
    float y = uv.y + 0.535 - 0.076*x*x;
    float t = clamp((uv.y+0.49)/p_rise,0.0,1.0);
    float r = p_base*(1.0-t)*(1.0-0.16*sin(t*4.9)) + 0.012;
    float stripe = abs(y-0.5*p_band) - 0.5*p_band;
    float d = max(stripe,abs(uv.x)-r);
    vec3 silk = mix(c0,c1,0.45*smoothstep(-0.45,1.0,x));
    silk *= 0.72 + 0.28*smoothstep(0.0,p_band,y);
    silk = mix(silk,c2,0.78*fillw(abs(stripe+0.019)-0.006,0.08));
    vec2 q = vec2(uv.x-p_pin,y-0.5*p_band);
    float gem = abs(q.x)*1.14 + abs(q.y) - 0.70*p_band;
    vec3 jewel = mix(c1,c2,0.15+0.48*step(0.0,q.y)-0.13*sign(q.x));
    jewel = mix(jewel,c2,fillw(gem+0.26*p_band,0.1)*0.36);
    jewel = mix(jewel,c2,fillw(-gem-0.026,0.12));
    silk = mix(silk,jewel,fillw(gem,0.2));
    d = min(d,gem);
    return vec4(inked(silk,d*3.4),fillw(d,0.22));
  }`,
});
