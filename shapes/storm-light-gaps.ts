// Shapes for storm light gaps: billowing storm-cloud banks, the bright ragged gaps burned open in
// them, and the pools of sunlight they cast on the ground.
import { defineShape } from '../core/define.ts';

/**
 * A dark, lumpy storm-cloud bank filling most of its quad, with a lit underside and rim on the side
 * facing an open gap. Fading in flat themes is a crisp threshold, so no ghost or checker is left.
 */
export const stormBank = defineShape({
  name: 'storm-bank',
  about: 'A ragged storm-cloud bank with a lit underside that brightens when a light gap opens beside it.',
  params: { open: 0, side: 0, lump: 1, phase: 0, drift: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float isFlat = step(EDGE, 0.201);
  float t = 6.2831853 * U;
  float ph = 6.2831853 * p_phase;
  vec2 q = uv + vec2(0.10 * p_drift * sin(t + ph), 0.028 * p_drift * cos(t + ph));
  float n1 = fbm(q * vec2(2.1, 2.4) + vec2(ph, 1.3 + 0.55 * sin(t)));
  float n2 = fbm(q * vec2(4.3, 3.8) + vec2(3.7, ph * 1.7 - 0.45 * sin(t)));
  // Lumpy ellipsoid body with a ragged fbm rim.
  float mass = 0.74 - length(vec2(q.x * 0.86, q.y * 1.12));
  mass += (n1 - 0.5) * 1.22 * p_lump + (n2 - 0.5) * 0.46 * p_lump;
  // Never let the cloud reach the quad border and get cut by it.
  mass -= smoothstep(0.68, 0.99, max(abs(uv.x), abs(uv.y))) * 1.8;
  float openAmt = clamp(p_open, 0.0, 1.0);
  // Which side faces the gap: +1 right, -1 left, 0 both outer flanks.
  float sideOn = step(0.5, abs(p_side));
  float toward = mix(abs(uv.x), uv.x * sign(p_side), sideOn);
  float under = (1.0 - smoothstep(-0.45, 0.55, q.y));
  float rim = (1.0 - smoothstep(0.03, 0.36, mass)) * (0.32 + 0.60 * under);
  float sideGlow = smoothstep(0.10, 0.94, toward) * (1.0 - smoothstep(0.02, 0.32, mass));
  float lit = clamp(rim * 0.60 + under * 0.24 * (0.55 + 0.45 * n2) + openAmt * sideGlow * 1.05, 0.0, 1.0);
  float lift = clamp(mass * 2.3, 0.0, 1.0);
  float bodyMix = clamp(0.16 + 0.58 * under + 0.34 * rim, 0.0, 0.9);
  vec3 col = mix(c0, c1, bodyMix);
  col = mix(col, c2, lit * 0.90);
  float dSoft = -mass * 0.42;
  float dFlat = -mass * 0.75;
  if (isFlat > 0.5) {
    float band = floor(lit * 3.0 + 0.5) / 3.0;
    col = mix(c0, c1, step(0.34, under + 0.5 * rim + 0.25 * lift));
    col = mix(col, c2, step(0.42, band));
  }
  float d = mix(dSoft, dFlat, isFlat);
  return vec4(inked(clamp(col, 0.0, 1.0), d), fill(d));
}`,
});

/**
 * The bright ragged gap burned open in the storm deck: a hot sun core in a writhing opening, with
 * radial shafts bursting out. Shrinks to a small ember as its `open` curve falls to zero.
 */
export const skyGap = defineShape({
  name: 'sky-gap',
  about: 'A ragged bright opening in a storm deck with a hot sun core and radial shafts of light.',
  params: { open: 0, rays: 6, phase: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float isFlat = step(EDGE, 0.201);
  float calm = step(0.5, p_calm);
  float t = 6.2831853 * U;
  float ph = 6.2831853 * p_phase;
  float openAmt = clamp(p_open, 0.0, 1.0) * mix(1.0, 0.88, calm);
  // Closed gaps collapse to a small ember at the centre.
  vec2 u2 = uv / (0.38 + 0.62 * openAmt);
  float r = length(u2);
  float ang = atan(u2.y, u2.x);
  float wob = 0.5 + 0.5 * sin(ang * 5.0 + ph + 0.65 * sin(t + ph));
  float wob2 = 0.5 + 0.5 * sin(ang * 9.0 - ph * 1.7 - 0.45 * sin(t + ph * 0.5));
  float rimR = (0.17 + 0.60 * openAmt) * (0.80 + 0.20 * wob) + 0.06 * wob2;
  float sunR = 0.07 + 0.34 * openAmt;
  // Radial shafts at distinct lengths around the opening.
  float rayN = max(floor(p_rays + 0.5), 1.0);
  float rayAng = ang * rayN + ph * 2.3 + 0.40 * sin(t + ph + ang * 2.0);
  float phi = abs(atan(sin(rayAng), cos(rayAng))) / rayN;
  float arc = r * phi;
  float halfW = 0.028 + 0.060 * r;
  float rayLen = (0.10 + 0.86 * openAmt) * (0.58 + 0.42 * (0.5 + 0.5 * sin(ang * 3.0 + ph * 1.6 - 0.6 * t)));
  float dRay = max(arc - halfW, r - rayLen);
  float d = min((r - rimR) * 0.55, dRay);
  float cov = fill(d);
  float glow = halo(max(r, rimR * 0.35), 0.95) * mix(0.22 + 0.52 * openAmt, 0.36, calm) * (1.0 - isFlat);
  float heat = clamp(1.0 - r / max(sunR, 0.045), 0.0, 1.0);
  float outer = smoothstep(rimR * 0.72, rimR * 1.25, r);
  vec3 col = mix(c1, c0, heat);
  col = mix(col, c2, clamp(outer * 0.85 + 0.15, 0.0, 1.0) * (1.0 - heat * 0.65));
  if (isFlat > 0.5) {
    col = mix(c1, c0, step(0.42, heat));
    col = mix(col, c2, step(rimR * 0.95, r));
  }
  float a = max(cov, glow);
  if (isFlat > 0.5) a = cov * smoothstep(0.0, 0.12, openAmt);
  return vec4(inked(clamp(col, 0.0, 1.0), d), clamp(a, 0.0, 1.0));
}`,
});

