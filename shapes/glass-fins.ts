import { defineShape } from '../core/define.ts';

/** One polar fan on either side of the anchor. All passes sample the same bent surface. */
export const glassFins = defineShape({
  name: 'glass-fins',
  about: 'Paired scalloped fins with flexible ribs and sliding reflections.',
  params: { phase: 0, spread: 1.42, strokeSize: 0.026, rays: 5, flex: 0.24, notch: 0.065, shine: 0.065, pass: 0, side: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Each fin can be drawn on its own quad: the two halves are disjoint, so together they
  // reproduce the paired picture and apart they can stand on their own planes in space.
  if (uv.x * p_side < 0.0) return vec4(0.0);
  float side = p_side;
  vec2 q = vec2(abs(uv.x) - 0.056, uv.y);
  float r = max(length(q), 0.001);
  float beat = p_phase + side * 0.25;
  float wave = beat - 3.1 * r;
  float swing = p_flex * (0.65 * sin(wave) + 0.35 * sin(beat));
  float aperture = p_spread * (0.92 + 0.64 * p_flex * cos(wave));
  float angle = atan(q.y, max(q.x, 0.001)) + 0.17 - swing - 0.16 * r;
  float v = 0.5 - angle / aperture;
  float fan = clamp(v, 0.0, 1.0);
  float rib = fan * p_rays;
  float cell = fract(rib);
  float bevel = 4.0 * cell * (1.0 - cell);
  float reach = 0.73 - 0.26 * fan + 0.218 * sin(3.14159 * fan) - p_notch * bevel * (5.0 / max(5.0, p_rays));
  reach += p_flex * 0.22 * cos(beat - 4.0 * fan);
  float end = r - reach;
  float edge = (abs(angle) - 0.5 * aperture) * r;
  float d = max(max(edge, end), max(-q.x, 0.025 - r));
  float w = p_strokeSize;
  float inside = fillw(d, 0.09);
  if (p_pass < 0.5) {
    float rim = fillw(d, 0.09) * (1.0 - fillw(d + 1.65 * w, 0.06));
    float thickness = smoothstep(0.55, 1.0, r / reach);
    vec3 body = mix(c0, c1, 0.26 + 0.55 * fan);
    vec3 enamel = mix(c0, c1, 0.35 + 0.3 * cos(beat - 4.0 * fan));
    enamel = mix(enamel, c2, 0.82 * smoothstep(0.58, 0.96, r / reach));
    float tint = EDGE > 0.2 ? 0.12 + 0.23 * thickness + 0.12 * cell : 0.0;
    return vec4(mix(body, enamel, rim), max(rim, tint * inside));
  }
  if (p_pass < 1.5) {
    float ridge = min(cell, 1.0 - cell) * aperture * r / p_rays;
    float halfRay = min(w * (0.68 - 0.42 * r), 0.006 + 0.17 * aperture * r / p_rays);
    float ray = fillw(ridge - halfRay, 0.035);
    vec3 colour = mix(c0, c1, smoothstep(0.13, 0.8, r));
    return vec4(colour, ray * inside);
  }
  // The two reflections travel together, breaking at each facet of the pleat.
  float plane = q.x + 0.44 * q.y - 0.46 - 0.53 * p_flex * sin(beat - 0.6) + 0.013 * bevel;
  float taper = 0.2 + 0.8 * sin(3.14159 * fan);
  float slash = min(abs(plane) - p_shine * 0.52 * taper, abs(plane - 1.29 * p_shine) - p_shine * 0.19 * taper);
  float gleam = fillw(slash, 0.045) * inside;
  float lip = fillw(abs(end + w * 0.68) - w * 0.34, 0.03) * inside;
  return vec4(mix(c0, c1, max(lip, 1.0 - smoothstep(0.0, p_shine, abs(plane)))), max(gleam, lip));
}`,
});
