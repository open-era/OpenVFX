// A fog bank that pulls back in rings (ambient.open-world): `fogBank` is the cloud, `fogRings` the bright crisp edges
// of the rings. Both read the same parameters and the same ring radii, so the lines sit exactly on the cloud's steps.
//
// Ring k (0 is the innermost) is the edge of one layer of fog that covers everything outside radius peelR(k). Each
// ring starts `gap` of the play after the one inside it and takes `trav` to cross the cloud, so the middle clears
// first and the cloud is thickest at its rim. U is the layer's time, so the layer must run for the whole effect.
import { defineShape } from '../core/define.ts';

/** Parameters both shapes read; give both layers the same values. Distances are shares of the quad's half-size. */
const PEEL = {
  /** Radius of the cloud. */
  fog: 0.88,
  /** Number of rings (rounded, 1 to 6). */
  rings: 4,
  /** Share of the play at which the first ring starts to move. */
  start: 0.2,
  /** Share of the play between one ring starting and the next. */
  gap: 0.04,
  /** Share of the play one ring takes to cross the cloud. */
  trav: 0.6,
  /** How ragged the cloud and its ring edges are, 0 to 1. */
  billow: 0.5,
  /** How sharp the ring edges are, 0 feathered to 1 razor. */
  crisp: 0.7,
  /** Spatial frequency multiplier for cloud turbulence. */
  noiseScale: 1,
  /** Horizontal drift speed and sign (-1.5 to 1.5). */
  drift: 0.25,
  /** Upward lift factor (0 to 1). */
  lift: 0.35,
  /** Share of the play the fog takes to roll in from empty. */
  rollIn: 0.08,
  /** Strength of luminous light halos on crests and rings (0 to 1). */
  halos: 0.4,
};

const COMMON = `
float peelR(float k) {
  float x = clamp((U - p_start - k * p_gap) / max(p_trav, 0.01), 0.0, 1.0);
  return p_fog * 1.35 * (x * x * (3.0 - 2.0 * x));
}
// Radius of ring k at this point: the circle, pushed in and out by slow cloud noise that grows with the ring.
float peelEdge(vec2 uv, float k) {
  vec2 flow = vec2(-U * p_drift * 0.9, -U * p_lift * 0.65);
  float w = (fbm(uv * (2.2 * p_noiseScale) + flow + vec2(k * 5.3 + PLAY * 9.0, U * 0.6 + k * 1.7)) - 0.5) * p_billow * 0.45;
  return peelR(k) * (1.0 + w);
}
// 0 while the ring is still a point at the centre, 1 once it has opened a little, so no dot is left at the start.
float peelOn(float k) { return smoothstep(0.0, 0.025, peelR(k) / p_fog); }
`;

