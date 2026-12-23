// Sculptor's wire armature figure & wet plaster gauze wrap, drawn as three coordinated shapes:
// - `wireArmature`: articulated standing wire skeleton (spine, head oval, shoulder yoke, arms, pelvis loop, legs)
//   that bends smoothly into a contrapposto S-curve with a sweeping metallic bend-shimmer wave.
// - `plasterWrap`: layered wet plaster gauze strips building up around the bent ribcage & pelvis along the exact
//   same spine curve, turning from wet sheen to sculpted banded mass.
// - `armaturePlinth`: perspective sculptor's modelling turntable pedestal anchoring the wire feet cleanly.
import { defineShape } from '../core/define.ts';

const ARMATURE_GLSL = `
float armSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float armOval(vec2 p, vec2 c, vec2 r, float ang) {
  vec2 d = p - c;
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 q = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
  vec2 qn = q / max(r, vec2(0.01));
  float k0 = length(qn);
  float k1 = length(qn / max(r, vec2(0.01)));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

float armSpineX(float y, float bend) {
  float s = clamp((y + 0.68) / 1.32, 0.0, 1.0);
  float sCurve = sin(s * 3.1415926 * 1.45) * 0.145 - sin(s * 3.1415926 * 0.65) * 0.045;
  return sCurve * bend;
}

float armSpineSlope(float y, float bend) {
  float x0 = armSpineX(y - 0.03, bend);
  float x1 = armSpineX(y + 0.03, bend);
  return (x1 - x0) / 0.06;
}
`;

