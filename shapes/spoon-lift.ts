// Shapes for the sonic spoon lift effect: a steady rune circle on the ground, a small kitchen spoon and
// expanding pressure rings of a passing sound wave.
import { defineShape } from '../core/define.ts';

/** A steady arcane circle with rune ticks, laid on the ground. */
export const spoonLiftCircle = defineShape({
  name: 'spoon-lift-circle',
  about: 'A steady arcane circle with rune ticks drawn on the ground.',
  params: { radius: 0.8, line: 0.06, ticks: 14, turn: 0, pulse: 1 },
  glsl: `vec4 slOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang01 = atan(uv.y, uv.x) / 6.2831853 + p_turn;
  float breathe = 1.0 + 0.12 * p_pulse * sin(6.2831853 * U);
  float w = p_line * breathe;
  float dOuter = abs(r - p_radius) - w * 0.5;
  float dInner = abs(r - p_radius * 0.62) - w * 1.0;
  float ticks = max(1.0, floor(p_ticks + 0.5));
  float cell = (fract(ang01 * ticks) - 0.5) / ticks;
  float dTick = max(abs(r - p_radius * 0.83) - w * 2.0, r * abs(sin(cell * 6.2831853)) - w * 0.48);
  float dCore = abs(uv.x) + abs(uv.y) - p_radius * 0.15;
  vec4 outer = vec4(mix(c0, c1, smoothstep(p_radius - w, p_radius + w, r)),
    max(fill(dOuter), EDGE * 0.45 * halo(max(dOuter, 0.0), w * 2.0 + 0.02)));
  vec4 inner = vec4(c2, max(fill(dInner), EDGE * 0.5 * halo(max(dInner, 0.0), w * 1.6 + 0.015)));
  vec4 ticksV = vec4(c1, fill(dTick));
  vec4 core = vec4(c2, fill(dCore));
  vec4 o = slOver(inner, outer);
  o = slOver(ticksV, o);
  o = slOver(core, o);
  return o;
}`,
});

/** A small kitchen spoon: an oval bowl and a slim tapering handle. */
export const spoonLiftSpoon = defineShape({
  name: 'spoon-lift-spoon',
  about: 'A small kitchen spoon with an oval bowl and a slim handle.',
  params: { bowl: 0.36, bowlW: 0.44, bowlH: 0.40, neck: 0.125, handle: 0.09 },
  glsl: `float slSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float slEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec4 slOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float dEll = slEll(uv, vec2(0.0, -p_bowl), vec2(p_bowlW, p_bowlH));
  float dNeck = slSeg(uv, vec2(0.0, -0.08), vec2(0.0, 0.26)) - p_neck;
  float dHand = slSeg(uv, vec2(0.0, 0.24), vec2(0.0, 0.82)) - p_handle;
  float dH = min(dNeck, dHand);
  float k = 0.08;
  float h = clamp(0.5 + 0.5 * (dH - dEll) / k, 0.0, 1.0);
  float d = mix(dH, dEll, h) - k * h * (1.0 - h);
  vec3 base = mix(c1, c0, h);
  vec4 body = vec4(inked(base, d), fill(d));
  float dGlint = slEll(uv, vec2(-0.07, -p_bowl + 0.05), vec2(p_bowlW * 0.34, p_bowlH * 0.42));
  vec4 glint = vec4(c2, fill(max(dGlint, d + 0.15)) * 0.9);
  return slOver(glint, body);
}`,
});

/** Expanding pressure rings of a passing sound wave, repeated across the layer's loop. */
export const spoonLiftWave = defineShape({
  name: 'spoon-lift-wave',
  about: 'Expanding pressure rings of a passing sound wave.',
  params: { count: 2, reach: 0.92, width: 0.09, phase: 0 },
  glsl: `vec4 slwOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float cnt = max(1.0, floor(p_count + 0.5));
  vec4 o = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, cnt);
    float p = fract(U * cnt + fi / cnt + p_phase);
    float ease = 1.0 - pow(1.0 - p, 2.2);
    float rad = mix(0.05, p_reach, ease);
    float life = smoothstep(0.0, 0.05, p) * step(p, 0.995) * on;
    float w = p_width * (1.0 - p * p) * smoothstep(0.0, 0.05, p);
    float wob = 0.012 * sin(ang * 7.0 + 6.2831853 * (U * cnt + fi / cnt)) * p;
    float r0 = r + wob - rad;
    float d = abs(r0) - w * 0.5;
    float a = max(fill(d), EDGE * 0.55 * halo(max(d, 0.0), w * 1.2 + 0.012)) * life;
    vec3 col = mix(c0, c2, smoothstep(w * 0.5, 0.0, abs(r0)));
    vec4 ring = vec4(col, a);
    float w2 = max(w * 0.4, 0.006);
    float d2 = abs(r + wob - rad * 0.72) - w2 * 0.5;
    vec4 echo = vec4(c1, max(fill(d2), EDGE * 0.45 * halo(max(d2, 0.0), w2 * 1.5 + 0.01)) * 0.9 * life);
    o = slwOver(echo, o);
    o = slwOver(ring, o);
  }
  return o;
}`,
});
