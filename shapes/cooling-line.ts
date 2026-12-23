// Shapes for fire.cooling-line: a glowing incandescent line that traces across and cools into textured ash-grey
// crust, paired with a glowing molten leading tip and a radiant heat bloom. No hardcoded colours: all tinting comes
// from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/** Shared curved-segment distance helper in height-normalised quad coordinates (1 unit = quad half-height). */
const LINE_GLSL = `
struct LineSample {
  float d;
  float t;
  float radial;
  float jag;
  float segDist;
  vec2 headPos;
};

LineSample sampleLine(vec2 uv, float halfLen, float curve, float rough, float progress) {
  LineSample o;
  float seedOff = fract(PLAY * 17.31) * 23.0;
  vec2 p = vec2(uv.x * ASPECT, uv.y);

  float span = max(2.0 * halfLen, 0.001);
  float headX = mix(-halfLen, halfLen, clamp(progress, 0.0, 1.0));
  float headT = clamp(progress, 0.0, 1.0);
  float headJag = rough * (fbm(vec2(headT * 5.2 + seedOff, 1.7)) - 0.5) * 0.14 * sin(headT * 3.14159265);
  o.headPos = vec2(headX, curve * sin(headT * 3.14159265) + headJag);

  float cx = clamp(p.x, -halfLen, headX);
  float t = clamp((cx + halfLen) / span, 0.0, 1.0);
  float env = sin(t * 3.14159265);
  float jag = rough * (fbm(vec2(t * 5.2 + seedOff, 1.7)) - 0.5) * 0.14 * env;
  float cy = curve * env + jag;

  float slope = curve * 3.14159265 * cos(t * 3.14159265) / span;
  float dx = p.x - cx;
  float dy = (p.y - cy) / sqrt(1.0 + slope * slope);

  o.segDist = length(vec2(dx, dy));
  o.t = t;
  o.jag = fbm(vec2(p.x * 4.4 + seedOff, p.y * 5.1 + 3.7));
  o.d = o.segDist;
  o.radial = 0.0;
  return o;
}
`;

/**
 * Cooling slag / ash crust forming along the line as heat dissipates.
 * c0 = secondary (warm cooling ember rim), c1 = dark or primary (cooled crust dark), c2 = light or accent (ash ridge).
 * p_ash blends the cooled crust toward neutral luminance grey (0 when part-recoloured so crust cools to pure c0/c1).
 */
export const coolingCrust = defineShape({
  name: 'cooling-crust',
  about: 'A solid heated line crust that cools from glowing ember along its edges and tail into matte grey slag.',
  params: {
    halfLen: 0.8,
    width: 0.14,
    curve: 0.1,
    rough: 0.6,
    progress: 1,
    cool: 0,
    ash: 0.9,
    closeScale: 1,
  },
  glsl: `${LINE_GLSL}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  float alive = step(0.01, p_closeScale) * step(0.01, p_progress);
  LineSample s = sampleLine(uv, p_halfLen, p_curve, p_rough, p_progress);

  float taper = (0.58 + 0.42 * smoothstep(0.0, 0.12, s.t)) * (0.72 + 0.28 * (1.0 - smoothstep(0.88, 1.0, s.t)));
  float roughEdge = (s.jag - 0.5) * 0.34 * p_rough * p_width;
  float halfW = max(p_width * 0.5 * taper * p_closeScale + roughEdge * p_closeScale, 0.0);
  float d = s.segDist - halfW;

  float body = fillw(d, max(halfW * 2.0, 0.08)) * step(0.014, halfW) * alive;
  float radial = clamp(s.segDist / max(halfW, 0.001), 0.0, 1.0);

  // Cooling front sweeps gracefully from tail (t=0) to head (t=1) and from outer edges inward.
  float coolFront = clamp(p_cool * 1.32 - s.t * 0.32, 0.0, 1.0);
  float edgeCool = smoothstep(0.16, 0.94, radial);
  float crackNoise = fbm(vec2(s.t * 8.5 + fract(PLAY * 11.1) * 15.0, radial * 3.6 + 2.1));
  float veinMask = smoothstep(0.46, 0.78, crackNoise) * (1.0 - edgeCool * 0.65);
  float heatLeft = clamp((1.0 - coolFront) * (1.0 - 0.52 * edgeCool) + veinMask * 0.52 * (1.0 - 0.72 * coolFront), 0.0, 1.0);

  // Textured cool grey derived purely from the role luminances (zero hardcoded RGB).
  float l1 = c1.r * 0.299 + c1.g * 0.587 + c1.b * 0.114;
  float l2 = c2.r * 0.299 + c2.g * 0.587 + c2.b * 0.114;
  float ashBand = mix(min(l1, l2), max(l1, l2), 0.36 + 0.3 * s.jag);
  vec3 neutralAsh = vec3(ashBand);

  vec3 tintedCooled = mix(c1 * 0.56 + c0 * 0.34, c2 * 0.72, 0.28 * s.jag);
  vec3 cooledCol = mix(tintedCooled, neutralAsh, clamp(p_ash, 0.0, 1.0));

  // Warm cooling rim & glowing fissure veins inside the solidifying crust.
  float warmMask = smoothstep(0.2, 0.75, heatLeft);
  vec3 col = mix(cooledCol, c0, warmMask * 0.94);

  // Keep ink outline crisp and proportional on narrow lines in toon themes.
  float inkD = d * max(1.0, 0.14 / max(halfW * 2.0, 0.01));
  vec3 painted = inked(col, inkD);
  float softRim = soft * 0.2 * (1.0 - coolFront) * halo(max(d, 0.0), max(p_width * 0.9, 0.05)) * alive;
  float cov = max(body, softRim);
  vec3 finalRgb = mix(c0, painted, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cov);
}`,
});

