// Shapes for debuff.tilting-floor-slope-hex: a slanted ornate parlour rug with downhill cursed slope chevrons,
// an elongated crooked armchair shadow stretching along the slope, and a tufted plush parlour armchair creeping across.
// All three stay strictly inside their quads, scale ink outlines cleanly for flat themes, and convert to valid WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Tilted parlour rug & cursed floorboard patch with woven border trim and scrolling downhill slope-hex chevrons.
 * c0 = secondary deep floorboard border, c1 = primary woven parlour rug field, c2 = accent downhill slope chevrons.
 */
export const slopedParlourRug = defineShape({
  name: 'sloped-parlour-rug',
  about: 'A slanted parlour rug with woven border trim and scrolling cursed slope chevrons pointing downhill.',
  thin: '',
  params: {
    cycles: 1,
    tilt: 0.32,
    solid: 0,
  },
  glsl: `float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r, r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));

  // Ornate rectangular parlour rug with subtle fringed side edges.
  float rugD = sdRoundedBox(uv, vec2(0.84, 0.72), 0.1);
  float innerD = sdRoundedBox(uv, vec2(0.7, 0.56), 0.07);
  float borderMask = (1.0 - smoothstep(-0.02, 0.03, rugD)) * smoothstep(-0.02, 0.03, innerD);

  // Scrolling downhill slope-hex chevrons sliding along +x seamlessly every cycle.
  float scrollX = uv.x * 2.4 - u * cyc * 2.0;
  float chevWave = fract(scrollX - abs(uv.y) * 0.85);
  float chevLine = (1.0 - smoothstep(0.16, 0.32, abs(chevWave - 0.5))) * (1.0 - smoothstep(0.38, 0.54, abs(uv.y))) * (1.0 - smoothstep(0.54, 0.72, abs(uv.x)));
  // Subtle wood-plank grain stripes underneath the rug.
  float plank = 0.5 + 0.5 * cos(uv.y * 22.0);
  float steep = clamp(p_tilt * 1.8, 0.25, 1.2);

  if (p_solid > 0.5) {
    float mRug = fill(rugD);
    float mIn = fill(innerD);
    float mChev = step(0.45, chevLine) * mIn;
    vec3 col = mix(c0, c1, mIn);
    col = mix(col, c0 * 0.85, (1.0 - mIn) * mRug * step(0.6, plank) * 0.35);
    col = mix(col, c2, clamp(max(mChev, (1.0 - mIn) * mRug * step(0.55, cos(uv.x * 18.0)) * 0.45), 0.0, 1.0));
    float inkD = rugD * 1.3;
    return vec4(inked(col, inkD), mRug);
  }

  float quadSafe = (1.0 - smoothstep(0.76, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.98, abs(uv.y)));
  float aRug = (1.0 - smoothstep(-0.03, 0.06, rugD)) * 0.88;
  float aChev = chevLine * (0.45 + 0.42 * steep);
  vec3 col = mix(c1 * (0.86 + 0.16 * plank), c0, clamp(borderMask, 0.0, 1.0));
  col = mix(col, c2, clamp(aChev * 0.95 + borderMask * 0.28, 0.0, 1.0));
  float a = clamp(max(aRug, aChev * 0.65) * quadSafe, 0.0, 0.94);
  return vec4(col, a);
}`,
});

/**
 * Elongated crooked armchair shadow stretching along the slanted wall & floor as the slope steepens.
 * c0 = secondary deep crooked shadow silhouette, c1 = primary eerie hex penumbra, c2 = accent warp edge glint.
 */
export const stretchedChairShadow = defineShape({
  name: 'stretched-chair-shadow',
  about: 'A long skewed armchair shadow stretching across a slanted parlour wall as the floor slope steepens.',
  thin: '',
  params: {
    stretch: 1,
    tilt: 0.32,
    solid: 0,
  },
  glsl: `float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r, r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float st = clamp(p_stretch, 0.4, 1.9);
  float skew = clamp(p_tilt * 1.5, 0.12, 0.95);
  // Skew and stretch the shadow diagonally toward the steepened wall corner.
  vec2 p = vec2((uv.x - uv.y * skew * 0.65) / (0.65 + 0.25 * st), (uv.y + 0.08) / (0.68 + 0.22 * st));

  float backS = sdRoundedBox(p - vec2(0.0, 0.14), vec2(0.38, 0.44), 0.16);
  float armS = sdRoundedBox(p - vec2(0.0, -0.14), vec2(0.56, 0.22), 0.12);
  float dShad = min(backS, armS);
  float rimLine = (1.0 - smoothstep(0.0, 0.11, abs(dShad - 0.02)));

  if (p_solid > 0.5) {
    float mShad = fill(dShad);
    float mRim = fill(abs(dShad + 0.04) - 0.04) * mShad;
    vec3 col = mix(c0 * 0.42, c1 * 0.58, smoothstep(-0.4, 0.4, p.y));
    col = mix(col, c2 * 0.85, mRim * 0.42);
    float inkD = dShad * 1.3;
    return vec4(inked(col, inkD), mShad);
  }

  float quadSafe = (1.0 - smoothstep(0.72, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.98, abs(uv.y)));
  float aShad = (1.0 - smoothstep(-0.04, 0.14, dShad)) * (0.64 + 0.16 * st);
  float streak = 0.88 + 0.12 * cos((p.x + p.y) * 14.0);
  vec3 col = mix(c0 * 0.34, c1 * 0.62, clamp(smoothstep(-0.5, 0.5, p.y), 0.0, 1.0)) * streak;
  col = mix(col, c2, clamp(rimLine * 0.36, 0.0, 1.0));
  float a = clamp((aShad + rimLine * 0.12) * quadSafe, 0.0, 0.84);
  return vec4(col, a);
}`,
});

