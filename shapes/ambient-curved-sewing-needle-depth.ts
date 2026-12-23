import { defineShape } from '../core/define.ts';

// Ground shadows for ambient.curved-sewing-needle. The sewing assembly floats above a floor through the effect
// origin, so each part casts its shadow onto the ground plane (space: 'ground'): the folded hem, its running
// stitches, the rocking needle arc and the thread loop paid out from the eye. Soft styles get a feathered penumbra
// with a denser umbra; flat styles draw two opaque tones so the shadow never reads as a see-through smudge.
// Every shader works in q units (uv * vec2(ASPECT, 1.0)): one q unit is the quad's half-height in effect units,
// so a band stays round in the world whatever the quad's proportions.
const SHADE = `
vec3 shadowTint() {
  // A shadow is the part's own paint darkened and slightly greyed: dark enough to read as a shadow over any
  // backdrop, yet it still follows the effect's colours when a game recolours it.
  vec3 tint = mix(c0, c1, 0.35);
  float grey = tint.r * 0.30 + tint.g * 0.55 + tint.b * 0.15;
  return mix(tint, vec3(grey), 0.15);
}
// Signed distance d (negative inside) to shadow colour and coverage; guard fades the quad's rim to zero.
vec4 shadowFinish(float d, float pen, float inner, float guard) {
  vec3 shade = shadowTint();
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  // Soft styles: feathered penumbra and a denser umbra inside it.
  float outer = 1.0 - smoothstep(-pen * 0.35, pen, d);
  float umb = 1.0 - smoothstep(-inner, inner * 0.2, d);
  float aSoft = clamp(outer * 0.32 + umb * 0.24, 0.0, 0.56);
  vec3 softCol = shade * mix(0.42, 0.52, umb);
  // Flat styles: two opaque tones, the deeper umbra inside the lighter penumbra.
  float umbFlat = fillw(d + inner * 0.9, 0.5);
  float aFlat = max(fillw(d, 0.5), umbFlat);
  vec3 colFlat = mix(shade * 0.58, shade * 0.42, umbFlat);
  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat, aSoft, softTheme) * guard);
}
`;

/** Cast ground shadow of the folded hem: a soft band whose upper edge carries the cloth ripple and the dip the
 *  pressing needle leaves in the hem. */
export const sewingHemShadow = defineShape({
  name: 'sewing-hem-shadow',
  about: 'Cast floor shadow of the folded hem: a rippled soft band that dips where the needle presses, two opaque tones in flat styles.',
  params: { span: 5, wave: 0, freq: 1.224, wamp: 0.076, dip: 0, xdip: -1.71, kd: 0.648, thick: 0.18 },
  glsl: `${SHADE}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float ripple = p_wamp * sin(p_freq * q.x + p_wave);
  float dent = p_dip * exp(-p_kd * (q.x - p_xdip) * (q.x - p_xdip));
  float cy = ripple - dent;
  float band = abs(q.y - cy) - p_thick;
  float ends = abs(q.x) - p_span;
  float d = max(band, ends);
  float pen = p_thick * 1.3 + 0.06;
  float inner = p_thick * 0.55 + 0.02;
  float guard = (1.0 - smoothstep(0.94, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.9, 1.0, abs(uv.y)));
  return shadowFinish(d, pen, inner, guard);
}`,
});

/** Cast ground shadow of the rocking curved needle: an ellipse arc matching the bent shank's sweep, tapering to
 *  the point and rotating with the needle's rock. */
