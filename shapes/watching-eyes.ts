// Shapes for shadow.watching-eyes: a pair of glowing eyes with animated eyelids, dark socket framing,
// drifting gaze and slit/oval pupil control, plus creeping wispy shadow tendrils behind the eyes.
//
// All periodic motion reads U (0..1 per layer period) in whole-cycle steps, never T or SEED, so the
// 4 s loop closes seamlessly. Flat themes pass solid: 1 for opaque inked shapes with zero dithering.
import { defineShape } from '../core/define.ts';

export const watchingEyePair = defineShape({
  name: 'watching-eye-pair',
  about:
    'A pair of glowing watching eyes with animated eyelids, dark socket contrast and drifting slit or oval ' +
    'pupils: c0 main iris, c1 inner iris ring, c2 bright catchlight gleam.',
  params: {
    /** Eyelid opening 0 (shut) to 1 (wide open). Animate for slow opening, blinking and closing on stop. */
    open: 1,
    /** 0 for rounder staring ovals, 1 for narrow predatory cat slits. */
    slit: 0.65,
    /** Horizontal pupil gaze offset, -1 (left) to 1 (right). */
    gazeX: 0,
    /** Vertical pupil gaze offset, -1 (down) to 1 (up). */
    gazeY: 0,
    /** Half-separation between the two eye centres, in quad units. */
    sep: 0.45,
    /** Half-width of each eye, in quad units. */
    eyeW: 0.27,
    /** Inward predatory brow slant, in radians (positive angles inner corners downward). */
    slant: 0.18,
    /** Soft glow strength outside the eyes (soft themes only). */
    halo: 1,
    /** 1 for flat themes (opaque inked eyes, clean cut when shut); 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  float slit = clamp(p_slit, 0.0, 1.0);
  float ew = max(p_eyeW, 0.04);
  float eh = ew * mix(0.72, 0.46, slit) * open;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Cut shut eyes cleanly once thinner than ~1 pixel so flat themes never leave a stray hairline or dot.
  float eyeOn = step(mix(0.008, max(0.85 * px, 0.02), S), eh);

  // Mirror across x to form a pair with a natural nose bridge between them, and opposing inward brow slant.
  float side = uv.x >= 0.0 ? 1.0 : -1.0;
  vec2 center = vec2(side * p_sep, 0.0);
  vec2 q = rot2(-p_slant * side) * (uv - center);

  // Exact analytic vesica (almond) SDF: intersection of upper and lower eyelid arcs.
  float b = max(eh, 1e-4);
  float rad = (ew * ew + b * b) / (2.0 * b);
  float off = rad - b;
  float dEye = length(vec2(q.x, abs(q.y) + off)) - rad;
  float body = fillw(dEye, ew * 2.2) * eyeOn;

  // Crisp dark eyelid shadow socket behind the eyes in flat/light themes so glowing eyes pop off any backdrop.
  float sockPad = mix(0.03, max(0.042, 1.1 * PIXEL), S) * open;
  float dSock = dEye - sockPad;
  float sockA = fillw(dSock, ew * 2.4) * S * eyeOn;

  // Shifted pupil coordinates (both eyes look in the same direction).
  vec2 pr = q - vec2(p_gazeX * ew * 0.34, p_gazeY * ew * 0.18);
  float pw = ew * mix(0.25, 0.11, slit);
  float ph = ew * mix(0.34, 0.46, slit);
  float dPupil = (length(vec2(pr.x / max(pw, 0.01), pr.y / max(ph, 0.01))) - 1.0) * min(pw, ph);
  float pupilSoft = mix(0.018, max(PIXEL * 0.85, 0.009), S);
  float inPupil = (1.0 - smoothstep(-pupilSoft, pupilSoft, dPupil)) * step(0.24, open);

  // Menacing c0 (bad) main glowing iris with a crisp c1 (accent) inner iris ring and c2 (core) catchlight.
  float irisR = length(vec2(pr.x, pr.y * 1.12)) / ew;
  float ringBand = (1.0 - smoothstep(0.14, 0.4, abs(irisR - 0.32))) * mix(0.86, 0.84, S);
  float outerTip = smoothstep(ew * 0.62, ew * 0.96, abs(q.x)) * 0.56;
  vec3 eyeCol = mix(c0, c1, clamp(max(ringBand, outerTip), 0.0, 1.0));

  // Bright catchlight gleam (c2) beside the upper-left edge of the pupil.
  float glintR = length(pr - vec2(-ew * 0.14, ew * 0.09)) / ew;
  float glint = (1.0 - smoothstep(0.06, mix(0.18, 0.12, S), glintR)) * step(0.32, open);
  eyeCol = mix(eyeCol, c2, clamp(glint * 0.95, 0.0, 1.0));

  // Darkened vertical slit pupil derived from c0 so every recolour reaches it while keeping crisp eye contrast.
  eyeCol = mix(eyeCol, c0 * 0.1, inPupil * 0.95);

  // Soft eerie ocular bloom in glowing themes, strictly 0 at quad edge so it never clips.
  float edgeDist = max(abs(uv.x), abs(uv.y));
  float outerMask = 1.0 - smoothstep(0.84, 0.97, edgeDist);
  float haloA = (1.0 - S) * EDGE * 0.68 * open * p_halo * halo(max(dEye, 0.0), 0.16) * outerMask * eyeOn;

  float a = max(max(body, sockA), haloA);
  vec3 sockCol = c0 * 0.14;
  vec3 haloCol = mix(c0, c1, 0.38);
  vec3 underCol = mix(haloCol, sockCol, sockA);
  vec3 finalRgb = mix(underCol, inked(eyeCol, dEye * 1.75), body);
  return vec4(finalRgb, a);
}`,
});

export const shadowShroud = defineShape({
  name: 'shadow-shroud',
  about:
    'Creeping dark shadow curtains framing the area behind lurking eyes: c0 shadow body, c1 drifting mist ' +
    'highlights, c2 ominous outer edge. Stays dark and wispy so glowing eyes pop cleanly in every theme.',
  params: {
    /** Outer reach of the creeping shadow mist inside the quad; keep <= 0.66 so nothing clips. */
    radius: 0.62,
    /** Whole turns of slow shadow drift per period. Rounded so the loop closes with no seam. */
    drift: 1,
    /** Constant per-play phase offset, in turns. */
    phase: 0,
    /** Opacity multiplier in soft themes (flat themes stay solid opaque and close by shrinking). */
    density: 0.44,
    /** 1 for flat themes (creeping dark horizontal shadow tendrils, zero dithering); 0 for soft mist. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.001);
  vec2 q = vec2(uv.x, uv.y * 1.24);
  float len = length(q);
  float ang = atan(q.y, q.x);
  float rot = TURN * (floor(p_drift + 0.5) * U + p_phase);

  vec2 pA = rot2(rot) * (q / R);
  vec2 pB = rot2(-rot) * (q / R);
  float nA = fbm(pA * 2.1 + vec2(2.3, 4.1));
  float nB = fbm(pB * 2.8 + vec2(nA * 1.15, -nA * 0.95) + vec2(1.4, 3.2));
  float mist = clamp(0.55 * nA + 0.45 * nB, 0.0, 1.0);

  // Soft billowing shadow contour for glowing themes.
  float lobe = 0.09 * cos(3.0 * (ang - rot) + 2.0 * nA) + 0.06 * cos(5.0 * (ang + rot) - 1.8 * nB);
  float dOuter = len - (R * (0.86 + 0.24 * mist) + lobe);

  // Flat themes: one organic billowing shadow-mist silhouette made from three asymmetric drifting
  // smoke lobes with wispy curling edges (reads as creeping dark fog, never a donut or stacked buns).
  vec2 c1p = uv - vec2(-0.34 * R + 0.06 * R * sin(rot), -0.14 * R + 0.05 * R * cos(rot));
  vec2 c2p = uv - vec2(0.26 * R - 0.05 * R * cos(rot), 0.16 * R + 0.06 * R * sin(rot));
  vec2 c3p = uv - vec2(0.14 * R + 0.07 * R * sin(rot), -0.26 * R - 0.04 * R * cos(rot));
  float dL1 = length(vec2(c1p.x, c1p.y * 1.25)) - R * (0.48 + 0.16 * nA);
  float dL2 = length(vec2(c2p.x, c2p.y * 1.3)) - R * (0.44 + 0.16 * nB);
  float dL3 = length(vec2(c3p.x * 0.9, c3p.y * 1.35)) - R * (0.38 + 0.14 * mist);
  // Smooth union of the three organic smoke lobes, carved with curling noise wisps along the rim.
  float k = 0.16 * R;
  float h12 = clamp(0.5 + 0.5 * (dL2 - dL1) / k, 0.0, 1.0);
  float d12 = mix(dL2, dL1, h12) - k * h12 * (1.0 - h12);
  float h123 = clamp(0.5 + 0.5 * (dL3 - d12) / k, 0.0, 1.0);
  float dCloud = mix(dL3, d12, h123) - k * h123 * (1.0 - h123);
  float dFlat = dCloud + (0.44 - mist) * 0.24 * R;

  float edgeMask = 1.0 - smoothstep(0.80, 0.96, max(abs(uv.x), abs(uv.y)));
  float softA = (1.0 - smoothstep(-0.18, 0.24, dOuter)) * (0.5 + 0.5 * mist) * p_density * edgeMask;
  float flatA = fill(dFlat) * edgeMask;
  float a = mix(softA, flatA, S);

  // Brooding deep shadow body (darkened c0 so it reads as creeping darkness while 100% recolourable!)
  // with saturated c0 / c1 curling eerie mist crests so all three palette colours read vividly.
  float tendril = smoothstep(0.5, 0.8, mist);
  float crest = smoothstep(0.56, 0.84, mist);
  float rimWisp = smoothstep(-0.14 * R, -0.02 * R, dFlat) * smoothstep(0.42, 0.72, nA);
  vec3 darkBase = c0 * mix(0.42, 0.36, S);
  vec3 col = mix(darkBase, c0 * mix(0.92, 0.78, S), tendril * 0.85);
  col = mix(col, c1 * mix(0.95, 0.84, S), clamp(max(crest * mix(0.55, 0.62, S), rimWisp * 0.65 * S), 0.0, 1.0));
  col = mix(col, c2, smoothstep(0.74, 0.98, len / R) * 0.16);

  vec3 finalRgb = mix(col, inked(col, dFlat), S);
  return vec4(finalRgb, a);
}`,
});
