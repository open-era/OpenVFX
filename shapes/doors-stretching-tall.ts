// Geometry and shapes for ambient.doors-stretching-tall: a solid arched doorway built from a hollow extruded
// frame and a paneled arched leaf with a knob (custom geometry), plus two synchronized shaders that lay
// threshold pools/ripples on the floor and stretch glints in the upright row plane for up to six doors in a line.
import { defineShape } from '../core/define.ts';
import type { MeshSpec } from '../core/index.ts';

/** Arched doorway frame: a U-shaped arch polygon (opening open to the floor) extruded 0.16 units deep. */
export const doorFrameGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-0.216, 0], [-0.216, 1.0], [0.216, 1.0], [0.216, 0],
    [0.144, 0], [0.144, 0.64], [0.108, 0.775], [0, 0.85], [-0.108, 0.775], [-0.144, 0.64], [-0.144, 0],
  ],
  depth: 0.16,
};

// Paneled arch door leaf with two raised panels and a knob, built in door-local units (door 1 unit tall):
// right, away, up. The knob protrudes toward the viewer (negative away); the leaf sits inside the frame opening.
const leafPositions = [
  -0.1332, -0.045, 0.02, -0.1332, -0.045, 0.64, -0.1332, 0.045, 0.64, -0.1008, -0.045, 0.762,
  -0.1332, 0.045, 0.02, 0.1332, -0.045, 0.02, -0.0864, -0.045, 0.12, -0.1008, 0.045, 0.762,
  -0.0864, 0.045, 0.12, 0.1332, 0.045, 0.02, -0.0864, 0.045, 0.58, 0, 0.045, 0.825,
  -0.0864, -0.045, 0.58, -0.0864, -0.045, 0.66, -0.0864, -0.045, 0.76, 0, -0.045, 0.825,
  -0.0864, 0.045, 0.66, -0.0864, 0.045, 0.76, -0.0864, -0.056, 0.58, -0.0864, -0.056, 0.66,
  -0.0864, -0.056, 0.76, 0.0864, -0.056, 0.76, 0.0864, -0.056, 0.66, 0.0864, -0.045, 0.12,
  0.0864, -0.045, 0.58, -0.0864, 0.056, 0.58, -0.0864, 0.056, 0.12, 0.0864, 0.056, 0.12,
  0.0864, 0.045, 0.12, 0.0864, 0.056, 0.58, 0.0864, 0.045, 0.58, -0.0864, 0.056, 0.76,
  -0.0864, 0.056, 0.66, 0.0864, 0.056, 0.66, 0.0864, 0.056, 0.76, 0.0864, -0.045, 0.76,
  0.0864, -0.045, 0.66, 0.1008, 0.045, 0.762, 0.1008, -0.045, 0.762, 0.0864, 0.045, 0.76,
  0.0864, 0.045, 0.66, 0.1332, 0.045, 0.64, 0.1332, -0.045, 0.64, -0.0864, -0.056, 0.12,
  0.0864, -0.056, 0.12, 0.0864, -0.056, 0.58, 0.0511, -0.056, 0.4153, 0.0454, -0.056, 0.44,
  0.0511, -0.056, 0.4647, 0.0663, -0.056, 0.4001, 0.0511, -0.064, 0.4647, 0.0511, -0.064, 0.4153,
  0.0663, -0.064, 0.4799, 0.0663, -0.056, 0.4799, 0.0663, -0.064, 0.4001, 0.0849, -0.064, 0.4001,
  0.0849, -0.064, 0.4799, 0.0849, -0.056, 0.4799, 0.0849, -0.056, 0.4001, 0.0864, -0.056, 0.4015,
  0.1001, -0.064, 0.4153, 0.0864, -0.056, 0.4785, 0.1001, -0.064, 0.4647, 0.1001, -0.046, 0.4647,
  0.0864, -0.046, 0.4785, 0.0864, -0.046, 0.4015, 0.1001, -0.046, 0.4153, 0.1058, -0.046, 0.44,
  0.1058, -0.064, 0.44, 0.0454, -0.064, 0.44, 0.0583, -0.064, 0.44, 0.0616, -0.064, 0.4259,
  0.0703, -0.064, 0.4172, 0.0809, -0.064, 0.4172, 0.0616, -0.064, 0.4541, 0.0583, -0.1335, 0.44,
  0.0616, -0.1335, 0.4259, 0.0616, -0.1335, 0.4541, 0.0896, -0.1335, 0.4259, 0.0703, -0.1335, 0.4172,
  0.0703, -0.1335, 0.4628, 0.0703, -0.064, 0.4628, 0.0809, -0.1335, 0.4172, 0.0809, -0.1335, 0.4628,
  0.0809, -0.064, 0.4628, 0.0896, -0.1335, 0.4541, 0.0896, -0.064, 0.4541, 0.0929, -0.064, 0.44,
  0.0896, -0.064, 0.4259, 0.0929, -0.1335, 0.44,
];
const leafIndices = [
  0, 1, 2, 0, 3, 1, 0, 2, 4, 0, 4, 5,
  0, 5, 6, 1, 7, 2, 1, 3, 7, 4, 2, 8,
  4, 8, 9, 4, 9, 5, 2, 7, 10, 2, 10, 8,
  3, 11, 7, 3, 0, 12, 3, 12, 13, 3, 13, 14,
  3, 14, 15, 3, 15, 11, 7, 16, 10, 7, 17, 16,
  7, 11, 17, 0, 6, 12, 18, 12, 6, 19, 20, 13,
  19, 21, 20, 19, 13, 22, 19, 22, 21, 20, 14, 13,
  20, 21, 14, 6, 5, 23, 12, 24, 13, 8, 10, 25,
  8, 25, 26, 8, 26, 27, 8, 27, 28, 8, 28, 9,
  10, 29, 25, 10, 16, 30, 10, 30, 29, 16, 17, 31,
  16, 31, 32, 26, 25, 27, 25, 29, 27, 32, 31, 33,
  32, 33, 16, 31, 17, 34, 31, 34, 33, 14, 35, 15,
  14, 21, 35, 13, 36, 22, 13, 24, 36, 15, 37, 11,
  15, 35, 38, 15, 38, 37, 11, 39, 17, 11, 37, 39,
  16, 40, 30, 16, 33, 40, 17, 39, 34, 22, 36, 21,
  21, 36, 35, 24, 38, 36, 36, 38, 35, 28, 29, 30,
  28, 30, 9, 28, 27, 29, 30, 40, 37, 30, 37, 9,
  40, 33, 34, 40, 34, 39, 40, 39, 37, 38, 41, 37,
  38, 42, 41, 37, 41, 9, 5, 9, 42, 42, 9, 41,
  43, 18, 6, 43, 6, 44, 18, 45, 12, 43, 46, 18,
  6, 23, 44, 12, 45, 24, 47, 48, 18, 46, 47, 18,
  48, 45, 18, 43, 49, 46, 43, 44, 49, 47, 50, 48,
  47, 46, 51, 48, 52, 53, 48, 53, 45, 46, 49, 54,
  54, 49, 55, 53, 56, 57, 53, 57, 45, 49, 58, 55,
  49, 44, 58, 55, 58, 59, 55, 59, 60, 56, 61, 57,
  62, 63, 61, 58, 44, 59, 57, 61, 45, 61, 64, 45,
  64, 24, 45, 61, 63, 64, 44, 65, 59, 44, 23, 65,
  59, 65, 66, 59, 66, 60, 65, 23, 24, 65, 67, 66,
  65, 24, 64, 63, 67, 64, 67, 65, 64, 23, 42, 24,
  23, 5, 42, 24, 42, 38, 60, 66, 68, 62, 67, 63,
  62, 68, 67, 66, 67, 68, 69, 47, 51, 69, 50, 47,
  69, 51, 70, 69, 70, 50, 51, 46, 54, 51, 71, 70,
  51, 72, 71, 54, 55, 73, 72, 51, 54, 50, 52, 48,
  50, 70, 74, 50, 74, 52, 75, 70, 76, 75, 77, 70,
  75, 76, 78, 75, 78, 77, 70, 71, 76, 70, 77, 74,
  76, 71, 79, 76, 79, 78, 77, 80, 74, 77, 78, 80,
  71, 72, 79, 55, 60, 73, 52, 56, 53, 52, 74, 81,
  52, 81, 56, 74, 80, 81, 79, 72, 82, 79, 82, 78,
  80, 83, 81, 80, 78, 83, 72, 73, 82, 73, 72, 54,
  81, 83, 84, 81, 84, 56, 82, 73, 78, 83, 85, 84,
  83, 78, 85, 84, 86, 56, 84, 85, 86, 56, 62, 61,
  86, 87, 68, 62, 56, 86, 73, 88, 78, 73, 60, 88,
  78, 89, 85, 78, 88, 89, 85, 89, 86, 86, 89, 87,
  87, 60, 68, 88, 87, 89, 88, 60, 87, 68, 62, 86,
];

