// Weapon enchant shapes: a sleek clinging elemental sheath, a hot blade spine with a bright tip focus,
// and a gleaming shine wave that sweeps from base (origin) to tip along +x once a second.
//
// All three share one isotropic blade coordinate system p = vec2(uv.x * ASPECT, uv.y) (in uv.y units, so fill(),
// stroke(), halo(), inked() and PIXEL share one exact metric regardless of weapon length). Every periodic term
// reads U with integer cycle counts and never reads T or SEED, so loops are seamless.
import { defineShape } from '../core/define.ts';

/** Shared geometry and animation parameters read by all weapon enchant shapes. */
const BLADE = {
  /** Base (hilt) x in isotropic p-space (uv.x * ASPECT). */
  baseX: -1,
  /** Tip x in isotropic p-space (uv.x * ASPECT). */
  tipX: 1,
  /** Active enchanted length 0..1 from base to tip: ramps 0->1 on ignite, drains 1->0 on stop. */
  reach: 1,
  openTime: 0.33,
  /** Half-thickness of the clinging sheath along the blade, in uv.y units. */
  width: 0.34,
  /** Energy wave cycles crawling base-to-tip per period. Rounded to a whole number for seamless loops. */
  crawl: 2,
  /** Extra tip focus size and glow (0.3..2.2). */
  tip: 1,
  /** Overall energy strength (0.35..2). */
  power: 1,
  /** Constant per-play phase offset, 0..1. */
  phase: 0,
  /** 1 for flat themes (fx.look.solid > 0): opaque cel layers, no translucent glow ghosting. */
  solid: 0,
};

// Shared profile + alpha-over helpers (no p_crawl dependency so enchantShine stays lean).
const BLADE_BASE_GLSL = `
const float ENCHANT_TAU = 6.2831853;
vec4 enchantOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
/**
 * Convex, razor-pointed weapon blade envelope over sn in [0, 1] (0 hilt/base .. 1 tip):
 * smooth convex entry at the hilt (no bottle-neck pinch), sleek straight blade body,
 * subtle forward tip glow swell, tapering cleanly to 0 at sn = 1 for a true spear/sword point.
 */
float bladeTipTaper(float sn) {
  float tipT = clamp((1.0 - sn) / 0.38, 0.0, 1.0);
  return pow(tipT, 0.72);
}
float bladeProfile(float sn, float tipBoost) {
  // Convex sine rise from hilt (0.22 -> 1.0 over first 14%), no concave neck.
  float hilt = mix(0.24, 1.0, sin(clamp(sn / 0.14, 0.0, 1.0) * 1.5707963));
  // Gentle forward swell approaching the tip, then sleek convex ogive point to 0 at sn = 1.
  float swell = 1.0 + exp(-pow(abs((sn - 0.68) / 0.18), 2.0)) * 0.16 * (0.35 + 0.65 * tipBoost);
  return hilt * swell * bladeTipTaper(sn);
}
`;

// Shared coordinate & crawling-wave helpers for enchantAura and enchantCore.
const BLADE_GLSL = `${BLADE_BASE_GLSL}
struct BladeCoord {
  vec2 p;
  float curTip;
  float s;      // 0 at base .. p_reach at active tip (world-scaled along full blade)
  float sn;     // 0 at base .. 1 at active tip
  float dx;     // signed x outside [baseX, curTip]
  float lick;   // sharp outward flame/energy licks 0..1 crawling base-to-tip
  float live;   // 0 when fully drained back into base
};
BladeCoord bladeCoord(vec2 uv) {
  BladeCoord b;
  b.p = vec2(uv.x * ASPECT, uv.y);
  float r = clamp(p_reach, 0.0, 1.0) * (1.0 - 0.94 * pow(1.0 - clamp(T / p_openTime, 0.0, 1.0), 3.0));
  b.live = smoothstep(0.015, 0.09, r) * step(0.015, r);
  float span = max(p_tipX - p_baseX, 1e-4);
  b.curTip = mix(p_baseX, p_tipX, r);
  float seg = max(b.curTip - p_baseX, 1e-4);
  float sx = clamp(b.p.x, p_baseX, b.curTip);
  b.s = (sx - p_baseX) / span;
  b.sn = (sx - p_baseX) / seg;
  b.dx = b.p.x - sx;
  float cyc = floor(p_crawl + 0.5);
  float ph = ENCHANT_TAU * (cyc * U + p_phase);
  // Asymmetric swept-forward energy tongues; smooth across p.y = 0 so the SDF never jumps.
  float side = tanh(b.p.y * 5.0);
  float t1 = 0.5 + 0.5 * sin(b.s * 13.0 - ph + side * 1.4);
  float t2 = 0.5 + 0.5 * sin(b.s * 22.0 - ph * 2.0 - side * 2.3 + p_phase * 5.0);
  b.lick = 0.65 * pow(t1, 1.8) + 0.35 * pow(t2, 2.0);
  return b;
}
`;

