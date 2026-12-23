// Lucky buff shapes: a tilted orbital halo ring and a ring of alternating four-leaf clovers and four-point lucky
// stars that orbit round the head and twinkle in turn. Drawn with crisp edges and ink outlines on flat themes, and
// tight jewel-like halos on glowing themes.
import { defineShape } from '../core/define.ts';

/** Shared orbital parameters for the tilted halo and the charms riding along it. */
const ORBIT = {
  /** Horizontal orbit radius in uv units; leaves room to spin outward on close. */
  orbit: 0.48,
  opening: 0.35,
  flourish: 0.22,
  /** Vertical squash of the tilted ellipse (0.2 nearly edge-on, 0.65 wide loop). */
  tilt: 0.38,
  /** Diagonal slant angle of the tilted ring, in radians. */
  slant: -0.18,
  /** Number of charms (3..6), rounded to a whole number. */
  count: 4,
  /** Whole turns per layer period, read from U. Whole integers keep loops seamless. */
  spin: 1,
  /** Extra turn offset, in turns; keep a whole number (1) in loops so close.p can spin it up cleanly. */
  turn: 0,
  /** Constant per-play starting angle, in turns. */
  phase: 0,
};

/**
 * A tilted orbital halo ring round the character's head: c0 is the main band (secondary), c1 is the travelling gold
 * glint along the ring, c2 is the hot core highlight.
 */
