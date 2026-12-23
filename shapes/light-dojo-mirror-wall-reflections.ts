// Shapes for light.dojo-mirror-wall-reflections: a long dojo mirror wall with framed vertical panels,
// hanging paper lamps, their doubled reflections softened by evening haze, and polished floor sheen.
// All time motion reads U in integer cycles so looping layers join seamlessly.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdLantern(vec2 q, vec2 rad) {
  // Graceful barrel-oval paper lantern profile, slightly pinched at top and bottom caps.
  float ny = clamp(q.y / max(rad.y, 0.01), -1.0, 1.0);
  float pinch = 1.0 - 0.22 * ny * ny;
  vec2 scaled = vec2(q.x / max(pinch, 0.4), q.y);
  return sdRoundBox(scaled, rad, min(rad.x, rad.y) * 0.72);
}
vec4 overPremul(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * Framed architectural mirror wall: deep evening tinted glass panels divided by wooden mullions,
 * timber frame rails, subtle per-panel tilt shading, and a slow diagonal glass gloss sweep.
 * c0: glass body (secondary), c1: frame & specular sheen (accent), c2: warm interior wash (primary).
 */
export const dojoMirrorPanels = defineShape({
  name: 'dojo-mirror-panels',
  about: 'Framed row of vertical dojo mirror wall panels with mullions, rails and diagonal glass sheen.',
  params: {
    panels: 4,
    tilt: 0.35,
    haze: 0.55,
    open: 1,
    sweep: 1,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  vec2 halfWall = vec2(0.92, 0.84 * op);
  float dOuter = sdRoundBox(uv, halfWall, 0.025);
  float frameW = 0.055;
  vec2 halfGlass = max(halfWall - vec2(frameW, frameW * 1.25), vec2(0.02));
  float dGlass = sdBox(uv, halfGlass);

  float outerMask = fill(dOuter);
  float glassMask = fill(dGlass);
  if (outerMask < 0.002 && EDGE < 0.2) return vec4(0.0);

  // Vertical glass panel columns and wooden seams.
  float nPanels = clamp(floor(p_panels + 0.5), 2.0, 6.0);
  float gx = (uv.x / max(halfGlass.x, 0.05)) * 0.5 + 0.5;
  float gy = (uv.y / max(halfGlass.y, 0.05)) * 0.5 + 0.5;
  float panelPos = gx * nPanels;
  float panelIdx = clamp(floor(panelPos), 0.0, nPanels - 1.0);
  float panelLocal = fract(panelPos);
  float seamDist = min(panelLocal, 1.0 - panelLocal) * (2.0 * halfGlass.x / nPanels);
  float seamW = max(0.018, PIXEL * 0.8);
  float insideEdge = step(0.03, gx) * step(gx, 0.97);
  float seamMask = fillw(seamDist - seamW, 0.22) * glassMask * insideEdge;

  // Per-panel subtle tilt reflection angle variation.
  float panelHash = hash21(vec2(panelIdx + 1.7, floor(p_phase * 37.0) + 3.1));
  float tiltGrad = clamp(0.45 + (gy - 0.5) * 0.65 + p_tilt * 0.28 * (panelLocal - 0.5) + (panelHash - 0.5) * 0.18, 0.0, 1.0);

  // Tinted evening mirror glass (darkened c0 so foreground lamps and reflections contrast cleanly in all themes).
  float horizonBand = exp(-pow(abs((gy - 0.58 + p_tilt * 0.08) * 2.8), 2.0));
  vec3 glassCol = mix(c0 * 0.36, c0 * 0.64, tiltGrad);
  glassCol = mix(glassCol, mix(c0 * 0.55, c2 * 0.68, 0.42), horizonBand * (0.22 + 0.28 * p_haze));

  // Diagonal specular mirror sheen: one slow sweeping highlight + crisp per-panel static reflection bevel.
  float sweepPos = fract(U * p_sweep + p_phase) * 3.0 - 1.5;
  float sheenCoord = uv.x * 0.78 - uv.y * (0.42 + 0.28 * p_tilt) - sweepPos;
  float sheenMain = abs(sheenCoord) - 0.065;
  float sheenThin = abs(sheenCoord - 0.13) - 0.022;
  float staticGlint = abs((panelLocal - 0.28) - (gy - 0.5) * (0.38 + 0.24 * p_tilt)) - 0.045;
  float sweepA = fillw(min(sheenMain, sheenThin), 0.32) * (p_flat > 0.5 ? 0.52 : 0.46);
  float staticA = fillw(staticGlint, 0.32) * (p_flat > 0.5 ? 0.24 : 0.18);
  float sheenA = max(sweepA, staticA) * glassMask;

  // Frame rails: top timber lintel, bottom baseboard rail, side stiles, and inner trim line.
  float frameMask = clamp(outerMask - glassMask * 0.98, 0.0, 1.0);
  float innerBevel = stroke(dGlass - 0.012, 0.01) * outerMask;
  vec3 frameCol = mix(c1 * 0.62, c1 * 0.96, clamp(0.35 + 0.55 * gy, 0.0, 1.0));
  frameCol = mix(frameCol, c2 * 0.9, innerBevel * 0.4);

  vec3 col = mix(glassCol, mix(glassCol, c1, 0.68), sheenA);
  col = mix(col, frameCol * 0.82, seamMask);
  col = mix(col, frameCol, frameMask);

  // Subtle rim bloom in soft themes, crisp ink outline in flat themes.
  float bloom = EDGE * 0.2 * halo(max(dOuter, 0.0), 0.1) * (1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y))));
  float glassAlpha = p_flat > 0.5 ? 1.0 : mix(0.84, 0.92, p_haze * 0.4 + sheenA * 0.4);
  float bodyA = max(frameMask * outerMask, max(seamMask, glassMask * glassAlpha));
  float a = max(bodyA, bloom);

  vec3 finalRgb = mix(c0 * 0.7, inked(col, dOuter), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

/**
 * Doubled reflections of the paper lamps inside the mirror panels:
 * draws a crisp primary mirrored row plus a deeper recessed echo row shifted by panelTilt and reflectionDepth,
 * subtly masked by panel mullions so they sit authentically behind the glass.
 * c0: reflected lamp glow (accent), c1: warm band core (primary), c2: deeper echo tint (secondary).
 */
export const dojoReflectedLamps = defineShape({
  name: 'dojo-reflected-lamps',
  about: 'Doubled and recessed paper lamp reflections inside a mirror wall, softened by evening haze.',
  params: {
    count: 4,
    panels: 4,
    spacing: 1,
    lampScale: 1,
    tilt: 0.35,
    depth: 0.5,
    haze: 0.55,
    open: 1,
    breathe: 1,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  vec2 halfGlass = vec2(0.865, 0.77 * op);
  float dGlass = sdBox(uv, halfGlass);
  float clipGlass = fillw(dGlass, 0.18);
  if (clipGlass < 0.002) return vec4(0.0);

  // Subtle vertical mullion occlusion so reflections break naturally across mirror panel seams.
  float nPanels = clamp(floor(p_panels + 0.5), 2.0, 6.0);
  float gx = (uv.x / max(halfGlass.x, 0.05)) * 0.5 + 0.5;
  float panelLocal = fract(gx * nPanels);
  float seamDist = min(panelLocal, 1.0 - panelLocal) * (2.0 * halfGlass.x / nPanels);
  float insideEdge = step(0.03, gx) * step(gx, 0.97);
  float seamCut = 1.0 - 0.78 * fillw(seamDist - max(0.015, PIXEL * 0.7), 0.2) * insideEdge;

  float cnt = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float maxSpan = 0.68 * min(1.0, 0.56 + 0.11 * cnt);
  float span = min(0.72, maxSpan * clamp(p_spacing, 0.55, 1.35) / 1.35 * 1.18);

  // Primary reflection sits clearly ABOVE/BEHIND the foreground row (-0.30 -> +0.05..+0.24) with clean room below the top rail.
  // panelTilt shifts reflections diagonally across the mirror wall; reflectionDepth pushes them deeper.
  vec2 shift1 = vec2(p_tilt * (0.14 + 0.1 * p_depth), 0.34 + 0.13 * p_depth + p_tilt * 0.08);
  vec2 shift2 = vec2(p_tilt * (0.24 + 0.16 * p_depth), 0.50 + 0.18 * p_depth + p_tilt * 0.12);

  float hazeWide = 1.0 + p_haze * (p_flat > 0.5 ? 0.32 : 0.72);
  vec2 rad1 = vec2(0.076 * p_lampScale * hazeWide, 0.132 * p_lampScale * (0.86 - 0.12 * p_depth));
  vec2 rad2 = vec2(0.052 * p_lampScale * (1.0 + p_haze * 0.4), 0.092 * p_lampScale * (0.7 - 0.14 * p_depth));

  vec4 acc = vec4(0.0);

  // Subtle horizontal warm connecting bridge behind the primary reflection row when evening haze rises.
  if (p_haze > 0.05) {
    float bandY = -0.30 + shift1.y;
    float dy = abs(uv.y - bandY);
    float bandH = rad1.y * (0.52 + 0.45 * p_haze) * op;
    float xMask = 1.0 - smoothstep(span + rad1.x * 0.8, span + rad1.x * 2.2, abs(uv.x - shift1.x));
    if (p_flat > 0.5) {
      float dBridge = sdRoundBox(uv - vec2(shift1.x, bandY), vec2(span + rad1.x * 0.45, bandH * 0.28), 0.025);
      float brA = fillw(dBridge, 0.25) * step(0.35, p_haze);
      acc = overPremul(vec4(mix(c2, c0, 0.65), brA), acc);
    } else {
      float brA = exp(-pow(dy / max(bandH, 0.03), 2.0)) * xMask * (0.18 + 0.34 * p_haze);
      acc = overPremul(vec4(mix(c0, c1, 0.45), brA), acc);
    }
  }

  // Deeper recessed 2nd reflection echo row (mirror lamp stack depth).
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float frac = cnt > 1.5 ? (fi / (cnt - 1.0)) * 2.0 - 1.0 : 0.0;
      float pulse = 0.88 + 0.12 * p_breathe * sin(6.2831853 * U + fi * 1.4 + p_phase * 6.2831853);
      vec2 pos2 = vec2(frac * span, -0.30) + shift2;
      vec2 q2 = uv - pos2;
      float d2 = sdLantern(q2, rad2 * vec2(1.0, op));
      float a2 = p_flat > 0.5
        ? fillw(d2, 0.28) * step(0.26, p_depth)
        : max(fillw(d2, 0.45) * (0.34 + 0.28 * p_depth), EDGE * 0.32 * halo(max(d2, 0.0), 0.11 + 0.08 * p_haze));
      vec3 col2 = mix(c2, c0, 0.45 + 0.2 * pulse);
      acc = overPremul(vec4(col2, a2 * (0.55 + 0.35 * p_depth)), acc);
    }
  }

  // Primary doubled reflection row inside the glass.
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float frac = cnt > 1.5 ? (fi / (cnt - 1.0)) * 2.0 - 1.0 : 0.0;
      float lHash = hash21(vec2(fi + 3.1, floor(p_phase * 43.0) + 1.7));
      float bob = (lHash - 0.5) * 0.07;
      float pulse = 0.88 + 0.12 * p_breathe * sin(6.2831853 * U + fi * 1.15 + p_phase * 6.2831853 + 0.6);
      vec2 pos1 = vec2(frac * span, -0.30 + bob * 0.8) + shift1;
      vec2 q1 = uv - pos1;

      vec2 r1 = rad1 * vec2(1.0, op);
      float d1 = sdLantern(q1, r1);
      float bodyA = fillw(d1, 0.35);

      // Reflected cap bars so the twin clearly reads as a lantern.
      vec2 capR = vec2(r1.x * 0.55, max(0.016 * p_lampScale * op, PIXEL * 0.55));
      float dCap = min(sdBox(q1 - vec2(0.0, r1.y * 0.9), capR), sdBox(q1 + vec2(0.0, r1.y * 0.9), capR));
      float capA = fillw(dCap, 0.25);

      // Inner warm heart of the reflected lantern.
      float coreR = length(q1 / max(r1 * vec2(0.55, 0.62), vec2(0.01)));
      float inner = p_flat > 0.5 ? fillw((coreR - 0.72) * min(r1.x, r1.y), 0.25) : (1.0 - smoothstep(0.0, 1.05, coreR));

      float glowA = p_flat > 0.5 ? 0.0 : EDGE * (0.48 + 0.26 * p_haze) * halo(max(d1, 0.0), 0.14 + 0.12 * p_haze);
      float a1 = max(bodyA * (p_flat > 0.5 ? 1.0 : 0.86), glowA);
      vec3 col1 = mix(c0, c1, inner * (0.58 + 0.24 * pulse));
      // Delicate horizontal rib shading on reflected lantern.
      float ny = q1.y / max(r1.y, 0.02);
      float ribD = min(abs(ny), min(abs(ny - 0.45), abs(ny + 0.45))) * r1.y;
      float ribM = fillw(ribD - max(0.007, PIXEL * 0.4), 0.25) * bodyA;
      col1 = mix(col1, c2 * 0.8, ribM * (0.42 * (1.0 - p_haze * 0.55)));

      acc = overPremul(vec4(col1, a1), acc);
      acc = overPremul(vec4(c2 * 0.85, capA * (p_flat > 0.5 ? 1.0 : 0.72)), acc);
    }
  }

  return vec4(acc.rgb, acc.a * clipGlass * seamCut);
}`,
});

/**
 * Evening condensation haze veil gathering across the mirror glass:
 * softens the upper reflected zone into a warmer glowing band without hiding the lanterns.
 * c0: haze band warmth (accent), c1: luminous highlight (primary), c2: cool mist edge (secondary).
 */
export const dojoGlassHaze = defineShape({
  name: 'dojo-glass-haze',
  about: 'Cool-evening condensation haze veil across mirror panels that warms and softens reflections.',
  params: {
    haze: 0.55,
    tilt: 0.35,
    open: 1,
    breathe: 1,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float hz = clamp(p_haze, 0.0, 1.0);
  if (op < 0.02 || hz < 0.01) return vec4(0.0);

  vec2 halfGlass = vec2(0.865, 0.77 * op);
  float dGlass = sdBox(uv, halfGlass);
  float clipGlass = fillw(dGlass, 0.18);
  if (clipGlass < 0.002) return vec4(0.0);

  // Tilted evening condensation band straddling the middle-upper mirror glass.
  float bandY = 0.08 + p_tilt * 0.11 + uv.x * p_tilt * 0.06;
  float breath = 1.0 + 0.1 * p_breathe * sin(6.2831853 * U + p_phase * 6.2831853);
  float bandHalfH = (0.09 + 0.18 * hz) * op * breath;

  float ang = 6.2831853 * U;
  vec2 nCoord = vec2(uv.x * 2.6 + 0.22 * cos(ang), (uv.y - bandY) * 3.8 + 0.22 * sin(ang)) + p_phase * 7.0;
  float mist = fbm(nCoord);

  float dy = abs(uv.y - bandY);
  if (p_flat > 0.5) {
    // Flat themes: warm evening condensation band lying smoothly behind the reflected lanterns (drawn under reflectedLamps).
    float w1 = (mist - 0.5) * 0.09;
    float dBand = abs(uv.y - (bandY + 0.04) + w1 * 0.5) - (0.04 + 0.14 * hz) * op;
    float dEdge = abs(uv.y - (bandY - 0.14 - 0.06 * hz) - w1 * 0.6) - max(0.018 + 0.022 * hz, PIXEL * 0.65);
    float mBand = fillw(dBand, 0.28) * step(abs(uv.x), 0.78);
    float mEdge = fillw(dEdge, 0.25) * step(abs(uv.x + (p_phase - 0.5) * 0.2), 0.56 + 0.16 * hz);
    float m = max(mBand, mEdge);
    vec3 col = mix(c2 * 0.85, mix(c0, c1, 0.45), mBand);
    return vec4(col, m * clipGlass);
  }

  // Soft themes: refined silky condensation haze band (max 0.52 alpha so lamps stay readable behind and in front).
  float coreBand = exp(-pow(dy / max(bandHalfH * 0.7, 0.02), 2.0));
  float wideVeil = exp(-pow(dy / max(bandHalfH * 1.55, 0.04), 2.0));
  float xFade = 1.0 - smoothstep(0.66, 0.86, abs(uv.x));
  float a = (coreBand * 0.34 + wideVeil * (0.14 + 0.2 * mist)) * (0.3 + 0.7 * hz) * xFade * clipGlass;
  vec3 col = mix(c2, c0, smoothstep(0.15, 0.75, coreBand + mist * 0.3));
  col = mix(col, c1, coreBand * coreBand * 0.45);
  return vec4(col, clamp(a, 0.0, 0.54));
}`,
});

