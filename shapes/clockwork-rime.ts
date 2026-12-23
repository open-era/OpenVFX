// Original shapes for ice.frost-clockwork-wings: a mirrored pair of articulated clockwork wings with creeping
// rime, a frost-crystal fan and sparkle layer that rides the same wing frame, a spoked toothed gear, a ground
// frost creep patch, a cold mist fallback cloud and an upright ice crystal for flat hosts.
import { defineShape } from '../core/define.ts';

const WING_HELPERS = `
// Distance to a capsule that tapers from w at a to 0 at b.
float capsule(vec2 p, vec2 a, vec2 b, float w) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - (a + ab * h)) - w * (1.0 - h);
}
// Per-feather seeded numbers from the play seed and the feather index.
float fhash(float fi, float salt, float seed) {
  return fract(sin((fi + salt) * 12.9898 + seed * (41.7 + salt * 3.1)) * 43758.5453);
}
`;

/** A mirrored pair of articulated clockwork wings on two metal spars: fanned riveted feather plates with
 * seams, barbs and a central shaft, over which rime creeps root to tip on each feather. beta opens the fan,
 * frost sets the rime reach, creep the seconds to the tips and melt the second the rime recedes. */
export const clockWings = defineShape({
  name: 'clockwork-wings',
  about: 'A mirrored pair of articulated clockwork wings on metal spars, with riveted feather plates and rime creeping root to tip. Animate beta (open), frost, creep and melt.',
  thin: '',
  params: { beta: 0.9, frost: 0.8, creep: 1.5, melt: 2.1, shx: 0.27, shy: -0.43, feathers: 7, arm: 1.087, phase: 0.3 },
  glsl: `${WING_HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 p = vec2(abs(q.x), q.y);
  float beta = p_beta;
  vec2 sh = vec2(p_shx, p_shy);
  float seed = fract(PLAY * 5.7 + p_phase * 3.1);
  float n = clamp(floor(p_feathers + 0.5), 3.0, 8.0);
  vec2 armDir = vec2(sin(beta), cos(beta));
  float alen = p_arm * 0.985;
  vec2 armTip = sh + armDir * alen;

  // The arm spar: shaded cylindrical metal bar with a bright ridge and a dark underside.
  vec2 ad = armTip - sh;
  float aL = max(length(ad), 1e-4);
  vec2 au = ad / aL;
  vec2 an = vec2(au.y, -au.x);
  float ah = clamp(dot(p - sh, au) / aL, 0.0, 1.0);
  float across = dot(p - sh, an);
  float aw = 0.070 * (1.0 - 0.4 * ah);
  float dAll = length(p - (sh + au * (ah * aL))) - aw;
  vec3 rgb = mix(c0 * 0.55, c0, 0.35 + 0.65 * clamp(1.0 - abs(across) / max(aw, 1e-3), 0.0, 1.0));
  rgb = mix(rgb, c1, clamp(1.0 - abs(across + aw * 0.35) / max(aw * 0.5, 1e-3), 0.0, 1.0) * 0.65);
  rgb = mix(rgb, c0 * 0.42, smoothstep(0.70, 1.0, abs(across) / max(aw, 1e-3)) * 0.65);

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float s = (fi + 0.7) / n;
      float j1 = fhash(fi, 1.7, seed);
      float j2 = fhash(fi, 3.1, seed);
      float phase = fhash(fi, 5.3, seed);
      float flut = j2 * 2.0 - 1.0;
      float arrival = 0.18 + p_creep * (0.22 + 0.72 * s) + (j2 - 0.5) * 0.10;
      float wob = 0.035 * flut * sin(T * 5.2 + phase * 6.0) * smoothstep(0.45, 0.95, T) * (1.0 - smoothstep(p_melt - 0.3, p_melt + 0.3, T));
      float phi = beta + 1.32 * (1.15 - 0.85 * s) + wob;
      vec2 dir = vec2(sin(phi), cos(phi));
      vec2 perp = vec2(cos(phi), -sin(phi));
      vec2 rootP = sh + armDir * (p_arm * s);
      float lHalf = (0.34 + 0.42 * s) * (0.92 + 0.16 * j1) / 0.92;
      float wHalf = (0.095 + 0.05 * s) * (0.92 + 0.16 * j2) / 0.92;
      vec2 rel = p - rootP;
      float fx = dot(rel, perp) / wHalf;
      float fy = dot(rel, dir) / (lHalf * 0.5) - 1.0;

      // Tapered feather blade: narrow quill root, broad vane, pointed tip with small barb notches.
      float t = clamp((fy + 1.0) * 0.5, 0.0, 1.0);
      float w = (0.24 + 0.58 * smoothstep(0.0, 0.30, t)) * (1.0 - 0.965 * pow(smoothstep(0.40, 1.0, t), 1.35));
      w += 0.028 * sin(t * 34.0 + phase * 19.0) * smoothstep(0.14, 0.40, t) * (1.0 - smoothstep(0.84, 1.0, t));
      float bend = 0.07 * sin(t * 3.14159265) * (0.35 + 0.65 * phase);
      float x = fx - bend;
      float nx = clamp(x / max(w, 0.001), -1.0, 1.0);
      float lit = sqrt(max(0.0, 1.0 - nx * nx));
      float dLocal = max(abs(x) - w, max(fy - 0.93, -0.94 - fy));

      // Riveted metal vane with barbs, two seams, a quill shaft and rivets.
      vec3 metal = mix(c0 * 0.62, c0, 0.45 + 0.55 * lit);
      metal = mix(metal, c1, smoothstep(0.15, 0.95, lit) * 0.55);
      float ribs = 0.5 + 0.5 * sin((t * 22.0 - abs(nx) * 5.5) * 6.2831853 + phase * 9.0);
      metal = mix(metal, c1, smoothstep(0.80, 0.98, ribs) * 0.30 * (1.0 - 0.4 * t));
      metal = mix(metal, c0 * 0.55, (1.0 - smoothstep(0.02, 0.24, ribs)) * 0.35);
      float seam = 1.0 - smoothstep(0.0, 0.022, min(abs(t - 0.36), abs(t - 0.69)));
      metal = mix(metal, c0 * 0.48, seam * 0.8);
      metal = mix(metal, c1, (1.0 - smoothstep(0.0, 0.012, min(abs(t - 0.375), abs(t - 0.705)))) * 0.4);
      float shaft = abs(x) - 0.045 * (1.0 - 0.5 * t);
      metal = mix(metal, c1, fillw(shaft, 0.10) * 0.85);
      metal = mix(metal, c0 * 0.45, fillw(abs(shaft) - 0.013, 0.05) * 0.7);
      float riv = length(vec2(x - 0.16, fy + 0.28));
      float riv2 = length(vec2(x + 0.16, fy + 0.28));
      float dots = min(min(riv, riv2), length(vec2(x, fy + 0.90)));
      metal = mix(metal, c1, fillw(dots - 0.034, 0.08) * 0.85);
      metal = mix(metal, c0 * 0.42, fillw(abs(dots - 0.034) - 0.008, 0.04) * 0.5);

      // Rime creeping root to tip: a ragged front with fern veins and crystal facets.
      float frontOn = smoothstep(arrival, arrival + 0.62, T);
      float melt = smoothstep(p_melt, 2.86, T);
      float fr = clamp(p_frost, 0.0, 1.0) * frontOn * (1.0 - melt);
      float nA = vnoise(vec2(fx * 4.2 + phase * 9.0, t * 5.5 + phase * 3.0));
      float nB = vnoise(vec2(fx * 10.0 - phase * 4.0, t * 12.0 + 2.0));
      float front = fr * 1.38 - 0.22 + (nA - 0.5) * 0.20 + (nB - 0.5) * 0.08;
      float cover = (1.0 - smoothstep(-0.02, 0.05, t - front));
      float fern = 1.0 - smoothstep(0.025, 0.085, abs(fract(t * 7.0 - abs(nx) * 2.4 + nA * 0.6) - 0.5));
      float facet = vnoise(vec2(fx * 7.5 + phase * 6.0, t * 17.0));
      vec3 frostCol = mix(c2, mix(c2, c1, 0.5), smoothstep(0.55, 0.85, facet) * 0.7);
      frostCol = mix(frostCol, c1, clamp(fern * 0.55, 0.0, 1.0));
      frostCol = mix(frostCol, c1, (1.0 - smoothstep(0.0, 0.055, abs(t - front))) * 0.65);
      frostCol *= 0.74 + 0.26 * lit;

      float dF = dLocal - cover * (0.015 + 0.025 * nB);
      vec3 rgbF = mix(metal, frostCol, cover * 0.86);
      rgbF = mix(rgbF, c0 * 0.46, seam * 0.55 * cover);
      rgbF = mix(rgbF, c1, fillw(shaft, 0.10) * 0.4 * cover);
      float dH = dF * wHalf;
      if (dH < dAll) { dAll = dH; rgb = rgbF; }
    }
  }
  return vec4(inked(rgb, dAll * 2.0), fillw(dAll, 0.12));
}`,
});

