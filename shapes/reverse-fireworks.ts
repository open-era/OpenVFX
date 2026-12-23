// Shapes for `signature.reverse-fireworks`: a crisp converging/descending firework star core and an upward arrival
// pop plume on touchdown. Both end by shrinking/thinning on flat themes (`p_hard > 0.5`) so flat-fades stays clean.
import { defineShape } from '../core/define.ts';

/**
 * A sharp four-point firework star with short diagonal sub-rays and a bright centre core: used for the convergence
 * pinch high above and the descending rocket head. Keeps all geometry inside [-0.84, 0.84] so the quad never clips.
 */
export const fireworkStar = defineShape({
  name: 'firework-star',
  about:
    'A crisp four-point firework star with diagonal sub-rays: c0 body rays, c1 bright core, c2 diagonal accent tips.',
  params: {
    /** Overall star reach in uv units, 0..0.82; animate to 0 to close cleanly without fading. */
    radius: 0.72,
    /** Core disc size as a share of radius, 0.12..0.45. */
    core: 0.28,
    /** Spin angle in radians. */
    spin: 0,
    /** 1 on flat themes (crisp solid cut, zero alpha dither), 0 on soft themes (subtle bloom). */
    hard: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float R = p_radius;
  float show = step(0.005, R) * mix(1.0, step(1.5 * px, R), p_hard);
  if (show < 0.5) return vec4(c0, 0.0);

  vec2 q = rot2(p_spin) * uv;
  vec2 qa = abs(q);
  // Four-point concave astroid-like main star plus smaller 45-deg accent spikes.
  float mainArm = max(qa.x + qa.y * 3.1, qa.y + qa.x * 3.1) - R;
  vec2 qr = abs(rot2(0.785398) * q);
  float subArm = max(qr.x + qr.y * 3.4, qr.y + qr.x * 3.4) - R * 0.58;
  float discD = length(q) - R * p_core;
  float d = min(min(mainArm, subArm), discD);

  float cov = fillw(d, max(R, 0.12));
  float glowA = (1.0 - p_hard) * EDGE * 0.52 * halo(max(d, 0.0), R * 0.28 + 0.03);
  float a = clamp(max(cov, glowA), 0.0, 1.0);

  float rNorm = clamp(length(q) / max(R, 0.001), 0.0, 1.0);
  float isSub = step(subArm, mainArm) * step(discD, subArm + 0.08);
  vec3 col = mix(c1, c0, smoothstep(p_core * 0.65, 0.68, rNorm));
  col = mix(col, c2, clamp(isSub * 0.65 + smoothstep(0.55, 0.95, rNorm) * 0.45, 0.0, 0.8));

  float inkD = d * max(1.0, 0.12 / max(R * p_core, 0.001));
  float border = mix((1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y)))), 1.0, p_hard);
  return vec4(inked(col, inkD), a * border);
}`,
});

/**
 * A small upward pop of light rising from the floor on touchdown: a vertical tapered teardrop plume plus a narrow
 * central shaft, expanding upward from uv.y = -0.78 and narrowing/receding cleanly to zero.
 */
export const arrivalPlume = defineShape({
  name: 'arrival-plume',
  about:
    'An upward pop of arrival light from the ground: c0 outer plume, c1 hot inner core, c2 rising crest highlight.',
  params: {
    /** Height of the plume in uv units, 0..1.48 (starts at uv.y = -0.76). */
    height: 1.25,
    /** Half-width of the plume at its widest swell in uv.x units, 0..0.55; animate to 0 to end cleanly. */
    width: 0.34,
    /** Bottom lift in uv.y units (0 sits on floor, positive lifts the base off as the plume clears). */
    lift: 0,
    /** 1 on flat themes (crisp solid silhouette, zero alpha dither), 0 on soft themes. */
    hard: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width;
  float h = p_height;
  float show = step(0.005, w) * step(0.01, h) * mix(1.0, step(1.1 * px, w), p_hard);
  if (show < 0.5) return vec4(c0, 0.0);

  float y0 = -0.76 + p_lift;
  float y1 = min(0.84, y0 + h);
  float span = max(0.02, y1 - y0);
  float t = clamp((uv.y - y0) / span, 0.0, 1.0);
  float dyOut = max(0.0, max(y0 - uv.y, uv.y - y1));

  // Sleek upward pop flare: crisp narrow spire with a gentle swell near the base, tapering sharply upward.
  float profile = sin(pow(t, 0.52) * 3.14159265) * (1.0 - 0.32 * t);
  float halfW = w * profile;
  float d = length(vec2(max(0.0, abs(uv.x) - halfW), dyOut));
  float signedD = (dyOut > 0.0) ? d : (abs(uv.x) - halfW);

  float cov = fillw(signedD, max(w, 0.12));
  float glowA = (1.0 - p_hard) * EDGE * 0.42 * halo(max(signedD, 0.0), w * 0.58 + 0.025);
  float a = clamp(max(cov, glowA), 0.0, 1.0);

  // Bright inner core column, primary body, vivid accent crest along the upper half.
  float inner = smoothstep(halfW * 0.65 + 0.01, 0.0, abs(uv.x)) * (1.0 - smoothstep(0.45, 0.85, t));
  vec3 col = mix(c0, c2, smoothstep(0.32, 0.85, t) * 0.82);
  col = mix(col, c1, clamp(inner * 0.78, 0.0, 1.0));

  float inkD = signedD * max(1.0, 0.12 / max(w, 0.001));
  float border = mix((1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y)))), 1.0, p_hard);
  return vec4(inked(col, inkD), a * border);
}`,
});
