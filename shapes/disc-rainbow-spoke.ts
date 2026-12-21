import { defineShape } from '../core/define.ts';

/** The grooves lie in the plane of the disc. Project only after finding the
 * local radius, so the highlights stay on their tracks as the disc rocks. */
export const ruledDisc = defineShape({
  name: 'ruled-optical-disc',
  about: 'A polished annulus with a clear spindle hole, a stepped hub and fine concentric grooves.',
  params: { depth: 0.7, grooves: 16, hub: 0.26, angle: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_depth);
  float r = length(q);
  vec2 n = q / max(0.001, r);
  vec2 axis = vec2(cos(p_angle), sin(p_angle));
  float along = dot(axis, n);
  float gleam = pow(abs(along), 6.0);
  float side = dot(n, vec2(-axis.y, axis.x));
  float cut = max(r - 0.91, p_hub * 0.44 - r);
  float track = (r - p_hub) / (0.88 - p_hub);
  float count = min(p_grooves, max(2.0, floor(0.26 * p_depth / max(0.001, PIXEL))));
  float ridges = 0.5 + 0.5 * cos(track * count * 6.2831853);
  float fine = smoothstep(0.57, 0.98, ridges);
  float ruled = smoothstep(0.01, 0.04, track) * (1.0 - smoothstep(0.96, 1.0, track));
  float reflection = 0.14 + 0.39 * gleam + 0.24 * pow(abs(side), 18.0);
  vec3 plate = mix(c0, c1, reflection) * (0.34 + 0.32 * reflection + 0.21 * fine * ruled);
  float inner = stroke(r - p_hub * 0.75, 0.025) + stroke(r - p_hub, 0.012);
  float edge = stroke(r - 0.89, 0.016) + stroke(r - 0.862, 0.006);
  float mirror = clamp((edge + inner) * (0.32 + 0.52 * abs(side)) + 0.1 * fine * ruled, 0.0, 1.0);
  vec3 metal = mix(plate, mix(c1, c2, 0.35 + 0.45 * gleam), mirror);
  return vec4(inked(metal, cut * 3.5), fillw(cut, 0.1));
}`,
});

/** Split the two spectral orders at the same azimuth. The weak return on the
 * opposite half of the disc reverses the order of the wavelengths. */
export const grooveSpectrum = defineShape({
  name: 'groove-spectrum',
  about: 'One half of a diffracted spectrum with curved colour boundaries and a fainter return spoke.',
  params: { depth: 0.7, angle: 0, spread: 0.4, hub: 0.26, grooves: 16, order: 1, echo: 0.65, split: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_depth);
  float r = length(q);
  vec2 axis = vec2(cos(p_angle), sin(p_angle));
  float x = dot(q, axis);
  float y = dot(q, vec2(-axis.y, axis.x));
  float track = (r - p_hub) / (0.88 - p_hub);
  float fringe = 0.5 + 0.5 * cos(track * p_grooves * 6.2831853);
  float bend = (0.5 - track) * (1.0 - p_depth) * 0.15;
  float span = p_spread * (0.14 + 0.86 * abs(x));
  float offset = (y - bend * x) * p_order;
  float t = clamp(offset / max(span, 0.001), 0.0, 1.0);
  // The two complementary bands are the light left after removing the
  // opposite order. Keep an explicit game palette in its supplied order.
  vec3 centre = c0;
  vec3 tip = c2;
  if (p_split > 0.5) {
    vec3 brightest = max(c0, max(c1, c2));
    float peak = max(brightest.r, max(brightest.g, brightest.b));
    vec3 source = max(c0, vec3(peak * 0.94));
    vec3 remainder = max(source - c2, vec3(0.0));
    vec3 opposite = max(source - c1, vec3(0.0));
    centre = mix(source, min(source, remainder + opposite), 0.9);
    centre = mix(centre, remainder, smoothstep(0.0, 0.29, t));
    tip = p_order > 0.0 ? c1 : c2;
  }
  vec3 tint = mix(mix(centre, c1, smoothstep(0.23, 0.62, t)), tip, smoothstep(0.62, 1.0, t));
  float power = x < 0.0 ? p_echo : 1.0;
  float cut = max(max(p_hub + 0.012 - r, r - 0.875), max(-offset, offset - span));
  float grating = 0.72 + 0.28 * fringe;
  float band = fillw(cut, 0.13);
  float shade = (1.0 - 0.58 * smoothstep(0.7, 1.0, t)) * grating * power;
  if (EDGE < 0.2) return vec4(tint * (0.38 + 0.62 * shade), band);
  return vec4(tint, band * shade + (1.0 - band) * halo(max(cut, 0.0), 0.045) * 0.22 * power);
}`,
});

export const opticalCatch = defineShape({
  name: 'optical-rim-catch',
  about: 'A fine reflection across the disc with a four-point catch on the outer lip.',
  params: { depth: 0.7, angle: 0, hub: 0.26, point: 0.11 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 axis = vec2(cos(p_angle), sin(p_angle));
  vec2 q = vec2(uv.x, uv.y / p_depth);
  float x = dot(q, axis);
  float y = dot(q, vec2(-axis.y, axis.x));
  float r = length(q);
  float d = max(max(p_hub - r, r - 0.9), abs(y) - 0.008 - 0.006 * r);
  vec2 delta = abs(uv - axis * vec2(0.88, 0.88 * p_depth));
  float star = (delta.x + delta.y + 5.0 * delta.x * delta.y / p_point - p_point) * 0.36;
  float dust = max(stroke(r - 0.891, 0.023), stroke(r - p_hub, 0.018)) * (1.0 - smoothstep(0.02, 0.14, abs(y)));
  float ray = fillw(d, 0.035) * (x > 0.0 ? 1.0 : 0.64);
  float shine = max(max(ray, dust), fillw(star, 0.06));
  return vec4(mix(c1, c0, max(shine, 0.45)), max(shine, EDGE * 0.55 * halo(length(delta), p_point * 1.45)));
}`,
});
