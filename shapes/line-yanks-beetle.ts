import { defineShape } from '../core/define.ts';

/** Side profile of a beetle's domed wing-case: arched back, belly line, seam grooves, spots and a glossy ridge. */
export const beetleShell = defineShape({
  name: 'beetle-shell',
  about: 'A domed beetle shell in profile with a flat belly, curved grooves, spots and a bright accent band.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 e = vec2((p.x + 0.20) / 0.55, (p.y - 0.05) / 0.47);
  float d = (length(e) - 1.0) * 0.47;
  d = max(d, -(p.y + 0.35));
  vec3 col = mix(c1, c0, smoothstep(-0.35, 0.02, p.y));
  // accent ridge band following the dome
  float band = abs(length(e) - 0.79) - 0.05;
  col = mix(col, c2, fillw(max(band, -0.02 - p.y), 0.10));
  // curved seam grooves
  float g1 = abs(p.y - 0.02 - 0.34 * sin((p.x + 0.28) * 2.8)) - 0.020;
  col = mix(col, c1 * 0.66, fillw(max(g1, d), 0.08));
  float g2 = abs(p.y - 0.08 + 0.28 * sin((p.x + 0.15) * 2.4)) - 0.016;
  col = mix(col, c1 * 0.72, fillw(max(g2, d), 0.07));
  // dark spots on the flank
  float sp = min(length(p - vec2(-0.42, 0.10)) - 0.078, length(p - vec2(-0.16, 0.24)) - 0.060);
  sp = min(sp, length(p - vec2(0.06, 0.04)) - 0.055);
  col = mix(col, c1, fillw(max(sp, d), 0.07));
  // glossy highlight
  float glint = length((p - vec2(-0.38, 0.33)) * vec2(1.0, 1.9)) - 0.070;
  col = mix(col, c2, fillw(max(glint, d), 0.07));
  return vec4(inked(col, d), fill(d));
}`,
});

/** Pronotum, head, jaws, eye and club antenna of the beetle, with the jaws opening on a hitch. */
export const beetleHead = defineShape({
  name: 'beetle-head',
  about: 'A beetle shield, head, eye, pincer jaws and club antenna in profile, with a bright eye glint.',
  params: { gape: 0 },
  glsl: `float bhdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 pr = vec2((p.x - 0.20) / 0.26, (p.y - 0.06) / 0.38);
  float dPron = (length(pr) - 1.0) * 0.32;
  float dHead = length(p - vec2(0.54, -0.02)) - 0.20;
  float d = min(dPron, dHead);
  float a1 = bhdSegment(p, vec2(0.56, 0.20), vec2(0.68, 0.42)) - 0.042;
  float a2 = bhdSegment(p, vec2(0.68, 0.42), vec2(0.85, 0.49)) - 0.036;
  float club = length(p - vec2(0.87, 0.50)) - 0.062;
  d = min(d, min(min(a1, a2), club));
  float jaw = min(bhdSegment(p, vec2(0.69, -0.04), vec2(0.83, -0.10 - 0.09 * p_gape)) - 0.042,
                  bhdSegment(p, vec2(0.68, 0.05), vec2(0.84, 0.10 + 0.06 * p_gape)) - 0.036);
  d = min(d, jaw);
  vec3 col = mix(c1, c0, smoothstep(-0.26, 0.10, p.y));
  float seam = bhdSegment(p, vec2(0.34, 0.30), vec2(0.29, -0.26)) - 0.024;
  col = mix(col, c1 * 0.8, fillw(max(seam, d), 0.08));
  float eye = length(p - vec2(0.62, 0.04)) - 0.070;
  col = mix(col, c1, fillw(max(eye, d), 0.09));
  float glint = length(p - vec2(0.600, 0.068)) - 0.026;
  col = mix(col, c2, fillw(max(glint, d), 0.05));
  return vec4(inked(col, d), fill(d));
}`,
});

/** Three jointed legs in profile, striding over the ground with lifted knees and accent tarsi. */
export const beetleLegs = defineShape({
  name: 'beetle-legs',
  about: 'Three jointed beetle legs in profile that scrabble along the ground, with bright clawed feet.',
  params: { stride: 0.4, phase: 0 },
  glsl: `float blgSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float d = 10.0;
  float dTip = 10.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float hipX = -0.36 + fi * 0.28;
    float sw = sin(p_phase + fi * 2.1);
    float lift = max(0.0, -cos(p_phase + fi * 2.1)) * 0.07 * p_stride;
    vec2 hip = vec2(hipX, -0.22);
    vec2 knee = vec2(hipX + 0.10 + 0.05 * p_stride * sw, -0.48);
    vec2 foot = vec2(hipX + 0.18 + 0.24 * p_stride * sw, -0.74 + lift);
    vec2 toe = foot + vec2(0.13 + 0.03 * p_stride * sw, 0.015);
    d = min(d, blgSegment(p, hip, knee) - 0.055);
    d = min(d, blgSegment(p, knee, foot) - 0.044);
    float distal = blgSegment(p, foot, toe) - 0.032;
    d = min(d, distal);
    dTip = min(dTip, distal);
  }
  vec3 col = mix(c1, c0, smoothstep(-0.72, -0.34, p.y));
  col = mix(col, c2, fillw(dTip, 0.06));
  return vec4(inked(col, d), fill(d));
}`,
});

/** The flat drawing of the float, matching its lathe solid: teardrop body, painted belt, stem, knob and glint. */
export const fishingBobber = defineShape({
  name: 'fishing-bobber',
  about: 'A teardrop fishing float with a painted belt, slender stem, capped knob and glossy glint.',
  params: {},
  glsl: `float fbbSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float wfac = 0.30 + 0.70 * smoothstep(-1.0, -0.50, uv.y);
  vec2 bq = vec2(uv.x / (0.40 * wfac), (uv.y + 0.44) / 0.56);
  float dBody = (length(bq) - 1.0) * 0.36;
  float dStem = fbbSeg(uv, vec2(0.0, 0.05), vec2(0.0, 0.58)) - 0.09;
  float dKnob = length(uv - vec2(0.0, 0.68)) - 0.155;
  float dTip = fbbSeg(uv, vec2(0.0, 0.72), vec2(0.0, 0.93)) - 0.055;
  float d = min(min(dBody, min(dStem, dKnob)), dTip);
  vec3 col = mix(c1, c0, smoothstep(-0.95, -0.55, uv.y));
  float belt = abs(uv.y + 0.48 - 0.12 * uv.x) - 0.09;
  col = mix(col, c1, fillw(max(belt, d), 0.11));
  col = mix(col, c1, smoothstep(0.10, 0.22, uv.y));
  float glint = length((uv - vec2(-0.17, -0.55)) * vec2(1.0, 1.7)) - 0.075;
  col = mix(col, c2, fillw(max(glint, d), 0.07));
  float cap = length(uv - vec2(0.0, 0.68)) - 0.16;
  col = mix(col, c2, fillw(max(max(cap, d), 0.48 - uv.y), 0.09));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A scraped band left on the ground behind the dragged beetle: torn soil, furrows and loosened pebbles. */
