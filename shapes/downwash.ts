// Ground-space shapes for rotor downwash: concentric broken wind/dust wave arcs and organic flattened grass/wind streaks.
// Both shapes read U (0..1 per loop period) with whole-number wave beats and fixed PLAY angle so loops wrap seamlessly.
import { defineShape } from '../core/define.ts';

/**
 * Turbulent concentric rings of dust and high-pressure air rippling outward from a clear central eye.
 * Broken into surging curved wind arcs so it reads as rushing rotor wash rather than uniform target rings.
 * Soft themes (EDGE > 0.2) add a dusty ground air-wash glow; flat/pixel themes (EDGE <= 0.2) stay strictly solid.
 */
export const downwashWaves = defineShape({
  name: 'downwash-waves',
  about:
    'Surging concentric wind and dust wave arcs rippling outward on the floor from a clear centre. ' +
    'c0 is the main wave body, c1 the bright leading crest and c2 the trailing dust rim.',
  params: {
    /** Clear central eye radius as a share of the quad half-size. */
    eye: 0.24,
    /** Number of wave rings visible across the floor; rounded to a whole number. */
    waves: 3,
    /** Outward wave cycles per period; rounded to a whole number so the loop is seamless. */
    beats: 2,
    /** Band thickness as a share of wave spacing; flat themes also thin this input when fading. */
    width: 0.28,
    /** Rotational torque twist from the rotor blades; 0 is pure radial rings. */
    swirl: 0.35,
    /** Organic wind breakup along each ring (0 continuous ring, 1 surging broken wind arcs). */
    gust: 0.78,
    /** Per-play random angle 0..1 so each play has its own wind pockets while looping seamlessly. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float outer = 0.94;
  float span = max(outer - p_eye, 0.12);
  float radial = clamp((r - p_eye) / span, 0.0, 1.0);
  float env = smoothstep(0.0, 0.16, radial) * (1.0 - smoothstep(0.68, 1.0, radial));

  vec2 dir = uv / max(r, 0.0001);
  float ang = atan(uv.y, uv.x);
  float pAng = p_phase * 6.2831853;

  // Seamless angular noise on the unit circle (no atan seam) to break rings into rushing wind-gust arcs.
  float nA = vnoise(dir * 2.4 + vec2(mod(p_phase * 13.7, 19.0), 2.3));
  float nB = vnoise(dir * 4.6 + vec2(4.1, mod(p_phase * 11.3, 19.0)));

  float count = max(1.0, floor(p_waves + 0.5));
  float cycles = max(1.0, floor(p_beats + 0.5));

  // Staggered wave fronts modulated by angular wind gusts so rings surge outward organically.
  float torque = p_swirl * 0.26 * radial;
  float wavePos = radial * count - U * cycles + 0.22 * sin(ang * 2.0 + pAng + torque * 3.0) + (nA - 0.5) * 0.34 * p_gust;
  float f = fract(wavePos) - 0.5;
  float sp = span / count;

  // Angular wind-arc envelope: staggered with radial + swirl so arcs never stack into static spokes or closed bullseyes.
  float lobeA = 0.5 + 0.5 * cos(ang * 3.0 + pAng + radial * 5.2 + p_swirl * 2.4 * radial);
  float lobeB = 0.5 + 0.5 * cos(ang * 5.0 - pAng * 1.3 - radial * 3.8 + p_swirl * 1.8);
  float arcRaw = 0.54 * lobeA + 0.26 * lobeB + 0.45 * nA + 0.2 * (nB - 0.5);
  float arcMod = mix(1.0, smoothstep(0.32, 0.86, arcRaw), p_gust);

  // Taper arc ends smoothly while keeping broad wind crests where the gust peaks.
  float bandW = p_width * sp * 2.05 * env * arcMod;
  float dist = abs(f) * sp;
  float d = dist - bandW * 0.5;

  // Pixel-safe width cutoff so flat/pixel themes never produce broken dots or faint dither ghosts.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = mix(1.35 * px, 0.002, smoothstep(0.15, 0.3, EDGE));
  float alive = step(minW, bandW) * step(p_eye * 0.88, r) * step(r, outer + 0.02);

  float isSoft = smoothstep(0.2, 0.35, EDGE);
  float coreCov = fill(d) * alive;
  float softHalo = isSoft * 0.48 * halo(max(d, 0.0), bandW * 0.9 + 0.04) * env * arcMod * alive;
  // Subtle turbulent dust veil on soft themes only (zero on flat themes so flat-fades stays 100% crisp).
  float veil = isSoft * 0.22 * env * (0.45 + 0.55 * nB) * clamp(p_width * 3.2, 0.0, 1.0) * step(p_eye * 0.9, r) * step(r, outer);
  float cov = clamp(max(max(coreCov, softHalo), veil), 0.0, 1.0);

  // Leading outer crest catches c1, main gust body is c0, trailing air wake is c2.
  float lead = smoothstep(-0.3, 0.42, f / max(p_width * 0.85, 0.08));
  float trail = (1.0 - smoothstep(-0.32, 0.42, f / max(p_width * 0.85, 0.08)));
  vec3 col = mix(c0, c1, lead * 0.68);
  col = mix(col, c2, trail * 0.62 * (1.0 - lead));
  col = mix(c2, col, clamp(max(coreCov, softHalo) / max(cov, 0.0001), 0.0, 1.0));

  float inkD = d * max(1.0, 0.09 / max(bandW * 0.5, 0.0005));
  return vec4(inked(col, inkD), cov);
}`,
});

/**
 * Organic radial flattened grass and wind-shear streaks racing outward from the clear rotor eye.
 * Ripples outward in steady waves synchronized with `downwashWaves`, with irregular angular stagger
 * so it reads as wind-whipped grass and ground shear rather than uniform bicycle spokes.
 */
export const downwashStreaks = defineShape({
  name: 'downwash-streaks',
  about:
    'Flattened radial grass and wind-shear streaks rippling outward along the floor from a clear centre. ' +
    'c0 is the main streak colour, c1 its inner base and c2 its bright rushing tip.',
  params: {
    /** Clear central eye radius as a share of the quad half-size. */
    eye: 0.24,
    /** Number of radial streak lanes around the circle; rounded to a whole number. */
    spokes: 18,
    /** Outward ripple cycles per period; rounded to a whole number for seamless looping. */
    beats: 2,
    /** Width of each flattened streak; also thinned by flat themes on fade. */
    width: 0.44,
    /** Rotational torque shear bending the streaks gently along the rotor direction. */
    swirl: 0.35,
    /** Per-play random seed 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float outer = 0.95;
  float span = max(outer - p_eye, 0.12);
  float radial = clamp((r - p_eye) / span, 0.0, 1.0);
  float env = smoothstep(0.0, 0.13, radial) * (1.0 - smoothstep(0.76, 1.0, radial));

  float spokes = max(6.0, floor(p_spokes + 0.5));
  float cycles = max(1.0, floor(p_beats + 0.5));
  float cellA = 6.2831853 / spokes;

  // Gently curve the radial lanes with rotor torque while keeping exact 2*pi periodicity.
  float ang = atan(uv.y, uv.x) + p_swirl * 0.55 * radial + p_phase * 6.2831853;
  float turn = fract(ang / 6.2831853);
  float sector = floor(turn * spokes);
  float fracSector = fract(turn * spokes) - 0.5;

  // Per-spoke hashes for phase, length, and angular jitter so streaks read as organic wind-flattened grass.
  float seedKey = floor(p_phase * 73.0) + 1.0;
  float h1 = hash21(vec2(mod(sector, spokes), seedKey));
  float h2 = hash21(vec2(mod(sector, spokes) + 31.0, seedKey + 7.0));
  float h3 = hash21(vec2(mod(sector, spokes) + 67.0, seedKey + 13.0));
  float localA = (fracSector + (h3 - 0.5) * 0.36) * cellA;

  // Radial dash waves travelling outward with U, length modulated by gust pockets.
  float dashPos = radial * (1.6 + 0.55 * h2) - U * cycles + h1;
  float df = fract(dashPos) - 0.5;
  float dashLen = 0.22 + 0.2 * h2;
  float taper = clamp(1.0 - abs(df) / max(dashLen, 0.05), 0.0, 1.0);
  float radialDist = (abs(df) - dashLen) * (span * 0.54);

  // Soft themes draw sleek windswept shear streaks; flat/pixel themes keep bold readable strokes.
  float isSoft = smoothstep(0.2, 0.35, EDGE);
  float softSlim = mix(1.08, 0.68, isSoft);
  float halfW = p_width * softSlim * (0.036 + 0.042 * radial) * (0.28 + 0.72 * taper) * env * (0.7 + 0.5 * h2);
  float tanDist = abs(localA) * r - halfW;
  float d = max(tanDist, radialDist);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = mix(0.85 * px, 0.0018, smoothstep(0.15, 0.3, EDGE));
  float alive = step(minW, halfW) * step(p_eye * 0.92, r) * step(r, outer + 0.02);

  float coreCov = fillw(d, 0.14) * alive;
  float softGlow = isSoft * 0.32 * halo(max(d, 0.0), halfW * 1.1 + 0.018) * env * alive;
  float cov = clamp(max(coreCov, softGlow), 0.0, 1.0);

  float tip = smoothstep(-0.25, 0.45, df / max(dashLen, 0.05));
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.52, radial));
  col = mix(col, c2, tip * 0.4);

  float inkD = d * max(1.0, 0.085 / max(halfW, 0.0005));
  return vec4(inked(col, inkD), cov);
}`,
});