/** Paneled arched door leaf with raised panels and a front knob, in the same door-local units as the frame. */
export const doorLeafGeometry: MeshSpec['geometry'] = {
  kind: 'custom', positions: leafPositions, indices: leafIndices,
};

/** Shared wave timing helpers for the two shapes; matches the curves in the effect file. */
const WAVE = `
float doorOut(float u) {
  float t = clamp(u, 0.0, 1.0);
  float k = 1.0 - t;
  return 1.0 - k * k * k;
}
float doorInOut(float u) {
  float t = clamp(u, 0.0, 1.0);
  return t < 0.5 ? 2.0 * t * t : 1.0 - 2.0 * (1.0 - t) * (1.0 - t);
}
// 0 before the crest arrives, springs to about 1.1 and settles at 1; bounce 0 rises smoothly.
float doorWave(float tau, float bounce) {
  float t = clamp(tau, 0.0, 1.0);
  float k = 1.0 - t;
  float up = 1.0 - k * k * k;
  float spring = sin(3.14159265 * pow(t, 1.5));
  return up + bounce * spring;
}
vec4 doorOver(vec4 a, vec4 b) {
  float al = a.a + b.a * (1.0 - a.a);
  vec3 c = (a.rgb * a.a + b.rgb * b.a * (1.0 - a.a)) / max(al, 1e-4);
  return vec4(c, al);
}
`;

