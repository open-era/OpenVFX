// Shapes for a layered rune seal on the floor: sequential rune bands, an inner polygon sigil and a contact pool.
import { defineShape } from '../core/define.ts';

/**
 * A polar band of procedurally drawn runes between two rims. A chase head at `seq` sweeps around the ring and
 * ignites each rune as it passes, leaving a glowing tail that decays over `tail` of the ring.
 */
export const runeBand = defineShape({
  name: 'layered-rune-band',
  about: 'A circular band of varied runes between two rim lines, lit one rune at a time by a chase head sweeping around the ring.',
  params: {
    radius: 0.86,
    inner: 0.52,
    width: 0.02,
    runes: 10,
    glyph: 1,
    band: 0,
    turn: 0,
    seq: 0,
    tail: 0.28,
    base: 0.72,
    peak: 1.12,
    hot: 0.85,
    head: 1,
    env: 0,
    bloom: 1,
  },
  glsl: `float bandSeg(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * h);
}
float runeOn(float d, float cand, float on) { return min(d, mix(8.0, cand, on)); }
// A rune built from a stave and a chosen few arms, bars, loops and slashes in a [-1, 1] box.
float runeShape(vec2 p, float h) {
  float d = bandSeg(p, vec2(0.0, -0.80), vec2(0.0, 0.80));
  d = runeOn(d, bandSeg(p, vec2(0.0, 0.12), vec2(0.62, 0.80)), step(0.48, fract(h * 13.7)));
  d = runeOn(d, bandSeg(p, vec2(0.0, 0.12), vec2(-0.62, 0.80)), step(0.56, fract(h * 29.3 + 0.37)));
  d = runeOn(d, bandSeg(p, vec2(0.0, -0.10), vec2(0.58, -0.78)), step(0.50, fract(h * 47.1 + 0.11)));
  d = runeOn(d, bandSeg(p, vec2(0.0, -0.10), vec2(-0.58, -0.78)), step(0.62, fract(h * 71.9 + 0.63)));
  d = runeOn(d, bandSeg(p, vec2(-0.50, 0.02), vec2(0.50, 0.02)), step(0.56, fract(h * 97.3 + 0.29)));
  d = runeOn(d, bandSeg(p, vec2(-0.58, 0.66), vec2(0.58, -0.66)), step(0.80, fract(h * 131.7 + 0.71)));
  d = runeOn(d, abs(length(p - vec2(0.0, 0.38)) - 0.28), step(0.72, fract(h * 157.1 + 0.43)));
  d = runeOn(d, bandSeg(p, vec2(-0.42, -0.36), vec2(0.42, -0.36)), step(0.76, fract(h * 193.3 + 0.87)));
  return d;
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float t = fract(atan(uv.y, uv.x) / 6.2831853 + 0.5);
  float ro = p_radius;
  float ri = p_inner;
  float mid = (ro + ri) * 0.5;
  float halfH = max((ro - ri) * 0.5, 1e-4);
  float n = max(3.0, floor(p_runes + 0.5));
  float tr = fract(t - p_turn);
  float sf = tr * n;
  float slot = floor(sf);
  float fr = fract(sf) - 0.5;
  float arc = 6.2831853 * mid / n;
  float boxW = max(arc * 0.32 * p_glyph, 1e-4);
  float boxH = max(halfH * 0.78 * p_glyph, 1e-4);
  vec2 gp = vec2(fr * arc / boxW, (r - mid) / boxH);
  float sc = min(boxW, boxH);
  float gh = hash21(vec2(slot + 5.0, floor(PLAY * 89.0) + p_band * 23.0));
  float gd = runeShape(gp, gh) * sc;
  // Per-rune sequence: the head at seq has just passed the rune when seq - order is small and positive.
  float order = fract((slot + 0.5) / n + p_turn);
  float x = p_seq - order;
  float lit = smoothstep(0.0, 0.05, x) * exp(-max(x, 0.0) * 2.2 / max(p_tail, 0.04));
  float flare = lit * p_env;
  float bright = clamp(p_base * (0.62 + 0.38 * p_env) + flare * p_peak, 0.0, 1.8);
  float hotMix = clamp(flare * p_peak * p_hot, 0.0, 0.85);
  // Rims and the bright arc riding the head.
  float dRim = min(abs(r - ro), abs(r - ri));
  float da = fract(t - p_seq + 0.5) - 0.5;
  float headArc = exp(-pow(abs(da) * 6.2831853 * mid / max(arc * 0.42, 1e-4), 2.0));
  float rimBright = clamp(p_base * (0.62 + 0.38 * p_env) + p_env * p_head * headArc * 0.95, 0.0, 1.8);
  float rimHot = clamp(p_env * p_head * headArc * p_hot, 0.0, 0.85);
  float w = max(p_width, 1e-4);
  float bandIn = fillw(abs(r - mid) - (halfH - w * 1.5), 0.25);
  vec3 runeCol = mix(mix(c0, c1, smoothstep(0.66, 1.18, bright)), c2, hotMix);
  vec3 rimCol = mix(mix(c0, c1, smoothstep(0.66, 1.18, rimBright)), c2, rimHot);
  if (EDGE < 0.2) {
    float wR = w * clamp(0.62 + 0.75 * bright, 0.45, 1.5);
    float wM = w * clamp(0.62 + 0.75 * rimBright, 0.45, 1.5);
    float cR = stroke(gd, wR) * bandIn;
    float cM = stroke(dRim, wM);
    float cov = max(cR, cM);
    vec3 col = mix(rimCol, runeCol, clamp(cR / max(cR + cM, 1e-4), 0.0, 1.0));
    return vec4(col, cov);
  }
  float cR = stroke(gd, w) * bandIn * clamp(bright, 0.0, 1.0);
  float cM = stroke(dRim, w) * clamp(rimBright, 0.0, 1.0);
  float dLine = min(max(gd - w, 0.0) + (1.0 - bandIn) * 0.2, max(dRim - w, 0.0));
  float bloom = halo(dLine, 0.085) * EDGE * 0.75 * p_bloom * clamp(bright + rimBright * 0.5, 0.0, 1.4);
  float a = max(max(cR, cM), bloom);
  vec3 col = mix(rimCol, runeCol, clamp(cR / max(cR + cM, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * The inner medallion: double rim, tick marks, two interlocked polygons that draw in with `seq`, an inner ring
 * and a centre gem that ignites when the sequence completes.
 */
export const runeCore = defineShape({
  name: 'layered-rune-core',
  about: 'An inner arcane medallion of rims, ticks, two interlocked n-gon stars and a centre gem that lights when a sequence completes.',
  params: {
    radius: 0.28,
    width: 0.02,
    sides: 6,
    turn: 0,
    seq: 0,
    env: 0,
    base: 0.72,
    peak: 1.12,
    hot: 0.85,
    gem: 1,
    bloom: 1,
  },
  glsl: `float corePoly(vec2 p, float R, float n, float rot) {
  float a = atan(p.y, p.x) + rot;
  float s = 6.2831853 / n;
  float fold = mod(a, s) - 0.5 * s;
  float r = length(p);
  vec2 q = vec2(r * cos(fold), r * sin(fold));
  float inr = R * cos(3.14159265 / n);
  float hs = R * sin(3.14159265 / n);
  float dx = q.x - inr;
  float dy = abs(q.y) - hs;
  return length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float turnA = p_turn * 6.2831853;
  float t = fract(atan(uv.y, uv.x) / 6.2831853 + 0.5);
  float n = max(3.0, floor(p_sides + 0.5));
  float w = max(p_width, 1e-4);
  float R = p_radius;
  // Rims and tick marks
  float dRim = min(abs(r - R), abs(r - R * 0.90));
  float s = 6.2831853 / n;
  float ang = atan(uv.y, uv.x) + turnA;
  float fold = mod(ang, s) - 0.5 * s;
  vec2 tq = vec2(r * cos(fold), r * sin(fold));
  float t1 = R * 0.90;
  float t2 = R;
  float dTick = length(vec2(tq.x - clamp(tq.x, t1, t2), tq.y));
  // Two interlocked polygons, drawing in around the ring with the sequence
  float Rstar = R * 0.82;
  float dStar = min(abs(corePoly(uv, Rstar, n, turnA)), abs(corePoly(uv, Rstar, n, turnA + 3.14159265 / n)));
  float dRing = abs(r - R * 0.34);
  // Gem
  float rg = R * 0.26;
  float dGem = r - rg;
  // Sequence: lines reveal around the ring, the gem lights on completion
  float reveal = smoothstep(0.0, 0.04, p_seq - t);
  float warm = smoothstep(0.0, 0.35, p_seq);
  float ignite = smoothstep(0.70, 1.0, p_seq) * p_env;
  float baseBright = clamp(p_base * (0.62 + 0.38 * p_env), 0.0, 1.0);
  float rimBright = clamp(baseBright + p_env * warm * 0.45, 0.0, 1.8);
  float starBright = clamp(baseBright + p_env * reveal * (0.35 + 0.55 * warm + 0.35 * ignite * p_peak), 0.0, 1.8);
  float gemBright = clamp(baseBright + ignite * p_peak * 1.25, 0.0, 1.8);
  float gemHot = clamp(ignite * p_peak * p_hot, 0.0, 0.85);
  float rimHot = clamp(p_env * warm * 0.45 * p_hot + ignite * 0.35, 0.0, 0.85);
  vec3 rimCol = mix(mix(c0, c1, smoothstep(0.66, 1.18, rimBright)), c2, rimHot);
  vec3 starCol = mix(mix(c0, c1, smoothstep(0.66, 1.18, starBright)), c2, clamp(p_env * reveal * warm * p_hot, 0.0, 0.9));
  vec3 gemCol = mix(mix(c0, c1, smoothstep(0.60, 1.15, gemBright)), c2, gemHot);
  if (EDGE < 0.2) {
    float wR = w * clamp(0.62 + 0.75 * max(rimBright, starBright), 0.45, 1.5);
    float cRim = max(stroke(dRim, wR), stroke(dTick, wR));
    float cStar = max(stroke(dStar, wR), stroke(dRing, wR));
    float cGem = fillw(dGem, 0.14);
    float cov = max(max(cRim, cStar), cGem);
    vec3 col = (rimCol * cRim + starCol * cStar + gemCol * cGem) / max(cRim + cStar + cGem, 1e-4);
    return vec4(col, cov);
  }
  float aRim = max(stroke(dRim, w), stroke(dTick, w)) * clamp(rimBright, 0.0, 1.0);
  float aStar = max(stroke(dStar, w), stroke(dRing, w)) * clamp(starBright, 0.0, 1.0);
  float aGem = fillw(dGem, 0.14) * clamp(gemBright, 0.0, 1.0);
  float dAll = min(min(dRim, dTick), min(dStar, dRing));
  float lineGlow = halo(max(dAll - w, 0.0), 0.08) * EDGE * 0.7 * p_bloom * clamp(rimBright + starBright * 0.6, 0.0, 1.5);
  float gemGlow = halo(max(dGem, 0.0), R * 0.55) * EDGE * 0.85 * p_bloom * ignite * p_gem;
  float alphaOut = max(max(aRim, aStar), max(aGem, max(lineGlow, gemGlow)));
  vec3 col = (rimCol * aRim + starCol * aStar + gemCol * (aGem + gemGlow) + c1 * lineGlow) / max(aRim + aStar + aGem + gemGlow + lineGlow, 1e-4);
  return vec4(col, alphaOut);
}`,
});

/**
 * A ground contact pool under the seal. Soft themes get a radial wash with a pulsing rim; flat themes get crisp
 * inlaid rings and a small centre medallion so the rune bands stay readable on top of them.
 */
export const sealPool = defineShape({
  name: 'layered-seal-pool',
  about: 'A soft pool of light with a brighter rim on the floor, drawn as crisp inlaid rings and a centre medallion on flat themes.',
  params: { radius: 0.26, ring: 0.80, mid: 0.52, strength: 0.6, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = 0.022;
  if (EDGE < 0.2) {
    float aOuter = stroke(abs(r - p_ring), w * 1.5);
    float aMid = stroke(abs(r - p_mid), w * 0.8);
    float aCore = fillw(r - p_radius, 0.3);
    float cov = max(aOuter, max(aMid, aCore));
    vec3 col = mix(c0, c1, clamp(aMid * 0.6 + aCore, 0.0, 1.0));
    col = mix(col, c2, clamp(aOuter, 0.0, 1.0));
    return vec4(col, cov);
  }
  float g = clamp(1.0 - r / 0.94, 0.0, 1.0);
  float wash = pow(g, 2.2) * (0.06 + 0.15 * p_strength);
  float ring = exp(-pow((r - p_ring) / 0.045, 2.0)) * p_strength * 0.42;
  float med = exp(-pow(r / (p_radius * 1.1), 2.0)) * (0.10 + 0.18 * p_strength);
  vec3 col = mix(c0, c1, clamp(g * 0.75 + med, 0.0, 1.0));
  col = mix(col, c2, clamp(ring * 1.5 * p_bloom + med * p_bloom, 0.0, 1.0));
  return vec4(col, clamp(wash + ring * p_bloom + med, 0.0, 1.0));
}`,
});
