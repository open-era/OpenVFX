// Shapes for the bench supply constant-current limit switch: a seven-segment LED readout with
// multiplexed shutter dimming, flanking segmented LED current-limit bargraphs, and a chamfered
// instrument status halo.
import { defineShape } from '../core/define.ts';

const HEX_SEG_GLSL = `
// Exact signed distance to a chamfered horizontal hexagonal LED segment bar.
float sdHexBar(vec2 p, float halfLen, float thick) {
  vec2 q = abs(p);
  return max(q.y - thick, (q.x - halfLen + q.y) * 0.70710678);
}
`;

/**
 * A crisp seven-segment LED digit with a rolling multiplexed refresh shutter.
 * c0: lit segment body (primary), c1: hot filament core (core), c2: shuttered/recessed segment tone (secondary).
 */
export const sevenSegmentShutter = defineShape({
  name: 'tech-seven-segment-shutter',
  about:
    'A seven-segment LED digit with chamfered bars, adjustable segment gaps and a rolling multiplexed shutter sweep that dims each bar in turn.',
  params: {
    /** Gap between adjacent bars as a share of digit size. */
    gap: 0.12,
    /** How deeply the shuttered bar dims, 0..1. */
    depth: 0.65,
    /** Whole shutter sweeps per layer period. */
    cycles: 2,
    /** Per-play starting phase, 0..1. */
    phase: 0,
    /** Thickness multiplier (scales down to 0 on close). */
    thick: 1,
    /** Overall digit scale inside the quad. */
    scale: 1,
    /** Extra thickness boost for flat/chunky themes. */
    weight: 1,
  },
  thin: 'thick',
  glsl: `${HEX_SEG_GLSL}
// Returns (lit brightness 0..1, refresh-flare 0..1) for segment index idx against rolling sweep 0..7.
vec2 segState(float idx, float sweep, float depth) {
  float raw = mod(idx - sweep + 3.5, 7.0) - 3.5;
  float dip = exp(-raw * raw * 1.4) * depth;
  float lit = clamp(1.0 - dip, 0.06, 1.0);
  // Segment just behind the shutter slot snaps back with a brief hot refresh flare.
  float lead = raw + 1.25;
  float flare = exp(-lead * lead * 2.4) * depth;
  return vec2(lit, flare);
}

void accumSeg(
  float d,
  vec2 st,
  float t,
  float flatMode,
  inout float bestD,
  inout vec2 bestSt,
  inout float glowAcc
) {
  // On flat themes a shuttered segment slims clearly instead of fading to a translucent ghost.
  float dAdj = d + flatMode * (1.0 - st.x) * t * 0.42;
  if (dAdj < bestD) {
    bestD = dAdj;
    bestSt = st;
  }
  glowAcc = max(glowAcc, EDGE * (0.58 * st.x + 0.35 * st.y) * halo(max(d, 0.0), t * 2.4 + 0.045));
}

vec4 shape(vec2 uv) {
  if (p_thick <= 0.02) return vec4(0.0);
  // Classic forward seven-segment slant.
  vec2 p = uv / max(p_scale, 0.1);
  p.x -= p.y * 0.08;
  p.x += 0.015;

  float flatMode = 1.0 - smoothstep(0.05, 0.25, EDGE);
  float dx = 0.245;
  float hh = 0.265;
  float t = max(0.066 * p_weight * p_thick, PIXEL * 0.9 * step(0.05, p_thick));
  float gap = clamp(p_gap, 0.02, 0.22);
  float lh = max(0.075, dx - gap * 0.56);
  float lv = max(0.075, hh - gap * 0.56);

  float cyc = floor(p_cycles + 0.5);
  float sweep = fract(U * cyc + p_phase) * 7.0;

  // Seven classic bars (a..g) in cyclic refresh order around the digit, plus bottom-right decimal pip.
  float d0 = sdHexBar(p - vec2(0.0, 2.0 * hh), lh, t);
  float d1 = sdHexBar((p - vec2(dx, hh)).yx, lv, t);
  float d2 = sdHexBar((p - vec2(dx, -hh)).yx, lv, t);
  float d3 = sdHexBar(p - vec2(0.0, -2.0 * hh), lh, t);
  float d4 = sdHexBar((p - vec2(-dx, -hh)).yx, lv, t);
  float d5 = sdHexBar((p - vec2(-dx, hh)).yx, lv, t);
  float d6 = sdHexBar(p, lh, t);
  float dDot = length(p - vec2(dx + 0.145, -2.0 * hh)) - t * 0.92;

  float bestD = 10.0;
  vec2 bestSt = vec2(1.0, 0.0);
  float glowAcc = 0.0;

  accumSeg(d0, segState(0.0, sweep, p_depth), t, flatMode, bestD, bestSt, glowAcc);
  accumSeg(d1, segState(1.0, sweep, p_depth), t, flatMode, bestD, bestSt, glowAcc);
  accumSeg(d2, segState(2.0, sweep, p_depth), t, flatMode, bestD, bestSt, glowAcc);
  accumSeg(d3, segState(3.0, sweep, p_depth), t, flatMode, bestD, bestSt, glowAcc);
  accumSeg(d4, segState(4.0, sweep, p_depth), t, flatMode, bestD, bestSt, glowAcc);
  accumSeg(d5, segState(5.0, sweep, p_depth), t, flatMode, bestD, bestSt, glowAcc);
  accumSeg(d6, segState(6.0, sweep, p_depth), t, flatMode, bestD, bestSt, glowAcc);
  float dotLit = 0.65 + 0.35 * sin(6.2831853 * (U * max(cyc, 1.0) + p_phase));
  accumSeg(dDot, vec2(dotLit, dotLit * 0.4), t, flatMode, bestD, bestSt, glowAcc);

  float solid = fillw(bestD, 0.3);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = glowAcc * edgeFade;

  // Inner hot filament core inside lit bars; shuttered bars drop to recessed c2.
  float coreBand = smoothstep(0.0, -t * 0.82, bestD) * clamp(bestSt.x + bestSt.y * 0.45, 0.0, 1.0);
  vec3 litCol = mix(c0, c1, clamp(coreBand * mix(0.5, 0.78, EDGE) + bestSt.y * 0.35, 0.0, 1.0));
  vec3 dimCol = mix(c2 * 0.44, c0 * 0.5, 0.2);
  vec3 bodyCol = mix(dimCol, litCol, smoothstep(0.08, 0.88, bestSt.x));

  // Keep ink outline crisp and thin so toon/pixel bars stay bold and bright inside.
  float inkD = bestD * max(1.0, 0.14 / max(t, 0.005));
  vec3 inkedBody = inked(bodyCol, inkD);

  // Stay fully opaque in flat themes; allow subtle shutter opacity dip only on soft themes.
  float segAlpha = solid * mix(1.0, 0.4 + 0.6 * bestSt.x, EDGE);
  float cover = max(segAlpha, haloA);
  vec3 col = mix(c0, inkedBody, clamp(segAlpha / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});

/**
 * Symmetrical flanking vertical LED bargraphs that pulse at the constant-current limit.
 * c0: active LED bars (accent), c1: peak hot core (core), c2: recessed unlit slots (primary).
 */
export const ledBarGraph = defineShape({
  name: 'tech-led-bar-graph',
  about:
    'Flanking vertical segmented LED current-limit bargraphs that pulse with load pressure and hold a bright peak cap.',
  params: {
    /** Number of stacked LED segments per side (2..8). */
    bars: 5,
    /** Width multiplier for each bar column. */
    width: 1,
    /** Baseline meter fill level (0..1). */
    level: 0.75,
    /** Pulse amplitude around level. */
    pulseAmp: 0.2,
    /** Whole pulse cycles per period. */
    cycles: 2,
    /** Starting phase, 0..1. */
    phase: 0,
    /** Thickness multiplier (scales to 0 on close). */
    thick: 1,
    /** Extra weight for flat/chunky themes. */
    weight: 1,
  },
  thin: 'thick',
  glsl: `float sdChamferBox(vec2 p, vec2 b, float c) {
  vec2 q = abs(p) - b;
  float box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float diag = (abs(p.x) + abs(p.y) - (b.x + b.y - c)) * 0.70710678;
  return max(box, diag);
}

vec4 shape(vec2 uv) {
  if (p_thick <= 0.02) return vec4(0.0);
  float n = clamp(floor(p_bars + 0.5), 2.0, 8.0);
  float span = 1.14;
  float yMin = -0.57;
  float stepH = span / n;
  float k = clamp(floor((uv.y - yMin) / stepH), 0.0, n - 1.0);
  float yc = yMin + (k + 0.5) * stepH;

  float bx = 0.585;
  float bw = max(0.066 * p_width * p_weight * p_thick, PIXEL * 0.85 * step(0.05, p_thick));
  float bh = max(stepH * 0.36 * p_thick, PIXEL * 0.85 * step(0.05, p_thick));
  vec2 q = vec2(abs(uv.x) - bx, uv.y - yc);
  float d = sdChamferBox(q, vec2(bw, bh), min(bw, bh) * 0.32);

  // Dynamic pulsing meter level, slightly staggered between left and right banks.
  float cyc = floor(p_cycles + 0.5);
  float sideShift = uv.x < 0.0 ? 0.0 : 0.16;
  float wave = 0.5 + 0.5 * sin(6.2831853 * (U * cyc + p_phase + sideShift));
  float lvl = clamp(p_level + p_pulseAmp * (wave * 2.0 - 1.0), 0.12, 1.0);

  float barPos = (k + 0.5) / n;
  float lit = 1.0 - smoothstep(lvl - 0.12 / n, lvl + 0.12 / n, barPos);
  float peak = exp(-pow(abs((barPos - lvl) * n * 1.35), 2.0));

  float flatMode = 1.0 - smoothstep(0.05, 0.25, EDGE);
  float dAdj = d + flatMode * (1.0 - lit) * min(bw, bh) * 0.34;
  float solid = fillw(dAdj, 0.26);

  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * (0.52 * lit + 0.35 * peak) * halo(max(d, 0.0), 0.095 + 0.04 * p_width) * edgeFade;

  float coreBand = smoothstep(0.0, -min(bw, bh) * 0.82, dAdj);
  vec3 litCol = mix(c0, c1, clamp(coreBand * (0.42 + 0.5 * peak), 0.0, 1.0));
  vec3 offCol = c2 * 0.52;
  vec3 bodyCol = mix(offCol, litCol, smoothstep(0.15, 0.85, lit));

  float inkD = dAdj * max(1.0, 0.14 / max(min(bw, bh), 0.005));
  vec3 inkedBody = inked(bodyCol, inkD);

  float barAlpha = solid * mix(1.0, 0.36 + 0.64 * lit, EDGE);
  float cover = max(barAlpha, haloA);
  vec3 col = mix(c0, inkedBody, clamp(barAlpha / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});

/**
 * Chamfered octagonal active status bezel and corner lock brackets encircling the readout.
 * c0: status bezel collar (secondary), c1: active corner lock brackets & mode lamp pip (primary), c2: hot edge filament (core).
 */
export const ccStatusHalo = defineShape({
  name: 'tech-cc-status-halo',
  about:
    'A chamfered octagonal active status halo with corner brackets, top mode indicator pip and subtle perimeter scan.',
  params: {
    /** Outer horizontal half-size inside the quad. */
    radius: 0.85,
    /** Bezel rim thickness in quad units. */
    width: 0.048,
    /** Breathing/active pulse strength, 0..1.5. */
    pulse: 1,
    /** Whole perimeter scan turns per period (0 for calm). */
    sweep: 1,
    /** Starting phase, 0..1. */
    phase: 0,
    /** Thickness multiplier (scales to 0 on close). */
    thick: 1,
  },
  thin: 'thick',
  glsl: `float sdOctFrame(vec2 p, float rx, float ry, float cut) {
  vec2 q = abs(p);
  float box = max(q.x - rx, q.y - ry);
  float diag = (q.x + q.y - (rx + ry - cut)) * 0.70710678;
  return max(box, diag);
}

vec4 shape(vec2 uv) {
  if (p_thick <= 0.02) return vec4(0.0);
  float rx = p_radius;
  float ry = p_radius * 0.92;
  float cut = p_radius * 0.28;
  float w = max(p_width * p_thick, PIXEL * 0.85 * step(0.05, p_thick));

  float frameD = sdOctFrame(uv, rx, ry, cut);
  float dRing = abs(frameD) - w * 0.5;

  // Four crisp corner lock brackets sitting along the chamfered diagonals.
  vec2 aq = abs(uv);
  float dBracket = abs(frameD - w * 0.16) - w * 0.9;
  float cClip = max(rx * 0.54 - aq.x, ry * 0.46 - aq.y);
  float dCorner = max(dBracket, cClip);

  // Top & bottom center CC status lamp tabs anchored on the bezel.
  vec2 tabP = vec2(abs(uv.x), abs(uv.y) - ry);
  float dTab = max(tabP.x - 0.17 * p_thick, abs(tabP.y) - w * 0.95);

  float dAccent = min(dCorner, dTab);
  float dAll = min(dRing, dAccent);

  // Subtle perimeter scan pulse around the bezel (loops seamlessly with whole turns).
  float ang = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float sw = floor(p_sweep + 0.5);
  float scanDist = abs(fract(ang - U * sw - p_phase + 0.5) - 0.5);
  float scan = sw > 0.5 ? exp(-scanDist * scanDist * 26.0) : 0.35;

  float solidRing = fillw(dRing, 0.32);
  float solidAccent = fillw(dAccent, 0.32);
  float solid = max(solidRing, solidAccent);

  // Outer active halo bloom on soft themes only; tapered cleanly before quad edges.
  float edgeFade = 1.0 - smoothstep(0.88, 0.995, max(abs(uv.x), abs(uv.y)));
  float breath = 0.65 + 0.35 * clamp(p_pulse, 0.0, 1.5);
  float haloA = EDGE * (0.52 * breath + 0.28 * scan) * halo(max(dAll, 0.0), w * 2.7 + 0.12) * edgeFade;

  float accentMix = smoothstep(-0.015, 0.015, dRing - dAccent);
  float coreLine = smoothstep(w * 0.65, 0.0, abs(frameD)) * (0.35 + 0.55 * scan) * EDGE;
  vec3 baseCol = mix(c0, c1, accentMix);
  vec3 bodyCol = mix(baseCol, c2, clamp(coreLine, 0.0, 0.85));

  float inkD = dAll * max(1.0, 0.15 / max(w, 0.005));
  vec3 inkedBody = inked(bodyCol, inkD);

  float cover = max(solid, haloA);
  vec3 col = mix(c0, inkedBody, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});