export const sewingNeedleShadow = defineShape({
  name: 'sewing-needle-shadow',
  about: 'Cast floor shadow of the curved needle: a tapering arc on an ellipse that rocks with the needle, soft or two opaque tones.',
  params: { ax: 1.8, ay: 0.61, thick: 0.13, rock: 0, sweep: 3.12 },
  glsl: `${SHADE}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float g = length(vec2(q.x / p_ax, q.y / p_ay));
  // First-order distance to the ellipse: (g - 1) / |grad g|, easing to the short axis near the centre.
  float grad = length(vec2(q.x / (p_ax * p_ax), q.y / (p_ay * p_ay)));
  float dE = (g - 1.0) * mix(min(p_ax, p_ay), 1.0 / max(grad, 1e-4), smoothstep(0.0, 0.3, g));
  // Ellipse parameter a runs from the eye (rock - sweep) to the point (rock); s tapers the point to nothing.
  float ang = atan(q.y / p_ay, q.x / p_ax + 1e-6) + 1.5707963;
  float hsweep = p_sweep * 0.5;
  float dA = mod(ang - (p_rock - hsweep) + 3.1415927, 6.2831853) - 3.1415927;
  float s = clamp((dA + hsweep) / p_sweep, 0.0, 1.0);
  float taper = 1.0 - 0.99 * smoothstep(0.72, 1.0, s);
  float band = abs(dE) - p_thick * taper;
  float endD = max(abs(dA) - hsweep, 0.0) * (p_ax + p_ay) * 0.5;
  float d = max(band, endD);
  float pen = p_thick * 1.3 + 0.06;
  float inner = p_thick * 0.6 + 0.02;
  float guard = (1.0 - smoothstep(0.94, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.92, 1.0, abs(uv.y)));
  return shadowFinish(d, pen, inner, guard);
}`,
});

/** Cast ground shadow of the thread loop: a quadratic arc from the anchored tail to the eye, bowing out with
 *  slack and closing as the stitch draws tight. */
export const sewingThreadShadow = defineShape({
  name: 'sewing-thread-shadow',
  about: 'Cast floor shadow of the thread loop: a soft bowed band from the anchored tail to the eye, two opaque tones in flat styles.',
  params: { ax: -0.9, ay: -0.29, bx: -1.8, by: 0.3, cx: 0, cy: -0.1, thick: 0.05 },
  glsl: `${SHADE}
vec2 shadowArc(vec2 a, vec2 b, vec2 c, float t) {
  float u = 1.0 - t;
  return u * u * a + 2.0 * u * t * b + t * t * c;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 a = vec2(p_ax, p_ay), b = vec2(p_bx, p_by), c = vec2(p_cx, p_cy);
  float best = 1e5;
  vec2 prev = a;
  for (int i = 1; i <= 7; i++) {
    vec2 at = shadowArc(a, b, c, float(i) / 7.0);
    vec2 e = at - prev;
    float h = clamp(dot(q - prev, e) / max(dot(e, e), 1e-6), 0.0, 1.0);
    best = min(best, length(q - prev - e * h));
    prev = at;
  }
  float d = best - p_thick;
  float pen = p_thick * 1.3 + 0.06;
  float inner = p_thick * 0.6 + 0.02;
  float guard = (1.0 - smoothstep(0.94, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.92, 1.0, abs(uv.y)));
  return shadowFinish(d, pen, inner, guard);
}`,
});

/** Cast ground shadow of the running stitches: a row of short slanted bars along the hem, following the cloth
 *  ripple and the press dip beneath the fold. */
export const sewingStitchShadow = defineShape({
  name: 'sewing-stitch-shadow',
  about: 'Cast floor shadow of the hem stitches: a row of short slanted bars that ripple with the cloth, soft or two opaque tones.',
  params: { count: 8, x0: -5.8, pitch: 1.5, len: 0.9, y0: 0.13, rise: 0.1, thick: 0.19,
    wave: 0, freq: 0.884, wamp: 0.059, dip: 0, xdip: -2.37, kd: 0.338 },
  glsl: `${SHADE}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float local = q.x - p_x0;
  float cell = floor(local / p_pitch);
  float px = local - cell * p_pitch;
  if (cell < -0.5 || cell > p_count - 1.0) return vec4(0.0);
  // The ripple and press dip shift the whole row on the floor; each stitch is a short slanted capsule.
  float shift = p_wamp * sin(p_freq * q.x + p_wave) - p_dip * exp(-p_kd * (q.x - p_xdip) * (q.x - p_xdip));
  float yl = q.y - shift - p_y0;
  vec2 ab = vec2(p_len, p_rise);
  float h = clamp(px * ab.x / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float d = length(vec2(px, yl) - ab * h) - p_thick;
  float pen = p_thick * 1.3 + 0.06;
  float inner = p_thick * 0.6 + 0.02;
  float guard = (1.0 - smoothstep(0.94, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.9, 1.0, abs(uv.y)));
  return shadowFinish(d, pen, inner, guard);
}`,
});