export const skidMark = defineShape({
  name: 'skid-mark',
  about: 'A dragged scrape on the ground with torn soil, running furrows and loosened pebbles that erodes away.',
  params: { reveal: 1, fade: 0, spread: 0.5 },
  glsl: `float skdEllipse(vec2 p, vec2 c, vec2 r) { return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
vec4 shape(vec2 uv) {
  float shrink = clamp(p_fade, 0.0, 1.0);
  if (shrink > 0.995) return vec4(0.0);
  float x = uv.x;
  float front = 0.90 - 1.80 * p_reveal;
  float dX = max(front - x, x - 0.96);
  // Tapered, ragged band of torn ground. uv.y is compressed (about 2.5:1) by the strip's box.
  float wob = 0.07 * sin(4.3 * x + 0.9) + 0.035 * sin(10.5 * x + 2.1);
  float band = (0.60 - 0.42 * shrink) * (0.62 + 0.55 * p_spread);
  float taper = sqrt(max(0.05, 1.0 - 0.78 * x * x));
  vec2 bp = vec2(x, (uv.y - wob) / (band * taper));
  float dBody = (length(bp) - 1.0) * band * taper * 0.9;
  dBody = max(dBody, dX);
  // Bold furrow strokes running along the drag, each a little shorter than the last.
  float dStreak = 10.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float lane = (fi - 1.5) * 0.30 * (0.55 + 0.80 * p_spread);
    float yy = uv.y - lane - 0.055 * sin(8.0 * x + fi * 1.9);
    float th = (0.085 - 0.014 * fi) * (1.0 - shrink);
    float sx = max(front - x, x - 0.84 + 0.05 * fi);
    float ds = max(abs(yy) - th, sx);
    if (th < 0.003) ds = 1.0;
    dStreak = min(dStreak, ds);
  }
  // Round clods of loosened earth: uv.y radii are stretched by the box aspect.
  float dPeb = min(min(skdEllipse(uv, vec2(-0.58, 0.44), vec2(0.065, 0.16)),
                       skdEllipse(uv, vec2(-0.14, -0.58), vec2(0.055, 0.135))),
                   skdEllipse(uv, vec2(0.32, 0.58), vec2(0.060, 0.15)));
  dPeb = max(dPeb, dX);
  if (shrink > 0.35) dPeb = 1.0;
  float d = min(dBody, min(dStreak, dPeb));
  vec3 col = mix(c0 * 0.62, c0, smoothstep(0.35, 1.05, length(bp)));
  col = mix(col, c1, fillw(dStreak, 0.14));
  col = mix(col, c2, fillw(dPeb, 0.10));
  return vec4(col, fill(d));
}`,
});