/**
 * Sunlight pooled on the ground beneath a gap: an elongated soft patch with a bright foot under
 * each shaft. The pool shrinks smoothly as its gap closes.
 */
export const stormPool = defineShape({
  name: 'storm-pool',
  about: 'A pool of sunlight on the floor with bright feet under each shaft that made it.',
  params: { open: 0, beams: 2, spread: 0.55, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float isFlat = step(EDGE, 0.201);
  float openAmt = clamp(p_open, 0.0, 1.0);
  // Shrink the whole pool as its gap closes.
  float scale = mix(1.0, 0.36 + 0.64 * openAmt, mix(1.0, 0.82, step(0.5, p_calm)));
  vec2 uv2 = uv / max(scale, 0.05);
  vec2 uvn = uv2 / vec2(0.90, 0.84);
  float el = length(uvn);
  float base = 1.0 - smoothstep(0.28, 1.02, el);
  // Feet under each shaft, in the quad's own width so nothing reaches the border as it shrinks.
  float spanX = p_spread * 1.8 / max(SIZE.x, 0.05);
  float feet = 0.0;
  float feetCore = 0.0;
  float dFeet = 9.0;
  float nBeams = clamp(floor(p_beams + 0.5), 1.0, 4.0);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi, nBeams - 0.5);
    float tt = (fi + 0.5) / max(nBeams, 1.0) - 0.5;
    float cx = clamp(tt * spanX, -0.50, 0.50);
    float fd = length(vec2((uv2.x - cx) / 0.38, uv2.y / 0.50));
    feet += on * (1.0 - smoothstep(0.15, 1.0, fd));
    feetCore += on * (1.0 - smoothstep(0.05, 0.55, fd));
    dFeet = min(dFeet, mix(9.0, (fd - 0.78) * 0.6, on));
  }
  float lit = clamp(base * 0.55 + feet * 0.60 + feetCore * 0.35, 0.0, 1.0);
  vec3 col = mix(c2, c1, clamp(lit * 1.6, 0.0, 1.0));
  col = mix(col, c0, clamp(feetCore * 0.85 + base * base * 0.25, 0.0, 1.0));
  // Crisp union of the outer pool and the shaft feet for flat themes.
  float d = min((el - 0.98) * 0.9, dFeet);
  float cov = fill(d);
  float a = isFlat > 0.5 ? cov * smoothstep(0.0, 0.12, openAmt) : clamp(lit * (0.32 + 0.68 * openAmt), 0.0, 1.0);
  if (isFlat > 0.5) {
    col = mix(c1, c0, step(0.55, feetCore + 0.35 * base));
    col = mix(c2, col, step(0.28, base + 0.45 * feet));
  }
  return vec4(clamp(col, 0.0, 1.0), clamp(a, 0.0, 1.0));
}`,
});