export const wireArmature = defineShape({
  name: 'ambient-wire-armature-figure-plaster-wire-armature',
  about:
    'Standing sculptor wire figure armature bending into an S-curve spine: c0 galvanized wire rods and loops, ' +
    'c1 coiled binding joints and stand mount, c2 sweeping bend-strain metallic shimmer.',
  params: {
    /** Signed spine S-curve bend amount (-2..2). */
    bend: 1,
    /** Wire thickness scale (0.5..1.8). */
    gauge: 1,
    /** Vertical position (-0.9..1.0) of the sweeping metallic bend shimmer. */
    shimPos: 0,
    /** Strength of the bend shimmer wave (0..1.5). */
    shimAmp: 0.8,
    /** Spread width of the shimmer band (0.35..1.8). */
    shimSpread: 1,
    /** Zero for the axial frame, signed side for arms, twice that for legs. */
    limb: 0,
  },
  glsl: `${ARMATURE_GLSL}
vec4 shape(vec2 uv) {
  float edgeGuard = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float b = p_bend;
  float w = (0.026 + 0.014 * clamp(p_gauge, 0.45, 2.0)) * (1.0 + 0.30 * step(0.5, uStyle.x));

  // Articulated spine polyline nodes from plinth post to neck.
  vec2 n0 = vec2(armSpineX(-0.68, b), -0.68);
  vec2 n1 = vec2(armSpineX(-0.34, b), -0.34);
  vec2 n2 = vec2(armSpineX(-0.08, b), -0.08);
  vec2 n3 = vec2(armSpineX(0.18, b), 0.18);
  vec2 n4 = vec2(armSpineX(0.42, b), 0.42);
  vec2 n5 = vec2(armSpineX(0.54, b), 0.54);

  float dSpine = min(
    min(armSeg(uv, n0, n1), armSeg(uv, n1, n2)),
    min(min(armSeg(uv, n2, n3), armSeg(uv, n3, n4)), armSeg(uv, n4, n5))
  ) - w * 1.18;

  // Head wire loop tilted along the upper spine tangent.
  float neckTilt = clamp(armSpineSlope(0.52, b) * 0.55, -0.45, 0.45);
  vec2 headC = n5 + vec2(sin(neckTilt) * 0.15, 0.16);
  float dHead = abs(armOval(uv, headC, vec2(0.115, 0.145), neckTilt)) - w * 0.95;

  // Shoulder crossbar tilted subtly with the upper chest bend + expressive wire arms.
  float shTilt = clamp(-armSpineSlope(0.36, b) * 0.38, -0.32, 0.32);
  vec2 shC = vec2(armSpineX(0.36, b), 0.36);
  vec2 shDir = vec2(cos(shTilt), sin(shTilt));
  vec2 shL = shC - shDir * 0.27;
  vec2 shR = shC + shDir * 0.27;
  float dShoulders = armSeg(uv, shL, shR) - w * 1.02;

  vec2 elbL = shL + vec2(-0.075 - 0.03 * b, -0.22);
  vec2 handL = elbL + vec2(0.05, -0.20);
  vec2 elbR = shR + vec2(0.09 + 0.03 * b, -0.20);
  vec2 handR = elbR + vec2(0.06, -0.17);
  bool left = p_limb < 0.0;
  float dArms = (left ? min(armSeg(uv, shL, elbL), armSeg(uv, elbL, handL))
                      : min(armSeg(uv, shR, elbR), armSeg(uv, elbR, handR))) - w * 0.90;

  // Pelvis wire loop tilted in contrapposto opposite the shoulders.
  float hipTilt = -shTilt * 0.75;
  vec2 hipC = vec2(armSpineX(-0.14, b), -0.14);
  float dPelvis = abs(armOval(uv, hipC, vec2(0.175, 0.095), hipTilt)) - w * 0.96;

  // Twin wire legs planted cleanly onto the modelling turntable plinth.
  vec2 hipL = hipC + vec2(-0.125, -0.05);
  vec2 kneeL = vec2(-0.155 + 0.04 * b, -0.44);
  vec2 footL = vec2(-0.135, -0.73);
  vec2 hipR = hipC + vec2(0.125, -0.05);
  vec2 kneeR = vec2(0.16 + 0.04 * b, -0.44);
  vec2 footR = vec2(0.14, -0.73);
  float dLegs = (left ? min(armSeg(uv, hipL, kneeL), armSeg(uv, kneeL, footL))
                      : min(armSeg(uv, hipR, kneeR), armSeg(uv, kneeR, footR))) - w * 0.98;

  // Each ankle binding travels with its own foot; shoulder coils stay on the crossbar.
  vec2 foot = left ? footL : footR;
  float dFeet = armSeg(uv, foot, foot + vec2(left ? -0.08 : 0.08, -0.02)) - w * 0.90;
  float dWire = min(min(dSpine, dHead), min(dShoulders, dPelvis));
  float coilR = w * 1.65;
  float dCoil = min(min(length(uv - n4) - coilR, length(uv - n2) - coilR * 1.15),
                    min(length(uv - shL), length(uv - shR)) - coilR * 0.95);
  if (abs(p_limb) > 1.5) {
    dWire = min(dLegs, dFeet);
    dCoil = length(uv - foot) - coilR * 0.95;
  } else if (abs(p_limb) > 0.5) {
    dWire = dArms;
    dCoil = 2.0;
  }

  float dAll = min(dWire, dCoil);
  // Detail-scaled fillw keeps thin wire rods razor-crisp and fully opaque even on soft-glow neon themes.
  float bodyA = fillw(dAll, 0.16) * edgeGuard;
  float coilA = fillw(dCoil, 0.16) * bodyA;

  // Metallic galvanized wire highlight with helical twist sheen along the wire.
  float flatMode = 1.0 - smoothstep(0.05, 0.25, EDGE);
  float twist = 0.5 + 0.5 * sin(uv.y * 42.0 + uv.x * 26.0);
  float ridge = smoothstep(-w * 1.05, 0.0, dWire);
  float spec = mix(0.84 + 0.34 * (1.0 - ridge) + 0.14 * twist, 0.86 + 0.26 * step(0.45, twist), flatMode);
  vec3 wireCol = c0 * clamp(spec, 0.74, 1.28);
  vec3 coilCol = c1 * (0.86 + 0.26 * twist);

  vec3 col = mix(wireCol, coilCol, coilA);

  // Sweeping bend-strain shimmer wave racing along the flexed wire spine in c2.
  float bandW = 0.16 + 0.16 * clamp(p_shimSpread, 0.3, 2.0);
  float shimBand = exp(-pow(abs((uv.y - p_shimPos) / max(bandW, 0.08)), 2.0)) * clamp(p_shimAmp, 0.0, 1.5);
  col = mix(col, c2 * 1.22, clamp(shimBand * 0.85, 0.0, 0.92));

  // Crisp subtle edge aura around the wire + luminous sweep highlight on glowing themes.
  float baseHalo = EDGE * 0.22 * halo(max(dAll, 0.0), 0.085) * edgeGuard;
  float shimHalo = EDGE * 0.34 * shimBand * halo(max(dAll, 0.0), 0.12) * edgeGuard;
  float glowA = max(baseHalo, shimHalo);
  vec3 haloCol = mix(c0, c2, clamp(shimBand * 0.85, 0.0, 1.0));

  vec3 outCol = inked(col, dAll);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0);
  vec3 finalRgb = bodyA > 0.01 ? mix(haloCol, outCol, bodyA / max(a, 1e-4)) : haloCol;
  return vec4(finalRgb, a);
}
`,
});

