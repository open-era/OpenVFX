import { defineShape } from '../core/define.ts';

// The candy strand, its growing crystal facets and its star glints share one normalised design box and one
// shallow circular arc across the frame (y up). Coordinates are `uv * design` in the quad's own space, so the
// layer's size scales the whole strand about the effect origin without changing the proportions.
const ARC = `
const float DW = 2.0;
const float DH = 1.25;
const float AY = -2.15;
const float AR = 2.5;
const float AH = 0.62;
const float HL = 1.55;
vec4 strandLocal(vec2 uv) {
  vec2 p = uv * vec2(DW, DH);
  vec2 rv = vec2(p.x, p.y - AY);
  float rn = max(length(rv), 0.0001);
  float phi = atan(rv.x, rv.y);
  float s = phi / (2.0 * AH) + 0.5;
  float dr = rn - AR;
  float along = (s - 0.5) * 3.1;
  return vec4(s, dr, along, rn);
}
float strandJag(float along) {
  return 0.020 * sin(along * 24.0 + PLAY * 6.2831853) + 0.011 * sin(along * 53.0 + PLAY * 12.7);
}
float strandTaper(float s) {
  float w = clamp(sin(3.14159265 * clamp(s, 0.0, 1.0)), 0.0, 1.0);
  return 0.55 + 0.45 * pow(w, 0.45);
}
`;

/** The glossy twisted candy rope, cut away behind a jagged crystallisation front. */
export const candyStrand = defineShape({
  name: 'candy-strand',
  about: 'A glossy twisted candy rope arched across the frame, with a jagged front where crystal takes over.',
  params: { thick: 0.16, twist: 11, front: 0, reveal: 1.12, shine: 0.4, gloss: 1 },
  glsl: `${ARC}vec4 shape(vec2 uv) {
  vec4 sl = strandLocal(uv);
  float s = sl.x;
  float dr = sl.y;
  float along = sl.z;
  float thick = max(p_thick * strandTaper(s), 0.02);
  float sd = length(vec2(max(abs(along) - HL, 0.0), dr)) - thick;
  float frontEdge = p_front + strandJag(along);
  float candyIn = smoothstep(frontEdge - 0.008, frontEdge + 0.008, s);
  float headIn = 1.0 - smoothstep(p_reveal - 0.008, p_reveal + 0.008, s);
  float live = candyIn * headIn;
  float across = clamp(dr / thick, -1.0, 1.0);
  // Cylindrical body: darker flank shading from the same role, so the rope stays one hue in every theme.
  vec3 col = mix(c0 * 0.60, c0, smoothstep(-0.95, 0.75, across));
  // Twisted pale stripes wrapped around the rope.
  float ph = s * p_twist + across * 0.62;
  float band = abs(fract(ph) - 0.5) * 2.0;
  col = mix(col, c1, 0.88 * smoothstep(0.46, 0.60, band));
  // Darker edges and a glossy ridge on the lit outer flank.
  col = mix(col, c0 * 0.48, 0.55 * smoothstep(0.5, 1.0, abs(across)));
  float ridgeX = (across - 0.36) * 3.4;
  col = mix(col, c1, clamp(exp(-ridgeX * ridgeX) * 0.7 * p_gloss, 0.0, 1.0));
  // A travelling shine from the pull, then fine sugar grain speckle.
  float shineX = (s - p_shine) * 9.0;
  col = mix(col, c1, clamp(exp(-shineX * shineX) * p_gloss * 0.6, 0.0, 1.0));
  vec2 gp = vec2(floor(s * 110.0), floor(across * 7.0 + 4.0));
  col *= 1.0 - 0.10 * step(0.74, hash21(gp + vec2(PLAY * 31.0)));
  float a = fillw(sd, 0.22) * live;
  return vec4(inked(col, sd), a);
}`,
});