/**
 * Plush winged parlour armchair with tufted backrest, rolled armrests, plump cushion, and cabriole legs.
 * Rocks subtly as it creeps across the slanted rug in a slow tipsy arc.
 * c0 = primary plush velvet upholstery, c1 = secondary cushion shadow creases & wooden legs, c2 = accent brass piping & tuft buttons.
 */
export const plushArmchair = defineShape({
  name: 'plush-armchair',
  about: 'A plump tufted parlour armchair with rolled armrests and wooden legs creeping across a slanted floor.',
  thin: '',
  params: {
    cycles: 1,
    solid: 0,
  },
  glsl: `float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r, r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float u = clamp(U, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  // Subtle squash-and-rock bounce as the chair legs creep across the rug.
  float bounce = sin(u * 6.2831853 * cyc * 2.0);
  vec2 p = vec2(uv.x, uv.y - 0.025 * bounce);

  // Tall rounded tufted winged backrest.
  float backD = sdRoundedBox(p - vec2(0.0, 0.18), vec2(0.46, 0.44), 0.18);
  // Twin plump rolled armrests on left and right.
  float armL = sdRoundedBox(p - vec2(-0.48, -0.06), vec2(0.18, 0.26), 0.12);
  float armR = sdRoundedBox(p - vec2(0.48, -0.06), vec2(0.18, 0.26), 0.12);
  // Thick plump seat cushion & base skirt.
  float seatD = sdRoundedBox(p - vec2(0.0, -0.18), vec2(0.46, 0.19), 0.1);
  // Four short wooden legs tucked beneath the armchair (two outer front legs, two inner back legs).
  float legL = sdRoundedBox(p - vec2(-0.42, -0.52), vec2(0.075, 0.18), 0.03);
  float legR = sdRoundedBox(p - vec2(0.42, -0.52), vec2(0.075, 0.18), 0.03);
  float legsD = min(legL, legR);

  float bodyD = min(min(backD, seatD), min(armL, armR));
  float chairD = min(bodyD, legsD);

  // Classic 2x2 diamond-quilted Victorian backrest tufts & gilded rolled armrest piping (strictly theme roles).
  float b1 = length(p - vec2(-0.18, 0.34)) - 0.042;
  float b2 = length(p - vec2(0.18, 0.34)) - 0.042;
  float b3 = length(p - vec2(-0.18, 0.14)) - 0.042;
  float b4 = length(p - vec2(0.18, 0.14)) - 0.042;
  float tuftsD = min(min(b1, b2), min(b3, b4));
  float quiltCrease = (1.0 - smoothstep(0.0, 0.03, abs(abs(p.x) - abs(p.y - 0.24)))) * (1.0 - smoothstep(-0.04, 0.05, backD));
  float armRollL = length(p - vec2(-0.48, 0.06)) - 0.1;
  float armRollR = length(p - vec2(0.48, 0.06)) - 0.1;
  float rollsD = min(armRollL, armRollR);
  float piping = (1.0 - smoothstep(0.0, 0.045, abs(seatD + 0.035)));

  if (p_solid > 0.5) {
    float mChair = fill(chairD);
    float mLegs = fill(legsD);
    float mSeat = fill(seatD);
    float mArms = fill(min(armL, armR));
    float mTufts = fill(tuftsD);
    float mRolls = fill(rollsD);

    vec3 col = mix(c0, c1, mLegs);
    col = mix(col, c1 * 0.85, quiltCrease * 0.35);
    col = mix(col, c1 * 0.88, mArms * (1.0 - mRolls) * 0.55);
    col = mix(col, c0 * 1.12, mSeat * 0.65);
    col = mix(col, c2, clamp(max(max(mTufts, mRolls), step(0.45, piping) * mSeat * 0.8), 0.0, 1.0));
    float inkD = chairD * 1.25;
    return vec4(inked(col, inkD), mChair);
  }

  float quadSafe = (1.0 - smoothstep(0.78, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.98, abs(uv.y)));
  float aChair = (1.0 - smoothstep(-0.025, 0.05, chairD));
  float mLegs = (1.0 - smoothstep(-0.02, 0.04, legsD));
  float mArms = (1.0 - smoothstep(-0.02, 0.05, min(armL, armR)));
  float mSeat = (1.0 - smoothstep(-0.02, 0.05, seatD));
  float mTufts = (1.0 - smoothstep(-0.012, 0.035, tuftsD));
  float mRolls = (1.0 - smoothstep(-0.015, 0.045, rollsD));

  float velvetShade = smoothstep(-0.35, 0.52, p.y);
  vec3 col = mix(c1, c0, clamp(0.42 + 0.58 * velvetShade, 0.0, 1.0));
  col = mix(col, c1 * 0.78, quiltCrease * 0.38);
  col = mix(col, c1 * 0.82, mLegs * 0.92);
  col = mix(col, c0 * 1.12, mSeat * 0.55);
  col = mix(col, c1 * 0.9, mArms * (1.0 - mRolls) * 0.35);
  col = mix(col, c2, clamp(mTufts * 0.88 + mRolls * 0.82 + piping * 0.62, 0.0, 1.0));
  float a = clamp(aChair * 0.96 * quadSafe, 0.0, 0.98);
  return vec4(col, a);
}`,
});
