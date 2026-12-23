// Shapes for light.halation-red-glow: a hanging bare tungsten bulb and its photographic coral halation fringe.
import { defineShape } from '../core/define.ts';

/**
 * A hanging bare tungsten bulb: pendant cord, screw socket cap, teardrop glass envelope, glowing inner filament
 * arch and warm glass bloom.
 * c0 is the warm lit glass envelope (primary), c1 the socket cap and cord (secondary), c2 the hot filament (core).
 */
export const bareBulb = defineShape({
  name: 'bare-bulb',
  about: 'A hanging bare glass bulb with pendant socket cap and glowing tungsten filament loop.',
  params: { open: 1, flicker: 0, warm: 1 },
  thin: '',
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float boxD(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.02) return vec4(0.0);
  vec2 p = uv;
  float px = max(PIXEL, 0.004);

  // Pendant cord rising to y = 0.78 and ribbed screw socket cap at y = 0.40..0.56.
  float dCord = segD(p, vec2(0.0, 0.54), vec2(0.0, 0.78)) - max(0.036, 1.15 * px);
  float dCap = boxD(p - vec2(0.0, 0.46), vec2(0.155, 0.105)) - 0.025;
  float dSocket = min(dCord, dCap);

  // Teardrop glass bulb envelope centered slightly below origin.
  float dGlobe = length(p - vec2(0.0, -0.07)) - 0.38;
  float dNeck = segD(p, vec2(0.0, 0.06), vec2(0.0, 0.34)) - mix(0.27, 0.155, clamp((p.y - 0.06) / 0.28, 0.0, 1.0));
  float dGlass = smin(dGlobe, dNeck, 0.095);

  // Glowing tungsten filament arch inside the glass bulb.
  float dPostL = segD(p, vec2(-0.06, 0.24), vec2(-0.105, -0.05)) - max(0.022, 0.95 * px);
  float dPostR = segD(p, vec2(0.06, 0.24), vec2(0.105, -0.05)) - max(0.022, 0.95 * px);
  float dArc = abs(length(p - vec2(0.0, -0.05)) - 0.11) - max(0.026, 1.05 * px);
  float dArcMask = max(dArc, p.y + 0.05);
  float dFil = min(min(dPostL, dPostR), dArcMask);

  float dAll = min(dSocket, dGlass);
  float edgeFade = 1.0 - smoothstep(0.8, 0.96, max(abs(uv.x), abs(uv.y)));

  float covSocket = fillw(dSocket, 0.1) * edgeFade;
  float covGlass = fill(dGlass) * edgeFade;
  float covFil = fillw(dFil, 0.1) * edgeFade;
  float solidCov = max(max(covSocket, covGlass), covFil);

  // Warm tungsten bloom driven by warm-up and mains-hum flicker.
  float glowPulse = clamp(p_warm * (0.86 + 0.28 * p_flicker), 0.25, 1.35);
  float bloom = EDGE * 0.72 * glowPulse * halo(max(dGlass, 0.0), 0.28) * edgeFade;
  float alpha = max(solidCov, bloom);

  // Shading: glass glows warm c0 -> c2 at filament centre, pendant socket & cord in c1 (secondary).
  float coreHeat = (1.0 - smoothstep(0.0, 0.39, length(p - vec2(0.0, -0.06))));
  vec3 glassRgb = mix(mix(c0, c1, 0.16), c2, clamp(coreHeat * (0.34 + 0.28 * EDGE) * glowPulse, 0.0, 0.68));
  vec3 rgb = mix(glassRgb, c1, clamp(covSocket, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(covFil * (0.85 + 0.15 * glowPulse), 0.0, 1.0));

  vec3 inkedRgb = inked(rgb, dAll * 1.15);
  vec3 solidRgb = mix(inkedRgb, c2, covFil * 0.85);
  vec3 outRgb = mix(c0, solidRgb, clamp(solidCov / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Photographic coral halation ring and chromatic bleed spreading outward from a bright bulb into dark surroundings.
 * Soft themes draw a velvety bleeding coral halation fringe melting smoothly into an outer scatter wash; flat themes
 * draw crisp bold stepped halation bands and tapered cross-flare ticks with zero grey smudging or pixel checkerboard.
 * c0 is the vivid coral halation fringe (accent), c1 the warm inner bleed (primary), c2 the deep outer scatter (secondary).
 */
export const halationFringe = defineShape({
  name: 'halation-fringe',
  about: 'A photographic coral halation ring and outer chromatic bleed halo with optional cross-flare scatter streaks.',
  params: { open: 1, fringe: 0.16, sat: 1, flicker: 0, streaks: 0.65, cycles: 2 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_open <= 0.02) return vec4(0.0);
  vec2 p = uv;
  float px = max(PIXEL, 0.004);
  float r = length(p);
  float ang = atan(p.y, p.x);

  // Seamless breathing & mains-hum tremble over U in 0..1.
  float phase = U * 6.2831853 * max(floor(p_cycles + 0.5), 1.0);
  float breath = 1.0 + 0.045 * sin(phase) + 0.085 * p_flicker;
  float satK = clamp(p_sat, 0.25, 1.8);
  float fw = clamp(p_fringe, 0.05, 0.34) * breath;

  // Inner warm bleed ring hugging the bulb glass, coral halation fringe outside it, and deep outer plaster scatter.
  float rInner = 0.28;
  float rCoral = rInner + fw * 0.72;
  float rOuter = min(0.75, rCoral + fw * (0.62 + 0.2 * satK));

  // Subtle organic stairwell-dampness angular shimmer on the coral fringe (gentler in flat themes so rings stay round).
  float damp = (0.016 * sin(ang * 3.0 + phase + PLAY * 6.2831853) + 0.01 * cos(ang * 5.0 - phase)) * mix(0.3, 1.0, EDGE);
  float dInner = abs(r - rInner) - max(fw * 0.34, 1.2 * px);
  float dCoral = abs(r - (rCoral + damp)) - max(fw * (0.44 + 0.12 * satK), 1.4 * px);
  float dOuter = abs(r - (rOuter - damp * 0.7)) - max(fw * (0.36 + 0.14 * satK), 1.3 * px);

  // Optional 4-way optical cross-flare scatter needles tapering smoothly to pinpoint tips.
  vec2 ap = abs(p);
  vec2 ax = ap.x > ap.y ? vec2(ap.x, ap.y) : vec2(ap.y, ap.x);
  float sLen = clamp(0.3 + 0.42 * p_streaks * breath, 0.22, 0.74);
  float segT = clamp((ax.x - 0.18) / max(sLen - 0.18, 0.05), 0.0, 1.0);
  float sHalfW = max(0.032 * p_streaks * (1.0 - segT) * (1.0 - segT * 0.6), mix(0.85 * px, 0.003, EDGE));
  float dStreak = p_streaks > 0.03
    ? length(vec2(ax.x - clamp(ax.x, 0.18, sLen), ax.y)) - sHalfW
    : 10.0;

  // Edge fade guarantees 0% brightness on the quad border (zero quad clipping).
  float edgeFade = 1.0 - smoothstep(0.74, 0.95, r);

  // Flat themes draw crisp bold stepped rings; soft themes melt inner & outer bands into velvety photographic halation.
  float flatK = 1.0 - smoothstep(0.15, 0.45, EDGE);
  float covInner = fillw(dInner, max(fw * 1.4, 0.12)) * edgeFade * mix(0.45, 1.0, flatK);
  float covCoral = fillw(dCoral, max(fw * 1.6, 0.14)) * edgeFade * mix(0.62, 1.0, flatK);
  float covOuter = fillw(dOuter, max(fw * 1.6, 0.14)) * edgeFade * flatK;
  float covStreak = fillw(dStreak, 0.12) * edgeFade * mix(0.65, 1.0, flatK);

  float flickGain = clamp(1.0 + 0.18 * p_flicker, 0.65, 1.35);
  float bloomInner = EDGE * 0.68 * flickGain * halo(max(r - rInner, 0.0), fw * 1.6 + 0.08) * edgeFade;
  float bloomCoral = EDGE * (0.76 + 0.22 * satK) * flickGain * halo(max(dCoral, 0.0), fw * 2.0 + 0.1) * edgeFade;
  float bloomOuter = EDGE * (0.62 + 0.22 * satK) * flickGain * halo(max(r - rCoral, 0.0), fw * 2.5 + 0.16) * edgeFade;
  float bloomStreak = EDGE * 0.62 * flickGain * halo(max(dStreak, 0.0), 0.11) * edgeFade;

  float solidCov = max(max(covInner, covCoral), max(covOuter, covStreak));
  float softCov = max(max(bloomCoral, bloomOuter), max(bloomInner, bloomStreak));
  float alpha = max(solidCov, softCov);

  // Colour bands: inner warm bleed (c1 primary), vivid coral halation fringe (c0 accent), deep outer scatter (c2 secondary).
  float coralMix = clamp(0.45 + 0.35 * satK, 0.35, 0.95);
  vec3 outerRgb = mix(c2, c0, 0.18 * coralMix);
  vec3 coralRgb = mix(c1, c0, coralMix);
  vec3 innerRgb = mix(c1, c0, 0.18 * coralMix);

  vec3 solidRgb = outerRgb;
  solidRgb = mix(solidRgb, coralRgb, clamp(covCoral, 0.0, 1.0));
  solidRgb = mix(solidRgb, innerRgb, clamp(max(covInner, covStreak), 0.0, 1.0));

  float dRings = min(min(dInner, dCoral), min(dOuter, dStreak));
  float inkD = dRings * max(1.0, 0.08 / max(fw * 0.4, 0.001));
  vec3 inkedRgb = inked(solidRgb, inkD);

  float wIn = bloomInner + bloomStreak;
  float wCo = bloomCoral;
  float wOu = bloomOuter;
  vec3 bloomRgb = (innerRgb * wIn + coralRgb * wCo + outerRgb * wOu) / max(wIn + wCo + wOu, 0.0001);

  vec3 outRgb = mix(bloomRgb, inkedRgb, clamp(solidCov / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});
