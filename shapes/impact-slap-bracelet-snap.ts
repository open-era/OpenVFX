// Shapes for impact.slap-bracelet-snap: a curling spring-steel slap bracelet winding tightly in overlapping
// gleaming metallic turns with a hollow inner cuff shadow and sliding specular shine sweep.
//
// Written in clean WGSL-portable GLSL ES 3.00.
import { defineShape } from '../core/define.ts';

/**
 * The overlapping spiral coil of the curling slap bracelet tightening inward turn over turn.
 * c0: glossy metallic band body (primary), c1: bright sliding metallic glint (core), c2: retro edge stripe / overlapping trim (accent).
 */
export const slapBandCoil = defineShape({
  name: 'slap-band-coil',
  about:
    'Overlapping hollow metallic spiral coil that curls and tightens turn over turn: c0 steel body, c2 bold edge trim, c1 sliding specular glint.',
  params: {
    /** Outer coil radius in quad half-size units. */
    radius: 0.78,
    /** Wrap progress 0..1 as each new turn slides over the last. */
    wrap: 1,
    /** Tightening factor 0..1 (0 loose curling spiral, 1 snug layered coil with visible inter-turn seams). */
    tighten: 0.7,
    /** Number of overlapping coil turns (1.2..4.5). */
    turns: 2.5,
    /** Band thickness multiplier (0.5..1.8). */
    bandW: 1,
    /** Metallic glint brightness & sweep prominence (0.25..2). */
    glint: 1,
    /** Specular sheen sweep angle offset (in turns). */
    sheen: 0,
    /** Per-play start angle offset, 0..1. */
    phase: 0,
    /** 1 for flat/solid themes (crisp solid overlapping turns); 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.08);
  float wrap = clamp(p_wrap, 0.0, 1.0);
  float on = step(0.02, wrap);

  float len = length(uv);
  float ang = atan(uv.y, uv.x);
  float a0 = mod(ang - p_phase * TURN + TURN * 2.0, TURN) / TURN;

  float turns = clamp(p_turns, 1.0, 4.6);
  float tight = clamp(p_tighten, 0.0, 1.0);
  float bw = max(0.044 * clamp(p_bandW, 0.45, 1.9), 1.15 * PIXEL * S);
  float glintStr = clamp(p_glint, 0.2, 2.2);

  // Keep distinct radial spacing between turns even when snug so every overlapping loop reads clearly!
  float pitch = mix(bw * 2.85, bw * 1.55, tight);
  float rStart = R * mix(1.04, 0.90, tight);

  float bestA = 0.0;
  float bestD = 10.0;
  float bestEdge = 0.0;
  float bestTurn = 0.0;
  float bestTip = 0.0;

  // Fixed loop up to 5 turns for clean WGSL portability; later turns slide crisply over earlier ones.
  for (int i = 0; i < 5; i += 1) {
    float fi = float(i);
    if (fi < turns) {
      float tAlong = fi + a0;
      float tFrac = tAlong / turns;
      float startCap = smoothstep(0.0, 0.07, tAlong);
      float headCap = 1.0 - smoothstep(max(0.0, wrap - 0.06), wrap + 0.004, tFrac);
      float vis = startCap * headCap * step(tFrac, wrap);

      // Hollow bracelet center preserved (min radius 0.30 * R) while turns spiral snugly inward.
      float rLoop = max(R * 0.30, rStart - pitch * tAlong * 0.62);
      float halfW = bw * (0.52 + 0.48 * (0.35 + 0.65 * vis));
      float dBand = abs(len - rLoop) - halfW;
      float bandA = fillw(dBand, 0.16) * step(0.04, vis);

      if (bandA > bestA) {
        bestA = bandA;
        bestD = dBand;
        bestEdge = clamp((len - rLoop) / max(halfW, 1e-4), -1.0, 1.0);
        bestTurn = fi;
        // Highlight the leading rounded metal tab tip sliding over the previous turn!
        bestTip = smoothstep(max(0.0, wrap - 0.12), wrap - 0.02, tFrac) * step(tFrac, wrap);
      }
    }
  }

  // Sliding metallic specular highlight sweeping around the curled steel turns.
  float sheenAng = ang - (p_sheen + p_phase) * TURN;
  float spec1 = pow(0.5 + 0.5 * cos(sheenAng), 4.5);
  float spec2 = pow(0.5 + 0.5 * cos(sheenAng + 2.7), 8.0) * 0.65;
  float ridgeSpec = (1.0 - abs(bestEdge) * 0.65) * clamp((spec1 + spec2) * glintStr, 0.0, 1.0);

  // Retro slap-bracelet printed trim stripes & distinct dark bevel seam between turns:
  // - Centre strip in glossy c0 (primary), bold outer trim edges & alternating turns in c2 (accent)
  // - Crisp sliding metallic highlight & leading sliding tip flash in c1 (core)
  float trimStripe = smoothstep(0.46, 0.66, abs(bestEdge));
  float seamShade = smoothstep(0.76, 0.98, abs(bestEdge));
  float altTurn = mod(bestTurn, 2.0);
  vec3 col = mix(c0, c2, clamp(trimStripe * 0.8 + altTurn * 0.32, 0.0, 0.92));
  col *= mix(1.06, 0.58, seamShade);
  col = mix(col, c1, clamp(ridgeSpec * 0.88 + bestTip * 0.55 + (1.0 - smoothstep(0.0, 0.22, abs(bestEdge))) * 0.22 * glintStr, 0.0, 0.96));

  // Soft metallic gleam halo on glowing themes, safely guarded from the quad edge.
  float edgeGuard = (1.0 - smoothstep(0.84, 0.97, len));
  float glowA = (1.0 - S) * EDGE * (0.32 + 0.26 * glintStr) * halo(max(bestD, 0.0), 0.10) * edgeGuard * on;
  float a = max(bestA * (1.0 - smoothstep(0.9, 0.99, len)), glowA) * on;

  float inkD = bestD * max(1.0, 0.09 / max(bw * 0.5, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/**
 * Hollow inner cuff shadow ring & contact impact flash inside the curling slap bracelet.
 * c0: shadowed inner cuff lining (secondary), c1: crisp contact flash rim (core), c2: inner trim glow (accent).
 */
export const slapSnapCollar = defineShape({
  name: 'slap-snap-collar',
  about:
    'Hollow inner c0 bracelet cuff shadow ringed by c2 with a crisp c1 slap-contact arc flash.',
  params: {
    /** Outer radius of the inner cuff shadow band in quad half-size units. */
    radius: 0.54,
    /** Hollow inner hole radius in quad half-size units. */
    hole: 0.24,
    /** Contact flash brightness 0..1. */
    flash: 0.8,
    /** Contact flash angle in turns. */
    angle: 0.12,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.12);
  float H = clamp(p_hole, 0.04, R - 0.06);
  float len = length(uv);
  float ang = atan(uv.y, uv.x);

  // Hollow inner cuff annulus (open middle so the bracelet reads as a real hollow wrist band!).
  float dRing = max(len - R, H - len);
  float ringA = fillw(dRing, 0.2);

  // Rich inner cuff lining in c0 (secondary) shading deeper toward the hollow inside edge.
  float radialT = clamp((len - H) / max(R - H, 0.04), 0.0, 1.0);
  vec3 col = mix(c0 * 0.55, c0, 0.35 + 0.65 * radialT);
  // Crisp c2 (accent) inner lip bevel.
  float innerLip = 1.0 - smoothstep(0.0, 0.26, radialT);
  col = mix(col, c2, innerLip * 0.52);

  // Contact snap highlight sweeping along the cuff rim where the band strikes.
  float fl = clamp(p_flash, 0.0, 1.0);
  float arcHit = pow(0.5 + 0.5 * cos(ang - p_angle * TURN), 3.0) * fl;
  col = mix(col, c1, clamp(arcHit * 0.85, 0.0, 0.92));

  float edgeGuard = (1.0 - smoothstep(0.85, 0.97, len));
  float glowA = (1.0 - S) * EDGE * 0.32 * (0.4 + 0.6 * fl) * halo(max(dRing, 0.0), 0.11) * edgeGuard;
  float a = max(ringA * mix(0.84, 1.0, S), glowA) * (1.0 - smoothstep(0.9, 0.99, len));

  float inkD = dRing * max(1.0, 0.1 / max((R - H) * 0.5, 1e-4));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
