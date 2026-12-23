// Custom shapes for ambient.trill-colour-flicker:
// - `throatResonance`: luminous bard vocal-swell core with cupped concentric acoustic breath arcs trading tints.
// - `luteResonator`: hollow pear-body lute soundhole rosette, carved inlay and 3 vibrating plucked strings trading tints in counter-phase.
// - `trillWaveBand`: layered two-tint acoustic shimmer curtain bridging throat and lute with travelling colour swap.
// All three are 100% WGSL-portable (no loops > 8, no discard/while, guarded divisions) with generous quad margin.
import { defineShape } from '../core/define.ts';

const TRILL_HELPERS = `
float trillSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

float trillRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

export const throatResonance = defineShape({
  name: 'throat-resonance',
  about:
    'Luminous vocal resonance swell with cupped concentric breath crescents facing +x that trade primary and secondary tints on each trill: c0 phase-A tint, c1 phase-B tint, c2 vocal crest highlight.',
  params: {
    /** 0..1 smooth trill tint crossfade between c0 and c1. */
    trill: 0.2,
    /** 0..1 gentle breathing swell pulse. */
    swell: 0.5,
    /** 0..1 clean geometric close/retract on release. */
    close: 0,
  },
  glsl: `${TRILL_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.30)) return vec4(c0, 0.0);

  vec2 p = uv / scale;
  float r = length(p);
  if (r > 0.88) return vec4(c0, 0.0);

  float tr = smoothstep(0.08, 0.92, clamp(p_trill, 0.0, 1.0));
  float sw = clamp(p_swell, 0.0, 1.0);
  float coreR = 0.24 + 0.045 * sw;

  // Inner luminous vocal throat orb (sculpted upright resonance drop).
  vec2 pCore = vec2((p.x + 0.16) * 1.10, p.y * 0.88);
  float dCore = length(pCore) - coreR;

  // Two bold cupped forward-facing acoustic wave arcs radiating rightward (+x) toward the lute.
  vec2 pArc = p - vec2(-0.16, 0.0);
  float rArc = length(pArc);
  float ang = atan(pArc.y, pArc.x);
  float arcMask = (1.0 - smoothstep(0.80, 1.22, abs(ang)));

  float r1 = 0.40 + 0.045 * sw;
  float r2 = 0.60 + 0.055 * sw;
  float w1 = max(0.040, PIXEL * 0.72);
  float w2 = max(0.033, PIXEL * 0.64);

  float dArc1 = mix(0.5, abs(rArc - r1) - w1, step(abs(ang), 1.10));
  float dArc2 = mix(0.5, abs(rArc - r2) - w2, step(abs(ang), 0.94));
  vec2 c1a = vec2(-0.16, 0.0) + vec2(cos(1.04), sin(1.04)) * r1;
  vec2 c1b = vec2(-0.16, 0.0) + vec2(cos(1.04), -sin(1.04)) * r1;
  vec2 c2a = vec2(-0.16, 0.0) + vec2(cos(0.88), sin(0.88)) * r2;
  vec2 c2b = vec2(-0.16, 0.0) + vec2(cos(0.88), -sin(0.88)) * r2;
  dArc1 = min(dArc1, min(length(p - c1a), length(p - c1b)) - w1);
  dArc2 = min(dArc2, min(length(p - c2a), length(p - c2b)) - w2);

  float dAll = min(dCore, min(dArc1, dArc2));
  if (dAll > 0.16) return vec4(c0, 0.0);

  float coreA = fillw(dCore, 0.42);
  float arc1A = fillw(dArc1, 0.38);
  float arc2A = fillw(dArc2, 0.36);
  float bodyA = max(coreA, max(arc1A, arc2A));

  float edgeMask = (1.0 - smoothstep(0.56, 0.86, r));
  float glowA = EDGE * (0.40 + 0.22 * sw) * halo(max(dAll, 0.0), 0.14) * edgeMask * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  vec3 tintA = mix(c0, c1, tr);
  vec3 tintB = mix(c1, c0, tr);
  float coreBright = exp(-pow(length(pCore) / max(coreR * 0.72, 0.05), 2.0));

  vec3 coreCol = mix(tintA, c2, clamp(coreBright * 0.66, 0.0, 1.0));
  vec3 arc1Col = mix(tintA, c2, 0.22);
  vec3 arc2Col = mix(tintB, c2, 0.34 * arcMask);

  vec3 col = arc2Col;
  col = mix(col, arc1Col, arc1A);
  col = mix(col, coreCol, coreA);

  float inkD = coreA > max(arc1A, arc2A) ? dCore : min(dArc1, dArc2) * 1.38;
  vec3 outCol = mix(mix(tintA, tintB, 0.35), inked(col, inkD), bodyA);
  return vec4(outCol, a);
}`,
});

export const luteResonator = defineShape({
  name: 'lute-resonator',
  about:
    'Hollow carved pear-body lute soundhole rosette with upper neck stub, bridge and three plucked vibrating strings trading tints in counter-phase: c0 primary tint, c1 secondary tint, c2 carved rosette & string highlight.',
  params: {
    /** 0..1 smooth counter-phase trill tint crossfade. */
    trill: 0.8,
    /** Isolate the bridge and strings from the recessed soundboard. */
    strings: 0,
    /** 0..1 string vibration displacement phase. */
    pluck: 0.5,
    /** 0..1 clean geometric close/retract on release. */
    close: 0,
  },
  glsl: `${TRILL_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.30)) return vec4(c0, 0.0);

  vec2 p = uv / scale;
  float r = length(p);
  if (r > 0.88) return vec4(c0, 0.0);

  float tr = smoothstep(0.08, 0.92, clamp(p_trill, 0.0, 1.0));
  float pl = clamp(p_pluck, 0.0, 1.0);

  // Subtle upper lute neck stub & peg-fret bar so the silhouette reads immediately as a hollow lute!
  float dNeck = trillRoundBox(p - vec2(0.0, 0.54), vec2(0.115, 0.19), 0.04);
  float dFret = trillRoundBox(p - vec2(0.0, 0.65), vec2(0.145, 0.025), 0.01);

  // Outer carved lute soundboard body + hollow resonant soundhole well + carved 6-petal rosette star.
  vec2 pBody = vec2(p.x * 1.02, (p.y + 0.06) * 0.96);
  float rBody = length(pBody);
  float outerR = 0.52;
  float wellR = 0.34;
  float dOuter = rBody - outerR;
  float dCollar = max(dOuter, wellR - rBody);
  float ang = atan(pBody.y, pBody.x);

  float petal = 0.15 + 0.115 * cos(ang * 6.0);
  float dRosette = abs(rBody - petal) - max(0.024, PIXEL * 0.54);
  float dHub = rBody - 0.082;
  float dCarve = max(min(dRosette, dHub), rBody - wellR);

  // Three taut plucked lute strings running from the neck down to the bridge, bowing in standing-wave vibration!
  float vib = sin(pl * 6.2831853) * 0.052 * cos(clamp((p.y + 0.04) / 0.66, -1.0, 1.0) * 1.5707963);
  float strW = max(0.025, PIXEL * 0.54);
  float yCap = step(-0.56, p.y) * step(p.y, 0.68);
  float s1 = abs(p.x + 0.11 - vib * 0.85) - strW;
  float s2 = abs(p.x - vib * 1.15) - strW * 1.10;
  float s3 = abs(p.x - 0.11 + vib * 0.90) - strW;
  float dStrings = mix(0.5, min(s1, min(s2, s3)), yCap);
  float dBridge = trillRoundBox(p - vec2(0.0, -0.52), vec2(0.24, 0.046), 0.02);

  float dBody = min(dOuter, min(dNeck, dFret));
  float dSolid = min(dBody, min(dStrings, dBridge));
  if (dSolid > 0.16) return vec4(c0, 0.0);

  float bodyShellA = fillw(dBody, 0.42);
  float collarA = fillw(dCollar, 0.38);
  float carveA = fillw(dCarve, 0.36);
  float strA = fillw(dStrings, 0.38);
  float bridgeA = fillw(dBridge, 0.38);
  float neckA = fillw(min(dNeck, dFret), 0.38);
  float bodyA = max(bodyShellA, max(strA, bridgeA));

  float edgeMask = (1.0 - smoothstep(0.56, 0.86, r));
  float glowA = EDGE * 0.44 * halo(max(dSolid, 0.0), 0.14) * edgeMask * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  vec3 luteTint = mix(c1, c0, tr);
  vec3 counterTint = mix(c0, c1, tr);

  float wellDepth = smoothstep(0.0, wellR, rBody);
  vec3 wellCol = mix(luteTint * 0.34, luteTint * 0.56, wellDepth);
  vec3 collarCol = mix(luteTint * 0.88, c2, 0.34 + 0.18 * sin(ang * 12.0) * 0.5);
  vec3 neckCol = mix(luteTint * 0.74, c2, 0.38);
  vec3 carveCol = mix(c2, counterTint, 0.24);
  vec3 strCol = mix(c2, counterTint, 0.30);

  vec3 col = wellCol;
  col = mix(col, neckCol, neckA);
  col = mix(col, carveCol, carveA);
  col = mix(col, collarCol, collarA);
  if (p_strings > 0.5) {
    vec3 raised = mix(mix(c2, luteTint, 0.35), strCol, strA);
    return vec4(inked(raised, min(dStrings * 2.1, dBridge)), max(strA, bridgeA));
  }
  vec3 outCol = mix(luteTint, inked(col, dBody), bodyShellA);
  return vec4(outCol, max(bodyShellA, glowA));
}`,
});

export const trillWaveBand = defineShape({
  name: 'trill-wave-band',
  about:
    'Layered two-tint acoustic shimmer curtain spanning between throat and lute with smooth travelling colour alternation: c0 primary tint, c1 secondary tint, c2 harmonic crest accent.',
  params: {
    /** Continuous travelling phase in radians (0..6.283) for the alternating colour wave. */
    phase: 0,
    /** Normalized vertical undulation amplitude (0.06..0.34). */
    waveAmp: 0.16,
    /** Normalized strand thickness (0.06..0.24). */
    bandHalfH: 0.14,
    /** 0..1 clean geometric close/retract on release. */
    close: 0,
  },
  glsl: `${TRILL_HELPERS}
