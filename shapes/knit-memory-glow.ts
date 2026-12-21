import { defineShape } from '../core/index.ts';

// A cable-knit sweater torso with two sleeves, ribbed cuffs and hem, and a warm chest glow that pulses.
export const knitSweater = defineShape({
  name: 'knit-sweater',
  about: 'A cabled knit sweater with sleeves, ribbed hem and cuffs, and a pulsing warm chest.',
  params: { rows: 6, pulse: 0.5, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  // Rounded torso box.
  vec2 tq = abs(p - vec2(0.0, -0.02)) - vec2(0.4, 0.6) + 0.09;
  float torso = length(max(tq, 0.0)) + min(max(tq.x, tq.y), 0.0) - 0.09;
  // Two sleeves as mirrored capsules from the shoulders down and out.
  vec2 q = vec2(abs(p.x), p.y);
  vec2 sa = q - vec2(0.33, 0.38);
  vec2 sb = vec2(0.45, -0.44);
  float h = clamp(dot(sa, sb) / dot(sb, sb), 0.0, 1.0);
  float sleeve = length(sa - sb * h) - 0.135;
  // V neckline cut from the top centre.
  float neck = max(abs(p.x) - (p.y - 0.4), 0.4 - p.y);
  float body = min(torso, sleeve);
  float d = max(body, -neck);

  // Ribbing along the hem and at the sleeve cuffs.
  float hem = 1.0 - smoothstep(-0.61, -0.52, p.y);
  float cuff = smoothstep(0.8, 0.9, h);
  float rib = 0.5 + 0.5 * cos(q.x * p_rows * 28.0 + p_seed * 2.0);
  // Cabled vertical braids across the body, with little purl stitches between.
  float braid = sin(q.x * p_rows * 8.0 + 1.7 * sin(p.y * p_rows * 3.4 + p_seed));
  float stitch = 0.5 + 0.5 * cos(p.y * p_rows * 14.0 + q.x * p_rows * 5.0);
  float knit = 0.5 + 0.5 * (0.62 * braid + 0.38 * stitch);
  float relief = mix(knit, 0.32 + 0.42 * rib, clamp(hem + cuff, 0.0, 1.0));

  vec3 tint = mix(c1, c0, clamp(0.1 + 0.9 * relief, 0.0, 1.0));
  // Warm glow swelling from the chest with the pulse, and a soft warm rim at the knit edge.
  vec2 cp = (p - vec2(0.0, 0.02)) * vec2(3.3, 3.0);
  float chest = exp(-dot(cp, cp));
  float heat = clamp(p_pulse, 0.0, 1.0);
  tint = mix(tint, c2, clamp(chest * (0.2 + 0.62 * heat) + 0.14 * relief * heat, 0.0, 0.86));
  tint = mix(tint, c2, smoothstep(-0.075, 0.0, body) * (0.1 + 0.3 * heat));
  return vec4(inked(tint, d * 3.8), fillw(d, 0.055));
}`,
});

// A soft radiating halo of warmth behind the sweater.
export const warmAura = defineShape({
  name: 'warm-aura',
  about: 'A pulsing halo with soft petals of warm light.',
  params: { pulse: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv * vec2(1.0, 1.04);
  float r = length(v);
  float ang = atan(v.y, v.x);
  float ray = pow(0.5 + 0.5 * cos(ang * 8.0 + p_phase), 2.0);
  float reach = 0.7 + 0.07 * p_pulse + 0.09 * ray * p_pulse;
  float d = r - reach;
  vec3 tint = mix(c2, c0, smoothstep(0.0, 0.55, r));
  tint = mix(tint, c1, smoothstep(0.5, 0.95, r));
  if (EDGE < 0.2) {
    float inner = 0.6 + 0.03 * p_pulse;
    float ring = max(d, inner - r);
    vec3 ct = mix(c0, c1, smoothstep(0.72, 0.9, r));
    return vec4(inked(ct, ring * 1.6), fillw(ring, 0.09));
  }
  float a = halo(max(d, 0.0), 0.24) * (1.0 - smoothstep(0.86, 1.0, r));
  return vec4(tint, a * (0.4 + 0.3 * p_pulse));
}`,
});