export const plasterWrap = defineShape({
  name: 'plaster-wrap',
  about:
    'Layered wet plaster gauze strips wrapping around the bent wire armature torso and pelvis: c0 pale sculpted ' +
    'plaster body, c1 diagonal overlapping gauze seam bands, c2 wet-to-matte sheen highlight.',
  params: {
    /** Signed spine S-curve bend matching wireArmature (-2..2). */
    bend: 1,
    /** Coverage progress 0..1 as wet plaster builds from pelvis up through ribcage. */
    wrap: 1,
    /** Plaster thickness & sculptural volume (0.3..1.75). */
    mass: 1,
    /** Wet sheen catch-light strength (0..1.4, dries down to matte). */
    sheen: 0.8,
  },
  glsl: `${ARMATURE_GLSL}
vec4 shape(vec2 uv) {
  float edgeGuard = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float prog = clamp(p_wrap, 0.0, 1.0);
  if (prog <= 0.01) return vec4(0.0);

  float b = p_bend;
  float m = clamp(p_mass, 0.25, 2.0);
  float spX = armSpineX(uv.y, b);
  float lx = uv.x - spX;

  // Sculpted figure torso silhouette (pelvis + tapered waist + rounded ribcage/shoulders) along the bent spine.
  float ribC = armOval(uv, vec2(armSpineX(0.21, b), 0.21), vec2(0.145 + 0.068 * m, 0.195 + 0.03 * m), -armSpineSlope(0.21, b) * 0.35);
  float waistC = armOval(uv, vec2(armSpineX(0.0, b), 0.0), vec2(0.10 + 0.048 * m, 0.145), -armSpineSlope(0.0, b) * 0.35);
  float hipC = armOval(uv, vec2(armSpineX(-0.16, b), -0.16), vec2(0.135 + 0.058 * m, 0.135 + 0.02 * m), armSpineSlope(-0.16, b) * 0.35);

  // Smooth anatomical blend between pelvis, waist and ribcage.
  float k = 0.08;
  float h1 = clamp(0.5 + 0.5 * (waistC - ribC) / k, 0.0, 1.0);
  float dTorso = mix(waistC, ribC, h1) - k * h1 * (1.0 - h1);
  float h2 = clamp(0.5 + 0.5 * (hipC - dTorso) / k, 0.0, 1.0);
  dTorso = mix(hipC, dTorso, h2) - k * h2 * (1.0 - h2);

  // Organic damp plaster surface irregularity (hand-pressed gauze).
  float grain = fbm(vec2(lx * 6.5, uv.y * 6.5) + vec2(2.1, -1.3));
  dTorso += (grain - 0.5) * 0.026;

  // Progressive wrap cut: plaster strips build upward from pelvis (-0.26) to upper chest (+0.44).
  float topY = mix(-0.26, 0.44, prog);
  float stripWave = 0.024 * sin(lx * 14.0 + prog * 6.0);
  float dCut = uv.y - (topY + stripWave);
  float dPlaster = max(dTorso, dCut);

  // Detail-scaled fillw keeps sculpted plaster bands solid and readable in neon as well as toon/pixel.
  float bodyA = fillw(dPlaster, 0.24) * edgeGuard;
  if (bodyA <= 0.002) return vec4(0.0);

  // Diagonal overlapping gauze strip seams wrapping around the bent torso.
  float flatMode = 1.0 - smoothstep(0.05, 0.25, EDGE);
  float diag = sin(uv.y * 22.0 + lx * 11.0);
  float seamMask = smoothstep(0.45, 0.82, diag);
  float shadeRaw = clamp(0.78 - lx * 1.45 + 0.24 * grain, 0.50, 1.16);
  float shade = mix(shadeRaw, floor(shadeRaw * 3.0 + 0.35) / 3.0, flatMode);

  vec3 baseCol = c0 * (0.78 + 0.34 * shade);
  vec3 seamCol = c1 * (0.82 + 0.30 * shade);
  vec3 col = mix(baseCol, seamCol, seamMask * 0.56);

  // Glossy wet-plaster catch-light along the newly laid upper rim, drying down to matte.
  float rimWet = (1.0 - smoothstep(0.0, 0.24, abs(uv.y - (topY - 0.05)))) * smoothstep(-0.18, 0.04, -lx);
  float sheenAmt = clamp(p_sheen * (0.32 + 0.68 * rimWet), 0.0, 0.88);
  col = mix(col, c2 * 1.18, sheenAmt * 0.70);

  // Subtle internal gauze crease line on inked themes.
  float creaseInk = stroke(abs(diag - 0.62), 0.085) * bodyA * smoothstep(0.0, 0.08, uStyle.z);
  col = mix(col, INK, creaseInk * 0.32);

  vec3 outCol = inked(col, dPlaster);
  return vec4(outCol, clamp(bodyA, 0.0, 1.0));
}
`,
});