/** The crystalline half: staggered jagged prism shards and flat triangular gem facets growing along the strand. */
export const crystalFacets = defineShape({
  name: 'crystal-facets',
  about: 'Staggered prismatic crystal shards with flat bevelled tops and hard triangular gem facets.',
  params: { thick: 0.16, spike: 0.3, facet: 0.42, front: 0, reveal: 1.12, sheen: -2, heat: 1 },
  glsl: `${ARC}vec4 shape(vec2 uv) {
  vec4 sl = strandLocal(uv);
  float s = sl.x;
  float dr = sl.y;
  float along = sl.z;
  float thickBase = max(p_thick * strandTaper(s), 0.02);
  float jag = strandJag(along);
  float frontEdge = p_front + jag;
  float crystalIn = 1.0 - smoothstep(frontEdge - 0.008, frontEdge + 0.008, s);
  float headIn = 1.0 - smoothstep(p_reveal - 0.008, p_reveal + 0.008, s);
  float live = crystalIn * headIn;
  // Two staggered combs of prism shards along the strand: narrow flat tips with sloping shoulders.
  float cellLen = max(p_facet, 0.10);
  float cfA = along / cellLen;
  float cidA = floor(cfA);
  float cqA = fract(cfA) - 0.5;
  float hA = hash21(vec2(cidA + 41.0, PLAY * 17.0));
  float tA = clamp((0.46 - abs(cqA)) / 0.34, 0.0, 1.0);
  float hA2 = p_spike * (0.35 + 0.65 * hA) * tA;
  float cfB = cfA + 0.5;
  float cidB = floor(cfB);
  float cqB = fract(cfB) - 0.5;
  float hB = hash21(vec2(cidB + 97.0, PLAY * 11.0));
  float tB = clamp((0.46 - abs(cqB)) / 0.34, 0.0, 1.0);
  float hB2 = p_spike * (0.30 + 0.70 * hB) * tB * 0.78;
  float endMask = smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(0.92, 1.0, s));
  float grow = smoothstep(0.0, 0.08, p_front - s);
  float height = max(hA2, hB2) * endMask * grow;
  float useB = step(hA2, hB2);
  float cqS = mix(cqA, cqB, useB);
  float halfW = thickBase + (dr >= 0.0 ? height : height * 0.5);
  float sd = length(vec2(max(abs(along) - HL, 0.0), dr)) - halfW;
  // A diamond lattice of flat triangular gem facets inside the crystal.
  vec2 g = vec2(along, dr) / cellLen;
  g.y *= 0.85;
  vec2 rr = vec2(g.x + g.y, g.x - g.y);
  vec2 fid = floor(rr);
  vec2 ff = fract(rr) - 0.5;
  float h1 = hash21(fid + vec2(PLAY * 53.0));
  float h2 = hash21(fid.yx + vec2(9.7 + PLAY * 23.0));
  float tri = step(0.0, ff.x - ff.y);
  float pick = h1 * 0.55 + h2 * 0.35 + tri * 0.25 + 0.02;
  float tone = clamp(floor(pick * 4.0) / 3.0, 0.0, 1.0);
  vec3 col = mix(c1, c0, tone);
  col = mix(col, c2, step(0.86, pick) * 0.92);
  float cellScale = 0.7071 * cellLen;
  float edgeD = min(0.5 - abs(ff.x), 0.5 - abs(ff.y)) * cellScale;
  float splitD = abs(ff.x - ff.y) * 0.7071 * cellScale;
  float ridge = fillw(edgeD - 0.018, 0.10);
  float crease = fillw(splitD - 0.011, 0.08);
  col = mix(col, c1, 0.42 * crease);
  col = mix(col, c2, 0.68 * ridge);
  // Prism faces: the flat tooth top stays bright, the sloped shoulders fall into deep shade.
  float hasTooth = step(0.02, height);
  float flatTop = step(abs(cqS), 0.13) * hasTooth;
  float bevel = (1.0 - flatTop) * hasTooth;
  float under = step(dr, 0.0);
  col = mix(col, c2, 0.26 * flatTop);
  col = mix(col, c1, (0.46 - 0.2 * under) * bevel);
  float shoulder = fillw((abs(abs(cqS) - 0.13)) * cellLen - 0.013, 0.09) * hasTooth;
  col = mix(col, c2, 0.5 * shoulder);
  col = mix(col, c1, 0.24 * under);
  // Fresh crystal glows hot just behind the front; a sheen sweeps along the facets.
  float fresh = exp(-max(p_front - s, 0.0) * 13.0) * p_heat;
  col = mix(col, c2, 0.30 * fresh);
  float sheenX = (along - p_sheen) * 3.6;
  float sheen = exp(-sheenX * sheenX) * (0.35 + 0.65 * step(0.42, h1));
  col = mix(col, c2, clamp(sheen * 0.5, 0.0, 1.0));
  float a = fillw(sd, 0.28) * live;
  return vec4(inked(col, sd), a);
}`,
});

