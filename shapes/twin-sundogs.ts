// Shapes for twin sun dogs blinking alternately: the 22-degree ice halo with its parhelic circle, the upper
// tangent arc, and one lenticular sun dog with a rainbow fringe, vertical tail and horizontal flare.
// All three read the theme edge so soft styles get bloom and flat styles stay crisp and opaque.
import { defineShape } from '../core/define.ts';

/**
 * A 22-degree ice halo ring crossed by a thin parhelic circle. c0 is the inner edge of the ring, c1 the body and
 * outer edge, c2 the outer rim and parhelic circle. `lit` gently thickens the bands as a sundog flashes.
 */
export const iceHalo = defineShape({
  name: 'ice-halo',
  about: 'A 22-degree ice halo ring (c0 inner, c1 body, c2 rim) crossed by a thin parhelic circle in c2.',
  params: { radius: 0.84, width: 0.022, band: 0.65, glow: 0.8, lit: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = max(p_radius, 0.05);
  float up = clamp(uv.y / max(r, 1e-4), -1.0, 1.0);
  float L = clamp(p_lit, 0.0, 1.0);
  float soft = smoothstep(0.2, 0.6, EDGE);
  float w = max(p_width * (0.86 + 0.14 * L), 1.25 * PIXEL);
  float dRing = abs(r - R) - w;
  // Brighter at the top and upper sides in soft themes; solid and even in flat themes.
  float gain = mix(1.0, 0.60 + 0.40 * smoothstep(-0.55, 0.90, up), soft);
  float t = clamp((r - (R - w)) / max(2.0 * w, 1e-4), 0.0, 1.0);
  vec3 ringCol = mix(mix(c0, c1, smoothstep(0.46, 0.84, t)), c2, smoothstep(0.80, 1.0, t));
  float ringA = fillw(dRing, 0.16) * gain;
  float bloom = soft * p_glow * 0.42 * halo(max(dRing, 0.0), 0.16) * gain;
  // Parhelic circle: a thin horizontal band through the sun, tapering to nothing at its ends.
  float bx = abs(uv.x);
  float bandTaper = max(0.0, 1.0 - pow(bx / 0.96, 2.0));
  float bk = clamp(p_band, 0.0, 1.0);
  float hb = max(0.013 * (0.80 + 0.20 * L) * bk * bandTaper, 0.55 * PIXEL * bandTaper);
  float dBand = abs(uv.y) - hb;
  float bandOn = step(0.002, bandTaper) * step(bx, 0.96);
  float bandA = fillw(dBand, 0.12) * bandOn;
  float bandGlow = soft * p_glow * 0.30 * halo(max(dBand, 0.0), 0.10) * bandTaper * bk;
  float body = max(ringA, bandA);
  vec3 col = mix(c2, ringCol, clamp(ringA / max(ringA + bandA, 1e-4), 0.0, 1.0));
  float gl = max(bloom, bandGlow);
  vec3 glCol = mix(c1, c2, 0.30);
  float a = max(body, gl);
  vec3 rgb = mix(glCol, col, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * One parhelion: a biconvex vertical lens with a hot inner core, a tapering vertical tail and a horizontal flare.
 * c0 is the hot inner edge and core, c1 the middle of the rainbow band and flare, c2 the cool outer fringe.
 * `lit` swells the whole dog from an ember (0) to a full flare (1). `flip` is -1 or 1 so the spectrum always runs
 * from the sun-facing side outward on both sides. `tail` and `flare` scale the two spikes.
 */
export const sunDog = defineShape({
  name: 'sun-dog',
  about: 'One sun dog: a vertical rainbow lens (c0 hot inner, c1 mid, c2 outer fringe) with a hot core, vertical tail and horizontal flare.',
  params: { lit: 0.7, flip: 1, tail: 1, flare: 1, glow: 0.95 },
  glsl: `vec4 shape(vec2 uv) {
  float L = clamp(p_lit, 0.0, 1.0);
  float fl = p_flip >= 0.0 ? 1.0 : -1.0;
  vec2 q = vec2(uv.x * ASPECT * fl, uv.y);
  float grow = 0.08 + 0.92 * L;
  vec2 v = q / max(grow, 0.05);
  // Vertical biconvex lens
  float ly = clamp(v.y / 0.82, -1.0, 1.0);
  float wLens = 0.40 * pow(max(1.0 - ly * ly, 0.0), 0.62);
  float xL = v.x + 0.02;
  float dLens = max(abs(xL) - wLens, abs(v.y) - 0.82);
  float sLens = clamp(xL / max(wLens, 1e-4), -1.2, 1.2);
  vec3 colLens = mix(mix(c0, c1, smoothstep(-0.95, -0.35, sLens)), c2, smoothstep(0.10, 0.60, sLens));
  // Hot inner core sliver
  float wCore = wLens * 0.38;
  float dCore = max(abs(xL + 0.08) - wCore, abs(v.y) - 0.66);
  // Tapering vertical tail rising from the lens
  float topY = max(0.52, 0.98 * clamp(p_tail, 0.15, 1.0));
  float ty = clamp((v.y - 0.10) / max(topY - 0.10, 0.08), 0.0, 1.0);
  float wTail = 0.105 * pow(max(1.0 - ty, 0.0), 1.2);
  float xT = v.x + 0.01;
  float dTail = max(abs(xT) - wTail, max(0.10 - v.y, v.y - topY));
  float sTail = clamp(xT / max(wTail, 1e-4), -1.2, 1.2);
  vec3 colTail = mix(mix(c0, c1, smoothstep(-0.95, -0.35, sTail)), c2, smoothstep(0.10, 0.60, sTail));
  // Horizontal flare through the centre
  float reach = 1.48 * clamp(p_flare, 0.2, 1.0);
  float fx = clamp(v.x / reach, -1.0, 1.0);
  float wFlare = 0.075 * pow(max(1.0 - fx * fx, 0.0), 0.75) + 0.012;
  float dFlare = max(abs(v.y) - wFlare, abs(v.x) - reach);
  float aFl = abs(fx);
  vec3 colFlare = mix(mix(c0, c1, smoothstep(0.10, 0.60, aFl)), c2, smoothstep(0.55, 1.0, aFl));
  // Union: nearest surface wins
  float dB = dLens;
  vec3 col = colLens;
  float inkD = dLens * max(1.0, 0.09 / max(2.0 * wLens, 1e-3));
  if (dTail < dB) { dB = dTail; col = colTail; inkD = -1.0; }
  if (dFlare < dB) { dB = dFlare; col = colFlare; inkD = -1.0; }
  if (dCore < dB) { dB = dCore; col = c0; inkD = -1.0; }
  float bodyA = fillw(dB, 0.3);
  vec3 bodyCol = inked(col, inkD);
  // Soft halo around the whole dog in soft themes only
  float soft = smoothstep(0.2, 0.6, EDGE);
  float gl = soft * p_glow * halo(length(v * vec2(0.78, 0.62)), 0.95) * (0.10 + 0.90 * L);
  vec3 glCol = mix(c1, c0, 0.35);
  float a = max(bodyA, gl);
  vec3 rgb = mix(glCol, bodyCol, clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * The upper tangent arc: a band that touches the halo at the top and sweeps up into two wings.
 * c0 is the inner edge, c1 the outer edge and c2 the hot highlight line. `radius`, `lift` and `width` are in the
 * quad's own units (uv -1..1), `span` is the half-angle of the wings in radians, `lit` warms the highlight.
 */
export const tangentArc = defineShape({
  name: 'tangent-arc',
  about: 'The upper tangent arc: a band above the halo touching it at the top and flaring up in two wings (c0 inner, c1 outer, c2 hot line).',
  params: { radius: 0.80, lift: 0.18, width: 0.05, span: 0.95, lit: 0.7, glow: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.x, uv.y);
  float aa = abs(a);
  float sp = max(p_span, 0.2);
  float R = max(p_radius, 0.05);
  float t = clamp(aa / sp, 0.0, 1.0);
  float arcR = R + p_lift * pow(t, 1.7);
  float tw = pow(max(1.0 - t, 0.0), 0.75);
  float hw = max(0.5 * p_width * tw, 1.25 * PIXEL) * step(aa, sp);
  float d = abs(r - arcR) - hw;
  float taper = (1.0 - smoothstep(0.68, 1.0, t)) * (1.0 - step(sp, aa));
  float inside = fillw(d, 0.12) * (1.0 - step(sp, aa));
  float tt = clamp((r - (arcR - hw)) / max(2.0 * hw, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.85, tt));
  float hi = 1.0 - smoothstep(0.0, 0.42, abs(tt - 0.26 - 0.08 * clamp(p_lit, 0.0, 1.0)));
  col = mix(col, c2, 0.55 * hi);
  float soft = smoothstep(0.2, 0.6, EDGE);
  float gl = soft * p_glow * 0.45 * halo(max(d, 0.0), 0.12) * taper * (0.55 + 0.45 * clamp(p_lit, 0.0, 1.0));
  vec3 glCol = mix(c0, c2, 0.35);
  float al = max(inside, gl);
  vec3 rgb = mix(glCol, col, clamp(inside / max(al, 1e-4), 0.0, 1.0));
  return vec4(rgb, al);
}`,
});
