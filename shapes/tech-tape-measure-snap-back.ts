// Custom shapes for tech.tape-measure-snap-back: a workshop carpenter's tape measure housing with rubber bumper &
// blade mouth, a spinning slotted steel spool drum with ratchet drag hesitation, a graduated steel blade with
// scrolling inch marks & end hook, and an overhead bench-lamp rim tick glint.
import { defineShape } from '../core/define.ts';

// Signed distance to a rounded box with per-corner radii (tr, br, tl, bl).
const RBOX_GLSL = `
float sdTapeBox(vec2 p, vec2 b, vec4 r) {
  vec2 rx = p.x > 0.0 ? r.xy : r.zw;
  float rad = p.y > 0.0 ? rx.x : rx.y;
  vec2 q = abs(p) - b + rad;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - rad;
}
`;

export const tapeMeasureCase = defineShape({
  name: 'tape-measure-case',
  about:
    'A carpenter tape measure case lying on a bench: flat base, domed top, rubberised bumper rim, thumb-lock ' +
    'notch, blade mouth on the lower right, and a recessed circular spool bezel. Painted with c0 shell, c1 bumper/recess, c2 metal rim.',
  thin: '',
  params: {
    /** Outer case half-size in uv units. */
    size: 0.78,
    /** Rubber bumper grip thickness (grows subtly with dragAmount). */
    grip: 0.12,
    /** Circular spool recess radius in uv units. */
    well: 0.48,
    /** Bench-lamp top highlight warmth 0..1.5. */
    lamp: 0.9,
  },
  glsl: `${RBOX_GLSL}
vec4 shape(vec2 uv) {
  float s = max(p_size, 0.1);
  // Classic tape-measure silhouette: flat resting bottom (tight lower corners), ergonomic curved dome top.
  vec4 corners = vec4(s * 0.42, s * 0.14, s * 0.62, s * 0.20);
  float dCase = sdTapeBox(uv, vec2(s * 0.94, s * 0.88), corners);

  // Thumb-lock button nub protruding cleanly from the upper-right chamfer.
  vec2 lockP = rot2(-0.55) * (uv - vec2(s * 0.68, s * 0.56));
  float dLock = sdTapeBox(lockP, vec2(s * 0.16, s * 0.09), vec4(0.03));

  // Blade feed mouth collar jutting slightly out on the lower right (+x, bottom-right).
  vec2 mouthP = uv - vec2(s * 0.88, -s * 0.56);
  float dMouth = sdTapeBox(mouthP, vec2(s * 0.16, s * 0.17), vec4(0.03));

  float dOuter = min(dCase, min(dLock, dMouth));
  float bodyA = fill(dOuter);

  // Outer rubber bumper jacket wrapping around the back, top and base, with tactile grip ribs.
  float gripW = clamp(p_grip, 0.06, 0.22) * s;
  float dInnerShell = dCase + gripW;
  float ang = atan(uv.y, uv.x);
  float ribs = 0.5 + 0.5 * sin(ang * 26.0);
  float bumperMask = fillw(dCase, 0.35) * (1.0 - fillw(dInnerShell, 0.25));

  // Recessed circular spool housing & metallic bezel ring at the centre of the case.
  float rWell = length(uv) - p_well;
  float bezelW = 0.068 * s;
  float dBezel = abs(rWell) - bezelW * 0.5;
  float bezelMask = fillw(dBezel, 0.24);
  float wellMask = fillw(rWell + bezelW * 0.35, 0.22);

  // Dark horizontal blade slot opening inside the lower-right mouth collar.
  float dSlot = sdTapeBox(mouthP - vec2(s * 0.04, 0.0), vec2(s * 0.11, s * 0.075), vec4(0.015));
  float slotMask = fillw(dSlot, 0.18);

  // Subtle overhead bench-lamp directional shading across the shell dome.
  float domeLight = clamp(0.55 + 0.45 * dot(normalize(uv + vec2(0.001)), vec2(0.45, 0.89)), 0.0, 1.0);
  vec3 shellCol = mix(c0 * 0.82, mix(c0, c2, 0.22 * min(p_lamp, 1.3)), domeLight);
  vec3 bumperCol = mix(c1 * 0.72, c1 * 1.06, 0.35 + 0.45 * ribs);

  // Composite case anatomy: shell -> rubber bumper -> thumb lock -> mouth collar -> metallic bezel -> deep recess.
  vec3 col = shellCol;
  col = mix(col, bumperCol, bumperMask);
  col = mix(col, c2, fillw(dLock, 0.20) * 0.88);
  col = mix(col, mix(c1, c2, 0.55), fillw(dMouth, 0.20));
  col = mix(col, c1 * 0.35, slotMask);
  col = mix(col, c1 * 0.44, wellMask);
  col = mix(col, mix(c2, c0, 0.25), bezelMask);

  if (EDGE < 0.2) {
    vec3 flatCol = mix(c0, c1, step(0.5, bumperMask));
    flatCol = mix(flatCol, c2, step(0.5, fillw(dLock, 0.20)));
    flatCol = mix(flatCol, c1, step(0.5, fillw(dMouth, 0.20)));
    flatCol = mix(flatCol, c1 * 0.38, step(0.5, slotMask));
    flatCol = mix(flatCol, c1 * 0.46, step(0.5, wellMask));
    flatCol = mix(flatCol, c2, step(0.5, bezelMask));
    col = flatCol;
  }

  float softHalo = EDGE * 0.18 * halo(max(dOuter, 0.0), 0.12) * smoothstep(-0.02, 0.0, dOuter);
  return vec4(inked(col, dOuter), max(bodyA, softHalo));
}`,
});

