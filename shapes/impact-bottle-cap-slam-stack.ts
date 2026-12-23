// Shapes for impact.bottle-cap-slam-stack: a thick printed cardboard slammer disc winding back in tight circles
// across playground dirt, carving pale circular scuff arcs in the grit before snapping off.
//
// Written in clean WGSL-portable GLSL ES 3.00.
import { defineShape } from '../core/define.ts';

/**
 * Pale circular scuff arcs carved into the packed playground dirt by the winding cardboard slammer.
 * c0: packed dirt groove & ring shade (secondary), c1: bright pale grit scuff arcs (core), c2: kicked dust rim (accent).
 */
export const slammerDirtScuffs = defineShape({
  name: 'slammer-dirt-scuffs',
  about:
    'Concentric spiral scuff arcs scratched into playground dirt: c0 packed grit shadow, c1 pale scratched arcs, c2 dusty outer rim.',
  params: {
    /** Progress of the winding arcs being carved (0..1). */
    progress: 1,
    /** Outer scuff radius in quad half-size units. */
    radius: 0.76,
    /** Number of circular wind-up turns carved into the dirt (1..5). */
    turns: 2.5,
    /** Width and prominence multiplier of the scratched arcs, 0.3..2. */
    strength: 1,
    /** Per-play angle phase offset, 0..1. */
    phase: 0,
    /** 1 for flat/solid themes (crisp solid scratched tracks, zero alpha dithering); 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.1);
  float prog = clamp(p_progress, 0.0, 1.0);
  float on = step(0.02, prog);

  float len = length(uv);
  float ang = atan(uv.y, uv.x);
  float a0 = mod(ang - p_phase * TURN + TURN * 2.0, TURN) / TURN;

  float turns = clamp(p_turns, 1.0, 5.0);
  float str = clamp(p_strength, 0.25, 2.2);

  // Packed dirt scuff base grows cleanly by radius (no low-alpha checkerboard in pixel or pale beige in toon!).
  float growR = R * mix(0.95, 0.42 + 0.53 * smoothstep(0.0, 0.28, prog), S);
  float dPatch = len - growR * (0.95 + 0.04 * sin(ang * 5.0 + p_phase * 9.0));
  float patchEdge = fillw(dPatch, 0.22);
  float grain = vnoise(uv * 15.0 + vec2(4.2, 1.9));
  float patchAlpha = patchEdge * mix((0.46 + 0.16 * grain) * smoothstep(0.0, 0.16, prog), 1.0, S);

  // Bold continuous spiral scuff grooves scratched into the dirt as the slammer drags around each turn.
  float trackW = max(0.032 * (0.55 + 0.45 * str), 1.0 * PIXEL * S);
  float arcA = 0.0;
  float rimDustA = 0.0;

  for (int i = 0; i < 5; i += 1) {
    float fi = float(i);
    if (fi < turns) {
      float tAlong = fi + a0;
      float tFrac = tAlong / turns;
      // Smooth tapered start at tAlong=0 and crisp tapered leading carving edge at tFrac=prog (zero hard vertical seam).
      float startTaper = smoothstep(0.0, 0.10, tAlong);
      float headTaper = 1.0 - smoothstep(max(0.0, prog - 0.06), prog + 0.005, tFrac);
      float tipScale = startTaper * headTaper * step(tFrac, prog);
      float rTrack = R * (0.88 - 0.54 * clamp(tFrac, 0.0, 1.0));
      // Continuous organic wobble across turn wraps (function of continuous tAlong, never discontinuous fi).
      float wobble = 0.012 * sin(tAlong * TURN * 1.5);
      float wHere = trackW * (0.68 + 0.32 * (1.0 - tFrac)) * (0.35 + 0.65 * tipScale);
      float dTrack = abs(len - (rTrack + wobble)) - wHere;
      arcA = max(arcA, fillw(dTrack, 0.16) * step(0.04, tipScale));

      float dRim = abs(len - (rTrack + wobble + wHere * 1.12)) - wHere * 0.58;
      rimDustA = max(rimDustA, fillw(dRim, 0.16) * step(0.04, tipScale));
    }
  }
  // Keep all scratched arcs strictly inside the dirt patch so nothing pokes out on frame 1.
  arcA *= patchEdge;
  rimDustA *= patchEdge;

  // Soft gritty rim glow on glowing themes only, safely guarded from the quad border.
  float edgeGuard = (1.0 - smoothstep(0.85, 0.97, len));
  float glowA = (1.0 - S) * EDGE * 0.28 * str * halo(max(dPatch, 0.0), 0.10) * edgeGuard * smoothstep(0.0, 0.18, prog);

  float a = max(max(patchAlpha, max(arcA, rimDustA * 0.9)), glowA) * on * (1.0 - smoothstep(0.88, 0.98, len));

  // Color composition:
  // - c0 (secondary): deep packed playground dirt base so pale scratched arcs pop with strong contrast
  // - c2 (accent): kicked grit ridge bordering each carved circle
  // - c1 (core): bright pale chalk/grit scuff arc
  vec3 col = c0 * mix(0.54 + 0.26 * grain, 0.72 + 0.14 * step(0.5, grain), S);
  if (rimDustA > 0.35) {
    col = mix(col, c2, 0.82);
  }
  if (arcA > 0.35) {
    col = mix(col, c1, clamp(0.72 + 0.24 * str, 0.55, 0.96));
  }

  return vec4(inked(col, dPatch), clamp(a, 0.0, 1.0));
}`,
});

/**
 * A thick printed cardboard slammer disc with fluted rim notches, a bold retro graphic starburst face,
 * a spinning rim motion sheen, and a crisp thumb-press highlight on the edge.
 * c0: printed disc main face & outer bevel (primary), c1: rim highlight & thumb-press glint (core), c2: graphic wedges & inner ring (accent).
 */
export const cardboardSlammerDisc = defineShape({
  name: 'cardboard-slammer-disc',
  about:
    'Thick notched cardboard slammer disc: c0 printed rim and bevel, c2 bold graphic wedges, c1 spinning specular sheen and thumb indent.',
  params: {
    /** Disc radius in quad half-size units. */
    radius: 0.72,
    /** Current spin angle in turns (animated rapidly as the slammer winds up). */
    spin: 0,
    /** Number of grip notches around the printed rim (6..18). */
    notches: 12,
    /** Spin intensity 0..1 (widens rim motion gleam as the disc speeds up). */
    whine: 0.5,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.08);
  float len = length(uv);
  float ang = atan(uv.y, uv.x);

  // Fluted cardboard slammer rim notches rotating cleanly with p_spin so spin acceleration is unmistakable.
  float n = clamp(floor(p_notches + 0.5), 6.0, 18.0);
  float aSpin = ang - p_spin * TURN;
  float notchWave = 0.5 + 0.5 * cos(aSpin * n);
  float rimR = R * (0.94 + 0.06 * smoothstep(0.25, 0.75, notchWave));

  // Thick cardboard disc top face + subtle lower 3D cardboard thickness lip.
  float dTop = len - rimR;
  float dSide = length(uv - vec2(0.0, -0.06 * R)) - rimR * 0.99;
  float dAll = min(dTop, dSide);

  float topA = fillw(dTop, 0.18);
  float sideA = fillw(dSide, 0.18);

  // Retro printed slammer graphic rotating cleanly with aSpin.
  float rn = clamp(len / max(R, 0.05), 0.0, 1.2);
  float wedge = step(0.0, sin(aSpin * 6.0));
  float inFace = (1.0 - smoothstep(0.80, 0.84, rn));
  float inInnerRing = (1.0 - smoothstep(0.43, 0.46, rn)) * smoothstep(0.30, 0.34, rn);
  float inCenter = (1.0 - smoothstep(0.27, 0.30, rn));

  float rimBand = smoothstep(0.76, 0.82, rn) * (1.0 - smoothstep(0.95, 1.0, rn));

  // Spinning specular whine streak along the rim.
  float whine = clamp(p_whine, 0.0, 1.0);
  float streak = pow(0.5 + 0.5 * cos(ang * 2.0 - p_spin * TURN * 0.5), mix(6.0, 2.2, whine));
  float rimGleam = rimBand * streak * (0.35 + 0.65 * whine);

  // Thumb-press highlight oval near the upper-right rim.
  vec2 thumbP = (uv - vec2(0.44 * R, 0.22 * R)) / (vec2(0.24, 0.18) * R);
  float thumbA = (1.0 - smoothstep(0.65, 1.0, length(thumbP))) * (0.55 + 0.35 * whine);

  vec3 faceCol = mix(c0, c2, wedge * inFace * 0.85);
  faceCol = mix(faceCol, c2, inInnerRing * 0.9);
  faceCol = mix(faceCol, mix(c0, c1, 0.55), inCenter * 0.85);
  faceCol = mix(faceCol, mix(c0, c1, 0.4), rimBand * notchWave * 0.45);
  faceCol = mix(faceCol, c1, clamp(rimGleam * 0.82 + thumbA * 0.72, 0.0, 0.92));

  vec3 sideCol = c0 * 0.52;
  vec3 col = sideCol;
  if (topA > 0.35) {
    col = faceCol;
  }

  float edgeGuard = (1.0 - smoothstep(0.84, 0.97, len));
  float glowA = (1.0 - S) * EDGE * (0.28 + 0.36 * whine) * halo(max(dAll, 0.0), 0.11) * edgeGuard;
  float a = max(max(topA, sideA) * (1.0 - smoothstep(0.9, 0.99, len)), glowA);

  float inkD = dAll * 1.1;
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
