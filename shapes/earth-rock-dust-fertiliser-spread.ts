// Shapes for earth.rock-dust-fertiliser-spread: a ploughed bare-field soil patch with dusted pass streaks, a ragged
// billowing fan of crushed olivine rock dust erupting from a swinging boom, and the hopper-and-boom spreader assembly.
import { defineShape } from '../core/define.ts';

/** Ploughed field patch with parallel soil furrows and settled mineral dust streaks (draw with space: 'ground'). */
export const olivineDustBed = defineShape({
  name: 'olivine-dust-bed',
  about: 'A ploughed field patch dusted by a swinging spreader: c1 furrowed bare earth, c0 settled mineral powder bands and c2 fresh sunlit dust pass.',
  params: {
    /** Reach scale in uv (keep <= 0.84 to avoid quad border clipping). */
    radius: 0.8,
    /** Half angular spread of the swept dust swath in radians. */
    halfAngle: 0.88,
    /** Whole swing cycles per loop period. */
    cycles: 1.0,
    /** Density/richness of the settled mineral dust streaks. */
    density: 1.0,
    /** 1 for normal swinging sweep, 0 for calm reduced-motion mode. */
    motion: 1.0,
    /** Soft outer glow strength in soft-edged themes. */
    bloom: 0.38,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 pivot = vec2(0.0, -0.56);
  vec2 q = uv - pivot;
  float r = length(q);
  float ang = atan(q.y, q.x) - 1.5707963;
  ang = atan(sin(ang), cos(ang));

  float rad = max(p_radius, 0.08);
  float halfA = clamp(p_halfAngle, 0.25, 1.45);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float sweepAng = p_motion * halfA * 0.72 * sin(6.2831853 * cyc * U);

  float seedOff = fract(PLAY * 4.73) * 5.0;
  float grain = fbm(uv * 3.4 + vec2(seedOff, seedOff * 0.6));
  float fine = vnoise(uv * 8.5 + vec2(seedOff * 1.3, 1.7));

  // Broad organic ploughed field patch (rounded trapezoidal soil bed, never an umbrella canopy).
  float halfW = clamp((0.36 + 0.34 * halfA) * (rad / 0.8), 0.34, 0.78);
  vec2 bedP = uv - vec2(0.0, 0.08);
  vec2 boxQ = abs(bedP) - vec2(halfW, 0.54 * (rad / 0.8));
  float dBox = length(max(boxQ, 0.0)) + min(max(boxQ.x, boxQ.y), 0.0) - 0.14;
  float dBed = max(dBox + 0.12 * (grain - 0.5), length(uv) - 0.84);

  // Bold ploughed field furrows running across the soil bed + swept mineral pass streaks.
  float furrows = 0.5 + 0.5 * sin((uv.y + 0.12 * uv.x) * 24.0 + (grain - 0.5) * 1.3);
  float furrowRidge = fillw((0.52 - furrows) * 0.32, 0.18);
  float dens = clamp(p_density, 0.35, 2.0);

  // Dusted swath laid across the active boom sweep sector.
  float inSwath = smoothstep(halfA + 0.22, halfA - 0.12, abs(ang)) * smoothstep(0.22, 0.5, r) * smoothstep(rad * 1.35, rad * 0.85, r);
  float lag = abs(ang - sweepAng);
  float freshPass = (1.0 - smoothstep(0.06, 0.58, lag)) * inSwath;

  float powderMask = fillw((0.58 - 0.14 * dens - (0.58 * inSwath + 0.42 * grain)) * 0.4, 0.2);
  float freshMask = fillw((0.58 - (0.62 * freshPass + 0.22 * fine + 0.16 * furrows)) * 0.38, 0.18);

  // Rich c1 (furrowed bare field earth) -> c0 (settled olivine flour swath) -> c2 (fresh sunlit pass).
  vec3 col = mix(c1 * (0.78 + 0.32 * furrowRidge), c0, clamp(powderMask * 0.78, 0.0, 1.0));
  col = mix(col, c2, clamp(freshMask * 0.85, 0.0, 1.0));
  col *= 0.86 + 0.22 * furrows;

  float bodyA = fill(dBed);
  float quadFade = 1.0 - smoothstep(0.84, 0.96, length(uv));
  float glowA = EDGE * 0.26 * p_bloom * halo(max(dBed, 0.0), 0.09) * quadFade;
  return vec4(inked(col, dBed), max(bodyA, glowA));
}`,
});

/** Billowing ragged airborne fan of green-grey olivine flour erupting from the swinging nozzle bar. */
export const spreaderFan = defineShape({
  name: 'spreader-fan',
  about: 'A billowing, ragged airborne fan of crushed-rock powder flung outward from a swinging nozzle bar: c0 dense flour plume, c2 bright spray jets and c1 trailing dust wake.',
  params: {
    /** Outer reach inside quad (keep <= 0.84). */
    radius: 0.8,
    /** Half angular spread of the swinging motion in radians. */
    halfAngle: 0.88,
    /** Whole swing cycles per loop period. */
    cycles: 1.0,
    /** Density/thickness of the flung flour plume. */
    density: 1.0,
    /** 1 for swinging sweep, 0 for calm reduced-motion hold. */
    motion: 1.0,
    /** Soft outer glow strength in soft-edged themes. */
    bloom: 0.65,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 pivot = vec2(0.0, -0.56);
  vec2 q = uv - pivot;
  float r = length(q);
  float ang = atan(q.y, q.x) - 1.5707963;
  ang = atan(sin(ang), cos(ang));

  float rad = max(p_radius, 0.08);
  float halfA = clamp(p_halfAngle, 0.25, 1.45);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = 6.2831853 * cyc * U;
  float armAng = p_motion * halfA * 0.68 * sin(phase);
  // Aerodynamic whip lag: flung dust trails smoothly behind the swinging boom nozzle!
  float armVel = p_motion * cos(phase);
  float rFrac = clamp((r - 0.36) / max(rad * 0.86, 0.1), 0.0, 1.0);
  float wakeShift = -0.38 * armVel * rFrac * rFrac;
  float relAng = ang - armAng - wakeShift;

  float seedOff = fract(PLAY * 6.19) * 5.0;
  float tRad = r * 4.2 - 0.35 * sin(phase) - 0.35 * cos(phase);
  float n1 = fbm(vec2(relAng * 3.1 + seedOff, tRad + seedOff * 0.7));
  float n2 = vnoise(vec2(relAng * 6.8 - seedOff, r * 7.6 + 0.4 * cos(phase)));

  // Active plume widens slightly on each swing ("each swing widens the fan a little") and billows into ragged cloud puffs.
  float widen = 1.0 + 0.18 * p_motion * abs(sin(phase));
  float fanHalf = clamp((0.3 + 0.26 * halfA) * widen, 0.28, 0.88);
  float lobes = 0.12 * sin(relAng * 6.0 + 0.75 * sin(phase)) + 0.08 * cos(relAng * 10.0 - seedOff);
  float outerR = rad * 1.24 * (0.8 + lobes + 0.34 * (n1 - 0.5)) * (1.0 - 0.26 * pow(clamp(abs(relAng) / max(fanHalf, 0.1), 0.0, 1.0), 1.5));
  // Erupts forward from the nozzle rail at r = 0.40.
  float innerR = 0.4 + 0.04 * (n2 - 0.5);
  float dRad = max(r - outerR, innerR - r);
  float dAng = (abs(relAng) - fanHalf * (0.72 + 0.42 * (n1 - 0.5))) * max(r, 0.26);
  float dQuad = length(uv) - 0.84;
  float dFan = max(max(dRad, dAng), dQuad);

  // Striated powder spray jets fanning out from the nozzle bar.
  float jets = 0.5 + 0.5 * cos(relAng * 14.0 + (n1 - 0.5) * 2.5);
  float dens = clamp(p_density, 0.35, 2.0);
  float coreJet = smoothstep(fanHalf * 0.9, 0.04, abs(relAng)) * (1.0 - 0.3 * rFrac);
  float rayMask = fillw((0.51 - 0.12 * dens - (0.56 * jets * coreJet + 0.44 * n2)) * 0.36, 0.18);
  float wakeMask = fillw((0.48 - (0.56 * (1.0 - coreJet) + 0.44 * n1)) * 0.38, 0.2);

  // Compose c0 (primary olive flour) with c1 (secondary shaded dust wake) and c2 (accent sunlit spray jets).
  vec3 col = mix(c0, c1, clamp(wakeMask * 0.8, 0.0, 1.0));
  col = mix(col, c2, clamp(rayMask * 0.94, 0.0, 1.0));
  col *= 0.9 + 0.2 * n1;

  float bodyA = fill(dFan);
  float quadFade = 1.0 - smoothstep(0.84, 0.96, length(uv));
  float glowA = EDGE * 0.42 * p_bloom * halo(max(dFan, 0.0), 0.11) * quadFade;
  return vec4(inked(col, dFan), max(bodyA, glowA));
}`,
});