export const luckyRing = defineShape({
  name: 'lucky-ring',
  about: 'A tilted elliptical halo ring with running shimmer highlights round a character head.',
  params: {
    ...ORBIT,
    /** Ring stroke width in uv units; animates to 0 on close. */
    width: 0.055,
  },
  glsl: `vec4 shape(vec2 uv) {
  float intro = clamp(1.0 - T / p_opening, 0.0, 1.0);
  float spring = 1.0 + intro * intro * (1.7 - 2.7 * intro);
  float orbit = p_orbit * (0.2 + 0.8 * spring);
  float turn = p_spin * U + p_turn + p_phase - p_flourish * intro * intro;
  float soft = smoothstep(0.1, 0.5, EDGE);
  vec2 q = rot2(-p_slant) * uv;
  vec2 ab = vec2(max(orbit, 0.05), max(orbit * p_tilt, 0.04));
  vec2 e = q / ab;
  float k0 = length(e);
  float k1 = length(e / ab);
  float dEll = k0 < 0.001 ? -min(ab.x, ab.y) : k0 * (k0 - 1.0) / max(k1, 0.0001);

  // Keep flat/pixel ring at least ~0.75 art pixels half-width while open, and snap off cleanly once p_width closes.
  float hw = p_width * 0.5 * (1.0 - intro * intro * intro);
  float openCut = step(0.012, p_width);
  float drawHw = mix(max(hw, 0.65 * PIXEL), hw, soft);
  float d = abs(dEll) - drawHw;

  float ang = atan(e.y, e.x);
  float n = max(1.0, floor(p_count + 0.5));
  float rot = 6.2831853 * (turn);
  float wave = 0.5 + 0.5 * cos(n * (ang - rot));
  float gleam = pow(wave, 3.0);

  // Front half of the tilted ring (e.y < 0) reads slightly brighter than the back.
  float front = 0.8 + 0.2 * (1.0 - smoothstep(-0.4, 0.4, e.y));
  float bodyA = mix(stroke(dEll, drawHw), fill(d), soft) * openCut;
  float glowA = soft * 0.42 * halo(max(d, 0.0), p_width * 1.6 + 0.025) * openCut * (1.0 - smoothstep(0.88, 1.0, length(uv)));
  float cov = max(bodyA, glowA);

  vec3 band = mix(c0, c1, 0.55 * gleam);
  band = mix(band, c2, 0.35 * gleam * gleam * soft);
  band *= front;
  float inkD = d * max(1.0, 0.14 / max(drawHw, 0.001));
  vec3 rgb = mix(c0, inked(band, inkD), clamp(bodyA / max(cov, 0.0001), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/**
 * Three to six alternating four-leaf clovers (c1) and four-point lucky stars (c0) orbiting on a tilted ring round the
 * head, twinkling in turn with c2 hot highlights.
 */
export const luckyCharms = defineShape({
  name: 'lucky-charms',
  about: 'Alternating four-leaf clovers and four-point lucky stars orbiting on a tilted ring and twinkling in turn.',
  params: {
    ...ORBIT,
    /** Base charm half-size in uv units; animates to 0 to wink away cleanly. */
    charm: 0.18,
    /** How strongly each charm pulses and gleams when its twinkle peaks. */
    twinkle: 1,
    /** Whole twinkle cycles per loop period. */
    twinkleRate: 1,
  },
  glsl: `float sdfClover(vec2 p) {
  vec2 q = abs(p);
  vec2 lv = vec2((q.x + q.y) * 0.70710678, (q.y - q.x) * 0.70710678);
  // Four plump heart-tipped leaves joined cleanly at a solid hub, with crisp clefts between leaves.
  float dLobe = length(vec2(lv.x - 0.50, abs(lv.y) - 0.12)) - 0.285;
  float dBase = length(vec2(lv.x - 0.24, lv.y)) - 0.21;
  float dHub = length(p) - 0.24;
  return min(min(dLobe, dBase), dHub);
}

float sdfLuckyStar(vec2 p) {
  vec2 q = abs(p);
  vec2 s = q.x > q.y ? q : q.yx;
  return dot(s - vec2(0.96, 0.0), vec2(0.3690, 0.9294));
}

vec4 shape(vec2 uv) {
  float intro = clamp(1.0 - T / p_opening, 0.0, 1.0);
  float spring = 1.0 + intro * intro * (1.7 - 2.7 * intro);
  float orbit = p_orbit * (0.2 + 0.8 * spring);
  float turn = p_spin * U + p_turn + p_phase - p_flourish * intro * intro;
  float soft = smoothstep(0.1, 0.5, EDGE);
  float n = clamp(floor(p_count + 0.5), 1.0, 6.0);
  float baseRot = 6.2831853 * (turn);
  vec3 accCol = c0;
  float accA = 0.0;
  float accZ = -10.0;
  float glowSum = 0.0;
  vec3 glowCol = c0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float frac = fi / n;
    float ang = baseRot + 6.2831853 * frac;
    float cs = cos(ang);
    float sn = sin(ang);
    vec2 orb = rot2(p_slant) * vec2(cs * orbit, sn * orbit * p_tilt);

    // Sequential twinkle wave: each charm peaks in turn over the loop period.
    float twWave = 0.5 + 0.5 * cos(6.2831853 * (p_twinkleRate * U - frac));
    float twk = pow(twWave, 3.0) * p_twinkle;

    // Slight perspective scale: charms in front (sn < 0) read closer and bigger.
    float depth = -sn;
    float sz = p_charm * spring * (1.0 + 0.14 * depth) * (1.0 + 0.20 * twk);
    // Crisp cutoff on flat/pixel themes so closing charms vanish cleanly without shrinking to 1px specks.
    float visible = on * step(0.014, sz) * mix(step(0.036, sz), 1.0, soft);
    sz = max(sz, min(0.21, 1.35 * PIXEL));

    // Gentle playful rock as each charm orbits.
    float wobble = 0.20 * sin(ang + fi * 1.7);
    vec2 lc = rot2(wobble) * ((uv - orb) / max(sz, 0.001));

    // Even indices: four-leaf clover (c1 = good); odd indices: four-point lucky star (c0 = gold).
    float isStar = step(0.5, mod(fi, 2.0));
    float dLocal = mix(sdfClover(lc), sdfLuckyStar(lc), isStar);
    float dUv = dLocal * sz;

    // Keep a solid centre when the four leaves are smaller than an art pixel.
    dUv = min(dUv, length(uv - orb) - min(0.105, 0.78 * PIXEL));
    float body = fillw(dUv, sz * 0.42) * visible;
    float hub = (1.0 - smoothstep(0.0, 0.45, length(lc)));
    vec3 baseRgb = mix(c1, c0, isStar);
    vec3 litRgb = mix(baseRgb, c2, clamp(0.22 * hub + 0.68 * twk * hub, 0.0, 0.9));
    // Larger multiplier makes the toon ink border thinner so it crisply outlines each clover and star without pinching.
    float inkD = dUv * max(1.0, 0.42 / max(sz, 0.001));
    vec3 charmRgb = inked(litRgb, inkD);

    // Front charms draw over back charms when two overlap near the ring edges.
    float frontWin = step(accZ, depth) * step(0.01, body);
    float nextA = accA + body * (1.0 - accA);
    float mixFactor = clamp(body * mix(1.0 - accA, 1.0, frontWin), 0.0, 1.0);
    accCol = mix(accCol, charmRgb, mixFactor / max(nextA, 0.0001));
    accA = nextA;
    accZ = mix(accZ, depth, frontWin);

    // Tight jewel-like halo round each charm on glowing themes only, never washing out the silhouette.
    float g = soft * visible * (0.24 + 0.36 * twk) * halo(max(dUv, 0.0), sz * (0.28 + 0.26 * twk) + 0.015);
    vec3 gRgb = mix(baseRgb, c2, 0.45 * twk);
    glowCol = (glowCol * glowSum + gRgb * g) / max(glowSum + g, 0.0001);
    glowSum = max(glowSum, g);
  }

  float safeGlow = glowSum * (1.0 - smoothstep(0.88, 0.998, max(abs(uv.x), abs(uv.y))));
  float finalA = max(accA, safeGlow);
  vec3 finalRgb = mix(glowCol, accCol, clamp(accA / max(finalA, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, finalA);
}`,
});
