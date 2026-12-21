// Shapes for a stylus drawing a luminous spiral coil: the drawing pen, an ornate oval mirror frame and its glass.
import { defineShape } from '../core/define.ts';

/**
 * A drawing stylus seen from the side, pointing along +x with its nib tip at uv (0.94, 0).
 * c0 is the barrel, c1 the collar, pocket clip and stripe, c2 the pointed nib.
 */
export const stylusPen = defineShape({
  name: 'stylus-pen',
  about: 'A drawing stylus seen from the side: rounded barrel, banded collar, pocket clip and stripe, and a pointed nib along +x.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 qb = abs(vec2(uv.x + 0.285, uv.y)) - vec2(0.575, 0.185) + 0.06;
  float dBarrel = length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0) - 0.06;
  vec2 qc = abs(vec2(uv.x - 0.38, uv.y)) - vec2(0.075, 0.235) + 0.03;
  float dCollar = length(max(qc, 0.0)) + min(max(qc.x, qc.y), 0.0) - 0.03;
  float nx = clamp((uv.x - 0.44) / 0.5, 0.0, 1.0);
  float dNib = max(abs(uv.y) - 0.155 * (1.0 - nx), max(0.44 - uv.x, uv.x - 0.94));
  vec2 qk = abs(vec2(uv.x + 0.38, uv.y - 0.205)) - vec2(0.34, 0.055) + 0.045;
  float dClip = length(max(qk, 0.0)) + min(max(qk.x, qk.y), 0.0) - 0.045;
  vec2 qs = abs(vec2(uv.x + 0.3, uv.y - 0.07)) - vec2(0.42, 0.028) + 0.016;
  float dStripe = length(max(qs, 0.0)) + min(max(qs.x, qs.y), 0.0) - 0.016;
  float d = min(min(dBarrel, dCollar), min(dNib, min(dClip, dStripe)));
  vec3 col = c0;
  col = mix(col, c1, 1.0 - smoothstep(-0.01, 0.01, dStripe));
  col = mix(col, c1, 1.0 - smoothstep(-0.01, 0.01, min(dCollar, dClip)));
  col = mix(col, c2, 1.0 - smoothstep(-0.01, 0.01, dNib));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A tall oval ornate mirror frame: scalloped band with a raised inner lip, a bevelled rim and a bead trim,
 * crowned by a small crest at the top. The centre is left transparent for the glass behind it.
 * c0 is the frame body, c1 the trims and beads, c2 the inner groove.
 */
export const ornateMirror = defineShape({
  name: 'ornate-mirror',
  about: 'An ornate tall oval mirror frame with a scalloped band, raised inner lip, bevelled rim, bead trim and a small top crest.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * 1.34, uv.y);
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float outer = 0.85 + 0.04 * (0.5 + 0.5 * cos(a * 12.0));
  float dBand = max(r - outer, 0.68 - r);
  float ac = floor(a / 0.4488) * 0.4488 + 0.2244;
  vec2 bc = vec2(cos(ac), sin(ac)) * 0.875;
  float dBead = length(q - bc) - 0.058;
  vec2 tp = uv - vec2(0.0, 0.895);
  float dCrest = abs(tp.x) * 1.9 + abs(tp.y) - 0.085;
  float d = min(dBand, min(dBead, dCrest));
  vec3 col = c0;
  float groove = 1.0 - smoothstep(-0.006, 0.006, max(r - 0.775, 0.752 - r));
  float lip = 1.0 - smoothstep(-0.006, 0.006, max(r - 0.756, 0.68 - r));
  float rim = 1.0 - smoothstep(-0.006, 0.006, max(r - outer, outer - 0.035 - r));
  float bead = 1.0 - smoothstep(-0.006, 0.006, dBead);
  float crest = 1.0 - smoothstep(-0.006, 0.006, dCrest);
  col = mix(col, c2, groove);
  col = mix(col, c1, max(max(lip, rim), max(bead, crest)));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A tall oval mirror pane that sits behind the ornate frame: diagonal gradient with two soft bands of
 * reflected sheen sweeping across over the layer's life (sheen 0..1).
 * c0 is the deeper tint, c1 the lit tint, c2 the sheen.
 */
export const mirrorGlass = defineShape({
  name: 'mirror-glass',
  about: 'A tall oval mirror pane with a diagonal gradient and two soft bands of reflected sheen sweeping across.',
  params: { sheen: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(vec2(uv.x * 1.34, uv.y));
  float d = r - 0.8;
  float diag = uv.x * 0.57 + uv.y * 0.82;
  float s = p_sheen * 2.4 - 1.9;
  float a1 = diag - s;
  float a2 = a1 + 0.36;
  float band1 = exp(-a1 * a1 * 12.0);
  float band2 = exp(-a2 * a2 * 46.0);
  vec3 col = mix(c0, c1, clamp(0.45 + 0.5 * diag + 0.15 * uv.y, 0.0, 1.0));
  col = mix(col, c2, clamp(band1 * 0.75 + band2 * 0.5, 0.0, 1.0));
  return vec4(inked(col, d), fill(d));
}`,
});
