// Shapes for ambient.coiled-spring-toy-stair-walk: a wide bevelled tabletop plinth with a bottom-turn
// rebound ring, a tall 3/4-projected continuous helical tin wire coil (4..8 turns) whose loops bend
// and flex as a bright crest runs top-to-bottom and rebounds back up, and a luminous crest overlay.
import { defineShape } from '../core/define.ts';

// Shared 3/4-perspective helical coil turn position, wave bend and pitched elliptical ribbon SDF helpers.
const COIL_GLSL = `
float cstEllipRing(vec2 p, float rx, float ry, float halfW) {
  vec2 q = vec2(p.x / max(rx, 1e-4), p.y / max(ry, 1e-4));
  float d = (length(q) - 1.0) * min(rx, ry);
  return abs(d) - halfW;
}
struct CoilTurn {
  vec2 center;
  float rx;
  float ry;
  float tilt;
  float crest;
  float hStep;
};
// Computes the bent 3D-projected geometry of turn fi out of n (0 bottom .. n-1 top).
CoilTurn cstTurnGeom(float fi, float n, float hSpan, float baseRx, float waveDepth, float crestH, float wavePhase) {
  float frac = n <= 1.0 ? 0.5 : fi / max(n - 1.0, 1.0);
  float hStep = hSpan / max(n - 1.0, 1.0);
  float dist = frac - crestH;
  float crest = exp(-dist * dist * 13.0);

  // Side-to-side flex & vertical compression as the bright crest passes each loop (bottom turn stays pinned!).
  float pin = smoothstep(0.0, 0.18, frac);
  float xSway = sin(wavePhase + frac * 3.14159265) * 0.13 * waveDepth * crest * pin;
  float yFlex = -dist * 0.12 * waveDepth * crest * pin;
  float yBase = -0.56 + frac * hSpan;

  CoilTurn ct;
  ct.center = vec2(xSway, yBase + yFlex);
  ct.rx = baseRx * (1.0 + 0.2 * waveDepth * crest * pin);
  ct.ry = ct.rx * (0.3 + 0.045 * crest);
  ct.tilt = sin(wavePhase + frac * 2.2) * 0.24 * waveDepth * crest * pin;
  ct.crest = crest;
  ct.hStep = hStep;
  return ct;
}
// Exact analytical 3D helix half-arc coordinates:
// Front half climbs from (-rx, -0.25*hStep) to (+rx, +0.25*hStep);
// Back half climbs from (+rx, +0.25*hStep) to (-rx, +0.75*hStep), meeting turn i+1's front left end seamlessly!
vec2 cstHelixFrontQ(vec2 q, CoilTurn ct) {
  float nx = clamp(q.x / max(ct.rx, 1e-4), -1.0, 1.0);
  return vec2(q.x, q.y - 0.25 * ct.hStep * nx);
}
vec2 cstHelixBackQ(vec2 q, CoilTurn ct, float isTop) {
  float nx = clamp(q.x / max(ct.rx, 1e-4), -1.0, 1.0);
  float shift = isTop > 0.5 ? (0.25 * ct.hStep * nx) : ((0.5 - 0.25 * nx) * ct.hStep);
  return vec2(q.x, q.y - shift);
}
vec4 cstOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * The wide flat tabletop surface beneath the sprung tin coil, with a crisp bevelled front lip
 * and a rebound shimmer ring pulsing each time the traveling wave crest reaches the bottom turn!
 */
export const springTableBase = defineShape({
  name: 'spring-table-base',
  about:
    'A wide flat tabletop slab of c1 and c0 under the tin coil with a c2 rebound pulse ring when the wave crest strikes the bottom turn.',
  thin: '',
  params: {
    baseRx: 0.36,
    cycles: 2,
    waveDepth: 0.75,
    phase: 0,
  },
  glsl: `${COIL_GLSL}