/**
 * Hero foreground row of hanging Japanese paper lanterns (chōchin) in front of the mirror wall:
 * hanging cords, lacquered wooden caps, lower silk tassel, ribbed barrel paper body and warm candle core.
 * c0: lantern paper (primary), c1: hot inner candle core (core), c2: ribs, caps & tassels (accent).
 */
export const dojoPaperLamps = defineShape({
  name: 'dojo-paper-lamps',
  about: 'Row of hanging paper lanterns with wooden caps, bamboo ribs, tassels and glowing candle cores.',
  params: {
    count: 4,
    spacing: 1,
    lampScale: 1,
    open: 1,
    breathe: 1,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  float cnt = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float maxSpan = 0.68 * min(1.0, 0.56 + 0.11 * cnt);
  float span = min(0.72, maxSpan * clamp(p_spacing, 0.55, 1.35) / 1.35 * 1.18);

  // Generous hero lantern proportions so every lantern reads unmistakably even at 96px.
  vec2 rad = vec2(0.104 * p_lampScale, 0.205 * p_lampScale);
  float cordTop = 0.83 * op;

  vec4 acc = vec4(0.0);

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float frac = cnt > 1.5 ? (fi / (cnt - 1.0)) * 2.0 - 1.0 : 0.0;
      float lHash = hash21(vec2(fi + 3.1, floor(p_phase * 43.0) + 1.7));
      float sway = 0.014 * p_breathe * sin(6.2831853 * U + fi * 1.55 + p_phase * 6.2831853);
      float bob = (lHash - 0.5) * 0.1;
      float glowPulse = 0.86 + 0.14 * p_breathe * sin(6.2831853 * U * 2.0 + fi * 2.2 + p_phase * 6.2831853);
      vec2 lPos = vec2(frac * span + sway, -0.30 + bob);
      vec2 q = uv - lPos;

      vec2 bodyRad = vec2(rad.x * (0.28 + 0.72 * op), rad.y * op);
      float dBody = sdLantern(q, bodyRad);
      float bodyA = fillw(dBody, 0.34);

      // Slender hanging cord from top wooden rail down to top cap.
      float capY = bodyRad.y * 0.94;
      float cordSpan = max(0.02, (cordTop - lPos.y) - capY);
      float dCord = sdBox(q - vec2(0.0, capY + 0.5 * cordSpan), vec2(max(0.007, PIXEL * 0.45), 0.5 * cordSpan));
      float cordA = fillw(dCord, 0.2);

      // Top and bottom lacquered caps.
      vec2 capRad = vec2(bodyRad.x * 0.62, max(0.026 * p_lampScale * op, PIXEL * 0.7));
      float dCapTop = sdRoundBox(q - vec2(0.0, capY), capRad, 0.008);
      float dCapBot = sdRoundBox(q + vec2(0.0, capY), capRad, 0.008);
      float dCaps = min(dCapTop, dCapBot);
      float capA = fillw(dCaps, 0.26);

      // Delicate dangling tassel below the bottom cap.
      float tasselH = 0.068 * p_lampScale * op;
      float dTassel = sdBox(q + vec2(-sway * 0.6, capY + capRad.y + tasselH * 0.5), vec2(max(0.013, PIXEL * 0.6), tasselH * 0.5));
      float tasselA = fillw(dTassel, 0.25);

      // Hot inner candle flame core (tall glowing oval).
      float coreR = length(q / max(bodyRad * vec2(0.56, 0.68), vec2(0.01)));
      float coreMask = p_flat > 0.5
        ? fillw((coreR - 0.78) * min(bodyRad.x, bodyRad.y), 0.26)
        : (1.0 - smoothstep(0.0, 1.12, coreR));

      // Three crisp horizontal bamboo ribs across the lantern paper.
      float ny = q.y / max(bodyRad.y, 0.02);
      float ribDist = min(abs(ny), min(abs(ny - 0.45), abs(ny + 0.45))) * bodyRad.y;
      float ribMask = fillw(ribDist - max(0.009, PIXEL * 0.48), 0.25) * bodyA;

      // Soft radial lantern halo on soft themes (contained so individual lamps stay clearly separated).
      float haloA = p_flat > 0.5 ? 0.0 : EDGE * (0.48 * glowPulse) * halo(max(dBody, 0.0), 0.19 * p_lampScale);

      // Subtle dark-tinted edge line on soft themes too so lanterns stay crisp over light backdrops.
      float paperRim = stroke(dBody, 0.014) * (1.0 - p_flat);
      vec3 bodyCol = mix(c0, c1, clamp(coreMask * (0.76 + 0.2 * glowPulse), 0.0, 1.0));
      bodyCol = mix(bodyCol, c2 * 0.72, ribMask * 0.62);
      bodyCol = mix(bodyCol, c2 * 0.55, paperRim * 0.48);
      vec3 bodyInked = inked(bodyCol, dBody * 1.25);

      vec3 capCol = inked(c2 * 0.82, dCaps * 1.4);
      vec3 trimCol = c2 * 0.85;

      acc = overPremul(vec4(c0, haloA), acc);
      acc = overPremul(vec4(trimCol, max(cordA, tasselA) * (p_flat > 0.5 ? 1.0 : 0.85)), acc);
      acc = overPremul(vec4(bodyInked, bodyA), acc);
      acc = overPremul(vec4(capCol, capA), acc);
    }
  }

  return acc;
}`,
});

/**
 * Polished hardwood dojo floor strip lying in front of the mirror wall (drawn with space: 'ground').
 * Shows horizontal lacquered floorboards catching broad, soft oval lamp reflections directly under each lamp.
 * c0: primary lamp spill (primary), c1: deep floor tone (secondary), c2: specular wax highlight (accent).
 */
export const dojoFloorSheen = defineShape({
  name: 'dojo-floor-sheen',
  about: 'Polished dojo floorboard deck catching broad lamp reflections beneath the mirror wall.',
  params: {
    count: 4,
    spacing: 1,
    lampScale: 1,
    tilt: 0.35,
    haze: 0.55,
    open: 1,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  vec2 halfFloor = vec2(0.91, 0.78 * op);
  float dFloor = sdRoundBox(uv, halfFloor, 0.1);
  float floorMask = fillw(dFloor, 0.28);
  if (floorMask < 0.002) return vec4(0.0);

  float cnt = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float maxSpan = 0.68 * min(1.0, 0.56 + 0.11 * cnt);
  float span = min(0.72, maxSpan * clamp(p_spacing, 0.55, 1.35) / 1.35 * 1.18);

  // Horizontal hardwood plank grooves across the polished deck.
  float ny = (uv.y / max(halfFloor.y, 0.05)) * 0.5 + 0.5;
  float plankFrac = fract(ny * 3.0);
  float grooveD = min(plankFrac, 1.0 - plankFrac) * (2.0 * halfFloor.y / 3.0);
  float grooveMask = fillw(grooveD - max(0.024, PIXEL * 0.7), 0.22) * step(0.06, ny) * step(ny, 0.94);

  // Broad rounded lamp light pools on the polished wood (never sharp spikes).
  float pool = 0.0;
  float glint = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float frac = cnt > 1.5 ? (fi / (cnt - 1.0)) * 2.0 - 1.0 : 0.0;
      float xCenter = frac * span + p_tilt * 0.06 * (1.0 - ny);
      vec2 pRad = vec2((0.12 + 0.04 * p_haze) * p_lampScale, 0.56 * op);
      vec2 pq = uv - vec2(xCenter, 0.12 * op);
      if (p_flat > 0.5) {
        float dPool = sdRoundBox(pq, pRad, min(pRad.x, pRad.y) * 0.85);
        float dGlint = sdRoundBox(pq - vec2(0.0, 0.12 * op), pRad * vec2(0.48, 0.58), min(pRad.x, pRad.y) * 0.4);
        pool = max(pool, fillw(dPool, 0.28));
        glint = max(glint, fillw(dGlint, 0.25));
      } else {
        float ell = length(pq / max(pRad, vec2(0.02)));
        pool = max(pool, exp(-ell * ell * 1.6));
        glint = max(glint, exp(-ell * ell * 4.5));
      }
    }
  }

  // Polished hardwood deck base (deep c1) illuminated by warm lamp pools (c0) and specular wax glints (c2).
  vec3 woodCol = mix(c1 * 0.42, c1 * 0.62, ny);
  vec3 col = mix(woodCol, c0 * 0.92, clamp(pool * 0.82, 0.0, 1.0));
  col = mix(col, c2, clamp(glint * 0.7, 0.0, 1.0));
  col = mix(col, c1 * 0.26, grooveMask * 0.68);

  float deckA = p_flat > 0.5 ? floorMask : floorMask * clamp(0.32 + 0.55 * pool + 0.15 * ny, 0.0, 0.86);
  vec3 finalRgb = inked(col, dFloor);
  return vec4(finalRgb, deckA);
}`,
});