/** The frost that rides the clockwork wings: a serrated hoarfrost crystal fan on every other feather root and
 * a four-point glint on the outer two feather tips, all in the same wing frame as clockWings. Takes the same
 * beta, frost, creep, melt, shx, shy, feathers, arm and phase inputs. */
export const clockRime = defineShape({
  name: 'clockwork-rime',
  about: 'Hoarfrost crystal fans and tip glints riding a mirrored pair of wings. Animate beta, frost, creep and melt with the same values as clockwork-wings.',
  params: { beta: 0.9, frost: 0.8, creep: 1.5, melt: 2.1, shx: 0.27, shy: -0.43, feathers: 7, arm: 1.087, phase: 0.3 },
  glsl: `${WING_HELPERS}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 p = vec2(abs(q.x), q.y);
  float beta = p_beta;
  vec2 sh = vec2(p_shx, p_shy);
  float seed = fract(PLAY * 7.9 + p_phase * 4.3);
  float n = clamp(floor(p_feathers + 0.5), 3.0, 8.0);
  vec2 armDir = vec2(sin(beta), cos(beta));
  float dAll = 1e3;
  vec3 rgb = c0;
  float melt = smoothstep(p_melt, 2.86, T);
  float fr = clamp(p_frost, 0.0, 1.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float s = (fi + 0.7) / n;
      float j1 = fhash(fi, 1.7, seed);
      float j2 = fhash(fi, 3.1, seed);
      float phase = fhash(fi, 5.3, seed);
      float flut = j2 * 2.0 - 1.0;
      float arrival = 0.18 + p_creep * (0.22 + 0.72 * s) + (j2 - 0.5) * 0.13;
      float wob = 0.035 * flut * sin(T * 5.2 + phase * 6.0) * smoothstep(0.45, 0.95, T) * (1.0 - smoothstep(p_melt - 0.3, p_melt + 0.3, T));
      float phi = beta + 1.32 * (1.15 - 0.85 * s) + wob;
      vec2 dir = vec2(sin(phi), cos(phi));
      vec2 rootP = sh + armDir * (p_arm * s);
      float lHalf = (0.34 + 0.42 * s) * (0.92 + 0.16 * j1) / 0.92;

      // Hoarfrost crystal fan on every other feather root.
      if (fi >= 1.0 && mod(fi, 2.0) >= 0.5) {
        float arrive = arrival + 0.06;
        float grow = smoothstep(arrive, arrive + 0.55, T) * (1.0 - melt) * (0.55 + 0.45 * fr);
        float psi = max(0.12, beta - 0.55 + 0.35 * s);
        vec2 fdir = vec2(sin(psi), cos(psi));
        vec2 fperp = vec2(cos(psi), -sin(psi));
        float Hf = (0.13 + 0.085 * s) * (0.9 + 0.2 * phase) / 0.92;
        vec2 v = p - (rootP + fdir * (0.02 / 0.92));
        float vx = dot(v, fperp);
        float vy = dot(v, fdir);
        float rr = length(v);
        if (grow > 0.004 && rr > 1e-4) {
          float spreadA = 0.95;
          float fanD = 1e3;
          float fanH = 0.0;
          float ang = atan(vx, vy);
          if (abs(ang) < spreadA) {
            float nn = 7.0;
            float uu = (ang + spreadA) / (2.0 * spreadA);
            float k = floor(uu * nn);
            float angC = (k + 0.5) * 2.0 * spreadA / nn - spreadA;
            float da = ang - angC;
            float px = rr * sin(da);
            float py = rr * cos(da);
            float midR = 1.0 - abs((k + 0.5) / nn * 2.0 - 1.0);
            float jt = 0.82 + 0.34 * fract(sin((k + 1.7) * 12.9898 + seed * 41.7) * 43758.5453);
            float len = (0.42 + 0.92 * midR) * jt * grow * Hf;
            float hh = clamp(py / max(len, 1e-3), 0.0, 1.0);
            float serr = 0.70 + 0.42 * abs(sin(hh * 8.5 + k * 1.3 + seed * 6.0));
            float hw = 0.070 * Hf * (1.0 - 0.9 * hh) * serr;
            fanD = max(py - len, abs(px) - hw);
            fanH = hh;
          }
          float heart = length(v * vec2(2.4, 1.7)) - 0.085 * Hf * grow;
          if (heart < fanD) { fanD = heart; fanH = 0.12; }
          if (fanD < dAll) {
            dAll = fanD;
            rgb = mix(c2, c1, smoothstep(0.16, 0.64, fanH));
            rgb = mix(rgb, c0, smoothstep(0.62, 0.98, fanH));
          }
        }
      }

      // A four-point glint on the outer two feather tips.
      if (fi >= n - 2.0) {
        float gAt = min(2.52, max(0.4, arrival + 0.46));
        float gt = T - gAt;
        if (gt > 0.0 && gt < 0.44) {
          float gu = gt / 0.44;
          float env = gu < 0.26 ? gu / 0.26 : max(0.0, (0.44 - gt) / (0.44 * 0.74));
          float rad = (0.35 + 0.65 * (1.0 - pow(1.0 - gu, 3.0))) * env * 0.1304;
          vec2 dv = p - (rootP + dir * lHalf);
          float dr = length(dv);
          if (rad > 1e-4) {
            float turn = atan(dv.y, dv.x) / 6.2831853 + SEED;
            float cellS = floor(turn * 4.0);
            float ss = abs(fract(turn * 4.0) - 0.5) * 2.0;
            float edge = mix(0.12, 1.0 - 0.22 * hash21(vec2(cellS, floor(SEED * 91.0))), pow(1.0 - ss, 2.4)) * rad;
            float dStar = dr - edge;
            if (dStar < dAll) {
              dAll = dStar;
              rgb = mix(c2, c0, smoothstep(0.0, 0.8, edge / rad));
            }
          }
        }
      }
    }
  }
  return vec4(rgb, fillw(dAll, 0.12));
}`,
});

