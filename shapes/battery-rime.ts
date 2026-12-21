// Shapes for the frozen battery effect: a standing cell casing with two terminal posts,
// an advancing frost coating that creeps over it, and fans of ice crystal spikes around its edges.
import { defineShape } from '../core/define.ts';

/** A standing battery prop: rounded casing, top lid, two clamp collars and terminal posts. */
export const batteryProp = defineShape({
  name: 'battery-prop',
  about: 'A standing battery casing with a lid, two clamp collars and two terminal posts, lit from the upper left.',
  params: {},
  glsl: `float sdRoundBoxBattery(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float lwBattery(float w) { return max(w, 0.65 * PIXEL * SIZE.x); }

vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec2 lampDir = normalize(vec2(-0.55, 0.84));
  float lamp = clamp(0.5 + 0.5 * dot(q - vec2(0.0, 0.05), lampDir), 0.0, 1.0);

  float dCasing = sdRoundBoxBattery(q - vec2(0.0, -0.06), vec2(0.72, 0.72), 0.11);
  float dLid = sdRoundBoxBattery(q - vec2(0.0, 0.72), vec2(0.58, 0.06), 0.045);
  float dCollarL = sdRoundBoxBattery(q - vec2(-0.31, 0.82), vec2(0.115, 0.04), 0.025);
  float dCollarR = sdRoundBoxBattery(q - vec2(0.31, 0.82), vec2(0.115, 0.04), 0.025);
  float dPostL = sdRoundBoxBattery(q - vec2(-0.31, 0.95), vec2(0.075, 0.09), 0.035);
  float dPostR = sdRoundBoxBattery(q - vec2(0.31, 0.91), vec2(0.075, 0.05), 0.035);
  float dClamps = min(dCollarL, dCollarR);
  float dPosts = min(dPostL, dPostR);
  float dSil = min(min(dCasing, dLid), min(dClamps, dPosts));

  // Casing face: main paint toward the light, deep shade away from it, bright rim and inset panel.
  vec3 casing = mix(c1, c0, 0.32 + 0.68 * lamp);
  casing = mix(casing, c2, stroke(dCasing, lwBattery(0.016)) * (0.35 + 0.65 * lamp) * 0.6);
  float dPanel = sdRoundBoxBattery(q - vec2(0.0, -0.06), vec2(0.52, 0.48), 0.07);
  casing = mix(casing, c1, 0.4 * fillw(dPanel, 0.42));
  casing = mix(casing, c2, 0.62 * stroke(dPanel, lwBattery(0.016)));
  float dVentA = sdRoundBoxBattery(q - vec2(0.0, -0.30), vec2(0.34, 0.046), 0.03);
  float dVentB = sdRoundBoxBattery(q - vec2(0.0, -0.09), vec2(0.34, 0.046), 0.03);
  float dVentC = sdRoundBoxBattery(q - vec2(0.0, 0.12), vec2(0.34, 0.046), 0.03);
  float vents = fillw(min(min(dVentA, dVentB), dVentC), 0.1);
  casing = mix(casing, c1 * 0.55, vents * 0.9);
  vec3 outCol = inked(casing, dCasing);

  // Top lid with a lit rim.
  vec3 lid = mix(c1, c0, 0.45 + 0.4 * lamp);
  lid = mix(lid, c2, stroke(dLid, lwBattery(0.013)) * (0.45 + 0.55 * lamp));
  outCol = mix(outCol, inked(lid, dLid), fill(dLid));

  // Clamp collars at the foot of each terminal.
  vec3 clampCol = mix(c1, c0, 0.55 + 0.35 * lamp);
  outCol = mix(outCol, inked(clampCol, dClamps), fillw(dClamps, 0.16));

  // Terminal posts with a bright metal strip down the lit side.
  vec3 postCol = mix(c1, c0, 0.45 + 0.35 * lamp);
  float stripL = 1.0 - smoothstep(0.0, 0.03, abs(q.x + 0.335));
  float stripR = 1.0 - smoothstep(0.0, 0.03, abs(q.x - 0.335));
  float strip = q.x < 0.0 ? stripL : stripR;
  postCol = mix(postCol, c2, clamp(0.18 + 0.65 * strip + 0.25 * lamp, 0.0, 1.0));
  float dPostOne = q.x < 0.0 ? dPostL : dPostR;
  outCol = mix(outCol, inked(postCol, dPostOne), fillw(dPosts, 0.13));

  return vec4(outCol, fill(dSil));
}`,
});