export const enchantAura = defineShape({
  name: 'enchant-aura',
  about:
    'A sleek clinging elemental sheath along a weapon line from baseX to tipX: c0 main energy, c1 bright hot tip, ' +
    'c2 deeper outer edge and base. Drains cleanly back into baseX as reach goes from 1 to 0.',
  params: { ...BLADE },
  glsl: `${BLADE_GLSL}
vec4 shape(vec2 uv) {
  BladeCoord b = bladeCoord(uv);
  if (b.live <= 0.001) return vec4(0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float pw = clamp(p_power, 0.25, 2.5);
  float energy = 0.72 + 0.28 * pw;
  float breath = 1.0 + 0.06 * sin(ENCHANT_TAU * (U + p_phase)) * (1.0 - 0.5 * S);
  float prof = bladeProfile(b.sn, p_tip);
  float tipTaper = bladeTipTaper(b.sn);
  // Licking energy crests along the edges, tapering cleanly to 0 at both hilt and razor tip (no cliff at sn = 1).
  float lickMask = smoothstep(0.04, 0.18, b.sn) * tipTaper;
  float lickAmp = (0.28 + 0.14 * min(pw, 1.8)) * lickMask;
  float seg = max(b.curTip - p_baseX, 1e-4);
  // Keep aspect blade-like even on short weapons (fist/dagger) and during early ignite / late drain-back.
  float lenCap = clamp(seg / max(p_width * 1.6, 0.05), 0.18, 1.0);
  float localW = p_width * b.live * lenCap * breath * energy * max(0.0, prof + lickAmp * (b.lick - 0.18));

  // True smooth blade distance: vanishes cleanly into a sharp spearpoint at curTip (where localW -> 0).
  float dist = length(vec2(b.dx, b.p.y)) - localW;

  // Crawling inner current ribbons flowing base-to-tip seamlessly over U.
  float cyc = floor(p_crawl + 0.5);
  float ph = ENCHANT_TAU * (cyc * U + p_phase);
  float vein = 0.5 + 0.5 * sin(b.s * 16.0 - ph * 2.0 + abs(b.p.y) * 6.5);
  // Brighter toward the tip, scaling down as the glow drains back into the base.
  float tipHot = smoothstep(0.38, 0.92, b.sn) * smoothstep(0.15, 0.55, p_reach) * clamp(0.55 + 0.45 * p_tip, 0.4, 1.35);

  // Soft quad-edge fade prevents halos from ever clipping into rectangular edges.
  float edgeFade = (1.0 - smoothstep(0.84, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.82, 1.0, abs(uv.y)));

  float bodyA = fill(dist);
  float haloR = max(0.18, p_width * (0.95 + 0.5 * p_tip) * (0.72 + 0.28 * pw));
  float haloA = (1.0 - S) * EDGE * (0.42 + 0.38 * tipHot) * halo(max(dist, 0.0), haloR) * edgeFade;

  // Analogous heat ramp: deeper c2 at hilt & outer edge, vivid c0 along body, hot c1 toward the tip & crests.
  float inner = clamp(-dist / max(localW, 0.03), 0.0, 1.0);
  vec3 outerCol = mix(c2, c0, smoothstep(0.0, 0.42, b.sn) * 0.55 + 0.45 * inner);
  float hotMix = clamp(tipHot * (0.34 + 0.34 * inner) + vein * 0.18 * inner * (0.35 + 0.65 * b.sn), 0.0, 0.85);
  vec3 fillCol = mix(outerCol, c1, hotMix);
  // Keep ink outline crisp and thin near the sharp tip so the point does not turn dark.
  vec3 bodyCol = inked(fillCol, dist * max(1.0, 0.15 / max(localW, 0.04)));

  float cover = max(bodyA * mix(0.88, 1.0, S), haloA);
  vec3 haloCol = mix(mix(c2, c0, smoothstep(0.04, 0.5, b.sn)), c1, tipHot * 0.48);
  vec3 rgb = mix(haloCol, bodyCol, clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover * b.live);
}`,
});

