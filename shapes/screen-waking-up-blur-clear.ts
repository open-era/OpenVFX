// Screen-space eyelid vignette, dawn crescent rim, and waking-up blur veil shapes for screen.waking-up-blur-clear.
// uv spans -1..1 across the screen; (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round, effect-centred coordinates.
import { defineShape } from '../core/define.ts';

/**
 * Signed distance `d` to the crescent eye opening (`d > 0` inside the revealed room, `d < 0` inside the eyelids).
 * `p_open` 1 clears the entire screen; `p_open` 0 closes the upper and lower lids to a shut seam.
 */
const EYELID_SDF = `float eyelidDist(vec2 q, float openAmt, float archAmt, float tiltAmt) {
  float edgeY = 1.0 + abs(ANCHOR.y) + 0.22;
  float xNorm = clamp(q.x / max(ASPECT, 0.5), -1.35, 1.35);
  float x2 = xNorm * xNorm;
  float archEnv = smoothstep(0.0, 0.2, openAmt) * (1.0 - smoothstep(0.74, 0.98, openAmt));
  float uLift = openAmt * edgeY;
  float lDrop = openAmt * edgeY;
  // Upper lid arches down more steeply than the lower lid rises, forming a slow waking crescent.
  float tilt = tiltAmt * xNorm * archEnv;
  float crescentShift = archAmt * archEnv * (0.12 - 0.17 * x2) + tilt;
  float upperY = uLift - archAmt * archEnv * x2 * 0.72 + crescentShift;
  float lowerY = -lDrop + archAmt * archEnv * x2 * 0.4 + crescentShift;
  float dTop = upperY - q.y;
  float dBot = q.y - lowerY;
  float k = 0.1 * archEnv + 0.002;
  float h = clamp(0.5 + 0.5 * (dBot - dTop) / k, 0.0, 1.0);
  return mix(dBot, dTop, h) - k * h * (1.0 - h);
}
`;

/**
 * Upper and lower sleepy eyelid vignette curtains closing from top and bottom and lifting in a slow crescent.
 * In the theme's own colours (`p_whole < 0.5`), the curtain is deep twilight ink tinted by c1 (`secondary`) and
 * lit softly along its parting rim by c0 (`primary`). Recoloured (`p_whole > 0.5`), c0 carries the curtain body,
 * c1 deepens the outer top/bottom corners, and c2 lights the inner lash margin.
 */
export const eyelidCurtain = defineShape({
  name: 'eyelid-curtain',
  about: 'Curved top-and-bottom sleepy eyelid vignette curtains that close over the screen and lift open in a slow crescent.',
  params: {
    open: 1,
    arch: 0.55,
    soft: 1.2,
    darkness: 0.78,
    tilt: 0,
    px: 0,
    whole: 0,
  },
  glsl: `${EYELID_SDF}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float d = eyelidDist(q, p_open, p_arch, p_tilt);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  // Smooth lash-fringe feathering in soft themes: wider along the upper lid for a sleepy blur feel.
  float upperBias = 0.8 + 0.35 * smoothstep(-0.2, 0.3, q.y);
  float openRamp = smoothstep(0.0, 0.14, p_open) * (1.0 - smoothstep(0.9, 1.0, p_open));
  float feather = (0.025 + 0.22 * p_soft) * upperBias * openRamp;

  float softCover = smoothstep(feather, -feather - 0.015, d);
  float hardCover = step(d, 0.0);
  float cover = mix(softCover, hardCover, cel);
  if (p_open <= 0.002) cover = 1.0;
  if (p_open >= 0.998) cover = 0.0;

  // Depth from eyelid rim outward toward the top and bottom brow/cheek edges; calm crease shading when shut.
  float beyond = max(0.0, -d);
  float shutFar = mix(smoothstep(0.18, 0.98, abs(q.y)), step(0.48, abs(q.y)), cel);
  float litEnv = smoothstep(0.02, 0.22, p_open);
  float far = mix(
    shutFar,
    mix(smoothstep(0.08, 0.85, beyond), step(0.32, beyond), cel),
    litEnv
  );
  float rimLit = mix(1.0 - smoothstep(0.0, 0.28, beyond), step(beyond, 0.13), cel) * litEnv;

  vec3 themeBody = mix(INK, c1, 0.2 + 0.5 * (1.0 - p_darkness));
  vec3 themeEdge = mix(themeBody, c0, 0.38 * rimLit);
  vec3 col = mix(themeEdge, INK, 0.42 * far * p_darkness);

  if (p_whole > 0.5) {
    vec3 body = mix(c0, c1, 0.78 * far);
    col = mix(body, c2, 0.56 * rimLit);
  }

  float alpha = cover * mix(0.6 + 0.4 * p_darkness, 1.0, hard);
  return vec4(col, alpha);
}`,
});

