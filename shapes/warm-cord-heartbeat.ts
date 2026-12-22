// Custom shapes for energy.warm-cord-heartbeat: a warm glowing knot that pulses at the cord's midpoint, and a
// heartbeat-lit warm pool with spreading ripples on the floor beneath it. Pure role colours, WGSL portable.
import { defineShape } from '../core/define.ts';

/**
 * A warm glowing heartbeat knot: an organic molten pearl with a hot core, a swelling beat ring around it and short
 * spokes of warm light. c0 is the hot centre, c1 the warm rim and ring, c2 the bright core mix and spokes.
 */
export const heartBloom = defineShape({
  name: 'warm-cord-heart-bloom',
  about: 'A warm glowing heartbeat knot: organic molten pearl, swelling beat ring and short spokes of light.',
  params: { radius: 0.4, pulse: 0.5, ring: 0, rays: 9, seedShift: 0.3, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float pulse = clamp(p_pulse, 0.0, 1.8);
  float beat = min(pulse, 1.25);
  float R = p_radius * (0.74 + 0.26 * beat);
  // Lumpy organic knot silhouette.
  float wob = 0.065 * cos(ang * 2.0 + p_seedShift) + 0.035 * cos(ang * 3.0 - p_seedShift * 1.7);
  float d = r - R * (1.0 + wob);

  // Molten body: warm rim shading into a hotter core.
  float k = clamp(r / max(R, 1e-3), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.08, 0.92, k));
  float core = fillw(r - R * (0.3 + 0.18 * beat), 0.35);
  rgb = mix(rgb, mix(c0, c2, 0.4), clamp(core * 0.9, 0.0, 0.92));

  // Swelling beat ring outside the orb, fading as it widens.
  float ringT = clamp(p_ring, 0.0, 1.0);
  float ringR = R * (1.08 + 0.8 * ringT);
  float ringW = 0.04 * (1.0 - 0.5 * ringT);
  float ringA = stroke(r - ringR, ringW) * (1.0 - 0.72 * ringT) * (0.35 + 0.65 * min(pulse, 1.0));

  // Short spokes of warm light around the orb.
  float slots = max(p_rays, 1.0);
  float cellId = floor(ang / 6.2831853 * slots + 0.5);
  float cell = abs(fract(ang / 6.2831853 * slots + 0.5) - 0.5) * 2.0;
  float spokeAng = 1.0 - smoothstep(0.05, 0.17, cell);
  float jitter = 0.82 + 0.18 * hash21(vec2(mod(cellId + 64.0, 97.0), floor(p_seedShift * 23.0)));
  float reach = R * (1.16 + 0.42 * beat) * jitter;
  float spoke = spokeAng * smoothstep(R * 0.96, R * 1.08, r) * (1.0 - smoothstep(reach - 0.04, reach, r));

  float bodyA = fill(d);
  float outerA = clamp(max(ringA, spoke * 0.8), 0.0, 1.0) * (1.0 - bodyA);
  vec3 outerRgb = mix(c1, c2, clamp(spoke * 0.85, 0.0, 1.0));
  float haloA = EDGE * halo(max(d, 0.0), 0.3) * (0.4 + 0.55 * min(pulse, 1.0)) * p_glow * (1.0 - bodyA);
  float a = clamp(bodyA + outerA + haloA * (1.0 - outerA), 0.0, 1.0);
  vec3 inkRgb = inked(rgb, d * 1.15);
  vec3 outRgb = (inkRgb * bodyA + outerRgb * outerA + mix(c1, c2, 0.35) * haloA * (1.0 - outerA)) / max(a, 1e-4);
  return vec4(outRgb, a);
}`,
});

/**
 * A warm heartbeat pool on the floor: a lumpy long oval of light, brighter at its centre, with a hot patch under the
 * knot and two beat ripples spreading across it. c0 is the deep rim, c1 the warm centre, c2 the ripples and hot patch.
 */
export const warmFloorPool = defineShape({
  name: 'warm-cord-floor-pool',
  about: 'A lumpy long warm pool of light on the floor with a swelling hot patch and spreading beat ripples.',
  params: { radius: 0.56, pulse: 0.5, ripple: 0, width: 0.055, seedShift: 0.3, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.84, 1.24);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float pulse = clamp(p_pulse, 0.0, 1.6);
  float swell = 0.94 + 0.06 * min(pulse, 1.0);
  float R = p_radius * (1.0 + 0.07 * cos(ang * 3.0 + p_seedShift) + 0.04 * cos(ang * 5.0 - p_seedShift * 2.1)) * swell;
  float d = r - R;
  float k = clamp(r / max(R, 1e-3), 0.0, 1.0);

  // Warm pool: a hot heart in the middle, deep colour over most of the oval.
  vec3 rgb = mix(c1, c0, smoothstep(0.16, 0.72, k));
  // Hot patch under the heartbeat knot, swelling on each beat.
  float hot = fillw(r - R * 0.3, 0.5) * min(pulse, 1.35);
  rgb = mix(rgb, c2, clamp(hot * 0.62, 0.0, 0.82));

  // Two beat ripples spreading across the pool.
  float rip = clamp(p_ripple, 0.0, 1.0);
  float rw = max(p_width, 0.005);
  float ring1 = stroke(r - R * (0.16 + 0.74 * rip), rw * (0.85 - 0.3 * rip));
  float ring2 = stroke(r - R * (0.1 + 0.52 * rip), rw * 0.6 * (0.85 - 0.3 * rip));
  float ringA = clamp((ring1 + ring2 * 0.55) * (1.0 - 0.7 * rip), 0.0, 1.0);
  rgb = mix(rgb, c2, clamp(ringA * 0.9, 0.0, 0.9));

  float bodyA = fill(d);
  vec3 inkRgb = inked(rgb, d * 1.15);
  float haloA = EDGE * halo(max(d, 0.0), 0.16) * (0.3 + 0.45 * min(pulse, 1.0)) * p_glow * (1.0 - bodyA);
  float a = clamp(bodyA + haloA, 0.0, 1.0);
  vec3 outRgb = (inkRgb * bodyA + mix(c2, c0, 0.35) * haloA) / max(a, 1e-4);
  return vec4(outRgb, a);
}`,
});