export const tapeMeasureSpool = defineShape({
  name: 'tape-measure-spool',
  about:
    'Spinning slotted steel tape spool and wound blade coil inside the case recess. Turns whole revolutions per ' +
    'period with optional ratchet drag hesitation. Painted with c0 metallic drum, c1 cutaway slots/coil shadow, c2 specular core.',
  thin: '',
  params: {
    /** Outer drum radius in uv units. */
    radius: 0.78,
    /** Whole revolutions per layer period (read from U for seamless looping). */
    spin: 2,
    /** Extra turn offset in turns (animated during intro & close spin-up). */
    turn: 0,
    /** Per-play phase offset in turns. */
    phase: 0,
    /** Ratchet drag hesitation 0..1 (adds periodic detent pulse per turn, seamless at U=0 and U=1). */
    drag: 0.45,
    /** Spoke count (rounded to whole number). */
    spokes: 5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float ang = atan(uv.y, uv.x);
  float rSafe = max(p_radius, 0.1);
  float rn = rad / rSafe;
  float dDrum = rad - rSafe;
  float drumA = fill(dDrum);

  // Seamless periodic angle with subtle ratchet-click hesitation proportional to drag.
  float turns = max(1.0, abs(floor(p_spin + 0.5)));
  float dir = p_spin < -0.5 ? -1.0 : 1.0;
  float detent = p_drag * 0.055 * sin(6.2831853 * turns * U) * dir;
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase + detent);

  // Rotating slotted steel drum spokes so rotation is bold and legible in neon, toon and pixel.
  float spk = max(3.0, floor(p_spokes + 0.5));
  float relAng = ang - rot;
  float spokeWave = cos(spk * relAng);
  float inSpokeBand = smoothstep(0.24, 0.30, rn) * (1.0 - smoothstep(0.76, 0.82, rn));
  float cutout = fillw(spokeWave - 0.12, 0.18) * inSpokeBand;

  // Wound spiral steel coil visible through the cutaway slots and outer rim channel.
  float coil = 0.5 + 0.5 * cos((rn * 22.0 - rot * 0.35) * 3.1415926);
  float rimRing = smoothstep(0.76, 0.84, rn) * (1.0 - smoothstep(0.95, 1.0, rn));

  // Central metal axle hub with a rotating screw slot.
  float hubMask = fillw(rad - rSafe * 0.27, 0.16);
  vec2 hubQ = rot2(-rot) * uv;
  float screwSlot = fillw(max(abs(hubQ.y) - rSafe * 0.045, abs(hubQ.x) - rSafe * 0.19), 0.14);

  // Metallic directional sheen across the drum face from the overhead bench lamp.
  float sheen = 0.5 + 0.5 * cos(ang - 0.85);
  vec3 drumCol = mix(c0 * 0.78, mix(c0, c2, 0.52), sheen * sheen);
  vec3 coilCol = mix(c1 * 0.45, c0 * 0.72, coil * 0.65);

  vec3 col = mix(drumCol, coilCol, cutout * 0.88);
  col = mix(col, mix(c0, c2, 0.62), rimRing * (0.45 + 0.55 * sheen));
  col = mix(col, mix(c0, c2, 0.50), hubMask);
  col = mix(col, c1 * 0.35, screwSlot * hubMask);

  if (EDGE < 0.2) {
    vec3 flatCol = mix(c0, c1 * 0.52, step(0.48, cutout));
    flatCol = mix(flatCol, c2, step(0.68, sheen) * (1.0 - step(0.48, cutout)) * step(0.32, rn));
    flatCol = mix(flatCol, c2, step(0.5, hubMask));
    flatCol = mix(flatCol, c1 * 0.35, step(0.5, screwSlot * hubMask));
    col = flatCol;
  }

  return vec4(inked(col, dDrum), drumA);
}`,
});

export const tapeMeasureBlade = defineShape({
  name: 'tape-measure-blade',
  about:
    'An extended steel measuring blade feeding leftward into the tape case mouth, with scrolling graduated inch ' +
    'ticks, slight drag flutter and a bent L-shaped metal hook at its tip. Painted with c0 blade, c1 tick marks, c2 hook & steel sheen.',
  thin: '',
  params: {
    /** Visible blade share 0..1 from the left case mouth (-1) rightward (+1). Animates to 0 on snap-back close. */
    length: 1,
    /** Half-height of the steel tape strip in uv units. */
    height: 0.28,
    /** Seamless scroll cycles per period (whole integer matching spinSpeed so marks glide smoothly into the case). */
    scroll: 4,
    /** Tick graduation density 0.5..2.0. */
    ticks: 1,
    /** Friction flutter & arch amplitude 0..1 (scales with dragAmount). */
    flutter: 0.45,
    /** Extra retraction offset on close. */
    retract: 0,
  },
  glsl: `${RBOX_GLSL}
vec4 shape(vec2 uv) {
  float len = clamp(p_length, 0.0, 1.0);
  float alive = smoothstep(0.02, 0.08, len);

  // Blade starts cleanly inside the mouth (-0.98) and ends at tipX.
  float x0 = -0.98;
  float tipX = mix(x0, 0.86, len);
  float span = max(tipX - x0, 0.04);
  float xNorm = clamp((uv.x - x0) / span, 0.0, 1.0);

  // Subtle curved flex & friction flutter along the free length of the steel blade.
  float arch = (0.04 + 0.09 * p_flutter) * sin(xNorm * 3.1415926);
  float vib = p_flutter * 0.085 * sin(6.2831853 * (2.0 * U - xNorm * 1.25)) * xNorm * xNorm;
  float y = uv.y - arch - vib;

  float hh = max(p_height, 0.08);
  vec2 bladeCenter = vec2(0.5 * (x0 + tipX), 0.0);
  float dBlade = sdTapeBox(vec2(uv.x - bladeCenter.x, y), vec2(0.5 * span, hh), vec4(0.03));

  // Classic bent L-shaped metal end-hook tang riveted to the right tip of the blade.
  vec2 hookTop = vec2(uv.x - (tipX - 0.01), y - hh * 0.04);
  float dHookFace = sdTapeBox(hookTop, vec2(0.062, hh * 1.08), vec4(0.018));
  vec2 hookLip = vec2(uv.x - (tipX + 0.038), y + hh * 0.84);
  float dHookTang = sdTapeBox(hookLip, vec2(0.044, hh * 0.80), vec4(0.014));
  float dHook = min(dHookFace, dHookTang);

  float dAll = min(dBlade, dHook);
  float a = fill(dAll) * alive;

  // Printed inch & fraction tick marks scrolling smoothly leftward into the case mouth.
  // Because p_scroll is an integer number of major-tick cycles per U, U=0 and U=1 match exactly!
  float majorFreq = floor(max(3.0, 5.5 * p_ticks + 0.5));
  float scrollCoord = (uv.x - x0) * majorFreq * 0.55 + p_scroll * U + p_retract;
  float fMajor = abs(fract(scrollCoord) - 0.5) * 2.0;
  float fHalf = abs(fract(scrollCoord * 2.0) - 0.5) * 2.0;
  float fQuarter = abs(fract(scrollCoord * 4.0) - 0.5) * 2.0;

  float topDist = hh - y;
  float tickMajor = step(fMajor, 0.22) * step(topDist, hh * 1.08) * step(0.0, topDist);
  float tickHalf = step(fHalf, 0.18) * step(topDist, hh * 0.72) * step(0.0, topDist);
  float tickQuarter = step(fQuarter, 0.14) * step(topDist, hh * 0.42) * step(0.0, topDist);
  float tickMask = max(tickMajor, max(tickHalf, tickQuarter)) * step(uv.x, tipX - 0.08);

  // Subtle metallic concave strip highlight running horizontally down the centre of the steel blade.
  float sheen = exp(-pow(abs((y - hh * 0.18) / max(hh * 0.48, 0.04)), 2.0));
  float lowerShade = smoothstep(0.0, -hh, y);

  vec3 bladeCol = mix(c0, c2, sheen * 0.38);
  bladeCol = mix(bladeCol, c1 * 0.72, lowerShade * 0.28);
  bladeCol = mix(bladeCol, c1 * 0.35, tickMask * 0.90);

  // Metal hook tip & twin rivets in crisp c2/c1.
  float hookMask = fillw(dHook, 0.16);
  float r1 = length(vec2(uv.x - (tipX - 0.02), y - hh * 0.35)) - hh * 0.16;
  float r2 = length(vec2(uv.x - (tipX - 0.02), y + hh * 0.35)) - hh * 0.16;
  float rivetMask = fillw(min(r1, r2), 0.12);
  vec3 hookCol = mix(c2, c1 * 0.45, rivetMask * 0.8);

  vec3 col = mix(bladeCol, hookCol, hookMask);

  if (EDGE < 0.2) {
    vec3 flatCol = mix(c0, c1 * 0.35, tickMask);
    flatCol = mix(flatCol, c2, step(0.72, sheen) * (1.0 - tickMask) * 0.75);
    flatCol = mix(flatCol, hookCol, step(0.5, hookMask));
    col = flatCol;
  }

  return vec4(inked(col, dAll), a);
}`,
});

export const tapeRimGlint = defineShape({
  name: 'tape-rim-glint',
  about:
    'Warm overhead bench-lamp light catching the metal rim of the tape measure case and flaring on every ' +
    'ticking spool turn. Painted with c0 core highlight, c1 accent halo, c2 rim tint.',
  thin: 'width',
  params: {
    /** Rim radius in uv units. */
    radius: 0.56,
    /** Arc half-width in uv units (animates to 0 for clean flat-theme exit). */
    width: 0.08,
    /** Angular span of the bench lamp gleam in radians. */
    span: 1.05,
    /** Lamp reflection angle along the rim in radians. */
    angle: 0.88,
    /** Tick click flare strength 0..1.5 (pulses on each turn). */
    flare: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rad = length(uv);
  float ang = atan(uv.y, uv.x);
  float w = max(p_width, 0.0);
  float alive = smoothstep(0.004, 0.022, w);

  // Shortest angular distance around the circle to the bench lamp's catch angle.
  float da = atan(sin(ang - p_angle), cos(ang - p_angle));
  float halfSpan = max(p_span * 0.5, 0.18);
  float arcTaper = clamp(1.0 - abs(da) / halfSpan, 0.0, 1.0);
  float localW = w * (0.25 + 0.75 * arcTaper * arcTaper);
  float dArc = abs(rad - p_radius) - localW;
  float inSpan = smoothstep(halfSpan + 0.12, halfSpan - 0.08, abs(da));

  // Crisp 4-point specular glint star right at the metal rim catch point, flaring on each tick click.
  vec2 catchPos = vec2(cos(p_angle), sin(p_angle)) * p_radius;
  vec2 sp = rot2(0.35) * (uv - catchPos);
  float starScale = EDGE < 0.2 ? (0.055 + 0.065 * clamp(p_flare, 0.0, 1.2)) : (0.085 + 0.115 * clamp(p_flare, 0.0, 1.25));
  float starSize = starScale * clamp(w / 0.045, 0.0, 1.35);
  float dStar = (sqrt(abs(sp.x)) + sqrt(abs(sp.y)));
  float starDist = (dStar * dStar - starSize) * 0.5;

  float arcA = max(fillw(dArc, 0.24), EDGE * 0.72 * halo(max(dArc, 0.0), max(w * 2.0, 0.07))) * inSpan;
  float starA = max(fillw(starDist, 0.18), EDGE * 0.82 * halo(max(starDist, 0.0), max(starSize * 1.2, 0.055))) * min(p_flare, 1.3);
  // Softly fade near the outer quad edge so the bench-lamp halo never clips a hard quad border.
  float edgeGuard = 1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y)));
  float a = max(arcA, starA) * alive * edgeGuard;

  float hot = clamp(starA * 0.9 + arcTaper * arcTaper * 0.68, 0.0, 1.0);
  vec3 col = mix(c2, c1, 0.42 + 0.58 * arcTaper);
  col = mix(col, c0, hot);

  if (EDGE < 0.2) {
    float flatArc = fillw(dArc, 0.20) * step(abs(da), halfSpan);
    float flatStar = fillw(starDist, 0.15) * step(0.18, p_flare);
    a = max(flatArc, flatStar) * smoothstep(0.012, 0.030, w);
    col = mix(c1, c0, step(0.38, max(flatStar, arcTaper * 0.80)));
  }

  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
