import { defineShape } from '../core/define.ts';

/** Blank die-cut vinyl face behind the foil: a scalloped seal with a raised rim and a recessed print well. */
export const stickerFront = defineShape({
  name: 'sticker-front',
  about: 'The blank die-cut vinyl face of a sticker: a scalloped seal with a raised rim and a recessed well for its foil print.',
  params: { lobes: 8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float edgeR = 0.90 + 0.085 * cos(p_lobes * ang);
  float d = (r - edgeR) * 0.92;
  float rim = smoothstep(0.0, 0.09, edgeR - r);
  float well = edgeR * 0.905;
  float lip = (1.0 - smoothstep(0.0, 0.04, abs(r - well)));
  vec3 col = mix(c1, c0, 0.32 + 0.68 * rim);
  col = mix(col, c2, 0.12 * (1.0 - rim));
  col *= 1.0 - 0.26 * lip;
  return vec4(inked(col, d), fill(d));
}`,
});

/** Holographic foil print: rainbow bands that sweep with tilt and bend where the steam rises. */
export const holoFoil = defineShape({
  name: 'holo-foil',
  about: 'Iridescent foil print of a die-cut sticker, with rainbow bands that shift with tilt and bend around drifting steam.',
  params: { angle: 0, lobes: 8, bands: 1.5, warp: 1, phase: 0, dispersion: 0.85, spectrum: 1, sway: 0.38, sparkle: 0.6, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float edgeR = (0.90 + 0.085 * cos(p_lobes * ang)) * 0.905;
  float d = (r - edgeR) * 0.92;

  // Rising steam billows: three soft puffs cross the face each loop; their envelope fades at every seam.
  float ph = 6.2831853 * (U + p_phase);
  float eddy = fbm(uv * vec2(2.15, 2.45) + vec2(p_phase * 9.0 + 0.55 * sin(ph), 0.55 * cos(ph)));
  float fine = fbm(uv * vec2(4.6, 5.1) + vec2(0.40 * cos(ph), p_phase * 4.0 + 0.35 * sin(ph)));
  float swell = 0.0;
  float deflect = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float cyc = fract(U + fi * 0.3333 + p_phase);
    float env = sin(3.14159265 * cyc);
    vec2 c = vec2(p_sway * 0.86 * sin(ph + fi * 2.1), mix(-1.04, 1.08, cyc));
    vec2 q = uv - c;
    float puff = exp(-dot(q, q) * 3.4) * env;
    swell += puff;
    deflect += puff * (0.90 * q.x + 0.60 * q.y + 0.45 * sin(q.y * 5.2 + ang * 2.0 + fi));
  }
  float steam = clamp(0.50 * (eddy - 0.5) + 0.22 * (fine - 0.5) + 0.95 * deflect, -1.6, 1.6);

  // Holographic bands: phase follows the viewing angle (tilt), face curvature (dispersion) and the steam bend.
  float slant = sin(p_angle);
  float front = cos(p_angle);
  float incidence = slant + p_dispersion * (0.72 * uv.x + 0.30 * uv.y + 0.16 * (eddy - 0.5));
  float band = (2.25 * incidence + 0.78 * (1.0 - front) * uv.x + 0.42 * uv.y) * p_bands + p_warp * 1.6 * steam;
  float tint = 0.5 + 0.5 * sin(band * 6.2831853 + 1.4);
  vec3 col = mix(mix(c0, c1, smoothstep(0.0, 0.54, tint)), c2, smoothstep(0.5, 1.0, tint));

  // Disperse the theme's own light about the neutral axis so the foil reads as a full spectrum;
  // an explicit game palette keeps its exact hues, and flat styles keep calmer stripes.
  float spec = p_spectrum * (band * 3.1 + 0.6) * mix(1.0, 0.55, p_flat);
  vec3 axis = normalize(vec3(1.0));
  col = max(vec3(0.0), col * cos(spec) + cross(axis, col) * sin(spec) + axis * dot(axis, col) * (1.0 - cos(spec)));

  // Sheen and foil grain in soft themes; flat styles stay clean stripes.
  float sheen = 0.5 + 0.5 * cos(band * 6.2831853 + 0.5);
  col *= 0.86 + 0.24 * sheen + 0.10 * smoothstep(0.2, 1.0, swell);
  float grain = hash21(floor(uv * 38.0) + vec2(3.7, 9.2) * p_phase);
  col *= mix(0.94 + 0.12 * grain, 1.0, p_flat);
  float tick = step(0.86, hash21(floor(uv * 17.0) + vec2(11.0, 5.0) * p_phase + floor(fract(U) * 2.0) * 4.0));
  tick *= smoothstep(0.0, 0.14, sin(3.14159265 * U)) * (1.0 - p_flat);
  col = mix(col, c2, p_sparkle * 0.5 * tick * (0.4 + 0.6 * sheen));
  col *= 0.80 + 0.20 * (1.0 - smoothstep(-0.16, 0.0, d));

  return vec4(inked(col, d), fill(d));
}`,
});