/** A toothed clockwork gear with a web, six spokes, hub pin and chamfered rim. Spin it; frost creeps in
 * from the tooth tips to the hub as frost goes 0 to 1. */
export const clockGear = defineShape({
  name: 'clockwork-gear',
  about: 'A spoked toothed brass gear. Animate spin to turn it and frost 0..1 to coat it from the rim inward.',
  thin: '',
  params: { teeth: 12, spin: 0, frost: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_spin) * uv;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float n = max(6.0, floor(p_teeth + 0.5));
  float pitch = 6.2831853 / n;
  float s = abs(fract(ang / pitch + 0.5) - 0.5) * 2.0;
  float tooth = (1.0 - smoothstep(0.42, 0.60, s));
  float rimR = mix(0.72, 0.90, tooth);
  float rimIn = 0.52;
  float hubR = 0.20;
  float dRing = max(r - rimR, rimIn - r);
  float dHub = r - hubR;
  float sp = abs(fract(ang / 6.2831853 * 6.0 + 0.5) - 0.5);
  float spokeD = sp * (6.2831853 / 6.0) * r;
  float dSpoke = max(spokeD - 0.065, max(hubR - 0.02 - r, r - rimIn));
  float dBody = min(dRing, min(dHub, dSpoke));

  // Shaded metal: lit from the upper left, bright chamfer on the rim and teeth, dark grooves.
  vec2 dir = q / max(r, 1e-4);
  float lam = clamp(0.5 + 0.5 * dot(dir, vec2(-0.52, 0.85)), 0.0, 1.0);
  vec3 metal = mix(c0 * 0.60, c0, 0.40 + 0.60 * lam);
  metal = mix(metal, c1, smoothstep(0.80, 0.97, r / max(rimR, 0.1)) * (0.25 + 0.55 * lam));
  metal = mix(metal, c1, tooth * smoothstep(0.74, 0.90, r) * 0.35 * lam);
  metal = mix(metal, c0 * 0.45, stroke(abs(r - rimIn) - 0.02, 0.012) * 0.7);
  metal = mix(metal, c1, stroke(abs(r - hubR) - 0.015, 0.012) * lam * 0.6);
  metal = mix(metal, c1, fillw(r - 0.075, 0.08) * 0.85);
  metal = mix(metal, c0 * 0.45, stroke(r - 0.075, 0.02) * 0.6);

  // Rime creeping inward from the teeth, attached to the wheel.
  float fr = clamp(p_frost, 0.0, 1.0);
  float nA = vnoise(vec2(ang * 2.2 + p_phase * 7.0, r * 3.5 + p_phase * 2.0));
  float nB = vnoise(q * 6.5 + p_phase * 3.0);
  float frontR = 0.80 - fr * 0.90 + ((nA - 0.5) * 0.20 + (nB - 0.5) * 0.08) * fr;
  float cover = (1.0 - smoothstep(-0.02, 0.045, r - frontR));
  float facet = vnoise(vec2(ang * 7.0, r * 13.0));
  float ringLines = 1.0 - smoothstep(0.04, 0.11, abs(fract(r * 7.0 - nA * 0.8) - 0.5));
  vec3 frostCol = mix(c2, mix(c2, c1, 0.55), smoothstep(0.55, 0.85, facet));
  frostCol = mix(frostCol, c1, clamp(ringLines * 0.45, 0.0, 1.0));
  frostCol = mix(frostCol, c1, (1.0 - smoothstep(0.0, 0.055, abs(r - frontR))) * 0.70);

  float dFrost = dBody - cover * (0.014 + 0.028 * nB);
  float d = mix(dBody, dFrost, cover);
  vec3 rgb = mix(metal, frostCol, cover * 0.88);
  rgb = mix(rgb, c0 * 0.45, stroke(abs(r - rimIn) - 0.02, 0.012) * 0.5);
  return vec4(inked(rgb, d), fillw(d, 0.7));
}`,
});

/** A frost patch creeping across the floor in crystal-pointed arms, with a pale lacy sheet, radial veins and a
 * bright fissured rim. Animate spread 0..1 to creep outward. */
export const groundCreep = defineShape({
  name: 'clockwork-ground-creep',
  about: 'Ground frost creeping outward in crystal-pointed arms as a lacy sheet. Animate spread 0..1.',
  thin: '',
  params: { spread: 0, arms: 10, rough: 0.6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float sp = clamp(p_spread, 0.0, 1.0);
  float ph = p_phase;
  float seed = fract(PLAY * 7.3);
  float armT = ang / TAU * p_arms + ph + seed;
  float cell = abs(fract(armT + 0.5) - 0.5) * 2.0;
  float point = pow(1.0 - cell, 3.0);
  float n = vnoise(vec2(ang * 1.7 + seed * 9.0, r * 2.4 + ph * 4.0));
  float rough = mix(0.35, 1.0, clamp(p_rough, 0.0, 1.0));
  float cell2 = abs(fract(armT * 2.0 + 0.5) - 0.5) * 2.0;
  float point2 = pow(abs(1.0 - cell2), 4.0);
  float edgeNoise = vnoise(vec2(ang * 9.0 + seed * 4.0, r * 7.0 + ph * 3.0));
  float R = sp * (0.56 + rough * (0.14 * n + 0.09 * point + 0.05 * edgeNoise) + 0.02 * point2);
  float d = r - R;
  // Patchy filigree: holes open in the sheet away from the crystal veins.
  float holeN = vnoise(uv * 5.6 + vec2(seed * 11.0, ph * 4.0));
  float dl1 = r * abs(fract(armT + 0.5) - 0.5) / p_arms * TAU;
  float dl2 = r * abs(fract(armT * 2.0 + 0.5) - 0.5) / p_arms * TAU;
  float vein = (1.0 - smoothstep(0.010, 0.032 + 0.012 * sp, dl1)) * smoothstep(0.05, 0.26, r);
  float twig = (1.0 - smoothstep(0.008, 0.026, dl2)) * smoothstep(0.12, 0.36, r);
  float lace = 1.0 - smoothstep(0.025, 0.08, abs(fract(r * 5.5 - ph * 3.0 + n * 0.7) - 0.5));
  float crack = vnoise(vec2(uv.x * 5.2 + seed * 13.0, uv.y * 5.2 - ph * 7.0));
  float facet = vnoise(uv * 9.0 + vec2(ph * 5.0, seed * 3.0));
  float rim = 1.0 - smoothstep(0.0, 0.055, -d);
  float keep = max(vein, twig * 0.8);
  float holes = (0.33 - holeN) * 0.9 * (1.0 - clamp(keep, 0.0, 1.0));
  d = max(d, holes);
  vec3 sheet = mix(c1, c0, 0.25 + 0.75 * smoothstep(0.32, 0.82, crack));
  sheet = mix(sheet, c2, clamp(vein * 0.5 + twig * 0.2 + lace * 0.2 + rim * 0.45, 0.0, 1.0));
  sheet = mix(sheet, c2, smoothstep(0.76, 0.94, facet) * 0.25);
  d = mix(1.0, d, step(0.004, sp));
  return vec4(inked(sheet, d), fillw(d, 0.6));
}`,
});