export const armaturePlinth = defineShape({
  name: 'armature-plinth',
  about:
    'Perspective sculptor turntable pedestal anchoring the wire figure feet: c0 wooden/stone top plate, ' +
    'c1 bevelled side rim, c2 mounting flange and alignment ticks.',
  params: {
    /** Outer horizontal half-width inside the quad (0..0.9). */
    radius: 0.78,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float edgeGuard = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float rx = clamp(p_radius, 0.15, 0.86);
  float ry = rx * 0.36;

  // Perspective turntable top face + slightly lowered solid pedestal rim beneath it.
  vec2 qTop = vec2(uv.x / rx, (uv.y - 0.04) / ry);
  vec2 qBot = vec2(uv.x / rx, (uv.y + 0.08) / ry);
  float dTop = (length(qTop) - 1.0) * ry;
  float dBot = (length(qBot) - 1.0) * ry;
  float dMid = max(abs(uv.x) - rx, max(uv.y - 0.04, -uv.y - 0.08));
  float dPedestal = min(dTop, min(dBot, dMid));

  float bodyA = fillw(dPedestal, 0.22) * edgeGuard;
  float topA = fillw(dTop, 0.22) * bodyA;

  float flatMode = 1.0 - smoothstep(0.05, 0.25, EDGE);
  float wood = fbm(uv * vec2(4.0, 9.0) + 1.9);
  float shade = mix(0.82 + 0.26 * wood, 0.86 + 0.20 * step(0.5, wood), flatMode);

  // Side lip in shaded c1, flat top turntable surface in c0 with subtle outer rim ring in c1.
  float rimBand = stroke(dTop, 0.032) * bodyA;
  vec3 sideCol = c1 * (0.68 + 0.22 * wood);
  vec3 topCol = mix(c0 * shade, c1 * 0.96, rimBand * 0.75);
  vec3 col = mix(sideCol, topCol, topA);

  // Alignment crosshairs and central wire mounting flange on top surface in c2.
  vec2 topLocal = vec2(uv.x, (uv.y - 0.04) / 0.36);
  float rTop = length(topLocal);
  float crossD = min(abs(topLocal.x), abs(topLocal.y));
  float crossMask = stroke(crossD, 0.032) * fillw(rTop - rx * 0.78, 0.18) * (1.0 - fillw(rTop - rx * 0.22, 0.18));
  float mountMask = fillw(rTop - rx * 0.24, 0.18);
  float accentMask = clamp(max(crossMask * 0.85, mountMask), 0.0, 1.0) * topA;
  col = mix(col, c2 * 1.12, accentMask);

  vec3 outCol = inked(col, dPedestal);
  return vec4(outCol, clamp(bodyA, 0.0, 1.0));
}
`,
});