// A pulsing elliptical pool of warm light on the floor, with a spreading ring of its own.
export const warmPool = defineShape({
  name: 'warm-pool',
  about: 'An oval pool of warm floor light with one bright ripple ring.',
  params: { pulse: 0.5, wave: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = vec2(uv.x, uv.y * 1.95);
  float r = length(v);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float ringR = 0.44 + 0.36 * p_wave;
  float band = abs(r - ringR) - (0.022 + 0.014 * pulse);
  float discD = r - (0.64 + 0.1 * pulse);
  vec3 ct = mix(c0, c1, smoothstep(0.12, 0.68, r));
  ct = mix(ct, c2, smoothstep(0.5, 0.88, r) * 0.72);
  if (EDGE < 0.2) {
    float dd = min(discD, band);
    vec3 flatTint = mix(c0, c1, smoothstep(0.08, 0.66, r));
    flatTint = mix(flatTint, c2, step(band, discD));
    return vec4(inked(flatTint, dd * 1.5), fillw(dd, 0.07));
  }
  float poolA = halo(max(discD, 0.0), 0.26) * (1.0 - smoothstep(0.86, 1.0, r));
  float ringA = max(fillw(band, 0.04), EDGE * 0.55 * halo(max(band, 0.0), 0.06));
  ct = mix(ct, c2, ringA);
  float a = max(poolA * (0.34 + 0.34 * pulse), ringA * (0.6 + 0.34 * pulse));
  return vec4(ct, clamp(a, 0.0, 1.0) * (1.0 - smoothstep(0.9, 1.0, r)));
}`,
});

// One expanding elliptical ripple of warm light lifting off the floor on each pulse.
export const warmRipple = defineShape({
  name: 'warm-ripple',
  about: 'A spreading oval ring of light on the floor.',
  params: { radius: 0.5, width: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = vec2(uv.x, uv.y * 1.95);
  float r = length(v);
  float d = abs(r - p_radius) - p_width * 0.5;
  vec3 tint = mix(c1, c0, smoothstep(-p_width, p_width, r - p_radius));
  if (EDGE < 0.2) {
    return vec4(inked(tint, d * 1.6), fillw(d, 0.06));
  }
  float a = max(fillw(d, 0.07), EDGE * 0.6 * halo(max(d, 0.0), p_width * 1.8 + 0.02));
  return vec4(tint, a * (1.0 - smoothstep(0.9, 1.0, r)));
}`,
});

// A soft rising puff of warm breath; fallback shape for the volume and the flat-theme cloud.
export const warmBreath = defineShape({
  name: 'warm-breath',
  about: 'A soft curling puff of warm air fading at its edges.',
  params: { billow: 0.5, curl: 0.3, drift: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv * vec2(0.94, 0.84);
  float cloud = fbm(v * 2.2 + vec2(p_seed, p_drift * 2.4));
  float r = length(v) + p_curl * (0.55 - cloud);
  float d = r - (0.6 + 0.12 * p_billow);
  vec3 tint = mix(c2, c1, 1.0 - smoothstep(-0.14, 0.04, d));
  tint = mix(tint, c0, 1.0 - smoothstep(-0.44, -0.06, d));
  if (EDGE < 0.2) {
    float lump = length(v - vec2(0.0, -0.1)) - 0.36;
    lump = min(lump, length(v - vec2(-0.4, 0.02)) - 0.3);
    lump = min(lump, length(v - vec2(0.38, 0.06)) - 0.32);
    lump = min(lump, length(v - vec2(0.05, 0.34)) - 0.26);
    lump = min(lump, length(v - vec2(0.34, 0.4)) - 0.18);
    float dd = min(d, lump);
    return vec4(inked(tint, dd * 1.8), fillw(dd, 0.09));
  }
  float a = halo(max(d + 0.16, 0.0), 0.34) * (1.0 - smoothstep(0.82, 0.99, length(uv)));
  return vec4(tint, a * (0.5 + 0.36 * p_billow));
}`,
});
