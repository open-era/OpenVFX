import { defineShape } from '../core/define.ts';

/** One continuous cut through the head, bib and whiskers as the animal dives. */
export const sealPeek = defineShape({
  name: 'seal-peek',
  about: 'A spotted seal with a wet crown, paired whisker pads and a curved waterline.',
  params: { height: 0.68, turn: 0, blink: 0, whiskers: 0.85, phase: 0 },
  glsl: `float sealOval(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, p_height - 0.58);
  float line = -0.58 - uv.y + 0.26 * uv.x * uv.x + 0.012 * sin(12.0 * uv.x + p_phase);
  float skull = sealOval(q, vec2(0.568, 0.56));
  float neck = max(abs(q.x) - 0.417 + 0.43 * (q.y + 0.29) - 0.55 * (q.y + 0.29) * (q.y + 0.29), q.y + 0.12);
  float join = max(0.16 - abs(skull - neck), 0.0);
  float body = min(skull, neck) - join * join / 0.64;
  vec2 f = vec2(q.x + p_turn * q.y, q.y - p_turn * q.x);
  f.x -= 0.52 * p_turn;
  vec2 m = vec2(abs(f.x), f.y);
  vec3 shadow = c1 * 0.16;
  vec3 coat = mix(c1, c0, smoothstep(-0.45, 0.38, q.y - 0.34 * q.x));
  float bib = sealOval(f + vec2(0.0, 0.56), vec2(0.32, 0.32));
  coat = mix(coat, mix(c0, c2, 0.55), fillw(bib, 0.28));
  float spot = min(length(m - vec2(0.409, 0.187)) - 0.045, length(m - vec2(0.355, 0.26)) - 0.028);
  spot = min(spot, length(m - vec2(0.438, -0.16)) - 0.036);
  coat = mix(coat, c1 * 0.54, fillw(spot, 0.06));
  float sheen = sealOval(vec2(q.x + 0.197, q.y - 0.407 - 0.4 * (q.x + 0.197)), vec2(0.123, 0.035));
  coat = mix(coat, c2, fillw(sheen, 0.11));
  float muzzle = sealOval(m - vec2(0.114, -0.116), vec2(0.177, 0.132));
  coat = mix(coat, mix(c0, c2, 0.82), fillw(muzzle, 0.18));
  vec2 e = m - vec2(0.26, 0.062);
  float eye = sealOval(e, vec2(0.085, 0.099 - 0.081 * p_blink));
  float nose = sealOval(vec2(f.x, (f.y + 0.048) - 0.31 * m.x), vec2(0.108, 0.066));
  float mouth = max(abs(f.y + 0.146 - 4.0 * (m.x - 0.078) * (m.x - 0.078)) - 0.012, m.x - 0.15);
  mouth = min(mouth, max(m.x - 0.012, abs(f.y + 0.111) - 0.024));
  float pores = min(length(m - vec2(0.184, -0.096)), length(m - vec2(0.166, -0.166))) - 0.016;
  coat = mix(coat, shadow, fillw(min(min(eye, nose), min(mouth, pores)), 0.074));
  float gleam = length(vec2(abs(f.x + 0.021), f.y) - vec2(0.26, 0.095)) - 0.029 + 0.05 * p_blink;
  coat = mix(coat, c2, fillw(gleam, 0.04));
  float t = clamp((m.x - 0.215) / (p_whiskers - 0.215), 0.0, 1.0);
  float bend = f.y + 0.125 + 0.074 * t * t;
  float fan = 0.046 + 0.103 * t;
  float hairs = max(min(abs(bend), abs(abs(bend) - fan)) - max(0.024 - 0.012 * t, PIXEL * 0.36), max(0.215 - m.x, m.x - p_whiskers));
  vec3 fur = inked(coat, 1.45 * body);
  fur = mix(fur, c2, fillw(hairs, 0.035));
  return vec4(fur, fillw(max(line, min(body, hairs)), 0.12));
}`,
});
