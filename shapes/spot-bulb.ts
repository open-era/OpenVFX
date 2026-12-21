// Shapes for the projector spotlight on a glass bulb: the caught light patch on the glass, the lit rim and
// refracted ring on the bulb, the caustic pool it throws on the floor, and the bright projector lens flare.
// Filled bodies stay fully opaque in flat themes; their glows and halos shrink with the theme's edge softness.
import { defineShape } from '../core/define.ts';

/** Hot spotlight patch where the beam lands on the projector-facing side of the glass. */
export const glassCatch = defineShape({
  name: 'spot-bulb-catch',
  about: 'A hot spotlight patch with a soft bloom on a curved glass surface.',
  params: { core: 0.36, glow: 0.18, bloom: 1, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-0.12, 0.10);
  float r = length(uv);
  float d = r - p_core;
  float coreFill = fill(d);
  float coreA = max(coreFill, EDGE * 0.55 * p_bloom * halo(max(d, 0.0), p_core * 0.40 + p_glow * 0.5));
  float dq = length(q);
  float hot = clamp(1.0 - dq / max(p_core * 0.85, 0.001), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.0, 0.8, hot));
  rgb = mix(rgb, c2, smoothstep(0.55, 1.0, r) * 0.5);
  return vec4(inked(rgb, d), coreA * p_gain);
}`,
});

/** Light-swept rim arc and inner refracted ring hugging the lit side of the glass bulb. */
export const bulbLit = defineShape({
  name: 'spot-bulb-lit',
  about: 'A bright rim arc and a thin inner refracted ring on the side of the glass facing the light.',
  params: { turn: 3.07, span: 0.25, glass: 0.8, band: 0.085, ring: 0.52, rband: 0.06, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float facing = cos(ang - p_turn);
  float around = fill(-(facing - p_span));
  float rimD = abs(r - p_glass) - p_band * 0.5;
  float rimFill = fill(rimD);
  float rimA = max(rimFill, EDGE * 0.5 * halo(max(rimD, 0.0), 0.12)) * around;
  float ringD = abs(r - p_ring) - p_rband * 0.5;
  float ringFill = fill(ringD);
  float ringSide = fill(-(facing - 0.18));
  float ringA = max(ringFill, EDGE * 0.45 * halo(max(ringD, 0.0), 0.12)) * ringSide;
  float light = clamp(0.5 + 0.5 * facing, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, clamp(light * 0.85 + 0.25 * ringFill, 0.0, 1.0));
  rgb = mix(rgb, c2, ringFill * 0.45);
  // Thin arcs are painted plain: an ink outline would swallow a band this narrow in flat themes.
  return vec4(rgb, max(rimA, ringA) * p_gain);
}`,
});

/** Caustic pool and broken light rings thrown on the floor by the lit glass bulb. */
export const causticPool = defineShape({
  name: 'spot-bulb-pool',
  about: 'A soft elliptical pool of refracted light with two wavering caustic rings.',
  params: { pool: 0.84, ripple: 0.5, phase: 0, bloom: 1, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 1.32);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float pool = r - p_pool;
  float poolFill = fill(pool);
  float a0 = max(poolFill, EDGE * 0.5 * p_bloom * halo(max(pool, 0.0), 0.15));
  float wob = 0.5 + 0.5 * sin(ang * 3.0 + p_phase);
  float arcA = abs(r - (0.40 + 0.075 * wob)) - 0.05 - 0.025 * p_ripple;
  float arcB = abs(r - (0.64 + 0.05 * cos(ang * 2.0 - p_phase * 0.7))) - 0.042;
  float fillA = fill(arcA);
  float fillB = fill(arcB);
  float aA = max(fillA, EDGE * 0.5 * p_bloom * halo(max(arcA, 0.0), 0.12));
  float aB = max(fillB, EDGE * 0.45 * p_bloom * halo(max(arcB, 0.0), 0.13));
  float hot = clamp(1.0 - r / 0.62, 0.0, 1.0);
  vec3 rgb = mix(c2, c1, clamp(hot * 0.75 + (fillA * 0.6 + fillB * 0.45), 0.0, 1.0));
  rgb = mix(rgb, c0, smoothstep(0.5, 0.95, hot + fillA * 0.35));
  float edge = min(pool, min(arcA, arcB));
  return vec4(inked(rgb, edge), max(a0, max(aA, aB)) * p_gain);
}`,
});

/** Bright projector lens with a small star flare. */
export const lensFlare = defineShape({
  name: 'spot-bulb-lens',
  about: 'A hot lens disc with a thin four-point flare.',
  params: { radius: 0.45, arm: 0.9, thin: 0.085, bloom: 1, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float disc = max(fill(d), EDGE * 0.6 * p_bloom * halo(max(d, 0.0), 0.45));
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  // Taper each star arm to a point before the edge of the quad so its glow stays inside.
  float hx = ay + 0.25 * clamp((ax - 0.68) / 0.18, 0.0, 1.0) - p_thin * p_arm * clamp(1.0 - ax, 0.0, 1.0);
  float vy = ax + 0.25 * clamp((ay - 0.68) / 0.18, 0.0, 1.0) - p_thin * p_arm * 0.7 * clamp(1.0 - ay, 0.0, 1.0);
  float star = min(hx, vy);
  float starA = max(fill(star), EDGE * 0.4 * p_bloom * halo(max(star, 0.0), 0.12));
  float hot = clamp(1.0 - r / max(p_radius, 0.001), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.0, 0.85, hot));
  rgb = mix(rgb, c2, smoothstep(0.55, 1.0, r) * 0.6);
  rgb = mix(rgb, c0, starA * 0.55);
  float a = max(disc, starA) * p_gain;
  return vec4(inked(rgb, d), a);
}`,
});
