// Luminous sky-tear shapes for portal.sky-rift-ribbons: `skyRiftTear` paints the bright eye-shaped window of sky
// light seen through the tear, and `skyRiftRim` draws its ragged glowing outline and soft outer halo.
// Every animated term reads U at whole cycles, so looping layers wrap seamlessly.
import { defineShape } from '../core/define.ts';

const SKY_RIFT_PARAMS = {
  /** Vertical half-length of the slit in uv units (leaving room for the tips and halo). */
  len: 0.82,
  /** Horizontal half-width of the opening at its middle in isotropic uv units (relative to quad height). */
  slit: 0.32,
  /** 0..1 opening multiplier (animate 0..1 on open, 1..0 to close). */
  open: 1,
  /** How ragged and toothed the torn lips are (0 smooth, 2 deeply jagged). */
  jag: 1,
  /** 1 for drifting shimmer and inner cloud bands over U, 0 for the calm reduced-motion frame. */
  flow: 1,
  /** Constant per-play fracture seed in 0..1. */
  phase: 0,
  /** 1 for flat themes (fx.look.solid > 0): crisp bands and ink contour, no soft outer halo. */
  solid: 0,
};

// Shared isotropic SDF for the bent, ragged, eye-shaped vertical sky tear.
const SKY_SDF_GLSL = `
// Smooth piecewise noise along y, continuous at every cell boundary.
float riftDrift(float y, float freq, float salt) {
  float s = y * freq + 12.0;
  float cell = floor(s);
  float f = fract(s);
  float a = hash21(vec2(cell, salt)) - 0.5;
  float b = hash21(vec2(cell + 1.0, salt)) - 0.5;
  float t = f * f * (3.0 - 2.0 * f);
  return mix(a, b, t);
}
struct RiftShape { float d; float yn; float xr; float halfW; float pulse; };
RiftShape riftFields(vec2 uv) {
  const float TURN = 6.2831853;
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float L = max(p_len, 1e-4);
  float yn = abs(q.y) / L;
  float seed = fract(p_phase * 17.9) * 41.0 + 4.0;
  float t = TURN * U * p_flow;
  float ph = p_phase * TURN;

  // Slow S-bend of the tear so it reads as torn through moving air rather than a perfect shape.
  float spine = (riftDrift(q.y, 2.4, seed + 1.0) * 0.17 + sin(q.y * 2.2 + ph) * 0.035) * p_jag
    * (1.0 - 0.55 * min(yn, 1.0));
  float xr = q.x - spine;

  // Sharp-tipped vertical eye profile.
  float eye = pow(max(0.0, 1.0 - min(yn, 1.0) * min(yn, 1.0)), 1.3) * p_slit * clamp(p_open, 0.0, 1.4);

  // Independent toothed lips, blended smoothly across the centre so the distance has no jump.
  float lipL = (riftDrift(q.y, 5.2, seed + 7.0) * 0.72 + riftDrift(q.y, 10.5, seed + 15.0) * 0.34) * p_jag;
  float lipR = (riftDrift(q.y, 5.2, seed + 23.0) * 0.72 + riftDrift(q.y, 10.5, seed + 31.0) * 0.34) * p_jag;
  float lip = mix(lipL, lipR, smoothstep(-0.045, 0.045, xr));
  float lipMask = (1.0 - smoothstep(0.42, 1.0, yn)) * clamp(p_open, 0.0, 1.0);
  float halfW = max(0.0, eye + lip * 0.17 * lipMask);

  float dx = abs(xr) - halfW;
  float dy = abs(q.y) - L;
  float d = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  // Two gentle shimmer waves along the lips, whole cycles over U so loops close.
  float w1 = 0.5 + 0.5 * sin(q.y * 8.5 + ph * 1.4 + t);
  float w2 = 0.5 + 0.5 * cos(q.y * 15.0 - ph * 2.3 - t * 2.0);
  float pulse = mix(1.0, 0.62 + 0.38 * w1 * (0.62 + 0.38 * w2), clamp(p_flow, 0.0, 1.0));

  RiftShape o;
  o.d = d;
  o.yn = yn;
  o.xr = xr;
  o.halfW = halfW;
  o.pulse = pulse;
  return o;
}`;