/**
 * Luminous dawn crescent rim tracing the curved edge of the parting eyelids.
 * Scales cleanly with UNIT so play scale and part size resize the rim; thins smoothly to zero before lids leave the frame.
 */
export const eyelidRim = defineShape({
  name: 'eyelid-rim',
  about: 'Luminous dawn crescent rim hugging the parting upper and lower eyelid arches.',
  params: {
    open: 1,
    arch: 0.55,
    rim: 0.032,
    tilt: 0,
    glintX: 0,
    units: 4,
    px: 0,
    own: 0,
    hi: 0,
  },
  glsl: `${EYELID_SDF}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float d = eyelidDist(q, p_open, p_arch, p_tilt);
  float w = p_rim * (UNIT > 0.0 ? UNIT * p_units : 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  // Taper off cleanly before the eyelid arches exit the top/bottom corners so zero corner specks remain.
  float edgeGuard = (1.0 - smoothstep(0.72, 0.89, p_open)) * smoothstep(0.015, 0.11, p_open);
  float wf = w * edgeGuard;

  float softLine = mix(stroke(d, w), step(abs(d), w), hard) * edgeGuard;
  float solidLine = mix(stroke(d, wf), step(abs(d), wf), hard) * step(0.004, wf) * step(p_open, 0.88);
  float a = mix(softLine, solidLine, cel);

  // Subtle sunlit dawn highlight sliding along the upper crescent arch.
  float upper = smoothstep(-0.22, 0.25, q.y);
  float glint = exp(-pow(abs((q.x - p_glintX) * 1.15), 2.0)) * upper;
  vec3 baseCol = p_own > 0.5 ? c0 : p_hi > 0.5 ? mix(c1, c2, 0.45 * upper) : mix(c0, c1, 0.5 * upper);
  vec3 col = p_own > 0.5 ? baseCol : mix(baseCol, c2, 0.42 * glint);
  return vec4(col, a);
}`,
});

/**
 * Dreamy waking-up morning blur haze hugging the inner crescent lip and dissolving from the centre outward
 * as focus sharpens. Zero vertical stripes: pure smooth crescent morning mist in soft themes, crisp nested
 * dawn crescent bands in flat themes.
 */
export const wakingVeil = defineShape({
  name: 'waking-veil',
  about: 'Dreamy waking-up blur haze and crescent morning light veil clearing from the centre outward as the eye focuses.',
  params: {
    open: 1,
    arch: 0.55,
    haze: 0.65,
    clear: 0,
    tilt: 0,
    glintX: 0,
    units: 4,
    px: 0,
    own: 0,
  },
  glsl: `${EYELID_SDF}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float d = eyelidDist(q, p_open, p_arch, p_tilt);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  float scaleW = UNIT > 0.0 ? clamp(UNIT * p_units, 0.5, 2.2) : 1.0;
  // Soft inner crescent blur hugging the inside of the parting lids, clearing from the centre outward.
  float inEye = mix(smoothstep(-0.08, 0.08, d), step(0.0, d), cel);
  float clearAmt = clamp(p_clear, 0.0, 1.0);
  float remain = (1.0 - clearAmt) * smoothstep(0.03, 0.16, p_open) * (1.0 - smoothstep(0.84, 0.96, p_open));

  // Distance inward from the lid rim: haze clings thickest near the blurred rim and softens across the narrow slit.
  float rimBandW = (0.18 + 0.34 * (1.0 - clearAmt)) * scaleW;
  float softEdgeMist = exp(-max(d, 0.0) / max(0.06, rimBandW));
  float centerMist = exp(-length(vec2((q.x - p_glintX * 0.5) * 0.55, q.y * 1.4)) / max(0.25, 0.72 * scaleW)) * (1.0 - clearAmt * 0.85);
  float softVeil = inEye * clamp(softEdgeMist * 0.62 + centerMist * 0.55, 0.0, 1.0);

  // Flat themes: crisp graphic crescent light band hugging the inside of the upper/lower lids, shrinking away cleanly.
  float flatW = (0.06 + 0.16 * remain) * scaleW;
  float flatOuter = step(0.0, d) * step(d, flatW) * step(0.025, flatW);
  float flatInner = step(0.0, d) * step(d, flatW * 0.45) * step(0.02, flatW);
  float flatVeil = clamp(flatOuter * 0.55 + flatInner * 0.35, 0.0, 0.82);

  float veil = mix(softVeil, flatVeil, cel);
  float a = clamp(veil * p_haze * remain * (cel > 0.5 ? 0.78 : 0.64), 0.0, 0.72);

  float sun = exp(-pow(abs((q.x - p_glintX) * 0.85), 2.0)) * smoothstep(-0.4, 0.5, q.y);
  vec3 col = p_own > 0.5 ? mix(c1, c0, 0.5 + 0.5 * sun) : mix(mix(c1, c2, 0.68), c0, 0.48 * sun);
  return vec4(col, a);
}`,
});