vec4 shape(vec2 uv) {
  float cl = clamp(p_close, 0.0, 1.0);
  float scale = max(1.0 - cl * cl, 0.001);
  if (cl >= 0.94 || (EDGE < 0.2 && scale < 0.30)) return vec4(c0, 0.0);

  vec2 p = uv / scale;
  if (abs(p.x) > 0.82 || abs(p.y) > 0.82) return vec4(c0, 0.0);

  // Smooth horizontal envelope tapers cleanly to 0 at both endpoints (|p.x| = 0.78) so quad borders stay spotless.
  float env = (1.0 - smoothstep(0.36, 0.78, abs(p.x)));
  if (env < 0.004) return vec4(c0, 0.0);

  float amp = clamp(p_waveAmp, 0.04, 0.34) * env;
  float halfH = max(clamp(p_bandHalfH, 0.05, 0.26) * env, PIXEL * 0.55);
  float ph = p_phase;

  // Three harmonic shimmer threads: central acoustic spine + upper & lower braided colour waves!
  float yMid = amp * 0.45 * sin(p.x * 4.4 - ph);
  float yTop = halfH * 1.15 + amp * 0.78 * sin(p.x * 5.0 - ph + 0.85);
  float yBot = -halfH * 1.15 - amp * 0.78 * sin(p.x * 5.0 - ph - 0.85);

  float dMid = abs(p.y - yMid) - halfH * 0.62;
  float dTop = abs(p.y - yTop) - halfH * 0.50;
  float dBot = abs(p.y - yBot) - halfH * 0.50;
  float dMin = min(dMid, min(dTop, dBot));
  if (dMin > 0.16) return vec4(c0, 0.0);

  float aMid = fillw(dMid, 0.40) * env;
  float aTop = fillw(dTop, 0.38) * env;
  float aBot = fillw(dBot, 0.38) * env;
  float bodyA = max(aMid, max(aTop, aBot));
  if (EDGE < 0.2) bodyA = step(0.32, bodyA);

  float glowA = EDGE * 0.46 * halo(max(dMin, 0.0), 0.14) * env * (1.0 - cl);
  float a = max(bodyA, glowA);
  if (a < 0.002) return vec4(c0, 0.0);

  // Travelling colour trade along x so primary and secondary ripples visibly glide back and forth across the gap!
  float swapA = smoothstep(0.12, 0.88, 0.5 + 0.5 * sin(p.x * 3.6 - ph));
  float swapB = 1.0 - swapA;

  vec3 colTop = mix(c0, c1, swapA);
  vec3 colBot = mix(c1, c0, swapB);
  vec3 colMid = mix(mix(c0, c1, swapA), c2, 0.46);

  float crestTop = exp(-pow(abs((p.y - yTop) / max(halfH * 0.36, 0.02)), 2.0));
  float crestBot = exp(-pow(abs((p.y - yBot) / max(halfH * 0.36, 0.02)), 2.0));
  colTop = mix(colTop, c2, clamp(crestTop * 0.42, 0.0, 1.0));
  colBot = mix(colBot, c2, clamp(crestBot * 0.42, 0.0, 1.0));

  vec3 col = colBot;
  col = mix(col, colTop, aTop / max(aTop + aBot, 0.001));
  col = mix(col, colMid, aMid);
  vec3 outCol = mix(mix(c0, c1, 0.5), inked(col, dMin * 1.45), bodyA);
  return vec4(outCol, a);
}`,
});