/**
 * Floor contact marks under a line of up to six doors (use with space: 'ground'): a soft threshold pool
 * and hot bar under each door, plus a ripple ring expanding from the threshold when the crest locks the
 * door tall. Colours: c0 the pool, c1 the ripple, c2 the hot threshold bar.
 */
export const doorSills = defineShape({
  name: 'door-row-sills',
  about: 'Threshold pools, bars and lock ripples lying on the floor under a line of up to six doors, timed with the stretch wave.',
  params: {
    time: 0, count: 4, spacing: 1.35, height: 1.45, stretch: 1.55, stagger: 0.12, rise: 0.36,
    start: 0.14, altShift: 0, altHeight: 0, altStretch: 0, bounce: 0.1,
    lineHalf: 3.2, depth: 0.84, solid: 0,
  },
  glsl: `${WAVE}
vec4 shape(vec2 uv) {
  // Matches the effect's fixed beats: 2.0 s duration, 0.16 s opening, shapes close from 1.6 to 2.0 s.
  float S = clamp(p_solid, 0.0, 1.0);
  float tm = p_time;
  float open = doorInOut(tm / 0.16);
  float cl = 1.0 - doorInOut((tm - 1.52) / 0.4);
  float lh = max(p_lineHalf, 1e-4);
  float wx = uv.x * lh;
  float wy = uv.y * p_depth;
  vec4 acc = vec4(0.0);
  for (int j = 0; j < 6; j++) {
    float fi = float(j);
    float on = step(fi, p_count - 0.5);
    float alt = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float xi = (fi - (p_count - 1.0) * 0.5) * p_spacing;
    float hgt = p_height * (1.0 + alt * p_altHeight);
    float st = 1.0 + (p_stretch - 1.0) * (1.0 + alt * p_altStretch);
    float start = p_start + fi * p_stagger + alt * p_altShift;
    float tau = (tm - start) / max(p_rise, 0.001);
    float w = doorWave(tau, p_bounce);
    float grow = clamp(w, 0.0, 1.0);
    float size = hgt * open * cl * (1.0 + (st - 1.0) * w) * on;
    float gate = mix(smoothstep(0.02, 0.22, size), step(0.03, size), S);
    float hw = 0.216 * size;
    float dx = wx - xi;
    // Soft pool around the door foot, kept clear of its neighbours along the line.
    float prx = min(max(hw * 1.2, 0.21 * size + 0.02), p_spacing * 0.42);
    float pry = 0.15 + 0.1 * size;
    float pe = length(vec2(dx / max(prx, 1e-4), (wy + 0.03) / max(pry, 1e-4)));
    float dPool = ((pe - 1.0) * min(prx, pry)) / lh;
    float poolSoft = (1.0 - smoothstep(0.0, 1.0, pe)) * (0.46 + 0.42 * grow);
    float poolHard = fill(dPool);
    float poolA = mix(poolSoft, poolHard, S);
    // Hot threshold bar right across the door base.
    float barHw = min(hw * 1.02, p_spacing * 0.44);
    float barHh = 0.018 + 0.012 * size;
    float dBar = max(abs(dx) - barHw, abs(wy + 0.015) - barHh) / lh;
    float barSoft = max(fill(dBar), 0.5 * halo(max(dBar, 0.0), 0.16));
    float barA = mix(barSoft, fill(dBar), S);
    // Ripple ring expanding from the threshold as the door locks tall.
    float rp = clamp((tau - 0.55) / 0.55, 0.0, 1.0);
    float rFade = (1.0 - rp) * smoothstep(0.0, 0.1, rp);
    float rr = (0.30 + 1.02 * doorOut(rp)) * max(hw * 1.22, 0.17 * size + 0.04);
    float rry = rr * 0.62;
    float re = length(vec2(dx / max(rr, 1e-4), (wy + 0.03) / max(rry, 1e-4)));
    float dRing = abs(re - 1.0) * min(rr, rry) / lh;
    float ringW = (0.045 + 0.022 * size) / lh;
    float ringSoft = stroke(dRing, ringW * 0.5) * rFade;
    float ringHard = stroke(dRing, ringW * 0.5 * rFade * 1.15);
    float ringA = mix(ringSoft, ringHard, S);
    vec3 poolCol = mix(c0, c1, smoothstep(0.0, 0.45, pe));
    vec4 lay = vec4(poolCol, poolA * gate);
    lay = doorOver(vec4(c1, ringA * gate), lay);
    lay = doorOver(vec4(c2, barA * gate), lay);
    acc = doorOver(lay, acc);
  }
  return acc;
}`,
});

