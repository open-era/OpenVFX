// Shapes for ui.star-compass-arrow: a floor compass dial, soft star rays and a bold dart arrowhead.
import { defineShape } from '../core/define.ts';

/** A thin compass dial for the floor under a floating star: outer ring, inner ring, long and short ticks. */
export const compassDial = defineShape({
  name: 'compass-dial',
  about: 'A thin compass dial of two rings and alternating radial ticks, laid flat as a floor contact mark.',
  params: { radius: 0.8, width: 0.017, ticks: 8, pulse: 0.5 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float rad = max(0.08, p_radius);
  float w = max(0.0006, p_width) * 0.5;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float n = max(4.0, floor(p_ticks + 0.5));
  float sec = 6.2831853 / n;
  float a = abs(mod(ang + sec * 0.5, sec) - sec * 0.5);
  float hsec = sec * 0.5;
  float b = abs(mod(ang + hsec * 0.5, hsec) - hsec * 0.5);
  float dOuter = abs(r - rad);
  float dInner = abs(r - rad * 0.66);
  float dMaj = length(vec2(max(abs(r - rad) - w * 3.2, 0.0), r * sin(a)));
  float dMin = length(vec2(max(abs(r - (rad - w * 2.4)) - w * 1.1, 0.0), r * sin(b)));
  float pool = 0.62 + 0.38 * p_pulse;
  float aOuter = stroke(dOuter, w * 1.25) * pool;
  float aInner = stroke(dInner, w * 0.7) * 0.85;
  float aMaj = stroke(dMaj, w * 0.95);
  float aMin = stroke(dMin, w * 0.55) * 0.8;
  vec3 drawn = c2;
  float cov = aInner;
  drawn = mix(drawn, c0, aOuter);
  cov = max(cov, aOuter);
  drawn = mix(drawn, c1, aMaj);
  cov = max(cov, aMaj);
  drawn = mix(drawn, mix(c0, c1, 0.5), aMin);
  cov = max(cov, aMin);
  float on = smoothstep(0.0006, 0.0018, p_width);
  float edgeMask = (1.0 - smoothstep(0.9, 0.99, max(abs(uv.x), abs(uv.y))));
  return vec4(drawn, on * edgeMask * cov);
}`,
});

/** Soft alternating long and short rays radiating from a hot core, behind a solid star. */
export const starRays = defineShape({
  name: 'star-rays',
  about: 'Soft alternating long and short rays around a bright core, for a glowing star.',
  params: { rays: 8, length: 0.82, inner: 0.2, width: 0.075, turn: 0, pulse: 0.5, glow: 0.85 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_turn;
  float n = max(4.0, floor(p_rays + 0.5));
  float sec = 6.2831853 / n;
  float k = floor(ang / sec + 0.5);
  float m = ang / sec - k;
  float odd = mod(abs(k), 2.0);
  float len = p_length * mix(0.56, 1.0, 1.0 - odd);
  float innerR = p_inner * 0.55;
  float t = clamp((r - innerR) / max(len - innerR, 0.001), 0.0, 1.0);
  float halfW = p_width * pow(1.0 - t, 1.35) * mix(0.66, 1.0, 1.0 - odd);
  float across = r * abs(m) * sec;
  float body = fillw(across - halfW, 0.26) * step(innerR, r) * step(r, len);
  float pulse = 0.68 + 0.32 * p_pulse;
  float core = halo(r, p_inner * 1.5);
  float haloA = EDGE * p_glow * pulse * halo(max(r - innerR, 0.0), p_length * 1.02 - innerR);
  vec3 longC = mix(c1, c0, smoothstep(0.0, 0.8, t));
  vec3 col = mix(longC, c2, odd);
  col = mix(col, c1, core * 0.7);
  float a = max(body, max(core * 0.95, haloA * (1.0 - body)));
  float edgeMask = (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));
  return vec4(col, edgeMask * a);
}`,
});

/** A bold dart arrowhead pointing along +x: swept barbs, a notched tail and a bright inner core. */
export const arrowHead = defineShape({
  name: 'compass-arrow-head',
  about: 'A bold dart arrowhead pointing along +x with swept barbs, a notched tail, an inner core and a soft glow.',
  params: { pulse: 0.5, glow: 0.85 },
  thin: '',
  glsl: `float dartSd(vec2 q) {
  float dTop = (0.43 * (q.x - 0.59) + 1.11 * q.y) / 1.1904;
  float dBot = (0.43 * (q.x - 0.59) - 1.11 * q.y) / 1.1904;
  float dBack = -0.52 - q.x;
  float dBig = max(dTop, max(dBot, dBack));
  float nTop = (0.43 * (q.x + 0.16) + 0.36 * q.y) / 0.5608;
  float nBot = (0.43 * (q.x + 0.16) - 0.36 * q.y) / 0.5608;
  float dNotch = max(max(-0.52 - q.x, q.x + 0.16), max(nTop, nBot));
  return max(dBig, -dNotch);
}
vec4 shape(vec2 uv) {
  float d = dartSd(uv);
  vec2 iq = (uv - vec2(0.0432, 0.0)) / 0.3744;
  float di = dartSd(iq) * 0.3744;
  float pulse = 0.72 + 0.28 * p_pulse;
  vec3 body = mix(c1, c0, smoothstep(-0.45, 0.58, uv.x));
  vec3 col = inked(body, d);
  col = mix(col, c2, fillw(di, 0.34) * 0.78);
  float haloA = EDGE * p_glow * pulse * halo(max(d, 0.0), 0.3);
  float a = max(fill(d), haloA);
  float edgeMask = (1.0 - smoothstep(0.8, 0.95, max(abs(uv.x), abs(uv.y))));
  return vec4(col, edgeMask * a);
}`,
});
