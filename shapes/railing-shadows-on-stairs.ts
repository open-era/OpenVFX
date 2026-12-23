import { defineShape } from '../core/index.ts';

export const railingCast = defineShape({
  name: 'railing-shadows-on-stairs',
  about: 'A flight of steps, a railing along its edge and the striped shadow the railing casts across the treads.',
  params: { pass: 0, steps: 7, bars: 7, slant: 0.52, sway: 0.11, reach: 0.78, rail: 0.055, span: 0.82, pace: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float yb = -0.84;
  float yt = 0.84;
  float yn = clamp((y - yb) / (yt - yb), 0.0, 1.0);
  float halfW = p_span * (1.0 - 0.20 * yn);
  float edge = abs(x) - halfW;
  float d = max(edge, max(y - yt, yb - y));
  float phase = U * 6.2831853 * p_pace + PLAY * 1.3;
  float swing = sin(phase) + 0.22 * sin(2.0 * phase + 0.7);
  float sw = p_sway * swing * (1.0 - 0.8 * p_calm);
  float pool = 0.86 + 0.14 * (0.5 + 0.5 * cos(2.2 * (x + 0.3 * sw) + 0.7 * y));
  if (p_pass < 0.5) {
    float v = (y - yb) / (yt - yb) * p_steps;
    float k = floor(v);
    float f = fract(v);
    float riser = 1.0 - smoothstep(0.50, 0.54, f);
    float nose = (1.0 - smoothstep(0.0, 0.045, abs(f - 0.535)));
    float tone = hash21(vec2(mod(k, 13.0), PLAY * 7.0));
    vec3 tread = mix(c0, c2, 0.16 + 0.24 * tone);
    vec3 rise = mix(c1, c0, 0.10 + 0.10 * tone);
    float side = smoothstep(0.0, 0.16, halfW - abs(x));
    rise *= (0.72 + 0.12 * f) * (0.78 + 0.22 * side);
    tread *= 0.88 + 0.12 * side;
    vec3 col = mix(tread, rise, riser);
    col = mix(col, c2, 0.62 * nose);
    float grain = 0.95 + 0.05 * sin(y * 31.0 + sin(x * 13.0 + k));
    col *= grain * pool;
    float trim = 1.0 - smoothstep(0.0, 0.035, abs(edge + 0.035));
    col = mix(col, c2, 0.45 * trim);
    float dark = smoothstep(-0.02, 0.0, edge) * 0.35;
    col *= 1.0 - dark;
    return vec4(inked(col, d), fillw(d, 0.06));
  }
  if (p_pass < 1.5) {
    float cy = (yt - yb) / p_bars;
    float dx = halfW - x;
    float q = (y - yb) + p_slant * dx + sw + PLAY * 0.7 * cy;
    float sy = abs(mod(q, cy) - cy * 0.5);
    float widen = 0.20 + 0.10 * clamp(dx / (2.0 * halfW), 0.0, 1.0);
    float stripeD = (sy - cy * widen) / sqrt(1.0 + p_slant * p_slant);
    float reachD = dx - p_reach * 2.0 * halfW;
    float railD = abs(dx - (0.15 + sw * 0.6)) - p_rail;
    float sd = min(stripeD, railD);
    sd = max(sd, reachD);
    sd = max(sd, d);
    vec3 shade = mix(c0, c1, 0.12) * 0.80 * (0.94 + 0.06 * pool);
    return vec4(inked(shade, d), fillw(sd, 0.085));
  }
  float cy = (yt - yb) / p_bars;
  float qr = (y - yb) + PLAY * 0.7 * cy;
  float kk = floor(qr / cy + 0.5);
  float ly = qr - kk * cy;
  float yi = y - ly;
  float yni = clamp((yi - yb) / (yt - yb), 0.0, 1.0);
  float hwi = p_span * (1.0 - 0.20 * yni);
  float xi = hwi - 0.030;
  float balD = length(vec2(x - xi, y - yi)) - 0.048;
  float handD = abs((halfW - x) - 0.03) - 0.024;
  float newelD = length(vec2(x - (p_span - 0.075), (y - (yb + 0.10)) * 1.15)) - 0.082;
  float rd = min(balD, min(handD, newelD));
  rd = max(rd, d);
  vec3 postCol = mix(c1, c0, 0.35);
  vec3 railCol = mix(c0, c2, 0.35);
  float railMix = 1.0 - smoothstep(-0.003, 0.003, handD - balD);
  vec3 col = mix(postCol, railCol, railMix);
  float capLine = 1.0 - smoothstep(0.0, 0.02, abs((halfW - x) - 0.03));
  col = mix(col, c2, 0.55 * capLine);
  float newelCap = length(vec2(x - (p_span - 0.075), (y - (yb + 0.10)) * 1.15)) - 0.045;
  col = mix(col, c2, 0.5 * fillw(newelCap, 0.04));
  float hi = 1.0 - smoothstep(0.0, 0.03, abs(rd + 0.02));
  col = mix(col, c2, 0.25 * hi);
  return vec4(inked(col, rd), fillw(rd, 0.05));
}`,
});
