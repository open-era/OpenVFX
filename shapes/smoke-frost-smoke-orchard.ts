import { defineShape } from '../core/define.ts';

/**
 * Tapered tin orchard smudge pot with riveted belly band, perforated draft vents,
 * flared chimney throat, and creeping kindling heat glow.
 */
export const orchardSmudgePot = defineShape({
  name: 'orchard-smudge-pot',
  about:
    'Tapered orchard smudge pot body (c0), creeping kindling heat in draft vents and throat (c2), and hot chimney core flame (c1).',
  params: { kindle: 0.5, warmth: 1, scale: 1 },
  glsl: `float sdTrap(vec2 p, float r1, float r2, float he) {
  vec2 k1 = vec2(r2, he);
  vec2 k2 = vec2(r2 - r1, 2.0 * he);
  p.x = abs(p.x);
  vec2 ca = vec2(p.x - min(p.x, (p.y < 0.0) ? r1 : r2), abs(p.y) - he);
  vec2 cb = p - k1 + k2 * clamp(dot(k1 - p, k2) / max(dot(k2, k2), 1e-5), 0.0, 1.0);
  float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
  return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}

float sdBoxP(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.4);
  float kin = clamp(p_kindle, 0.0, 1.0);
  float warm = clamp(p_warmth, 0.25, 2.0);
  float flatMode = 1.0 - smoothstep(0.08, 0.28, EDGE);
  vec2 p = uv / max(sc, 0.001);

  // Lower tin fuel reservoir (wide tapered base)
  float dPot = sdTrap(p - vec2(0.0, -0.32), 0.54, 0.44, 0.30);
  // Conical upper hood + tall slender chimney stack
  float dHood = sdTrap(p - vec2(0.0, 0.07), 0.46, 0.18, 0.12);
  float dStack = sdTrap(p - vec2(0.0, 0.42), 0.17, 0.14, 0.24);
  // Flared tin lip rim at the top of the chimney & rolled belly band
  float dRim = sdBoxP(p - vec2(0.0, 0.65), vec2(0.19, 0.044));
  float dBand = sdBoxP(p - vec2(0.0, -0.04), vec2(0.47, 0.044));

  float dMetal = min(min(dPot, dHood), min(dStack, min(dRim, dBand)));

  // Perforated kindling draft vent slots along the belly & throat (creeping upward with p_kindle)
  float v1 = length(p - vec2(-0.23, -0.22)) - 0.062;
  float v2 = length(p - vec2(0.0, -0.20)) - 0.068;
  float v3 = length(p - vec2(0.23, -0.22)) - 0.062;
  float v4 = length(p - vec2(-0.08, 0.18)) - 0.052;
  float v5 = length(p - vec2(0.08, 0.18)) - 0.052;
  float dVents = min(min(v1, v2), min(v3, min(v4, v5)));

  // Kindling oil-rag flame tongue & throat glow crest peeking above the chimney lip
  float flameH = (0.15 + 0.24 * kin) * (0.65 + 0.35 * warm);
  vec2 fp = p - vec2(0.0, 0.68 + flameH * 0.45);
  float dThroat = length(vec2(fp.x * 1.3, fp.y / max(flameH / 0.18, 0.4))) - (0.16 + 0.05 * kin);

  // Creeping vertical heat height inside the pot (rises from y=-0.48 up to y=+0.78 as kin goes 0..1)
  float heatY = mix(-0.48, 0.78, kin);
  float ventLit = smoothstep(heatY + 0.22, heatY - 0.18, p.y) * smoothstep(0.02, 0.25, kin);
  float stackHeat = smoothstep(0.22, 0.68, p.y) * kin * (1.0 - smoothstep(0.0, 0.2, abs(p.x)));

  // Cylindrical tin specular highlight running down the left shoulder
  float tinSpec = exp(-pow(abs((p.x + 0.17) * 7.5), 2.0)) * step(dMetal, 0.01);

  float dAll = min(dMetal, dThroat);
  float edgeMask = (1.0 - smoothstep(0.78, 0.99, max(abs(uv.x), abs(uv.y))));

  // Soft-theme rendering (keep rich distinct tin pot vs glowing vents & throat flame)
  float sMetal = smoothstep(0.022 + px, -0.01, dMetal);
  float sBand = smoothstep(0.018 + px, -0.008, min(dBand, dRim));
  float sVents = smoothstep(0.02 + px, -0.008, dVents);
  float sThroat = smoothstep(0.028 + px, -0.01, dThroat) * smoothstep(0.05, 0.32, kin);
  float sWarmGlow = (exp(-max(dThroat, 0.0) * 6.5) * 0.68 + exp(-max(dVents, 0.0) * 10.0) * 0.48 * ventLit) * kin * (0.55 + 0.45 * warm);

  vec3 metalCol = mix(c0 * 0.86, mix(c0, c1, 0.36), tinSpec * 0.58 + sBand * 0.3);
  metalCol = mix(metalCol, c2, clamp(stackHeat * 0.55 * warm, 0.0, 0.72));
  vec3 ventCol = mix(c2, c1, clamp(ventLit * 0.68 * warm, 0.0, 0.9));
  vec3 bodyCol = mix(metalCol, ventCol, sVents * (0.38 + 0.62 * ventLit));

  vec3 softCol = bodyCol * sMetal
    + mix(c2, c1, 0.58) * sThroat * (0.88 + 0.3 * warm)
    + c2 * sWarmGlow * 0.72
    + c1 * sWarmGlow * 0.32;
  float softA = clamp(max(sMetal, max(sThroat, sWarmGlow * 0.75)), 0.0, 1.0);
  softCol = softCol / max(softA, 0.08) * min(softA, 1.0);
  softA *= smoothstep(0.0, 0.14, sc) * edgeMask;

  // Flat / toon / pixel rendering (strictly 1.0 or 0.0 alpha)
  float alive = step(0.06, sc);
  float fMetal = fill(dMetal);
  float fBand = fill(min(dBand, dRim)) * fMetal;
  float fVents = fill(dVents) * fMetal;
  float fThroat = fill(dThroat) * step(0.14, kin);
  float fAll = max(fMetal, fThroat);

  vec3 flatCol = c0;
  flatCol = mix(flatCol, mix(c0, c1, 0.42), fBand);
  flatCol = mix(flatCol, mix(c2, c1, step(0.55, ventLit) * 0.45), fVents);
  flatCol = mix(flatCol, mix(c2, c1, 0.7), fThroat);
  flatCol = inked(flatCol, dAll * max(1.0, 0.42 / max(sc, 0.1)));
  float flatA = fAll * alive;

  vec3 col = mix(softCol, flatCol, flatMode);
  float a = mix(softA, flatA, flatMode);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Refined rime-frosted orchard turf ring warming gently beneath the smudge pot.
 */
export const orchardFrostRing = defineShape({
  name: 'orchard-frost-ring',
  about:
    'Rime-frosted orchard ground ring (c0), subtle warm kindling reflection pool (c2), and frost crystal rim catchlight (c1).',
  params: { reveal: 1, warmth: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float rev = clamp(p_reveal, 0.0, 1.0);
  float warm = clamp(p_warmth, 0.0, 1.5);
  float flatMode = 1.0 - smoothstep(0.08, 0.28, EDGE);
  float shrink = smoothstep(0.0, 0.9, rev);
  float s = mix(0.52, 1.0, shrink);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Subtle frost-crystal grass tufts around the rime perimeter
  float tufts = 0.032 * sin(ang * 12.0) + 0.018 * cos(ang * 20.0);
  float ringRad = (0.74 + tufts) * s;
  float ringHalf = 0.038 * shrink;
  float dRing = abs(r - ringRad) - max(ringHalf, 0.0005);

  // Subtle warm kindling glow pool thawing the frost directly under the smudge pot base
  float poolRad = (0.26 + 0.14 * clamp(warm, 0.0, 1.2)) * shrink;
  float dPool = r - poolRad;

  // Delicate frost-crystal inner rim catchlight where warmth meets rime
  float rimRad = (0.48 + 0.08 * clamp(warm, 0.0, 1.2)) * s;
  float rimHalf = 0.022 * shrink;
  float dRim = abs(r - rimRad) - max(rimHalf, 0.0005);

  float dUnion = min(dRing, dPool);
  float edgeMask = (1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y))));

  // Soft-theme rendering (restrained so pot & leaning smoke plume stay hero)
  float sRing = smoothstep(0.028 + px, -0.01, dRing) * 0.85;
  float sRingGlow = exp(-max(dRing, 0.0) * 14.0) * 0.34 * shrink;
  float sPool = (1.0 - smoothstep(-0.08, 0.10, dPool)) * (0.36 + 0.34 * clamp(warm, 0.0, 1.2)) * shrink;
  float sRim = smoothstep(0.026 + px, -0.006, dRim) * (0.38 + 0.32 * clamp(warm, 0.0, 1.0));

  vec3 softCol = c0 * (sRing + sRingGlow * 0.8)
    + c2 * (sPool * 0.95)
    + c1 * (sRim * 0.88 + sPool * 0.22);
  float softA = clamp(max(max(sRing + sRingGlow * 0.45, sPool * 0.68), sRim * 0.68), 0.0, 1.0);
  softCol = softCol / max(softA, 0.08) * min(softA, 1.0);
  softA *= rev * edgeMask;

  // Flat / toon / pixel rendering (strictly 1.0 or 0.0 alpha, pixel-safe stroke)
  float ringAlive = step(0.45 * px, ringHalf);
  float poolAlive = step(0.55 * px, poolRad);
  float alive = step(0.05, rev) * max(ringAlive, poolAlive);
  float fRing = stroke(r - ringRad, max(ringHalf, 0.75 * PIXEL)) * ringAlive;
  float fPool = fill(dPool) * poolAlive;
  float fRim = stroke(r - rimRad, max(rimHalf, 0.75 * PIXEL)) * step(0.45 * px, rimHalf) * step(0.25, warm);
  float fAll = max(max(fRing, fPool), fRim);

  vec3 flatCol = c0;
  flatCol = mix(flatCol, c2, fPool);
  flatCol = mix(flatCol, c1, fRim * 0.85);
  float inkD = dUnion * max(1.0, 0.11 / max(ringHalf, 0.01));
  flatCol = inked(flatCol, inkD);
  float flatA = fAll * alive;

  vec3 col = mix(softCol, flatCol, flatMode);
  float a = mix(softA, flatA, flatMode);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
