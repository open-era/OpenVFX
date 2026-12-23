// Shapes for earth.pebble-rocking-mud: the pebble that tips on the mud crown (fallback where no solid mesh draws)
// and the wet mud ridge squeezed out around the plug on the ground.
import { defineShape } from '../core/define.ts';

/**
 * A faceted stone tipping about its middle by `rock` radians, a wet mud film clutching its lower part. Flat planes
 * lit from the upper left (c0), body (c1), shaded facets and mud film (c2). Drawn centred in its quad.
 */
export const pebbleRock = defineShape({
  name: 'pebble-rock',
  about: 'A faceted pebble tipping by rock radians on its middle, lit upper-left, with a wet mud film on its lower part.',
  params: { rock: 0, wet: 0.7, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-(p_rock + p_turn)) * uv;
  vec2 sd = vec2(PLAY * 31.7, PLAY * 9.3);
  float r = length(q);
  float ang = atan(q.y, q.x + 0.00001);
  // Irregular six-sided pebble silhouette.
  float seg = 1.0471975512;
  float a = mod(ang + 0.35, seg) - seg * 0.5;
  float idx = floor((ang + 0.35) / seg);
  float rr = 0.70 + 0.13 * hash21(vec2(idx, 2.0 + floor(PLAY * 53.0)));
  float facet = rr * 0.92 / max(0.58, cos(a + 0.16));
  float lump = 0.74 + (fbm(q * 2.8 + sd) - 0.47) * 0.10;
  float base = mix(facet, lump, 0.14);
  float d = r - base;
  // Slightly flattened underside where it presses into the mud.
  d = max(d, -(uv.y + 0.78) * 1.4);
  float cov = fill(d);
  // Each flat face catches its own share of the upper-left light.
  float fa = idx * seg - 0.14;
  float plane = dot(vec2(cos(fa), sin(fa)), vec2(-0.55, 0.83));
  float n = vnoise(q * 5.2 + sd * 1.7);
  float lit = clamp(0.50 + 0.52 * plane + 0.16 * q.y + 0.20 * (n - 0.5), 0.0, 1.0);
  float crease = smoothstep(0.36 * seg, 0.5 * seg, abs(a));
  vec3 col = mix(c2, c1, smoothstep(0.20, 0.60, lit));
  col = mix(col, c0, smoothstep(0.62, 0.92, lit) * 0.86);
  col = mix(col, c2, crease * 0.42);
  // Wet mud film clutches the foot of the pebble.
  float film = (1.0 - smoothstep(-0.50, 0.14, uv.y + 0.13 * sin(q.x * 4.4 + 1.2)));
  float gleam = smoothstep(0.82, 0.97, lit + 0.25 * (n - 0.5)) * p_wet;
  col = mix(col, c2, film * p_wet * 0.42);
  col = mix(col, c0, clamp(gleam * 0.6, 0.0, 0.8));
  return vec4(inked(col, d), cov);
}`,
});

/**
 * A wet ridge of mud squeezed out around the plug base on the ground: a glossy lobed crest with grit (c0 highlight,
 * c1 body, c2 inner shadow). `radius` and `width` animate the squeeze; `phase` 0..1 drifts the folds in whole turns.
 */
export const mudSqueeze = defineShape({
  name: 'mud-squeeze',
  about: 'A wet lobed ridge of mud squeezed out on the ground around the plug, with a glossy crest and drifting folds.',
  params: { radius: 0.66, width: 0.13, phase: 0, wet: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  vec2 sd = vec2(PLAY * 17.3, PLAY * 5.9);
  float ph = 6.2831853 * p_phase;
  // Lobes and fold thickness drift around the ring in whole turns, so the loop closes with no jump.
  float lobes = 1.0 + 0.042 * sin(3.0 * ang + 1.3 + ph)
    + 0.026 * sin(5.0 * ang - 0.7 - 2.0 * ph) + 0.016 * sin(8.0 * ang + 0.4 + ph);
  float rc = p_radius * lobes;
  float w = p_width * (0.74 + 0.26 * sin(4.0 * ang + 0.6 + ph));
  float t = (r - rc) / max(0.0001, w);
  float d = abs(r - rc) - w;
  d += (fbm(uv * 4.2 + sd) - 0.47) * 0.065;
  float cov = fill(d);
  float lightSide = dot(normalize(uv + vec2(0.0001)), normalize(vec2(-0.42, 0.91)));
  float shade = clamp(0.60 + 0.26 * t - 0.14 * lightSide + 0.24 * (vnoise(uv * 6.2 + sd) - 0.5), 0.0, 1.0);
  float crest = smoothstep(-0.35, 0.45, t) * (1.0 - smoothstep(0.45, 1.0, t));
  float grit = fbm(uv * 5.4 + sd * 1.4);
  vec3 col = mix(c2, c1, smoothstep(0.04, 0.44, shade + 0.20 * (grit - 0.47)));
  float wetGlint = clamp(crest * p_wet * (0.70 + 0.30 * smoothstep(0.30, 0.75, shade))
    + smoothstep(0.80, 0.96, vnoise(uv * 9.5 + sd * 2.1)) * 0.30 * p_wet, 0.0, 0.85);
  col = mix(col, c0, wetGlint);
  return vec4(inked(col, d), cov);
}`,
});
