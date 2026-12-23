import { defineShape } from '../core/index.ts';

// The sandy bed and the passing sheen share one quad so the light stays registered on the ripples.
export const kiteSand = defineShape({
  name: 'kite-sand',
  about: 'A rippled sandy patch with coarse grit, grainy flecks and a travelling sheen over its crests.',
  params: { pass: 0, front: 0, band: 0.34, ripples: 6, grain: 40, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 seed = vec2(PLAY * 9.7, PLAY * 5.3) + p_seed;
  float wob = (vnoise(uv * 2.1 + seed) - 0.5) * 0.16 + (vnoise(uv * 4.7 - seed) - 0.5) * 0.06;
  float reach = length(uv) + wob;
  float pad = reach - 0.84;
  float run = uv.y * 2.6 + 0.55 * sin(uv.x * 2.1 + seed.x) + 0.4 * uv.x * uv.x;
  float phase = run * p_ripples * 0.86 + p_seed * 3.1 + (vnoise(uv * 4.2 + seed) - 0.5) * 1.4;
  float wave = 0.5 + 0.5 * sin(phase);
  float crest = smoothstep(0.78, 0.99, wave);
  float trough = (1.0 - smoothstep(0.06, 0.5, wave));
  float mottle = vnoise(uv * 5.5 + seed * 0.7);
  float dune = vnoise(uv * 1.9 + seed * 0.4);
  vec2 cell = floor((uv * 0.5 + 0.5) * p_grain);
  float grit = hash21(cell + seed);
  float fleck = step(0.955, hash21(cell * 1.37 + seed + 4.2));
  if (p_pass < 0.5) {
    vec3 bed = mix(c0, c1, 0.1 + 0.34 * trough + 0.2 * mottle);
    bed *= 0.84 + 0.14 * dune + 0.08 * grit;
    bed = mix(bed, c2, 0.62 * crest * (0.35 + 0.65 * mottle) + 0.5 * fleck);
    return vec4(inked(bed, pad), fillw(pad, 0.055));
  }
  float dx = (uv.x - p_front) / max(p_band, 0.04);
  float band = exp(-dx * dx);
  float rim = 1.0 - smoothstep(0.74, 0.92, reach);
  if (EDGE > 0.2) {
    float lift = band * (0.14 + 0.6 * crest + 0.12 * mottle) * rim;
    vec3 lit = mix(c0, c1, crest);
    lit = mix(lit, c2, smoothstep(0.45, 0.95, band) * (0.3 + 0.45 * crest));
    return vec4(lit, lift);
  }
  float bandMask = step(abs(uv.x - p_front), max(p_band * 0.85, PIXEL * 1.5));
  float bars = step(0.68, wave) * bandMask * step(reach, 0.8);
  vec3 crisp = mix(c1, c2, step(0.82, wave));
  return vec4(crisp, bars);
}`,
});

// A kite caught as a fleck of sunlight: lit facets, cross spars, star rays and a short ribbon tail.
export const kiteGlint = defineShape({
  name: 'kite-glint',
  about: 'A diamond kite glinting like a sun reflection: lit facets, cross spars, star rays and a ribbon tail.',
  params: { tail: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float top = 0.6;
  float waist = 0.1;
  float halfW = 0.52;
  float foot = 0.64;
  float l1 = length(vec2(top - waist, halfW));
  float l2 = length(vec2(foot + waist, halfW));
  float ax = abs(uv.x);
  float d1 = ((top - waist) * ax + halfW * uv.y - top * halfW) / l1;
  float d2 = ((foot + waist) * ax - halfW * uv.y - halfW * (foot + waist)) / l2;
  float body = max(d1, d2);
  float right = smoothstep(-0.06, 0.06, uv.x);
  float upper = smoothstep(waist - 0.08, waist + 0.08, uv.y);
  float tone = mix(mix(0.74, 0.34, right), mix(0.46, 0.12, right), upper);
  vec3 facet = mix(c2, c1, tone);
  float hot = (1.0 - smoothstep(0.05, 0.5, length(uv - vec2(0.0, waist))));
  facet = mix(facet, c0, 0.2 * hot + 0.08 * upper * tone);
  float sparW = max(0.045, PIXEL * 0.7);
  float spar = min(abs(uv.x), abs(uv.y - waist)) - sparW;
  float inSpar = max(spar, body);
  float ty = clamp((-uv.y - foot) / 0.345, 0.0, 1.0);
  float tailX = p_tail * (0.15 * sin(ty * 8.0 + PLAY * 6.5) * ty + 0.05 * ty);
  float tailW = max(0.04, PIXEL * 0.72) * (0.78 + 0.34 * sin(ty * 18.0));
  float tailD = max(abs(uv.x - tailX) - tailW, max(-foot - uv.y - 0.345, uv.y + foot - 0.01));
  vec2 s = uv - vec2(0.0, waist);
  float rayW = max(0.03, PIXEL * 0.58);
  float hy = max(0.5 * rayW, rayW * (1.0 - 0.85 * min(1.0, abs(s.x) / 0.74)));
  float vy = max(0.5 * rayW, rayW * (1.0 - 0.9 * min(1.0, abs(s.y) / 0.68)));
  float starH = max(abs(s.y) - hy, abs(s.x) - 0.78);
  float starV = max(abs(s.x) - vy, abs(s.y) - 0.72);
  float starD = min(starH, starV);
  float bodyCov = fillw(body, 0.05);
  float tailCov = fillw(tailD, 0.045);
  float starCov = fillw(starD, 0.05);
  vec3 col = inked(facet, body);
  col = mix(col, c0, bodyCov * fillw(inSpar, 0.032) * 0.82);
  col = mix(col, c1, tailCov * 0.8);
  col = mix(col, c0, starCov * 0.88);
  if (EDGE > 0.2) {
    float glowBody = halo(max(body, 0.0), 0.2) * 0.22;
    float glowStar = halo(max(starD, 0.0), 0.11) * 0.26;
    float cov = clamp(max(max(bodyCov, tailCov), starCov) + clamp(glowBody + glowStar, 0.0, 1.0) * (1.0 - bodyCov), 0.0, 1.0);
    return vec4(col, cov);
  }
  return vec4(col, max(max(bodyCov, tailCov), starCov));
}`,
});