vec4 shape(vec2 uv) {
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float cycles = floor(p_cycles + 0.5);
  float crestH = cycles > 0.5 ? (0.5 + 0.5 * cos(6.2831853 * (cycles * U + p_phase))) : 0.62;
  float hitTable = exp(-crestH * crestH * 14.0) * clamp(0.45 + 0.55 * p_waveDepth, 0.0, 1.4);

  // Generous flat tabletop lozenge cleanly tucked inside [-0.88, 0.88] so the coil stands unmistakably on a table!
  vec2 p = uv - vec2(0.0, -0.60);
  float padRx = min(0.82, max(0.64, p_baseRx * 2.05));
  float padRy = 0.20;
  vec2 qPad = vec2(p.x / max(padRx, 1e-4), p.y / max(padRy, 1e-4));
  // Softly squared-oval tabletop slab.
  vec2 qb = abs(qPad) - vec2(0.32, 0.18);
  float dTop = (length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0) - 0.68) * padRy;
  float topA = fillw(dTop, 0.1);

  // Thick front table edge thickness directly beneath the tabletop surface.
  vec2 pEdge = uv - vec2(0.0, -0.66);
  vec2 qEdge = vec2(pEdge.x / max(padRx, 1e-4), pEdge.y / max(padRy, 1e-4));
  vec2 qbe = abs(qEdge) - vec2(0.32, 0.18);
  float dEdge = (length(max(qbe, 0.0)) + min(max(qbe.x, qbe.y), 0.0) - 0.68) * padRy;
  float edgeA = fillw(dEdge, 0.1);

  // Subtle horizontal wood/metal tabletop grain lines.
  float grain = 0.92 + 0.14 * vnoise(vec2(p.x * 4.5 + p_phase * 5.0, p.y * 22.0));

  // Inner cast ring shadow right under the bottom wire loop.
  vec2 qSh = vec2(p.x / max(p_baseRx * 1.12, 1e-4), (p.y - 0.02) / max(p_baseRx * 0.34, 1e-4));
  float dSh = (length(qSh) - 1.0) * p_baseRx * 0.34;
  float shMask = fillw(dSh, 0.1) * topA;

  // Expanding table rebound shimmer ring pulsing in c2 (accent) whenever the crest hits the bottom turn!
  float ringR = p_baseRx * (1.06 + 0.56 * (1.0 - hitTable));
  float dPulse = cstEllipRing(p - vec2(0.0, 0.02), ringR, ringR * 0.31, 0.0);
  float pulseW = max((0.02 + 0.024 * hitTable) * mix(1.0, 1.25, flatMode), 0.85 * px) * hitTable;
  float pulseSoft = max(stroke(dPulse, pulseW), EDGE * 0.55 * halo(max(dPulse - pulseW * 0.5, 0.0), 0.055)) * hitTable;
  float pulseFlat = stroke(dPulse, max(pulseW, 0.85 * PIXEL)) * step(0.75 * px, pulseW);
  float pulseA = mix(pulseSoft, pulseFlat, flatMode) * topA;

  // Crisp front bevel rim line along the tabletop edge.
  float rimMask = fillw(abs(dTop + 0.018) - 0.01, 0.08) * topA;

  // Rich un-crushed c1 (secondary) tabletop, c0 (primary) bevel edge, c2 (accent) rebound ring.
  vec3 edgeCol = c1 * 0.58;
  vec3 topCol = c1 * (0.82 + 0.16 * smoothstep(-padRy, padRy, p.y)) * grain;
  topCol = mix(topCol, c1 * 0.56, shMask * 0.58);
  topCol = mix(topCol, c0 * 0.94, rimMask * 0.78);
  topCol = mix(topCol, c2, clamp(pulseA * 0.94, 0.0, 1.0));

  vec4 outCol = vec4(inked(edgeCol, dEdge), edgeA);
  outCol = cstOver(vec4(inked(topCol, dTop), topA), outCol);
  return outCol;
}`,
});

/**
 * The tall sprung helical tin wire coil: 4..8 stacked 3/4-projected pitched ribbon turns drawn
 * bottom-to-top with true back/front depth overlap (c1 secondary inner barrel, c0 primary polished
 * front tin wire, c2 accent energized bending crest turns). Loop strictly <= 8 iterations!
 */
export const tinCoilSpring = defineShape({
  name: 'tin-coil-spring',
  about:
    'A tall 4 to 8 turn sprung helical tin coil of c0 front wire and c1 shaded inner loops, flexing and lighting in c2 as a bright ripple runs down and back up.',
  thin: '',
  params: {
    turns: 6,
    hSpan: 1.08,
    baseRx: 0.36,
    gauge: 1.0,
    waveDepth: 0.75,
    cycles: 2,
    phase: 0,
  },
  glsl: `${COIL_GLSL}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_turns + 0.5), 4.0, 8.0);
  float cycles = floor(p_cycles + 0.5);
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float wavePhase = 6.2831853 * (cycles * U + p_phase);
  float crestH = cycles > 0.5 ? (0.5 + 0.5 * cos(wavePhase)) : 0.62;
  float halfW = max((0.028 + 0.016 * p_gauge) * mix(1.0, 1.15, flatMode), 1.15 * px);

  vec4 backAcc = vec4(0.0);
  vec4 frontAcc = vec4(0.0);

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      CoilTurn ct = cstTurnGeom(fi, n, p_hSpan, p_baseRx, p_waveDepth, crestH, wavePhase);
      vec2 q = rot2(ct.tilt) * (uv - ct.center);
      float isTop = step(n - 1.5, fi);
      float crestMix = mix(clamp(ct.crest * 0.94, 0.0, 1.0), smoothstep(0.32, 0.56, ct.crest), flatMode);

      // Back ascending helical half (qb.y >= 0).
      vec2 qb = cstHelixBackQ(q, ct, isTop);
      if (qb.y >= -0.015) {
        float dBack = cstEllipRing(qb, ct.rx, ct.ry, halfW);
        float backA = fillw(dBack, 0.08) * smoothstep(-0.015, 0.012, qb.y);
        float angB = atan(qb.y / max(ct.ry, 1e-4), qb.x / max(ct.rx, 1e-4));
        float shineB = pow(0.5 + 0.5 * cos(angB * 2.0 + 0.9), 2.2);
        float inkD = dBack * max(1.0, 0.14 / max(halfW, 1e-4));
        vec3 backCol = mix(c1 * (0.82 + 0.18 * shineB), c2 * 0.92, crestMix * 0.78);
        backAcc = cstOver(vec4(inked(backCol, inkD), backA), backAcc);
      }

      // Front ascending helical half (qf.y <= 0).
      vec2 qf = cstHelixFrontQ(q, ct);
      if (qf.y <= 0.015) {
        float dFront = cstEllipRing(qf, ct.rx, ct.ry, halfW);
        float frontA = fillw(dFront, 0.08) * (1.0 - smoothstep(-0.012, 0.015, qf.y));
        float angF = atan(qf.y / max(ct.ry, 1e-4), qf.x / max(ct.rx, 1e-4));
        float shineF = pow(0.5 + 0.5 * cos(angF * 2.0 + 0.9), 2.2);
        float inkD = dFront * max(1.0, 0.14 / max(halfW, 1e-4));
        vec3 frontCol = mix(c0 * (0.86 + 0.24 * shineF), c2 * (0.98 + 0.16 * shineF), crestMix);
        frontAcc = cstOver(vec4(inked(frontCol, inkD), frontA), frontAcc);
      }
    }
  }

  return cstOver(frontAcc, backAcc);
}`,
});

/**
 * Luminous specular wave-crest highlight overlay riding directly on the bending front helical wire turns
 * in c0 (core), c1 (accent) and c2 (primary), giving the traveling crest unmistakable brilliance!
 */
export const coilCrestHighlight = defineShape({
  name: 'coil-crest-highlight',
  about:
    'A bright traveling crest highlight of c0 and c1 riding along the bending helical coil loops as the ripple runs down and back up.',
  thin: '',
  params: {
    turns: 6,
    hSpan: 1.08,
    baseRx: 0.36,
    gauge: 1.0,
    waveDepth: 0.75,
    cycles: 2,
    phase: 0,
  },
  glsl: `${COIL_GLSL}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_turns + 0.5), 4.0, 8.0);
  float cycles = floor(p_cycles + 0.5);
  float flatMode = 1.0 - smoothstep(0.15, 0.3, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float wavePhase = 6.2831853 * (cycles * U + p_phase);
  float crestH = cycles > 0.5 ? (0.5 + 0.5 * cos(wavePhase)) : 0.62;
  float halfW = max((0.02 + 0.012 * p_gauge), 0.95 * px);

  float bestSoft = 0.0;
  float bestFlat = 0.0;
  float bestHot = 0.0;

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      CoilTurn ct = cstTurnGeom(fi, n, p_hSpan, p_baseRx, p_waveDepth, crestH, wavePhase);
      if (ct.crest > 0.14) {
        vec2 q = rot2(ct.tilt) * (uv - ct.center);
        vec2 qf = cstHelixFrontQ(q, ct);
        float frontMask = (1.0 - smoothstep(-0.015, 0.02, qf.y));
        float d = cstEllipRing(qf, ct.rx, ct.ry, halfW * ct.crest);
        float w = halfW * ct.crest;

        float softA = max(fillw(d, 0.1), EDGE * 0.78 * halo(max(d, 0.0), 0.095)) * ct.crest * frontMask;
        float flatA = fillw(d, 0.08) * step(0.45, ct.crest) * step(0.75 * px, w) * frontMask;

        bestSoft = max(bestSoft, softA);
        bestFlat = max(bestFlat, flatA);
        bestHot = max(bestHot, ct.crest * max(softA, flatA));
      }
    }
  }

  float a = mix(bestSoft, bestFlat, flatMode);
  vec3 col = mix(c1, c0, clamp(bestHot * 0.82, 0.0, 1.0));
  col = mix(col, c2, 0.12 * (1.0 - bestHot));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