/** Frost creeping from the base of the battery up over casing and terminals, in bold ice plates. */
export const batteryFrost = defineShape({
  name: 'battery-frost',
  about: 'A ragged crystal frost coat spreading up over a battery silhouette in plates, bright veins and a glowing front.',
  params: {
    /** How far the frost has spread, 0 (nothing) to 1 (all of the way set by cover). */
    grow: 1,
    /** Final height of the frost front over the battery, as a share of the full climb. */
    cover: 0.92,
    /** Thickness of the ice rim, ridge lines and crystal plates. */
    thick: 1,
  },
  glsl: `float sdRoundBoxFrost(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float lwFrost(float w) { return max(w, 0.65 * PIXEL * SIZE.x); }

vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float flatStyle = step(EDGE, 0.2);
  vec2 seedOff = vec2(fract(PLAY * 13.1) * 5.0, fract(PLAY * 7.7) * 5.0);

  float dCasing = sdRoundBoxFrost(q - vec2(0.0, -0.06), vec2(0.72, 0.72), 0.11);
  float dLid = sdRoundBoxFrost(q - vec2(0.0, 0.72), vec2(0.58, 0.06), 0.045);
  float dCollarL = sdRoundBoxFrost(q - vec2(-0.31, 0.82), vec2(0.115, 0.04), 0.025);
  float dCollarR = sdRoundBoxFrost(q - vec2(0.31, 0.82), vec2(0.115, 0.04), 0.025);
  float dPostL = sdRoundBoxFrost(q - vec2(-0.31, 0.95), vec2(0.075, 0.09), 0.035);
  float dPostR = sdRoundBoxFrost(q - vec2(0.31, 0.91), vec2(0.075, 0.05), 0.035);
  float dSil = min(min(min(dCasing, dLid), min(dCollarL, dCollarR)), min(dPostL, dPostR));
  float dBody = dSil - (0.016 + 0.034 * p_thick);

  // Creep front climbing from the base, ragged with crystal noise; the sides lag behind the middle.
  float nMacro = fbm(q * vec2(1.8, 1.4) + seedOff);
  float nMid = vnoise(q * 5.2 - seedOff * 0.8);
  float nFine = vnoise(q * 12.5 + seedOff * 1.7);
  float growAmt = clamp(p_grow, 0.0, 1.0) * clamp(p_cover, 0.0, 1.0);
  float frontY = mix(-1.3, 1.25, growAmt);
  frontY += (nMacro - 0.5) * 0.22 + (nMid - 0.5) * 0.10;
  frontY -= 0.10 * smoothstep(0.32, 0.78, abs(q.x));
  float dFront = q.y - frontY;
  float dIce = max(dBody, dFront);
  float bodyA = fill(dIce);

  // Crystal plates: a rotated grid of facets with bright veins, pulsing gently during the hold.
  vec2 fq = rot2(0.42) * q + seedOff * 0.7;
  vec2 fc = fq * 3.1;
  vec2 ci = floor(fc);
  vec2 cf = fract(fc) - 0.5;
  float rnd = hash21(ci + floor(PLAY * 53.0));
  float bd = 0.5 - max(abs(cf.x), abs(cf.y));
  float vein = mix(1.0 - smoothstep(0.012, 0.05, bd), step(bd, 0.045), flatStyle);
  float facet = mix(0.3 + 0.7 * rnd, step(0.45, rnd), flatStyle);
  float plates = fbm(q * 2.6 + seedOff * 1.3);
  float shimmer = 0.5 + 0.5 * cos(6.2831853 * U * 2.0 + rnd * 3.5 + nMid * 4.0);
  float lamp = clamp(0.5 + 0.5 * dot(q - vec2(0.0, -0.06), normalize(vec2(-0.55, 0.84))), 0.0, 1.0);

  float tone = clamp(facet * 0.62 + (plates - 0.5) * 0.55 + 0.42 * lamp - 0.08, 0.0, 1.0);
  vec3 col = mix(c1, c0, tone);

  // A few brighter plates catch the light.
  float brightPlate = mix(smoothstep(0.8, 0.96, rnd), step(0.84, rnd), flatStyle);
  col = mix(col, c2, brightPlate * 0.55);
  // Bright lip along the advancing front of the ice.
  float lip = mix(smoothstep(-0.085, 0.0, dFront), step(-0.10, dFront), flatStyle) * step(dFront, 0.0);
  // Thick icy rim along the outer edge of the coat, and ridges where the ice lies over the battery's parts.
  float rimBand = smoothstep(-0.06, 0.0, dBody) * step(dBody, 0.0);
  float seam = min(min(stroke(dLid, lwFrost(0.022)), stroke(dCollarL, lwFrost(0.02))), min(stroke(dCollarR, lwFrost(0.02)), min(stroke(dPostL, lwFrost(0.02)), stroke(dPostR, lwFrost(0.02)))));
  float seamHi = min(min(stroke(dLid + 0.05, lwFrost(0.014)), stroke(dCollarL + 0.045, lwFrost(0.014))), min(stroke(dCollarR + 0.045, lwFrost(0.014)), min(stroke(dPostL + 0.045, lwFrost(0.014)), stroke(dPostR + 0.045, lwFrost(0.014)))));
  col = mix(col, c1, seam * 0.75 * (1.0 - lip * 0.5));
  col = mix(col, c2, seamHi * 0.32);

  // Small glittering specks and veins catching the light.
  float specks = mix(smoothstep(0.86, 0.98, nFine), step(0.88, rnd), flatStyle) * (0.55 + 0.45 * shimmer);
  float sheen = (1.0 - flatStyle) * smoothstep(0.55, 0.95, 1.0 - abs(fract((q.x * 0.42 + q.y * 0.62) * 0.62 + 0.18) - 0.5) * 2.0);
  col = mix(col, c2, clamp(vein * (0.55 + 0.3 * shimmer) * 0.8 + lip * 0.85 + rimBand * lamp * 0.5 + specks * 0.45 + sheen * 0.22, 0.0, 1.0));

  float haloA = smoothstep(0.15, 0.3, EDGE) * 0.38 * halo(max(dIce, 0.0), 0.11);
  float a = max(bodyA, haloA);
  vec3 outCol = mix(c2, inked(col, dIce), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** Fans of jagged ice crystal spikes growing off the battery's corners and terminal tops. */
export const batteryCrystals = defineShape({
  name: 'battery-crystals',
  about: 'Fans of tapered ice crystal spikes with two-tone facets, growing in turn from the base to the terminals.',
  params: {
    /** Growth of the fans, 0 (none) to 1 (fully grown, with each fan staggered in order). */
    grow: 1,
    /** Length scale of the crystal spikes. */
    reach: 1,
    /** Number of crystal fans drawn, rounded to a whole number (at most 8). */
    count: 6,
    /** Thickness of the spikes. */
    thick: 1,
    /** Fraction of the battery the frost has covered; fans above the ice line stay hidden. */
    cover: 0.92,
  },
  glsl: `float sdTaperCrystal(vec2 p, float len, float w) {
  float t = clamp(p.y / max(len, 0.0001), 0.0, 1.0);
  float dx = abs(p.x) - w * (1.0 - t);
  float dy = max(-p.y, p.y - len);
  return max(dx, dy);
}
float lwCrystal(float w) { return max(w, 0.65 * PIXEL * SIZE.x); }

vec4 crystalFan(vec2 q, vec2 anchor, float ang, float len, float w, float grow) {
  float alive = step(0.002, grow) * step(0.004, len);
  float g = smoothstep(0.0, 1.0, clamp(grow, 0.0, 1.0));
  vec2 lq = rot2(-ang) * (q - anchor);
  vec2 base = vec2(0.0, -0.025);
  float d1 = sdTaperCrystal(lq - base, len * g, w);
  vec2 l2 = rot2(0.44) * lq;
  float d2 = sdTaperCrystal(l2 - base, len * 0.68 * g, w * 0.8);
  vec2 l3 = rot2(-0.40) * lq;
  float d3 = sdTaperCrystal(l3 - base, len * 0.80 * g, w * 0.86);
  float d = min(d1, min(d2, d3));

  float flatStyle = step(EDGE, 0.2);
  vec2 nSide = vec2(-sin(ang), cos(ang));
  float side = dot(q - anchor, nSide);
  float sgn = dot(nSide, normalize(vec2(-0.55, 0.84)));
  float shade = mix(clamp(0.5 + 0.95 * side * sgn / max(w * 1.5, 0.02), 0.0, 1.0), step(0.0, side * sgn), flatStyle);
  float tw = 0.5 + 0.5 * cos(6.2831853 * U * 2.0 + ang * 3.0 + anchor.x * 2.1 + anchor.y * 1.7);

  vec3 col = mix(c1, c0, shade);
  float rim = stroke(d, lwCrystal(max(w * 0.34, 0.014)));
  float tipD = length(lq - vec2(0.0, len * g * 0.94));
  float tip = (1.0 - smoothstep(0.0, max(w * 1.1, 0.03), tipD)) * step(0.02, g);
  col = mix(col, c2, clamp(rim * (0.6 + 0.3 * tw) + tip * (0.5 + 0.4 * tw), 0.0, 1.0));

  float bodyA = fillw(d, 0.12) * alive;
  float haloA = smoothstep(0.15, 0.3, EDGE) * 0.3 * halo(max(d, 0.0), 0.055) * alive;
  float a = max(bodyA, haloA);
  vec3 outCol = mix(c2, col, clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}

vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float growAll = clamp(p_grow, 0.0, 1.0);
  float nFans = floor(p_count + 0.5);
  float iceLine = -1.3 + 2.55 * clamp(p_cover, 0.0, 1.0);
  float w = 0.070 * (0.68 + 0.46 * p_thick) * (0.72 + 0.32 * p_reach);
  vec4 acc = vec4(0.0);
  vec4 f;

  f = crystalFan(q, vec2(-0.68, -0.72), -2.32, 0.52 * p_reach, w, clamp((growAll * 1.6 - 0.000) / 0.5, 0.0, 1.0) * step(0.5, nFans) * step(-0.72, iceLine));
  acc.rgb = mix(acc.rgb, f.rgb, f.a); acc.a = max(acc.a, f.a);
  f = crystalFan(q, vec2(0.68, -0.72), -0.82, 0.52 * p_reach, w, clamp((growAll * 1.6 - 0.085) / 0.5, 0.0, 1.0) * step(1.5, nFans) * step(-0.72, iceLine));
  acc.rgb = mix(acc.rgb, f.rgb, f.a); acc.a = max(acc.a, f.a);
  f = crystalFan(q, vec2(-0.70, -0.08), 2.90, 0.44 * p_reach, w, clamp((growAll * 1.6 - 0.170) / 0.5, 0.0, 1.0) * step(2.5, nFans) * step(-0.08, iceLine));
  acc.rgb = mix(acc.rgb, f.rgb, f.a); acc.a = max(acc.a, f.a);
  f = crystalFan(q, vec2(0.70, -0.08), 0.24, 0.44 * p_reach, w, clamp((growAll * 1.6 - 0.255) / 0.5, 0.0, 1.0) * step(3.5, nFans) * step(-0.08, iceLine));
  acc.rgb = mix(acc.rgb, f.rgb, f.a); acc.a = max(acc.a, f.a);
  f = crystalFan(q, vec2(-0.66, 0.60), 2.02, 0.46 * p_reach, w, clamp((growAll * 1.6 - 0.340) / 0.5, 0.0, 1.0) * step(4.5, nFans) * step(0.60, iceLine));
  acc.rgb = mix(acc.rgb, f.rgb, f.a); acc.a = max(acc.a, f.a);
  f = crystalFan(q, vec2(0.66, 0.60), 1.12, 0.46 * p_reach, w, clamp((growAll * 1.6 - 0.425) / 0.5, 0.0, 1.0) * step(5.5, nFans) * step(0.60, iceLine));
  acc.rgb = mix(acc.rgb, f.rgb, f.a); acc.a = max(acc.a, f.a);
  f = crystalFan(q, vec2(-0.31, 1.01), 1.57, 0.42 * p_reach, w, clamp((growAll * 1.6 - 0.510) / 0.5, 0.0, 1.0) * step(6.5, nFans) * step(1.01, iceLine));
  acc.rgb = mix(acc.rgb, f.rgb, f.a); acc.a = max(acc.a, f.a);
  f = crystalFan(q, vec2(0.31, 0.94), 1.57, 0.38 * p_reach, w, clamp((growAll * 1.6 - 0.595) / 0.5, 0.0, 1.0) * step(7.5, nFans) * step(0.94, iceLine));
  acc.rgb = mix(acc.rgb, f.rgb, f.a); acc.a = max(acc.a, f.a);

  return acc;
}`,
});
