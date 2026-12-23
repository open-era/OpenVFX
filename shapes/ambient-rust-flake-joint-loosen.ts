// Shapes for ambient.rust-flake-joint-loosen: a weathered iron warden chest cuirass with armored shoulders, curved
// gorget collar, peeling leaf-like rust scales exposing smooth bare-metal patches beneath, and an organic floor
// drift of fallen curled rust chips on the flagstones.
import { defineShape } from '../core/define.ts';

/**
 * Forged iron warden breastplate (`cuirass`) with rounded pauldron shoulders, U-shaped gorget neckline, raised
 * central breastplate ridge, articulated waist lames, and prominent curling leaf-like rust scales peeling outward
 * (`p_curl`, `p_phase`) to reveal pale smooth bare iron (`c2`) underneath the mottled rust crust (`c0`) on dark
 * forged plate (`c1`).
 */
export const cuirassPlate = defineShape({
  name: 'cuirass-plate',
  about: 'A weathered iron warden chest cuirass with pauldrons, curling rust scales and exposed bare-metal patches.',
  params: {
    curl: 1.0,
    tint: 1.0,
    phase: 0.0,
    bloom: 0.65,
  },
  glsl: `vec4 shape(vec2 uv) {
  float curl = clamp(p_curl, 0.25, 2.0);
  float tint = clamp(p_tint, 0.25, 1.9);
  float ph = p_phase * 6.2831853;

  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);

  // Broad armored chest torso tapering cleanly to the waist (y = -0.35), flaring slightly into a pointed waist fauld.
  float torsoW = 0.5 + 0.14 * smoothstep(-0.35, 0.32, y) - 0.12 * smoothstep(0.32, 0.64, y)
               + 0.06 * (1.0 - smoothstep(-0.58, -0.32, y)) - 0.22 * (1.0 - smoothstep(-0.76, -0.5, y));
  float topY = 0.62 - 0.18 * (1.0 - smoothstep(0.0, 0.36, ax));
  float botY = -0.74 + 0.28 * ax;
  float dxT = ax - torsoW;
  float dyT = max(y - topY, botY - y);
  float dTorso = length(max(vec2(dxT, dyT), 0.0)) + min(max(dxT, dyT), 0.0) - 0.035;

  // Rounded armored shoulder pauldrons capping the upper-left and upper-right joints.
  vec2 shP = vec2(ax - 0.56, y - 0.34);
  float dShoulder = length(shP * vec2(1.05, 1.15)) - 0.24;
  float dPlate = min(dTorso, dShoulder);

  // U-shaped armored gorget collar rim at the top neck opening + shoulder/waist joint rivets.
  float dCollar = abs(length(vec2(ax, y - 0.62) * vec2(0.88, 1.15)) - 0.26) - 0.035;
  float dRivet1 = length(vec2(ax - 0.56, y - 0.38)) - 0.056;
  float dRivet2 = length(vec2(ax - 0.44, y - 0.02)) - 0.044;
  float dRivet3 = length(vec2(ax - 0.36, y + 0.38)) - 0.042;
  float dRivets = min(dRivet1, min(dRivet2, dRivet3));

  // Curved articulated lame seams across the lower chest & raised vertical medial keel.
  float seam1 = abs(y - (0.04 - 0.14 * ax * ax)) - 0.016;
  float seam2 = abs(y - (-0.32 - 0.12 * ax * ax)) - 0.016;
  float dSeam = min(seam1, seam2);
  float dKeel = abs(x) - 0.028;

  // Non-periodic organic oxide patina (3 rotated domain-warped wave layers — zero regular polka dots!).
  vec2 wuv = uv + 0.09 * vec2(sin(y * 5.2 + 0.7), cos(x * 4.8 - 1.1));
  float pat = 0.5
    + 0.24 * sin(wuv.x * 6.3 + wuv.y * 4.1 + 0.4)
    + 0.16 * sin(wuv.x * 11.7 - wuv.y * 8.9 + 2.1)
    + 0.10 * sin(wuv.x * 3.1 + wuv.y * 13.4 - 1.3);

  // Four peeling rust scale patches across the chest & pauldrons: each curls outward in staggered wave order,
  // exposing a smooth pale bare-metal patch beneath while the curled leaf-like flake projects out from the rim.
  float w1 = 0.5 + 0.5 * sin(ph);
  float w2 = 0.5 + 0.5 * sin(ph + 1.5708);
  float w3 = 0.5 + 0.5 * sin(ph + 3.1416);
  float w4 = 0.5 + 0.5 * sin(ph + 4.7124);

  vec2 c1p = vec2(-0.34, 0.28);
  vec2 c2p = vec2(0.32, 0.18);
  vec2 c3p = vec2(-0.22, -0.18);
  vec2 c4p = vec2(0.24, -0.32);

  float r1 = 0.17 + 0.04 * curl * w1;
  float r2 = 0.16 + 0.04 * curl * w2;
  float r3 = 0.16 + 0.04 * curl * w3;
  float r4 = 0.15 + 0.04 * curl * w4;

  float dBare1 = length((uv - c1p) * vec2(1.0, 1.35)) - r1;
  float dBare2 = length((uv - c2p) * vec2(1.05, 1.3)) - r2;
  float dBare3 = length((uv - c3p) * vec2(0.95, 1.35)) - r3;
  float dBare4 = length((uv - c4p) * vec2(1.1, 1.25)) - r4;
  float dBare = min(min(dBare1, dBare2), min(dBare3, dBare4));

  // Curled dry-leaf flake tabs peeling outward from each bare patch edge (including projecting slightly past shoulder/chest edge).
  vec2 off1 = vec2(-0.11 * curl * (0.35 + 0.65 * w1), -0.04 * curl * w1);
  vec2 off2 = vec2(0.11 * curl * (0.35 + 0.65 * w2), -0.05 * curl * w2);
  vec2 off3 = vec2(-0.09 * curl * (0.35 + 0.65 * w3), -0.06 * curl * w3);
  vec2 off4 = vec2(0.09 * curl * (0.35 + 0.65 * w4), -0.05 * curl * w4);

  float dLip1 = max(length((uv - (c1p + off1)) * vec2(1.15, 1.55)) - r1 * 0.88, -(dBare1 + 0.035));
  float dLip2 = max(length((uv - (c2p + off2)) * vec2(1.15, 1.55)) - r2 * 0.88, -(dBare2 + 0.035));
  float dLip3 = max(length((uv - (c3p + off3)) * vec2(1.15, 1.55)) - r3 * 0.88, -(dBare3 + 0.035));
  float dLip4 = max(length((uv - (c4p + off4)) * vec2(1.15, 1.55)) - r4 * 0.88, -(dBare4 + 0.035));
  float dLips = min(min(dLip1, dLip2), min(dLip3, dLip4));

  float plateA = fill(dPlate);
  float lipA = fill(dLips);
  float bareA = fill(dBare) * plateA;
  float rivetA = fill(dRivets) * plateA;
  float collarA = fill(dCollar / 0.08) * plateA * step(0.32, y);
  float seamA = fill(dSeam / 0.045) * plateA;
  float keelA = fill(dKeel / 0.08) * plateA * fill(abs(y + 0.02) - 0.44);

  float solidA = max(plateA, lipA);
  float dAll = min(dPlate, dLips);
  float edgeFade = (1.0 - smoothstep(0.84, 0.96, ax)) * (1.0 - smoothstep(0.84, 0.96, abs(y)));
  float glowA = EDGE * p_bloom * 0.44 * halo(max(dAll, 0.0), 0.14) * edgeFade;
  float cover = max(solidA, glowA);

  // Forged iron base in c1 (secondary), mottled ochre rust patina in c0 (primary), bare brushed steel & highlights in c2 (accent).
  float rustMask = clamp(smoothstep(0.32, 0.76, pat + 0.28 * (tint - 1.0)) * (0.34 + 0.44 * tint), 0.0, 0.9);
  vec3 ironCol = mix(c1, c0, EDGE < 0.2 ? step(0.46, rustMask) * 0.82 : rustMask);
  // Subtle directional armor curvature highlight across the chest dome.
  float domeLight = smoothstep(-0.55, 0.45, -x * 0.55 + y * 0.75) * 0.3;
  ironCol = mix(ironCol, c2, clamp(domeLight + keelA * 0.65 + collarA * 0.55, 0.0, 0.85));
  ironCol = mix(ironCol, c1 * 0.58, seamA * 0.72);

  // Bright pale exposed bare metal where the rust scales have curled away.
  float steelSheen = 0.58 + 0.42 * smoothstep(-0.35, 0.4, x + y);
  vec3 bareCol = mix(c2, c0, (1.0 - steelSheen) * 0.22);
  vec3 col = mix(ironCol, bareCol, bareA * clamp(1.12 - 0.22 * tint, 0.6, 1.0));

  // Curled leaf-like rust lips stand out crisply in c0 with rim contrast.
  vec3 lipCol = inked(mix(c0, c2, 0.22), dLips * 1.15);
  col = mix(col, lipCol, lipA * 0.96);
  // Shoulder & chest joint rivets.
  vec3 rivetCol = inked(mix(c2, c0, 0.25), dRivets * 1.15);
  col = mix(col, rivetCol, rivetA);

  vec3 solidRgb = inked(col, dPlate * 1.15);
  vec3 rgb = mix(c0, solidRgb, clamp(solidA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Organic drift of fallen curled rust scales and fine oxide dust scattered on the stone floor beneath the cuirass
 * (`space: 'ground'`).
 */
export const flakePile = defineShape({
  name: 'flake-pile',
  about: 'An organic stone-floor scatter of shed rust flakes, oxide grit and pale bare-metal chips beneath a flaking cuirass.',
  params: {
    spread: 1.0,
    tint: 1.0,
    bloom: 0.42,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sp = clamp(p_spread, 0.4, 1.85);
  float tint = clamp(p_tint, 0.25, 1.9);

  // Soft natural oval bed of settled oxide dust (organic wobble, no star spikes or polka dots).
  vec2 q = vec2(uv.x / (0.64 + 0.12 * min(sp, 1.4)), uv.y / 0.5);
  float ang = atan(q.y, q.x);
  float wobble = 0.055 * sin(ang * 3.0 + 0.7) + 0.035 * cos(ang * 5.0 - 1.2);
  float dBed = length(q) - (0.76 + wobble);
  float bedA = fill(dBed);

  // Scattered overlapping curled rust chips & flat flakes resting across the flagstones.
  float chip1 = length((uv - vec2(-0.36, 0.06)) * vec2(1.5, 2.5)) - 0.14;
  float chip2 = length((uv - vec2(0.32, -0.08)) * vec2(1.4, 2.4)) - 0.15;
  float chip3 = length((uv - vec2(0.04, 0.18)) * vec2(1.7, 2.6)) - 0.13;
  float chip4 = length((uv - vec2(-0.14, -0.2)) * vec2(1.6, 2.3)) - 0.14;
  float chip5 = length((uv - vec2(0.16, 0.12)) * vec2(1.8, 2.8)) - 0.11;
  float chip6 = length((uv - vec2(-0.48, -0.12)) * vec2(1.6, 2.5)) - 0.1;
  float chip7 = length((uv - vec2(0.46, 0.08)) * vec2(1.7, 2.6)) - 0.1;
  float dChips = min(min(min(chip1, chip2), min(chip3, chip4)), min(chip5, min(chip6, chip7)));
  float chipA = fill(dChips);

  // Two pale shed metal slivers glinting among the rust flakes.
  float sliver1 = length((uv - vec2(-0.18, 0.04)) * vec2(2.0, 3.6)) - 0.11;
  float sliver2 = length((uv - vec2(0.22, -0.02)) * vec2(2.2, 3.4)) - 0.1;
  float sliverA = fill(min(sliver1, sliver2)) * bedA;

  float solidA = max(bedA, chipA);
  float dAll = min(dBed, dChips);
  float edgeFade = (1.0 - smoothstep(0.82, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.96, abs(uv.y)));
  float glowA = EDGE * p_bloom * 0.3 * halo(max(dAll, 0.0), 0.15) * edgeFade;
  float cover = max(solidA, glowA);

  vec3 baseCol = mix(c1, c0, clamp(0.2 + 0.24 * tint, 0.14, 0.62));
  vec3 col = mix(baseCol, c0, chipA * 0.88);
  col = mix(col, c2, sliverA * 0.92);
  vec3 solidRgb = inked(col, dAll * 1.15);
  vec3 rgb = mix(c0, solidRgb, clamp(solidA / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