/** Mechanical swinging boom spreader arm, hopper chassis and wide spray nozzle rail (draw with space: 'ground'). */
export const boomArm = defineShape({
  name: 'boom-arm',
  about: 'A swinging spreader boom arm with hopper chassis and wide spray nozzle rail: c1 hopper box, c0 boom arm and c2 bright nozzle bar.',
  params: {
    /** Arm length in uv units. */
    length: 0.4,
    /** Half angular sweep of the boom in radians. */
    halfAngle: 0.88,
    /** Whole swing cycles per loop period. */
    cycles: 1.0,
    /** Width scale of the boom and nozzle rail. */
    width: 1.0,
    /** 1 for swinging motion, 0 for calm reduced-motion hold. */
    motion: 1.0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 pivot = vec2(0.0, -0.56);
  vec2 q = uv - pivot;

  float halfA = clamp(p_halfAngle, 0.25, 1.45);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float armAng = p_motion * halfA * 0.68 * sin(6.2831853 * cyc * U);

  float len = clamp(p_length, 0.2, 0.62);
  float w = clamp(p_width, 0.5, 1.8);

  // Grounded spreader hopper chassis at the pivot (stays level with the field while the boom swings).
  vec2 hopQ = abs(q - vec2(0.0, -0.02)) - vec2(0.14 * w, 0.095 * w);
  float dHopper = length(max(hopQ, 0.0)) + min(max(hopQ.x, hopQ.y), 0.0) - 0.025;

  // Rotate into boom-local coordinates where +y points straight along the swinging boom arm.
  vec2 loc = rot2(-armAng) * q;

  // Main boom shaft extending from y = 0 to y = len.
  vec2 shaftQ = vec2(abs(loc.x) - 0.042 * w, abs(loc.y - len * 0.5) - len * 0.5);
  float dShaft = length(max(shaftQ, 0.0)) + min(max(shaftQ.x, shaftQ.y), 0.0);

  // Transverse spreader nozzle rail at the tip (y = len).
  float barHalf = (0.16 + 0.06 * halfA) * w;
  vec2 barQ = vec2(abs(loc.x) - barHalf, abs(loc.y - len) - 0.036 * w);
  float dBar = length(max(barQ, 0.0)) + min(max(barQ.x, barQ.y), 0.0);

  float dAll = min(dHopper, min(dShaft, dBar));
  float a = fill(dAll);

  // Distinct colour zones: c1 hopper box, c0 boom shaft, c2 bright discharge nozzle rail.
  vec3 col = c0;
  col = mix(col, c1, 1.0 - smoothstep(-0.015, 0.015, dHopper - dShaft));
  col = mix(col, c2, 1.0 - smoothstep(-0.015, 0.015, dBar - min(dHopper, dShaft)));

  return vec4(inked(col, dAll), a);
}`,
});
