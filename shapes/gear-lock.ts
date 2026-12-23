// A toothed gear wheel with a beveled rim, recessed web, bolted hub and keyed centre pin.
// Spin it to mesh a wheel against another; c0 is the bright rim bevel, c1 the face and c2 the shaded web.
import { defineShape } from '../core/define.ts';

export const gearWheel = defineShape({
  name: 'gear-wheel',
  about: 'A toothed gear wheel. Spin it with the tooth count matched to a neighbour so the teeth interleave.',
  params: { teeth: 12, spin: 0, hub: 0.3, shine: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_spin) * uv;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float n = max(4.0, floor(p_teeth + 0.5));
  float pitch = 6.2831853 / n;
  float s = abs(fract(ang / pitch) - 0.5);
  float flank = 1.0 - smoothstep(0.17, 0.36, s);
  float edgeR = mix(0.72, 0.95, flank);
  float d = r - edgeR;
  float lam = clamp(0.5 + 0.5 * dot(q / max(r, 1e-4), vec2(-0.55, 0.84)), 0.0, 1.0);
  vec3 rgb = mix(c1, c2, (1.0 - smoothstep(0.16, 0.64, r)));
  rgb = mix(rgb, c0, smoothstep(0.72, 0.95, r) * (0.32 + 0.68 * lam) * p_shine);
  rgb = mix(rgb, c0, flank * smoothstep(0.84, 0.95, r) * (0.2 + 0.55 * lam) * p_shine);
  rgb = mix(rgb, c0, stroke(r - 0.63, 0.016) * 0.45 * p_shine);
  float hub = r - p_hub;
  rgb = mix(rgb, c2, (1.0 - smoothstep(-0.014, 0.014, hub)));
  rgb = mix(rgb, c0, stroke(hub, 0.018) * 0.6 * p_shine);
  float bolt = length(vec2(abs(q.x), abs(q.y)) - 0.36) - 0.055;
  rgb = mix(rgb, c2, (1.0 - smoothstep(-0.012, 0.012, bolt)));
  rgb = mix(rgb, c0, stroke(bolt, 0.016) * 0.5 * p_shine);
  float pin = r - p_hub * 0.42;
  rgb = mix(rgb, c0, (1.0 - smoothstep(-0.012, 0.012, pin)) * 0.8 * p_shine);
  return vec4(inked(rgb, d), fill(d));
}`,
});

// A soft billowing dust cloud: lumpy silhouette, noise folds lit from the upper left, shaded rim instead of an ink
// outline. age 0..1 grows and then tears it open; c0 is the sunlit crest, c1 the body and c2 the shaded base.
export const dustPuff = defineShape({
  name: 'dust-cloud',
  about: 'A billowing dust cloud. Raise age from 0 to 1 to swell it and then tear it apart.',
  params: { age: 0.3, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 q = uv * (1.04 + 0.26 * a);
  q.x += p_drift * a;
  float r = length(q);
  vec2 dir = q / max(r, 1e-4);
  float ang = atan(dir.y, dir.x);
  float lumps = 0.10 * sin(ang * 3.0 + 6.28 * SEED * 1.7 + 0.8 * a)
              + 0.07 * sin(ang * 5.0 - 6.28 * SEED * 2.3 - 1.1 * a)
              + 0.045 * sin(ang * 7.0 + 6.28 * SEED * 4.1 + 1.7 * a);
  float n = fbm(q * 2.4 + vec2(3.1 * SEED, -a * 1.3));
  float body = 0.64 + lumps + (n - 0.47) * (0.20 + 0.18 * a);
  float d = r - body;
  float holes = smoothstep(0.46, 1.0, a) * 1.2 - fbm(q * 3.3 + 4.2) - 0.38 + 0.28 * r;
  d = max(d, holes);
  float folds = fbm(q * 3.1 + vec2(7.3 * SEED, -a * 1.9) + (n - 0.47) * 1.4);
  float light = 0.52 + 0.42 * dot(dir, vec2(-0.45, 0.84)) + (folds - 0.47) * 1.15 - 0.2 * a * r;
  float s = 0.05 + 0.16 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(0.34 - s, 0.68 + s, light));
  rgb = mix(rgb, c0, smoothstep(0.68 - s, 0.86 + s, light));
  rgb = mix(rgb, c2, smoothstep(-0.14, -0.02, d) * 0.65);
  return vec4(rgb, fillw(d, 0.9));
}`,
});

// A ring of lifted dust pushing out along the floor: a broken noisy band with a bright inner edge and no ink.
// c0 is the inner crest, c1 the body and c2 the outer fringe.
export const dustRing = defineShape({
  name: 'dust-ring',
  about: 'A broken ring of dust rolling out along the floor. Grow radius and raise break to tear its edge.',
  params: { radius: 0.4, width: 0.16, break: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float n = fbm(vec2(ang * 2.2 + 6.28 * SEED, r * 3.6 - p_radius * 2.0));
  float rr = r + (n - 0.47) * 0.16 * p_break;
  float d = abs(rr - p_radius) - p_width * 0.5;
  float keep = smoothstep(0.22, 0.62, n + 0.34 * (1.0 - p_break));
  float band = fillw(d, 0.55) * keep;
  float ridge = 1.0 - clamp(abs(rr - p_radius) / max(p_width * 0.5, 1e-4), 0.0, 1.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.0, 0.85, ridge));
  rgb = mix(rgb, c0, smoothstep(0.62, 1.0, ridge));
  float glow = EDGE * 0.4 * halo(max(d, 0.0), p_width * 2.4) * keep;
  return vec4(rgb, max(band, glow));
}`,
});