export const skyRiftTear = defineShape({
  name: 'sky-rift-tear',
  about:
    'The luminous sky window inside a vertical rift: a hot c0 heart shaded through c1 body to c2 lips, with slow ' +
    'drifting cloud bands. Put skyRiftRim on top for its glowing ragged edge.',
  params: { ...SKY_RIFT_PARAMS },
  glsl: `${SKY_SDF_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_len < 0.015 || p_open < 0.015) return vec4(0.0);
  RiftShape s = riftFields(uv);
  float body = fill(s.d);
  if (body < 0.001) return vec4(0.0);

  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float across = clamp(abs(s.xr) / max(s.halfW, 0.02), 0.0, 1.6);
  float along = clamp(q.y / max(p_len, 0.05), -1.0, 1.0);
  float t = TURN * U * p_flow;
  float ph = p_phase * TURN;

  // Vertical heart of the window, brightest at the middle and narrow at the tips.
  float heart = exp(-across * across * 2.7) * (1.0 - 0.3 * along * along);
  // Cloud bands drifting across the opening.
  float bands = 0.5 + 0.5 * cos(along * 4.6 - across * 3.2 + t + ph);
  float grain = fbm(rot2(t) * vec2(q.x * 5.0, q.y * 3.6) + vec2(4.0, 2.0));
  float sheen = clamp(0.35 + 0.65 * bands * (0.55 + 0.45 * grain), 0.0, 1.0);

  vec3 col = mix(c2, c1, smoothstep(0.0, 0.9, 1.0 - across));
  col = mix(col, c1, 0.28 * sheen * (1.0 - heart) * (1.0 - smoothstep(0.25, 1.0, across)));
  col = mix(col, c0, clamp(heart * (0.78 + 0.22 * sheen) * mix(0.92, 0.9, S), 0.0, 1.0));
  return vec4(col, body);
}`,
});

export const skyRiftRim = defineShape({
  name: 'sky-rift-rim',
  about:
    'The ragged glowing rim of a vertical sky tear: a hot c1 filament on a c0 band with a soft c2 outer halo on ' +
    'glowing themes, and an ink contour in flat ones. Shares the tear geometry parameters.',
  params: { ...SKY_RIFT_PARAMS, rim: 0.058 },
  glsl: `${SKY_SDF_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_len < 0.015 || p_open < 0.015 || p_rim < mix(1e-4, 0.6 * px, S)) return vec4(0.0);
  RiftShape s = riftFields(uv);

  // Thicker at pulsing knots, tapering toward the sharp tips.
  float tipMask = 0.58 + 0.42 * (1.0 - smoothstep(0.42, 1.05, s.yn));
  float rw = max(p_rim * (0.76 + 0.46 * s.pulse) * tipMask, S * 0.85 * PIXEL);
  float dRim = abs(s.d) - rw * 0.5;

  float band = fillw(dRim, max(rw * 2.3, 0.08));
  float hotW = max(rw * mix(0.32, 0.4, S) * (0.68 + 0.42 * s.pulse), S * 0.65 * PIXEL);
  float hot = fillw(abs(s.d) - hotW * 0.5, max(hotW * 2.4, 0.07));

  // Outer halo only on soft themes, fading before the quad edge so it never clips.
  float edgeFade = (1.0 - smoothstep(0.84, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float outer = (1.0 - S) * EDGE * (0.42 + 0.34 * s.pulse) * halo(max(dRim, 0.0), rw * 2.9 + 0.10) * edgeFade;

  float cover = max(band, outer);
  if (cover < 0.001) return vec4(0.0);

  float hotMix = clamp(hot * (0.64 + 0.36 * s.pulse), 0.0, 1.0);
  hotMix = mix(hotMix, smoothstep(0.32, 0.68, hotMix) * 0.95, S);
  vec3 rimRgb = mix(c0, c1, hotMix);
  // Keep toon ink as a crisp contour just outside the rim band so the bright rim colour stays bold.
  float inkD = (s.d - rw * 0.5) * 1.35;
  vec3 solidRgb = inked(rimRgb, inkD);
  float haloMix = clamp(0.32 + 0.68 * smoothstep(0.0, rw * 2.2 + 0.06, max(dRim, 0.0)), 0.0, 1.0);
  vec3 haloRgb = mix(c1, c2, haloMix);
  vec3 col = mix(haloRgb, solidRgb, clamp(band / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});