export const enchantCore = defineShape({
  name: 'enchant-core',
  about:
    'The crisp hot inner weapon spine and focused tip spearpoint along baseX..tipX: c0 hot core, c1 primary inner edge, ' +
    'c2 accent tip highlight. Shares geometry with enchantAura and drains back into baseX with reach.',
  params: { ...BLADE },
  glsl: `${BLADE_GLSL}
vec4 shape(vec2 uv) {
  BladeCoord b = bladeCoord(uv);
  if (b.live <= 0.001) return vec4(0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float pw = clamp(p_power, 0.25, 2.5);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float seg = max(b.curTip - p_baseX, 1e-4);
  float lenCap = clamp(seg / max(p_width * 1.6, 0.05), 0.18, 1.0);
  // Slender blade spine: crisp ridge from hilt to tip, tapering smoothly to a razor point at curTip.
  float spineProf = mix(0.16, 0.44, smoothstep(0.0, 0.7, b.sn)) * bladeTipTaper(b.sn);
  float spineW = p_width * (0.3 + 0.14 * pw) * spineProf * b.live * lenCap;
  float dSpine = length(vec2(b.dx, b.p.y)) - max(spineW, S * 0.68 * PIXEL * step(0.05, spineProf));

  // Focused spearpoint tip flare sitting just inside the razor tip; subsides smoothly as reach drains back.
  float tipPresence = smoothstep(0.2, 0.68, p_reach);
  vec2 qt = b.p - vec2(b.curTip - p_width * 0.32 * b.live * lenCap, 0.0);
  float rawTipR = p_width * (0.28 + 0.36 * p_tip) * (0.72 + 0.24 * min(pw, 1.6)) * b.live * lenCap * tipPresence;
  float tipR = min(rawTipR, p_width * 1.25 * lenCap);
  // Sleek diamond/lance star elongated along +x to accentuate the blade point.
  vec2 qs = abs(vec2(qt.x * 0.52, qt.y * 1.25));
  float starR = max(tipR, 1e-4);
  float starVal = sqrt(qs.x / starR) + sqrt(qs.y / starR);
  float dStar = (starVal * starVal - 1.0) * 0.34 * starR;
  float dTipCore = length(vec2(qt.x * 0.58, qt.y)) - tipR * 0.26;
  float dTip = min(dStar, dTipCore);

  float edgeFade = (1.0 - smoothstep(0.85, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));

  float spineOn = step(S * 0.45 * px, spineW);
  float spineA = max(fillw(dSpine, 0.4), (1.0 - S) * EDGE * 0.55 * halo(max(dSpine, 0.0), p_width * 0.35) * edgeFade) * spineOn;
  float tipA = max(fillw(dTip, 0.4), (1.0 - S) * EDGE * 0.85 * halo(max(dTip, 0.0), tipR * 0.85) * edgeFade) * step(0.06, tipR);

  vec4 col = vec4(0.0);
  float tipWarm = smoothstep(0.22, 0.88, b.sn);
  vec3 spineRgb = mix(c1, c0, clamp(0.25 + 0.75 * tipWarm, 0.0, 1.0));
  col = enchantOver(vec4(spineRgb, clamp(spineA * mix(0.84 + 0.16 * tipWarm, 1.0, S), 0.0, 1.0)), col);

  vec3 tipRgb = mix(c2, c0, clamp(1.0 - length(qt) / max(tipR * 0.75, 0.04), 0.0, 1.0));
  col = enchantOver(vec4(tipRgb, clamp(tipA * mix(0.95, 1.0, S), 0.0, 1.0)), col);

  return vec4(col.rgb, col.a * b.live);
}`,
});

