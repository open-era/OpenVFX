import { defineShape } from '../core/define.ts';

/**
 * The wound itself: a ragged, slightly bowed slit in the skin with a swollen, wet raw lip. Drawn under the tissue,
 * its opening and lip narrow as `open` falls so the growing tissue closes over it.
 */
export const woundTear = defineShape({
  name: 'wound-tear',
  about: 'A ragged, bowed gash with a swollen raw lip and wet glints, narrowing as it closes.',
  params: { length: 0.36, gap: 0.12, open: 1, lip: 0.055, tilt: 0.3, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = p_phase;
  vec2 w = rot2(p_tilt) * uv;
  float y0 = 0.35 * (w.x * w.x - 0.5 * p_length * p_length);
  float wy = w.y - y0;
  float span = max(0.0, 1.0 - (w.x / p_length) * (w.x / p_length));
  float lipEdge = p_lip * (0.5 + 0.5 * p_open) * (1.0 + 0.64 * (vnoise(vec2(w.x * 11.0 + a * 7.0, 1.0)) - 0.5));
  float hl = p_gap * p_open * pow(span, 0.58) * (0.78 + 0.44 * vnoise(vec2(w.x * 9.0 + a * 5.0, 2.0 + a * 3.0)));
  float dSlit = max(abs(wy) - hl, abs(w.x) - p_length);
  float dOuter = dSlit - lipEdge;
  float grain = vnoise(w * 24.0 + vec2(a * 11.0, 3.0));
  float strand = pow(0.5 + 0.5 * cos(w.x * 44.0 + 3.0 * vnoise(w * 7.0 + a * 5.0)), 5.0);
  // Deep raw interior: dark at the heart, with pinkish raw strands toward the edges.
  vec3 deep = c1 * (0.22 + 0.10 * grain + 0.06 * strand) * (0.72 + 0.4 * smoothstep(-0.18, 0.0, dSlit));
  deep = mix(deep, c0 * 0.42, 0.3 * strand);
  // Swollen lip: brightest along its inner rim, folding away toward the outer edge.
  float lipZone = smoothstep(0.0, lipEdge * 0.85, dSlit);
  float rim = 1.0 - smoothstep(0.0, lipEdge * 0.45, abs(dSlit));
  vec3 flesh = mix(c0, c2, clamp(0.24 * grain + 0.45 * rim, 0.0, 1.0)) * (0.74 + 0.44 * lipZone + 0.14 * grain);
  vec3 rgb = mix(deep, flesh, smoothstep(-0.004, 0.010, dSlit));
  // Wet glints along the inner lip.
  float glint = pow(0.5 + 0.5 * sin(w.x * 29.0 + a * 8.0), 12.0) * rim;
  rgb = mix(rgb, c2 * 1.4, clamp(0.7 * glint, 0.0, 1.0));
  return vec4(inked(rgb, dOuter), fillw(dOuter, 0.22));
}`,
});

/**
 * New tissue creeping outward from the wound lip. pass 0 draws the lumpy lobed body with pebbled granulation bumps,
 * subtle radiating grain and a raw darker margin; pass 1 draws the bright young growth rim along the advancing edge.
 */
export const tissueBloom = defineShape({
  name: 'tissue-bloom',
  about: 'Lobed pink tissue spreading around a wound lip, with lumpy pebbled bumps and a bright growing edge.',
  params: {
    front: 0.3, length: 0.36, gap: 0.12, open: 1, lip: 0.055, tilt: 0.3,
    lobes: 7, ragged: 0.26, rim: 0.085, phase: 0, pass: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float a = p_phase;
  vec2 w = rot2(p_tilt) * uv;
  float y0 = 0.35 * (w.x * w.x - 0.5 * p_length * p_length);
  float wy = w.y - y0;
  float span = max(0.0, 1.0 - (w.x / p_length) * (w.x / p_length));
  float lipEdge = p_lip * (0.5 + 0.5 * p_open) * (1.0 + 0.64 * (vnoise(vec2(w.x * 11.0 + a * 7.0, 1.0)) - 0.5));
  float hl = p_gap * p_open * pow(span, 0.58) * (0.78 + 0.44 * vnoise(vec2(w.x * 9.0 + a * 5.0, 2.0 + a * 3.0)));
  float dSlit = max(abs(wy) - hl, abs(w.x) - p_length);
  float dLip = dSlit - lipEdge;
  float theta = atan(uv.y, uv.x);
  float wob = 0.9 * sin(theta * 3.0 + a * 5.0 + 1.4 * sin(theta * 2.0 - a * 4.0));
  float scallop = 0.5 + 0.5 * cos(theta * p_lobes + a * 6.2831853 + wob);
  float wave = vnoise(vec2(cos(theta), sin(theta)) * 3.4 + vec2(a * 17.0, 4.0));
  float fine = vnoise(vec2(cos(theta), sin(theta)) * 8.0 - vec2(a * 11.0, 2.0));
  float thick = p_front * (0.78 + 0.14 * scallop + 0.4 * p_ragged * (wave - 0.5) + 0.22 * p_ragged * (fine - 0.5));
  float dOuter = dLip - thick;
  float mott = vnoise(uv * 5.0 + vec2(a * 11.0, 2.0));
  if (p_pass > 0.5) {
    float rimW = max(p_rim, 0.018);
    float dRim = max(abs(dOuter + rimW * 0.6) - rimW * 0.6, -dLip);
    if (EDGE > 0.2) {
      float energy = halo(max(dRim, 0.0), rimW * 1.45) * (0.5 + 0.5 * mott);
      return vec4(mix(c0, c1, 0.2) * 1.5, clamp(energy * 1.05, 0.0, 1.0));
    }
    return vec4(mix(c0, c1, 0.3) * 1.45, fillw(dRim, 0.14));
  }
  // Overlap the wound lip a little so the anti-aliased seam between the two shapes never lets the backdrop through.
  float dTissue = max(dOuter, -(dLip + 0.022));
  float lump = 0.58 * vnoise(uv * 9.0 + vec2(a * 11.0, 2.0)) + 0.42 * vnoise(uv * 22.0 - vec2(a * 7.0, 5.0));
  float top = smoothstep(0.62, 0.86, lump);
  float valley = (1.0 - smoothstep(0.18, 0.45, lump));
  vec3 base = mix(c0, c1, clamp(0.3 + 0.7 * lump, 0.0, 1.0));
  base *= 1.0 - 0.36 * valley;
  float ridge = 0.5 + 0.5 * cos(theta * (p_lobes * 2.2) + 2.4 * vnoise(uv * 3.0 + a * 9.0));
  base *= 0.88 + 0.24 * ridge;
  float raw = 1.0 - smoothstep(0.0, 0.13, dLip);
  base *= 1.0 - 0.34 * raw;
  float young = 1.0 - smoothstep(0.0, p_rim * 2.6, -dOuter);
  vec3 rgb = mix(base, c2, clamp(0.46 * top + 0.32 * young, 0.0, 1.0));
  rgb *= 0.80 + 0.48 * clamp(0.6 * top + 0.8 * young + 0.15 * raw, 0.0, 1.0);
  return vec4(inked(rgb, dOuter), fillw(dTissue, 0.18));
}`,
});
