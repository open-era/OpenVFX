// Shapes for liquid.hot-melt-glue-bead: a translucent glue stick sliding through a heated barrel
// collar and tapered nozzle, plus a glossy swelling molten glue bead hanging from the nozzle tip.
import { defineShape } from '../core/define.ts';

/**
 * The translucent glue stick sliding forward (+x) inside a cutaway heated gun barrel & tapered nozzle.
 * c0: glue stick body (primary), c1: clear softened core & hot specular highlight (core),
 * c2: heated barrel sleeve & creeping melt-zone glow (secondary).
 */
export const glueStickBarrel = defineShape({
  name: 'glue-stick-barrel',
  about: 'A translucent glue stick advancing into a heated barrel collar and tapered nozzle with a creeping melt glow.',
  params: { feed: 0, clarity: 0.7, melt: 1, pulse: 0, scale: 1 },
  thin: 'scale',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float sc = clamp(p_scale, 0.0, 1.3);
  if (sc < 0.12) return vec4(c0, 0.0);

  vec2 q = uv / max(sc, 0.12);
  // Glue stick cylinder feeding from x = -0.82 to x = 0.22
  float stickH = 0.26;
  float dStick = sdBox(q - vec2(-0.30, 0.0), vec2(0.52, stickH)) - 0.05;

  // Heated barrel collar wrapping the forward section (x = -0.12 to 0.42)
  float dCollar = sdBox(q - vec2(0.15, 0.0), vec2(0.28, 0.35)) - 0.06;

  // Tapered nozzle tip extending forward from x = 0.42 to 0.76
  float nozT = clamp((q.x - 0.42) / 0.34, 0.0, 1.0);
  float nozR = mix(0.26, 0.09, nozT);
  float dNozzle = sdSegment(q, vec2(0.42, 0.0), vec2(0.74, 0.0)) - nozR;

  float dBody = min(dStick, min(dCollar, dNozzle));
  float softOnly = step(0.2, EDGE);

  float stickCov = fillw(dStick, 0.45) * step(cut, stickH * sc);
  float collarCov = fillw(min(dCollar, dNozzle), 0.4) * step(cut, stickH * sc);
  float solidCov = max(stickCov, collarCov);

  // Soft thermal glow creeping around the heated collar & nozzle (soft themes only)
  float heatZone = smoothstep(-0.35, 0.45, q.x);
  float glowCov = softOnly * EDGE * 0.52 * clamp(p_melt, 0.25, 1.6) * heatZone
    * halo(max(dBody, 0.0), 0.22)
    * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solidCov, glowCov);

  // Shading the glue stick: cloudy translucent rear -> clearer glowing molten front
  float yn = clamp(q.y / max(stickH, 0.01), -1.0, 1.0);
  float spec = exp(-pow(abs((yn - 0.38) * 2.5), 2.0));
  // Seamless advancing gear-grip notches along the sliding glue stick (wraps cleanly per integer p_feed)
  float notchPhase = fract((q.x + 0.9) * 3.0 - p_feed);
  float notch = (1.0 - smoothstep(0.0, 0.16, abs(notchPhase - 0.5))) * (1.0 - smoothstep(-0.15, 0.16, q.x));

  // Slow amber melt glow creeping back up the stick from the heated collar
  float meltFront = smoothstep(-0.62 + 0.16 * (1.0 - clamp(p_melt, 0.3, 1.8) * 0.5), 0.12, q.x);
  float meltCreep = clamp(meltFront * (0.55 + 0.45 * clamp(p_melt, 0.3, 1.6)) * (0.9 + 0.1 * p_pulse), 0.0, 1.0);
  float clarityMix = clamp(smoothstep(-0.45, 0.15, q.x) * p_clarity, 0.0, 1.0);

  vec3 stickCol = mix(c0, c1, clamp(spec * (0.5 + 0.4 * clarityMix) + clarityMix * 0.34, 0.0, 1.0));
  stickCol = mix(stickCol, c2, clamp(meltCreep * 0.62 + notch * 0.42, 0.0, 1.0));
  stickCol = inked(stickCol, dStick);

  // Heated barrel collar & tapered nozzle: deep c2 body with bright pulsing thermal heater band
  float colY = clamp(q.y / 0.35, -1.0, 1.0);
  float colSpec = exp(-pow(abs((colY - 0.35) * 2.4), 2.0));
  float heaterBand = 1.0 - smoothstep(0.06, 0.19, abs(q.x - 0.24));
  float tipHeat = smoothstep(0.45, 0.76, q.x);
  float hotBand = clamp(max(heaterBand * (0.7 + 0.3 * p_pulse), tipHeat * 0.85) * clamp(p_melt, 0.35, 1.5), 0.0, 1.0);

  vec3 metalCol = mix(c2, c0, clamp(hotBand * 0.68 + colSpec * 0.3, 0.0, 1.0));
  metalCol = mix(metalCol, c1, clamp(hotBand * 0.55 + colSpec * 0.54, 0.0, 1.0));
  metalCol = inked(metalCol, min(dCollar, dNozzle));

  // Collar/nozzle draws cleanly over the forward half of the glue stick
  float isCollar = step(dCollar, dStick) + step(dNozzle, dStick);
  vec3 solidRgb = mix(stickCol, metalCol, clamp(isCollar, 0.0, 1.0) * collarCov);
  vec3 rgb = mix(c0, solidRgb, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A glossy, translucent molten glue bead swelling and hanging heavily at the nozzle mouth.
 * c0: warm liquid bead body (primary), c1: bright wet specular highlight & inner core (core),
 * c2: rich refractive molten rim & amber glow (accent).
 */
export const meltBead = defineShape({
  name: 'melt-bead',
  about: 'A plump, glossy molten glue bead swelling and trembling at the mouth of a hot nozzle.',
  params: { swell: 0.64, clarity: 0.75, melt: 1, wobble: 0, scale: 1 },
  thin: 'swell',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float sc = clamp(p_scale, 0.0, 1.3);
  float r = p_swell * sc;
  if (r < cut * 1.4 || sc < 0.12) return vec4(c0, 0.0);

  // Teardrop-bulbous molten pendant hanging downward from the nozzle mouth at (0, +0.26)
  vec2 p = uv;
  p.x += sin(p.y * 5.0 + p_wobble * 6.2831853) * 0.03 * r;
  vec2 bellyC = vec2(0.02 * r, -0.18 * r);
  float dBelly = length((p - bellyC) * vec2(1.04, 0.90)) - r * 0.72;
  vec2 neckC = vec2(-0.08 * r, 0.24 * r);
  float dNeck = length((p - neckC) * vec2(1.32, 0.85)) - r * 0.44;

  float h = clamp(0.5 + 0.5 * (dNeck - dBelly) / max(0.32 * r, 0.01), 0.0, 1.0);
  float d = mix(dNeck, dBelly, h) - 0.32 * r * h * (1.0 - h);

  float softOnly = step(0.2, EDGE);
  float beadCov = fillw(d, 0.55) * step(cut, r * 0.5);
  float glowCov = softOnly * EDGE * 0.62 * clamp(p_melt, 0.3, 1.6)
    * halo(max(d, 0.0), r * 0.82 + 0.08)
    * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float cover = max(beadCov, glowCov);

  // Glossy refractive resin shading: warm glowing heart (c0/c2) + crisp curved wet highlight (c1)
  vec2 rel = (p - bellyC) / max(r * 0.72, 0.02);
  float distC = clamp(length(rel), 0.0, 1.2);
  float rimT = smoothstep(0.36, 0.96, distC);
  vec2 hiPos = rel - vec2(-0.28, 0.32);
  float gloss1 = exp(-dot(hiPos * vec2(2.5, 3.3), hiPos * vec2(2.5, 3.3)));
  vec2 hiPos2 = rel - vec2(0.26, -0.34);
  float gloss2 = exp(-dot(hiPos2 * vec2(3.5, 4.1), hiPos2 * vec2(3.5, 4.1))) * 0.58;
  float gloss = clamp((gloss1 + gloss2) * (0.68 + 0.5 * p_clarity), 0.0, 1.0);

  float hiStep = EDGE < 0.2 ? smoothstep(0.36, 0.5, gloss) : gloss;
  float rimStep = EDGE < 0.2 ? smoothstep(0.46, 0.6, rimT) : rimT;

  vec3 beadCol = mix(c0, c2, rimStep * (0.76 + 0.16 * clamp(p_melt, 0.3, 1.5)));
  beadCol = mix(beadCol, c1, hiStep * 0.95);
  beadCol = inked(beadCol, d);

  vec3 rgb = mix(c2, beadCol, clamp(beadCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