/**
 * Stretch glints in the upright row plane: light streaks racing up each door's frame sides, a faint
 * inner column glow and a four-point star flare at the crown when the stretch locks tall.
 * Colours: c0 the hot star core and streak tips, c1 the accent inner glow and star edge, c2 the streak base.
 */
export const doorStretchGlints = defineShape({
  name: 'door-row-glints',
  about: 'Upright shimmer streaks along the door frame sides and a star flare at each door crown as it stretches tall.',
  params: {
    time: 0, count: 4, spacing: 1.35, height: 1.45, stretch: 1.55, stagger: 0.12, rise: 0.36,
    start: 0.14, altShift: 0, altHeight: 0, altStretch: 0, bounce: 0.1,
    lineHalf: 3.2, yLo: -0.3, yHi: 3.2, solid: 0,
  },
  glsl: `${WAVE}
vec4 shape(vec2 uv) {
  // Matches the effect's fixed beats: 2.0 s duration, 0.16 s opening, close from 1.6 to 2.0 s.
  float S = clamp(p_solid, 0.0, 1.0);
  float tm = p_time;
  float open = doorInOut(tm / 0.16);
  float cl = 1.0 - doorInOut((tm - 1.52) / 0.4);
  float lh = max(p_lineHalf, 1e-4);
  float th = max((p_yHi - p_yLo) * 0.5, 1e-4);
  float wx = uv.x * lh;
  float wy = mix(p_yLo, p_yHi, uv.y * 0.5 + 0.5);
  float iu = 1.0 / th;
  vec4 acc = vec4(0.0);
  for (int j = 0; j < 6; j++) {
    float fi = float(j);
    float on = step(fi, p_count - 0.5);
    float alt = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float xi = (fi - (p_count - 1.0) * 0.5) * p_spacing;
    float hgt = p_height * (1.0 + alt * p_altHeight);
    float st = 1.0 + (p_stretch - 1.0) * (1.0 + alt * p_altStretch);
    float start = p_start + fi * p_stagger + alt * p_altShift;
    float tau = (tm - start) / max(p_rise, 0.001);
    float w = doorWave(tau, p_bounce);
    float size = hgt * open * cl * (1.0 + (st - 1.0) * w) * on;
    float gate = mix(smoothstep(0.03, 0.35, size), step(0.05, size), S);
    float hw = 0.216 * size;
    float top = size;
    float dx = wx - xi;
    float dy = wy - top;
    // Shimmer streaks racing up the door frame sides while the stretch is in progress.
    float shimmer = smoothstep(0.0, 0.22, tau) * (1.0 - smoothstep(0.62, 1.0, tau)) * gate;
    float shimmer2 = smoothstep(0.05, 0.3, tau) * (1.0 - smoothstep(0.75, 1.0, tau)) * gate;
    float sideX = abs(abs(dx) - hw * 0.97);
    float sideW = 0.035 + 0.022 * size;
    float baseSoft = smoothstep(0.0, 0.09 * top + 0.03, wy);
    float topSoft = 1.0 - smoothstep(top - 0.04, top + 0.02, wy);
    float sideSoft = exp(-pow(sideX / max(sideW, 1e-3), 2.0)) * shimmer * baseSoft * topSoft;
    float sideHard = fill((sideX - sideW * shimmer * 0.5) * iu) * step(0.04 * top + 0.02, wy) * step(wy, top + 0.02) * step(0.02, shimmer);
    float sideCov = mix(sideSoft, sideHard, S);
    float along = clamp(wy / max(top, 1e-4), 0.0, 1.0);
    vec3 sideCol = mix(c1, c0, smoothstep(0.25, 0.95, along));
    // Soft inner column of light rising inside the leaf.
    float innerHalf = max(hw * 0.82, 1e-3);
    float inSoft = (1.0 - smoothstep(0.0, 1.0, abs(dx) / innerHalf))
      * smoothstep(0.0, 0.12 * top + 0.02, wy) * (1.0 - smoothstep(top * 0.7, top, wy));
    float innerCov = inSoft * (1.0 - S) * shimmer2 * 0.75;
    // Star flare at the crown when the stretch locks tall.
    float fl = exp(-pow(abs((tau - 0.66) / 0.18), 2.0)) * (0.35 + 0.65 * smoothstep(0.0, 0.4, tau)) * gate;
    float sr = 0.55 * hw + 0.08 * gate;
    vec2 q = vec2(dx, dy) / max(sr, 1e-3);
    float ax = abs(q.x), ay = abs(q.y);
    float r = length(q);
    vec2 qs = q / max(fl, 1e-4);
    float aqx = abs(qs.x), aqy = abs(qs.y);
    float dStar = min(aqx * 3.4 + aqy - 0.95, aqy * 3.4 + aqx - 0.95);
    float starHard = fill(dStar * sr * iu) * step(0.03, fl);
    float sx = exp(-ax * 5.5) * max(0.0, 1.0 - ay / 1.05);
    float sy = exp(-ay * 5.5) * max(0.0, 1.0 - ax / 1.05);
    float core = pow(max(0.0, 1.0 - r), 2.5);
    float starSoft = max(max(sx, sy) * 0.9, core) * fl;
    float starCov = mix(starSoft, starHard, S);
    vec3 starCol = mix(c0, c1, clamp(r * 1.1, 0.0, 0.85));
    vec4 lay = vec4(starCol, starCov);
    lay = doorOver(vec4(c1, innerCov), lay);
    lay = doorOver(vec4(sideCol, sideCov), lay);
    acc = doorOver(lay, acc);
  }
  return acc;
}`,
});