export const enchantShine = defineShape({
  name: 'enchant-shine',
  about:
    'A vivid gleaming highlight wave that races from baseX to tipX a whole number of times per period, finishing with a ' +
    'crisp star glint at the tip. c0 hot core glint, c1 accent halo.',
  params: {
    baseX: -1,
    tipX: 1,
    reach: 1,
    width: 0.34,
    /** Sweeps from base to tip per period. Rounded to a whole number; 0 turns shines off. */
    passes: 2,
    tip: 1,
    power: 1,
    phase: 0,
    solid: 0,
  },
  glsl: `${BLADE_BASE_GLSL}
vec4 shape(vec2 uv) {
  float n = floor(p_passes + 0.5);
  float r = clamp(p_reach, 0.0, 1.0);
  float pw = clamp(p_power, 0.0, 2.5);
  if (n < 0.5 || r <= 0.05 || pw <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float curTip = mix(p_baseX, p_tipX, r);

  // Each shine sweep crosses base -> tip over 50% of its beat, ending with a crisp tip flash, then rests.
  float beat = fract(U * n + p_phase);
  float activeSweep = step(beat, 0.6);
  float bt = clamp(beat / 0.46, 0.0, 1.0);
  float sweepPos = bt * bt * (3.0 - 2.0 * bt);
  float waveX = mix(p_baseX, p_tipX, sweepPos);

  // Clip the angled sheen band to the exact convex blade envelope.
  float sx = clamp(p.x, p_baseX, curTip);
  float sn = (sx - p_baseX) / max(curTip - p_baseX, 1e-4);
  float prof = bladeProfile(sn, p_tip);
  float localW = p_width * (0.95 + 0.25 * pw) * max(0.0, prof);
  float dBlade = length(vec2(p.x - sx, p.y)) - localW;
  float inBlade = fillw(dBlade, 0.45);

  // Bold slanted sheen band sweeping from base to tip.
  float bandEnv = sin(3.14159265 * bt);
  float bandW = max(p_width * (0.5 + 0.16 * min(pw, 1.6)), 0.14) * bandEnv;
  float slant = (p.x - waveX) - p.y * 0.55;
  float dBand = abs(slant) - bandW * 0.5;
  float bandA = max(fillw(dBand, 0.35), (1.0 - S) * EDGE * 0.8 * halo(max(dBand, 0.0), bandW * 1.5)) * inBlade * activeSweep * step(0.02, bandW);

  // Crisp travelling star riding the wave front itself.
  float rideR = p_width * 0.62 * bandEnv * step(beat, 0.48);
  vec2 qr = abs(p - vec2(waveX, 0.0));
  float rr = max(rideR, 1e-4);
  float rStar = sqrt(qr.x / (rr * 1.15)) + sqrt(qr.y / (rr * 0.85));
  float dRide = (rStar * rStar - 1.0) * 0.32 * rr;
  float rideA = max(fillw(dRide, 0.35), (1.0 - S) * EDGE * 0.75 * halo(max(dRide, 0.0), rr * 0.7)) * step(0.03, rideR);

  // Crisp 4-point tip glint popping right as the sweep reaches the tip (beat 0.34..0.60).
  float glintT = clamp((beat - 0.34) / 0.26, 0.0, 1.0);
  float glintEnv = sin(3.14159265 * glintT) * step(0.34, beat) * step(beat, 0.60) * step(0.75, r);
  float glintR = p_width * (0.9 + 0.5 * p_tip) * (0.72 + 0.28 * min(pw, 1.6)) * glintEnv;
  vec2 qg = abs(p - vec2(curTip - p_width * 0.12, 0.0));
  float gr = max(glintR, 1e-4);
  float gStar = sqrt(qg.x / gr) + sqrt(qg.y / gr);
  float dGlint = (gStar * gStar - 1.0) * 0.32 * gr;
  float edgeFade = (1.0 - smoothstep(0.85, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float glintA = max(fillw(dGlint, 0.4), (1.0 - S) * EDGE * 0.9 * halo(max(dGlint, 0.0), gr * 0.85) * edgeFade) * step(0.03, glintR);

  vec4 col = vec4(mix(c1, c0, 0.75), clamp(bandA * mix(0.95, 1.0, S), 0.0, 1.0));
  col = enchantOver(vec4(c0, clamp(max(rideA, glintA) * mix(0.98, 1.0, S), 0.0, 1.0)), col);
  return col;
}`,
});
