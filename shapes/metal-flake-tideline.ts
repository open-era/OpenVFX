import { defineShape } from '../core/define.ts';

// The swash sheet of a withdrawing wave lying on the shore plane, and the wet metallic flood mark it leaves.
// Everything is in quad-uv units (the quad spans -1..1), so a closing size pulls the whole pattern inward.
export const tideSwash = defineShape({
  name: 'metal-flake-swash',
  about: 'A curved sheet of shallow surf with a foamy lip and lacy froth trailing behind it on the ground.',
  params: { front: -1.05, arc: 0, foam: 0.055, ripple: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float xn = uv.x * 1.05;
  float edge = p_front - p_arc * xn * xn;
  float wob = 0.014 * sin(uv.x * 15.0 + PLAY * 7.0) + 0.007 * sin(uv.x * 31.0 - PLAY * 5.0);
  float s = edge - uv.y + wob;
  float bottom = -0.965 + 0.018 * sin(uv.x * 9.0 + PLAY * 4.0);
  float side = abs(uv.x) - (0.93 - 0.10 * smoothstep(0.0, 0.45, s));
  float d = max(max(-s, bottom - uv.y), side);
  float foam = max(p_foam, 0.012);
  float lipD = abs(s - foam * 0.55) - foam * 0.55;
  float lip = fillw(lipD, 0.12);
  float laceY = s - foam * 2.2 - 0.035 * sin(uv.x * 11.0 + PLAY * 6.0);
  float lw = 0.010 + 0.012 * vnoise(uv * vec2(9.0, 14.0) + vec2(PLAY * 8.0));
  float lace = fillw(abs(laceY) - lw, 0.05) * smoothstep(0.42, 0.78, vnoise(uv * vec2(19.0, 11.0) + vec2(PLAY * 5.0)));
  float rip = 0.5 + 0.5 * sin(s * 30.0 + uv.x * 5.0 + PLAY * 9.0);
  float deep = smoothstep(0.0, 0.55, s);
  vec3 body = mix(c2, c0, deep);
  body = mix(body, c2, 0.2 * rip * smoothstep(0.05, 0.45, s) * clamp(p_ripple, 0.0, 1.0));
  vec3 col = mix(body, c1, clamp(max(lip, lace * 0.78), 0.0, 1.0));
  col = inked(col, d);
  float cov = fillw(d, 0.6);
  float soft = smoothstep(0.2, 0.4, EDGE);
  float inside = fillw(side, 0.4) * fillw(bottom - uv.y, 0.4);
  float glow = soft * 0.5 * halo(abs(s - foam * 0.55), foam * 5.0) * clamp(p_ripple, 0.0, 1.0) * inside;
  col = mix(col, c1, clamp(glow, 0.0, 1.0));
  cov = clamp(max(cov, glow * 0.55), 0.0, 1.0);
  return vec4(col, cov);
}`,
});

export const metalDeposit = defineShape({
  name: 'metal-flake-deposit',
  about: 'A curved flood mark left on wet ground, glowing with metal sheen and twinkling flecks along the strandline.',
  params: { high: 0.3, bow: 0.2, cur: 0.1, arc: 0.1, band: 0.19, reveal: 0, twinkle: 1, hot: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float xn = uv.x * 1.05;
  float top = p_high - p_bow * xn * xn;
  float cur = p_cur - p_arc * xn * xn;
  float ends = 1.0 - smoothstep(0.78, 0.99, abs(uv.x));
  float width = min(p_band, max(0.0, top - cur)) * clamp(p_reveal, 0.0, 1.0) * ends;
  float bot = top - width;
  float d = max(bot - uv.y, uv.y - top);
  float live = step(0.0008, width);
  float cov = fillw(d, 0.45) * live;
  float v = clamp((uv.y - bot) / max(width, 0.0001), 0.0, 1.0);
  float streak = vnoise(vec2(uv.x * 24.0, uv.y * 6.0) + vec2(PLAY * 9.0));
  vec3 col = mix(c0, c2, smoothstep(0.0, 0.45, v));
  col = mix(col, c1, 0.26 * smoothstep(0.55, 1.0, v) * (0.35 + 0.65 * streak));
  float line = stroke(abs(uv.y - top), 0.011);
  col = mix(col, c1, 0.85 * line * ends * live);
  vec2 cell = uv * vec2(22.0, 22.0);
  vec2 id = floor(cell);
  vec2 off = fract(cell) - 0.5;
  float h = hash21(id + vec2(PLAY * 17.0));
  float h2 = hash21(id * 1.37 + vec2(4.2));
  float rad = (0.19 + 0.16 * h) * clamp(p_hot, 0.4, 1.6);
  float dim = length(off) - rad;
  float tw = pow(max(0.0, sin(T * (1.5 + 3.4 * h2) * p_twinkle + h * 6.2832)), 4.0);
  float speck = fillw(dim / 22.0, 0.02) * (0.35 + 0.65 * tw) * step(0.36, h) * live;
  col = mix(col, c1, clamp(speck, 0.0, 1.0));
  col = inked(col, d);
  float soft = smoothstep(0.18, 0.38, EDGE);
  float glow = soft * 0.45 * halo(max(d, 0.0), 0.13) * live * ends * smoothstep(0.0, 0.4, v);
  col = mix(col, c2, clamp(glow * 1.4, 0.0, 1.0));
  cov = clamp(max(cov, glow * 0.7), 0.0, 1.0);
  return vec4(col, cov);
}`,
});
