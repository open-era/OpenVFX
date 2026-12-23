// Custom shapes for light.air-race-pylon-turns: tapered striped course pylon, halo marker rings, apron pad, and apex beacon.
// All GLSL converts cleanly to WGSL (bounded loops <= 8, finite math, pure role colours, PLAY for loop stability).
import { defineShape } from '../core/define.ts';

/**
 * A tall tapered inflatable air-race course pylon carrying horizontal painted rings that light up one by one from the base
 * and brighten for an instant when an aircraft comes round.
 * c0 is lit painted ring glow (primary), c1 tapered pylon body & alternating stripes (secondary), c2 bright pass flash & sheen (core).
 */
export const racePylon = defineShape({
  name: 'light-pylon-column',
  about: 'A tall tapered air-race course pylon with sequential glowing painted rings and a pass-by flash.',
  thin: '',
  params: {
    hw: 0.72,
    hh: 1.4,
    halfH: 1.16,
    baseW: 0.42,
    stripes: 5,
    climb: 0.5,
    flash: 0,
    glow: 1,
    open: 1,
  },
  glsl: `float pylonSdf(vec2 p, float halfH, float curH, float baseW, float topW) {
  // Anchored at base (y = -halfH) rising by curH so closing telescopes cleanly down into the base pad.
  float h = clamp((p.y + halfH) / max(curH, 0.08), 0.0, 1.0);
  float w = mix(baseW, topW, pow(h, 0.88));
  float dx = abs(p.x) - w;
  float midY = -halfH + curH * 0.5;
  float dy = abs(p.y - midY) - curH * 0.5;
  float outside = length(max(vec2(dx, dy), 0.0));
  float inside = min(max(dx, dy), 0.0);
  return outside + inside - 0.035 * min(1.0, curH / max(halfH, 0.2));
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh);
  float sc = clamp(p_open, 0.0, 1.05);
  float curH = max(0.02, 2.0 * p_halfH * sc);
  float curW = p_baseW * (0.35 + 0.65 * sc);
  float topW = curW * 0.34;
  float d = pylonSdf(p, p_halfH, curH, curW, topW);
  float bodyA = fill(d * 2.1) * step(0.08, sc);

  float h = clamp((p.y + p_halfH) / max(curH, 0.08), 0.0, 1.0);
  float wHere = max(0.05, mix(curW, topW, pow(h, 0.88)));
  float xN = clamp(p.x / wHere, -1.0, 1.0);

  // Cylindrical inflatable volume shading (lit softly from upper-left, deeper shadow on right edge).
  float cyl = sqrt(max(0.05, 1.0 - xN * xN * 0.88));
  float sideLight = clamp(0.42 + 0.58 * cyl * (0.72 - 0.35 * xN), 0.22, 1.0);
  // Subtle curved perspective droop on horizontal painted bands so they visibly wrap around the cylinder!
  float wrapY = h - 0.018 * (1.0 - xN * xN);

  // Horizontal painted ring bands stacked from base (0) to apex (1).
  float nStripes = max(3.0, floor(p_stripes + 0.5));
  float bandCoord = clamp((wrapY - 0.06) / 0.84, 0.0, 1.0) * nStripes;
  float bandIdx = floor(bandCoord);
  float bandF = fract(bandCoord);
  // Crisp painted ring occupies the middle 56% of each stripe slot.
  float inBand = smoothstep(0.14, 0.22, bandF) * (1.0 - smoothstep(0.78, 0.86, bandF)) * step(0.06, wrapY) * step(wrapY, 0.90);

  // Sequential illumination from base upward: band i lights when climb passes (i + 0.5) / nStripes.
  float bandPos = (bandIdx + 0.5) / nStripes;
  float lit = smoothstep(bandPos - 0.12, bandPos + 0.04, p_climb);
  // Extra leading-edge highlight right as each ring clicks on.
  float clickEdge = exp(-pow(abs((bandPos - p_climb) * 8.5), 2.0)) * smoothstep(0.0, 0.1, p_climb) * (1.0 - smoothstep(0.95, 1.05, p_climb));

  // Unlit nylon pylon body (deep c1) + muted unlit painted stripes + glowing lit stripes (c0 -> c2).
  vec3 nylon = c1 * mix(0.32, 0.72, sideLight);
  vec3 unlitRing = mix(c1 * 0.52, c0 * 0.58, 0.45) * (0.55 + 0.45 * sideLight);
  float ringPower = clamp((0.55 + 0.45 * p_glow) * (0.72 + 0.55 * p_flash + 0.4 * clickEdge), 0.3, 1.6);
  vec3 litRing = mix(c0, c2, clamp(0.28 * sideLight + 0.52 * p_flash + 0.35 * clickEdge, 0.0, 0.92));

  vec3 bandRgb = mix(unlitRing, litRing, lit);
  vec3 col = mix(nylon, bandRgb, inBand);
  // Subtle vertical specular highlight running down the taut inflated nylon flank.
  float specStripe = exp(-pow(abs((xN + 0.34) * 4.5), 2.0)) * 0.24 * (0.6 + 0.4 * p_glow);
  col = mix(col, c2, clamp(specStripe + p_flash * inBand * 0.45, 0.0, 0.85));

  vec3 solidRgb = inked(col, d * 1.8);

  // Soft outer glow halo around the lit bands in soft themes, flaring cleanly on aircraft pass!
  float haloAmt = clamp((0.32 * lit + 0.55 * p_flash) * p_glow, 0.08, 0.92);
  float softHalo = EDGE * halo(max(d, 0.0), 0.16 * clamp(p_glow, 0.5, 1.5)) * haloAmt * (0.4 + 0.6 * inBand + 0.35 * p_flash) * step(0.08, sc);
  vec3 haloRgb = mix(c0, c2, clamp(0.35 * p_flash + 0.25 * clickEdge, 0.0, 0.7));

  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + haloRgb * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Projected luminous halo rings encircling the pylon at each stripe level, lighting up one by one from the base
 * and flaring crisply when the aircraft rounds the pylon.
 * c0 is halo ring glow (accent), c1 bright inner highlight (primary), c2 flash crest (core).
 */
export const pylonRings = defineShape({
  name: 'light-pylon-rings',
  about: 'Stacked luminous perspective marker rings encircling an air-race pylon and lighting up from the base.',
  thin: '',
  params: {
    hw: 1.35,
    hh: 1.45,
    halfH: 1.16,
    ringR: 0.82,
    stripes: 5,
    climb: 0.5,
    flash: 0,
    glow: 1,
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh);
  float sc = clamp(p_open, 0.0, 1.05);
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float nStripes = clamp(floor(p_stripes + 0.5), 3.0, 8.0);
  float pixUnit = PIXEL * p_hh;

  float bodyAcc = 0.0;
  float haloAcc = 0.0;
  float flashMix = 0.0;
  float curH = 2.0 * p_halfH * sc;

  // Bounded 8-step loop (WGSL-portable, no early break) evaluating each painted ring level anchored from base -halfH.
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float used = fi < nStripes ? step(0.08, sc) : 0.0;
    float frac = (fi + 0.5) / nStripes;
    float yLevel = -p_halfH + mix(curH * 0.09, curH * 0.89, frac);
    float taper = mix(1.0, 0.56, pow(frac, 0.82));
    float rx = p_ringR * taper * (0.35 + 0.65 * sc) * (1.0 + 0.14 * p_flash);
    float ry = rx * 0.24;

    float lit = smoothstep(frac - 0.12, frac + 0.04, p_climb) * used;
    float click = exp(-pow(abs((frac - p_climb) * 8.5), 2.0)) * used;
    float str = lit * clamp((0.55 + 0.45 * p_glow) * (0.72 + 0.58 * p_flash + 0.35 * click), 0.0, 1.5);

    vec2 ep = vec2(p.x / max(0.08, rx), (p.y - yLevel) / max(0.03, ry));
    float dEll = abs(length(ep) - 1.0) * ry;
    // Keep rings sleek and crisp in pixel art (never thick pancake stacks covering the painted pylon stripes).
    float wBase = (0.017 + 0.011 * p_flash + 0.005 * hard) * clamp(lit, 0.0, 1.0);
    float wLine = min(0.036, max(pixUnit * 0.45, wBase));
    float onRing = step(mix(0.04, 0.25, hard), lit) * used;

    // Emphasise the front-facing half of each ellipse slightly so the rings wrap convincingly around the pylon.
    float frontHalf = (1.0 - smoothstep(-0.35, 0.35, ep.y));
    float lineA = fill((dEll - wLine) * 3.0) * onRing * mix(clamp(str * (0.62 + 0.32 * frontHalf), 0.0, 0.92), 1.0, hard);
    float hA = EDGE * halo(max(dEll - wLine, 0.0), 0.08 + 0.045 * p_flash) * onRing * clamp(str * 0.46, 0.0, 0.7);

    bodyAcc = max(bodyAcc, lineA);
    haloAcc = max(haloAcc, hA);
    flashMix = max(flashMix, (p_flash * 0.7 + click * 0.5) * max(lineA, hA));
  }

  vec3 ringRgb = mix(c0, c1, 0.45);
  ringRgb = mix(ringRgb, c2, clamp(flashMix * 0.75, 0.0, 0.88));
  float a = bodyAcc + haloAcc * (1.0 - bodyAcc);
  vec3 rgb = (ringRgb * bodyAcc + mix(c0, c1, 0.35) * haloAcc * (1.0 - bodyAcc)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Airfield tarmac apron pad and painted turn-marker ring at the base of the race pylon.
 * c0 is tarmac pad (secondary), c1 painted turn border & chevron ticks (accent), c2 bounce light spill (primary).
 */
export const pylonPad = defineShape({
  name: 'light-pylon-pad',
  about: 'An airfield tarmac marker pad at the base of a race pylon with painted perimeter markings and glow spill.',
  thin: '',
  params: {
    hw: 1.35,
    hh: 0.42,
    padR: 1.05,
    spill: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh);
  vec2 ep = vec2(p.x / max(0.2, p_padR), p.y / max(0.08, p_padR * 0.28));
  float r = length(ep);
  float d = (r - 1.0) * p_padR * 0.28;
  float bodyA = fill(d * 2.2);

  // Subtle asphalt grain + painted outer safety stripe + dashed turn-direction ticks.
  float grain = vnoise(p * 10.0 + vec2(PLAY * 7.0, 1.9));
  float rimBand = smoothstep(0.76, 0.84, r) * (1.0 - smoothstep(0.92, 0.98, r));
  float ang = atan(ep.y, ep.x);
  float ticks = step(0.25, sin(ang * 8.0)) * rimBand;

  vec3 tarmac = c0 * clamp(0.36 + 0.16 * (1.0 - r) + (grain - 0.5) * 0.08, 0.22, 0.62);
  tarmac = mix(tarmac, c1, clamp(ticks * 0.85 + rimBand * 0.25, 0.0, 0.9));
  // Soft light spill from the pylon's glowing bands onto the apron pad.
  float pool = exp(-r * r * 2.2) * clamp(p_spill, 0.0, 1.5);
  tarmac = mix(tarmac, c2, clamp(pool * 0.62, 0.0, 0.78));

  vec3 solidRgb = inked(tarmac, d * 2.4);
  float softHalo = EDGE * halo(max(d, 0.0), 0.14) * clamp(0.2 + 0.35 * p_spill, 0.1, 0.65);
  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + mix(c1, c2, 0.45) * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Crisp aviation marker beacon crown at the apex of the course pylon.
 * c0 is beacon rim (accent), c1 hot beacon core (core/primary).
 */
export const tipBeacon = defineShape({
  name: 'light-pylon-beacon',
  about: 'A small aviation marker beacon atop an air-race pylon that brightens on each turn pass.',
  thin: '',
  params: {
    pulse: 0.6,
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = mix(0.36, 0.52, clamp(p_pulse, 0.0, 1.0));
  float d = r - rad;
  float bodyA = fill(d * 1.8);
  vec3 col = mix(c0, c1, smoothstep(rad, 0.0, r));
  vec3 solidRgb = inked(col, d * 1.6);
  float softHalo = EDGE * halo(max(d, 0.0), 0.42 * clamp(p_glow, 0.5, 1.5)) * clamp(0.45 + 0.55 * p_pulse, 0.2, 1.0);
  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + mix(c0, c1, 0.5) * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