/**
 * Incandescent hot line core sitting inside the crust.
 * c0 = primary (vivid glowing line), c1 = accent (hot orange-amber inner transition), c2 = core (white-hot filament).
 * Narrows and fractures into glowing ember veins as p_cool rises, closing cleanly to zero width.
 */
export const coolingCore = defineShape({
  name: 'cooling-core',
  about: 'The incandescent glowing core of a heated line that narrows and fractures into cooling ember veins.',
  params: {
    halfLen: 0.8,
    width: 0.1,
    curve: 0.1,
    rough: 0.6,
    progress: 1,
    cool: 0,
    bloom: 0.8,
  },
  glsl: `${LINE_GLSL}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  float alive = step(0.01, p_progress) * step(0.005, p_width);
  LineSample s = sampleLine(uv, p_halfLen, p_curve, p_rough, p_progress);

  // Heat stays strongest near the leading head and fractures into glowing ember veins along the line as p_cool rises.
  float seedOff = fract(PLAY * 29.7) * 19.0;
  float vein = fbm(vec2(s.t * 10.5 + seedOff, 4.3));
  float coolWave = clamp(p_cool * 1.32 - s.t * 0.34 + (0.54 - vein) * 0.42 * p_rough, 0.0, 1.25);
  float heat = clamp(1.0 - coolWave, 0.0, 1.0);

  float taper = (0.52 + 0.48 * smoothstep(0.0, 0.1, s.t)) * (0.78 + 0.22 * (1.0 - smoothstep(0.9, 1.0, s.t)));
  float halfW = p_width * 0.5 * taper * smoothstep(0.05, 0.62, heat);
  float d = s.segDist - halfW;

  float body = fillw(d, max(halfW * 2.2, 0.07)) * step(0.004, halfW) * alive;
  float glowHalo = soft * 0.55 * p_bloom * heat * halo(max(d, 0.0), max(p_width * 1.35, 0.06)) * alive;
  float cov = max(body, glowHalo);

  float radial = clamp(s.segDist / max(halfW, 0.001), 0.0, 1.0);
  float inner = clamp((1.0 - radial) * (0.35 + 0.85 * heat), 0.0, 1.0);

  // Colour progression: c0 (primary) outer glow -> c1 (accent) hot mid-band -> c2 (core) searing centre.
  float accentBand = mix(step(0.28, inner), smoothstep(0.18, 0.62, inner), soft);
  float coreBand = mix(step(0.68, inner), smoothstep(0.56, 0.92, inner), soft);

  vec3 col = mix(c0, c1, accentBand * 0.92);
  col = mix(col, c2, coreBand * 0.88);
  vec3 finalRgb = mix(c0, col, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cov);
}`,
});

/**
 * Glowing molten tip at the leading end of the line.
 * c0 = primary (glowing red), c1 = accent (molten orange-amber), c2 = core (white-hot molten centre).
 * Stays hot longer than the tail, then cools inward from molten bright to deep glowing ember and shrinks cleanly away.
 */