/** A lumpy cold vapour bank that swells and then tears open into holes as age runs 0..1. Used as the
 * ordinary-shape fallback for the volume mist layer. c0 is the lit crest, c1 the body, c2 the shaded base. */
export const coldMist = defineShape({
  name: 'clockwork-cold-mist',
  about: 'A cold vapour bank that swells and tears apart over age 0..1; the fallback for the mist volume.',
  thin: '',
  params: { age: 0.3, wisp: 0.55, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  float grow = smoothstep(0.0, 0.26, a);
  vec2 q = uv * (1.18 - 0.24 * grow);
  q.x -= p_drift * 0.4 * a;
  float r = length(q);
  vec2 dir = q / max(r, 1e-4);
  float ang = atan(dir.y, dir.x);
  float seed = fract(PLAY * 9.7);
  float wisp = clamp(p_wisp, 0.0, 1.0);
  float lumps = 0.11 * sin(ang * 3.0 + seed * 6.28 + 0.6 * a) + 0.07 * sin(ang * 5.0 - seed * 4.1 - 0.9 * a);
  float n = fbm(q * 2.3 + vec2(seed * 1.3, -a * 0.9));
  float body = (0.64 + lumps + (n - 0.47) * (0.18 + 0.16 * wisp)) * grow;
  float d = r - body;
  float holes = smoothstep(0.50, 1.0, a) * (1.1 + 0.5 * wisp) - fbm(q * 3.4 + vec2(seed * 5.0, a * 1.7)) - 0.42 + 0.30 * r;
  d = max(d, holes);
  float folds = fbm(q * 3.0 + vec2(seed * 3.0, -a * 1.3) + (n - 0.47) * 1.3);
  float light = 0.55 + 0.4 * dot(dir, vec2(-0.45, 0.85)) + (folds - 0.47) * (0.75 + 0.35 * wisp) - 0.18 * a * r;
  float s = 0.08 + 0.16 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(0.32 - s, 0.62 + s, light));
  rgb = mix(rgb, c0, smoothstep(0.62 - s, 0.90 + s, light));
  d = mix(1.0, d, step(0.002, grow));
  return vec4(rgb, fill(d));
}`,
});

/** An upright faceted ice crystal shard: the flat-host fallback for the floor crystal mesh. */
export const iceCrystal = defineShape({
  name: 'clockwork-ice-crystal',
  about: 'An upright faceted ice crystal with a bright tip. Fallback for the floor crystal mesh on flat hosts.',
  thin: '',
  params: { lean: 0.08, gloss: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float x = uv.x - p_lean * t * 0.5;
  float w = 0.36 * sin(3.14159265 * pow(t, 0.74)) + 0.015;
  float edge = abs(x) - w;
  float d = max(edge, max(uv.y - 0.98, -1.0 - uv.y));
  float lit = smoothstep(-0.75, 0.45, x / max(w, 0.01));
  vec3 rgb = mix(c2, c1, lit);
  rgb = mix(rgb, c0, smoothstep(0.58, 0.94, t) * (0.55 + 0.4 * p_gloss));
  rgb = mix(rgb, c0, (1.0 - smoothstep(0.0, 0.07, abs(x))) * p_gloss * 0.5);
  return vec4(inked(rgb, d), fillw(d, 0.8));
}`,
});