export const fogBank = defineShape({
  name: 'ambient-open-world-fog-bank',
  about:
    'A round bank of cloud in layers: each of up to six rings is the edge of one layer that covers everything outside it, ' +
    'so the cloud is thickest at its rim. c0 is the cloud, c1 its deep thick part, c2 the bright tops of its billows and the light just outside each ring. ' +
    'Supports roll-in, outer falloff, turbulent noise scale, drift, upward lift, eroded holes and sunlit halos.',
  params: { ...PEEL, density: 0.8, falloff: 0.4, holes: 0.15 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float len = length(uv);
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  float rollU = clamp(U / max(p_rollIn, 0.005), 0.0, 1.0);
  float rollEase = rollU * rollU * (3.0 - 2.0 * rollU);
  float effFog = p_fog * mix(0.24, 1.0, rollEase);
  float sw = mix(0.16, 0.006, p_crisp);
  float n = 0.0;
  float lit = 0.0;
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float on = step(k + 0.5, p_rings);
    float dd = len - peelEdge(uv, k);
    float cov = mix(smoothstep(-sw, sw, dd), step(0.0, dd), cel);
    cov = mix(1.0, cov, peelOn(k));
    n += on * cov;
    float haloSpan = mix(0.10, 0.24, p_halos);
    lit = max(lit, on * peelOn(k) * step(0.0, dd) * mix(1.0 - smoothstep(0.0, haloSpan, dd), step(dd, mix(0.03, 0.075, p_halos)), cel));
  }
  float rings = clamp(floor(p_rings + 0.5), 1.0, 6.0);
  vec2 driftVec = vec2(-U * p_drift * 1.4, -U * p_lift * 1.1);
  vec2 cuv = uv * (3.2 * p_noiseScale) + driftVec + vec2(PLAY * 5.0 + SEED * 2.3, PLAY * 3.7);
  float cl = fbm(cuv);
  // Natural clearings eroded through the fog bank when p_holes > 0.
  float hn = fbm(uv * (2.6 * p_noiseScale) + driftVec * 0.85 + vec2(3.7 + PLAY * 6.3, 1.9 + SEED * 1.7));
  float hLo = mix(0.22, 0.44, p_holes);
  float hHi = hLo + mix(0.24, 0.22, p_holes);
  float holeStrength = smoothstep(0.0, 0.42, p_holes);
  float holeMask = mix(1.0, smoothstep(hLo, hHi, hn), holeStrength);
  // The cloud's own rim: ragged inward only, with controllable falloff so it never reaches past the quad.
  float o = len + fbm(uv * (2.7 * p_noiseScale) + driftVec * 0.7 + vec2(4.1 + PLAY * 7.0, 2.1)) * 0.3 * p_billow * effFog;
  float innerRim = effFog * mix(0.94, 0.28, p_falloff);
  float outerRaw = 1.0 - smoothstep(innerRim, effFog, o);
  float outer = pow(outerRaw, mix(0.7, 1.75, p_falloff));
  float lay = 0.55 * p_density * mix(0.35, 1.0, rollEase);
  float a = outer * holeMask * smoothstep(0.0, 0.08, rollU) * (1.0 - pow(1.0 - lay, n));
  a *= clamp(0.85 + (cl - 0.5) * p_billow * 1.2, 0.0, 1.0);
  float thick = clamp(n / rings, 0.0, 1.0);
  float top = smoothstep(mix(0.62, 0.42, p_halos), mix(0.80, 0.64, p_halos), cl);
  // Flat styles have no see-through paint: the cloud is solid where it is thick enough, in steps of tone.
  float outerCut = mix(0.22, 0.58, p_falloff);
  float a2 = mix(a, step(0.24, a) * step(outerCut, outerRaw) * step(0.35, holeMask) * step(0.08, rollU), cel);
  thick = mix(thick, floor(thick * 3.0 + 0.5) / 3.0, cel);
  top = mix(top, step(0.5, top), cel);
  float haloMix = mix(0.18, 1.0, p_halos);
  vec3 col = mix(c0, c1, thick * 0.9);
  col = mix(col, c2, clamp(max(top * 0.65 * haloMix * (1.0 - 0.45 * thick), lit * (0.35 + 0.65 * p_halos)), 0.0, 1.0));
  return vec4(col, a2);
}`,
});

export const fogRings = defineShape({
  name: 'fog-rings',
  about:
    'The crisp bright edges of the rings of a fog bank (fogBank with the same parameters): a thin line of c0 with a hot c1 ' +
    'centre on every ring, and luminous light halos around each ring scaled by halos. Each line goes as its ring leaves the cloud.',
  params: { ...PEEL, width: 0.02 },
  thin: 'width',
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float len = length(uv);
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  float outerClip = 1.0 - smoothstep(p_fog * 0.84, p_fog * 1.04, len);
  float line = 0.0;
  float hot = 0.0;
  float haloGlow = 0.0;
  float haloR = mix(0.06, 0.30, p_halos);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float on = step(k + 0.5, p_rings);
    float e = peelEdge(uv, k);
    float d = len - e;
    float vis = on * peelOn(k) * (1.0 - smoothstep(p_fog * 0.66, p_fog * 0.9, e));
    float visFade = mix(vis, step(0.15, vis), cel);
    float lineW = p_width * mix(1.0, vis, cel);
    line = max(line, visFade * stroke(d, lineW * 0.5));
    hot = max(hot, visFade * stroke(d, lineW * 0.17));
    float inner = vis * step(d, 0.0) * (1.0 - smoothstep(0.0, haloR, -d)) * (0.15 + 0.35 * p_crisp + 0.45 * p_halos);
    float bloom = vis * (1.0 - smoothstep(0.0, haloR * 0.75, abs(d))) * p_halos * 0.65;
    haloGlow = max(haloGlow, max(inner, bloom));
  }
  float celHalo = step(0.38, haloGlow) * step(0.15, p_halos) * step(0.5, outerClip);
  float haloOut = mix(haloGlow * 0.72 * outerClip, celHalo, cel);
  vec3 col = mix(c0, c1, max(hot, haloGlow * p_halos * 0.45));
  return vec4(col, max(line, haloOut));
}`,
});