export const moltenTip = defineShape({
  name: 'molten-tip',
  about: 'A glowing molten tip bead at the leading end of a heated line that cools from incandescent bright to deep red or ash.',
  params: {
    radius: 0.72,
    cool: 0,
    crust: 0.5,
    ash: 0,
    bloom: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  float alive = step(0.02, p_radius);
  float seedOff = fract(PLAY * 21.17) * 17.0;

  // Slightly elongated molten teardrop pointing along +x with subtle organic molten swell.
  vec2 q = vec2(uv.x * 0.84, uv.y * 1.08);
  float r = length(q);
  float ripple = (fbm(uv * 3.8 + vec2(seedOff, T * 1.2)) - 0.5) * 0.14 * p_radius;
  float d = (r + ripple) - p_radius;

  float body = fillw(d, max(p_radius * 1.6, 0.12)) * step(0.025, p_radius) * alive;
  float heat = clamp(1.0 - p_cool, 0.0, 1.0);
  float quadEdge = 1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y)));
  float rimGlow = soft * 0.62 * p_bloom * (0.12 + 0.88 * heat) * halo(max(d, 0.0), p_radius * 0.62 + 0.06) * quadEdge * alive;
  float cov = max(body, rimGlow);

  float radNorm = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  float boil = fbm(uv * 5.2 + vec2(seedOff + 4.1, -T * 0.9));
  float temp = clamp((1.0 - radNorm * 0.72) * (0.14 + 1.18 * heat) + (boil - 0.5) * 0.22, 0.0, 1.35);

  // Outer edge cools first from c0 (primary glowing red) toward darker crust/ash; interior steps through c1 (accent) to c2 (core).
  float accentZone = mix(step(0.4, temp), smoothstep(0.24, 0.65, temp), soft);
  float coreZone = mix(step(0.78, temp), smoothstep(0.64, 0.98, temp), soft);
  float rimShade = smoothstep(0.42, 1.0, radNorm) * p_cool * p_crust;

  vec3 col = mix(c0, c1, accentZone * 0.92);
  col = mix(col, c2, coreZone * 0.9);
  col = col * (1.0 - 0.38 * rimShade);

  // When p_ash > 0 (default cooling-to-grey line), let the cooled tip desaturate cleanly into ash grey with the crust.
  float lum = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;
  float ashAmt = clamp(p_ash * smoothstep(0.35, 0.95, p_cool) * (0.45 + 0.55 * radNorm), 0.0, 0.92);
  col = mix(col, vec3(lum * 0.82), ashAmt);

  float inkD = d * max(1.0, 0.18 / max(p_radius, 0.02));
  vec3 painted = inked(col, inkD);
  vec3 finalRgb = mix(c0, painted, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cov);
}`,
});

/**
 * Radiant heat bloom surrounding the hot glowing line, retracting cleanly as the line cools.
 * On flat themes draws a crisp solid outer heat rim band that shrinks to zero width (no translucent ghost).
 */
export const coolingBloom = defineShape({
  name: 'cooling-bloom',
  about: 'A radiant heat glow around a glowing line that fades and retracts cleanly as the line cools.',
  params: {
    halfLen: 0.8,
    spread: 0.35,
    curve: 0.1,
    progress: 1,
    cool: 0,
  },
  glsl: `${LINE_GLSL}
vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  float alive = step(0.01, p_progress) * step(0.01, p_spread);
  LineSample s = sampleLine(uv, p_halfLen, p_curve, 0.15, p_progress);

  float heat = clamp(1.0 - clamp(p_cool * 1.35 - s.t * 0.35, 0.0, 1.0), 0.0, 1.0);
  float rad = p_spread * (0.2 + 0.8 * heat);

  // Soft themes: smooth radiant glow pool along the hot portion of the line.
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y)));
  float softCov = halo(max(s.segDist - rad * 0.18, 0.0), max(rad, 0.04)) * heat * edgeFade * 0.78;

  // Flat themes: crisp outer heat rim that shrinks cleanly to zero width as it cools.
  float flatW = rad * 0.62 * smoothstep(0.12, 0.6, heat);
  float flatCov = fillw(s.segDist - flatW, max(flatW * 1.8, 0.08)) * step(0.012, flatW);

  float cov = mix(flatCov, softCov, soft) * alive;
  float inner = clamp(1.0 - s.segDist / max(rad, 0.01), 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.15, 0.65, inner));
  col = mix(col, c2, smoothstep(0.55, 0.95, inner) * heat * 0.65);
  return vec4(col, cov);
}`,
});