/** Star glints aligned with the arc that flash in sequence as the front passes, then twinkle. */
export const candySparkles = defineShape({
  name: 'candy-sparkles',
  about: 'Four-point star glints along the strand that flash as the crystal front passes them.',
  params: { count: 9, thick: 0.16, spike: 0.3, radius: 0.18, front: 0, reveal: 1.12 },
  glsl: `${ARC}vec4 shape(vec2 uv) {
  vec4 sl = strandLocal(uv);
  float s = sl.x;
  float dr = sl.y;
  float along = sl.z;
  float n = max(p_count, 1.0);
  float cs = s * n;
  float cid0 = floor(cs);
  float side = fract(cs) < 0.5 ? -1.0 : 1.0;
  float cellLen = 3.1 / n;
  float rcap = min(p_radius, 0.48 * cellLen);
  vec3 bestCol = c0;
  float bestA = 0.0;
  for (int i = 0; i < 2; i++) {
    float cid = cid0 + (i == 0 ? 0.0 : side);
    float h1 = hash21(vec2(cid + 7.0, PLAY * 19.0));
    float h2 = hash21(vec2(cid + 23.0, PLAY * 29.0));
    float h3 = hash21(vec2(cid + 51.0, PLAY * 43.0));
    float sk = (cid + 0.5 + (h1 - 0.5) * 0.30) / n;
    float ak = (sk - 0.5) * 3.1;
    float rk = p_thick * 0.9 + p_spike * (0.55 + 0.5 * h2);
    vec2 q = vec2(along - ak, dr - rk);
    float rr = length(q);
    float ang = atan(q.y, q.x);
    float turn = ang / 6.2831853 + h3;
    float ss = abs(fract(turn * 4.0 + 0.5) - 0.5) * 2.0;
    float edge = mix(0.14, 1.0, pow(1.0 - ss, 1.7));
    float passed = p_front - sk;
    float flash = smoothstep(-0.05, 0.01, passed) * exp(-max(passed, 0.0) * 2.6);
    float lateX = (U - (0.60 + 0.22 * h3)) * 9.5;
    float latePeak = exp(-lateX * lateX) * step(0.45, h2) * 0.85 * step(0.0, passed);
    float twinkle = max(flash, latePeak);
    float rstar = rcap * (0.5 + 0.5 * min(twinkle, 1.0)) * (0.75 + 0.5 * h1);
    float d = rr - edge * rstar;
    float cov = fillw(d, 0.4);
    float relR = clamp(rr / max(rstar, 0.001), 0.0, 1.0);
    vec3 starCol = mix(c0, c1, smoothstep(0.30, 0.95, relR) * 0.85);
    float inCell = step(-0.5, cid) * step(cid, n - 0.5);
    float haloA = EDGE * 0.8 * halo(max(rr - edge * rstar * 0.55, 0.0), rstar * 1.8) * min(twinkle, 1.0);
    float a = max(cov * min(twinkle * 2.2, 1.0), haloA) * inCell * step(0.001, twinkle);
    if (a > bestA) { bestA = a; bestCol = starCol; }
  }
  return vec4(bestCol, bestA);
}`,
});