/** Soft billowing puff of steam; the ordinary-shape fallback of the volume boxes. */
export const steamWisp = defineShape({
  name: 'steam-wisp',
  about: 'A billowing puff of steam built from soft round lobes: feathered and luminous in soft themes, crisp with an ink outline in flat ones.',
  params: { phase: 0, curl: 0.85, billow: 0.25, veil: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (p_phase + U);
  vec2 p = uv - vec2(0.14 * sin(t + 0.7), 0.05 * cos(t));
  // Four overlapping round lobes climb a wavering column; their sizes breathe on the same loop.
  vec2 l1 = vec2((-0.16 + 0.10 * sin(t + 1.3)) * 0.78, (-0.40 + 0.06 * cos(2.0 * t)) * 0.78);
  float d = length((p - l1) * vec2(1.0, 0.92)) - (0.42 + 0.04 * sin(2.0 * t + 0.5) + 0.07 * p_billow) * 0.78;
  vec2 l2 = vec2((0.20 + 0.08 * sin(t + 2.4)) * 0.78, (-0.08 + 0.06 * sin(2.0 * t + 1.1)) * 0.78);
  d = min(d, length((p - l2) * vec2(1.0, 0.95)) - (0.38 + 0.04 * cos(2.0 * t) + 0.06 * p_billow) * 0.78);
  vec2 l3 = vec2((-0.10 + 0.09 * sin(t + 0.2)) * 0.78, (0.27 + 0.06 * cos(2.0 * t + 2.0)) * 0.78);
  d = min(d, length((p - l3) * vec2(1.0, 0.90)) - (0.31 + 0.04 * sin(2.0 * t + 2.6)) * 0.78);
  vec2 l4 = vec2((0.18 + 0.07 * sin(t + 3.1)) * 0.78, (0.55 + 0.05 * sin(2.0 * t + 0.2)) * 0.78);
  d = min(d, length((p - l4) * vec2(1.0, 0.90)) - (0.21 + 0.035 * cos(2.0 * t + 1.6)) * 0.78);
  // Billowing edge and inner swirl.
  float grain = vnoise(uv * vec2(2.9, 3.3) + vec2(0.7 * sin(t), p_phase * 9.0 + 0.7 * cos(t)));
  float swirl = vnoise(uv * vec2(4.2, 4.8) + vec2(t * 0.6, p_phase * 5.0));
  d += (grain - 0.5) * 0.12 * p_curl;
  // The volume's three roles run from the dense base (c0) through the body (c1) to the bright crest (c2).
  vec3 col = mix(c0, c1, clamp(0.42 + 0.55 * (grain - 0.35) + 0.30 * uv.y, 0.0, 1.0));
  col = mix(col, c2, clamp(0.52 + 0.50 * (swirl - 0.30) + 0.30 * p.y, 0.0, 1.0));
  if (EDGE < 0.2) return vec4(inked(col, d * 1.7), fillw(d * 1.7, 0.30));
  float cover = fillw(d, 0.32);
  float dens = 0.68 + 0.27 * swirl;
  return vec4(col, cover * dens * p_veil);
}`,
});

/** Contact shadow of the standing sticker on the floor. */
export const holoContact = defineShape({
  name: 'holo-contact',
  about: 'The soft ellipse of shade the standing sticker casts directly beneath its foot.',
  params: { core: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(0.94, 1.16));
  float d = (r - p_core) * 0.9;
  float deep = 1.0 - smoothstep(0.0, p_core, r);
  float alpha = fill(d);
  if (EDGE >= 0.2) alpha *= 0.26 + 0.62 * deep;
  return vec4(c0, alpha);
}`,
});
