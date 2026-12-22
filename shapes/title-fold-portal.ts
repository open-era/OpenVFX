// Shapes for portal.title-fold-portal: the upright gate vortex and the glowing rune pool on the floor beneath it.
import { defineShape } from '../core/define.ts';

/** The standing portal disc: a swirling well with bright spiral arms, a hot core and a bright rim band. */
export const portalVortex = defineShape({
  name: 'title-fold-vortex',
  about: 'A standing portal disc: a deep swirling well with bright spiral arms, a hot centre ring and a bright rim.',
  params: {
    /** Disc edge as a fraction of the quad half-size; leaves room for the halo. */
    radius: 0.78,
    /** Dark centre core radius, as a fraction of the disc radius. */
    hole: 0.28,
    /** Number of spiral arms. */
    arms: 3,
    /** Tightness of the spiral. */
    twist: -4.4,
    /** Turns of the swirl across the layer's life. */
    spin: 1,
    /** Offset turn. */
    turn: 0,
    /** Constant per-play starting angle in turns. */
    phase: 0,
    /** Rim band thickness in quad units. */
    rim: 0.052,
    /** Halo brightness (only soft themes show it). */
    halo: 1,
    /** Breathing pulse, -1..1, brightens the rim. */
    pulse: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float len = length(uv);
  float r = len / p_radius;
  float d = len - p_radius;
  float ang = atan(uv.y, uv.x);
  float arms = max(1.0, floor(p_arms + 0.5));
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase);
  float wave = 0.5 + 0.5 * cos(arms * (ang - rot) + p_twist * log(max(r, 0.04)));
  float inDisc = fill(d);
  // The well shades from c0 near the arms to c1 deeper in, with a slow-swirling grain.
  float depth = smoothstep(0.12, 1.0, r);
  vec3 body = mix(c0, c1, depth);
  float grain = fbm(rot2(rot) * uv * 2.4 + vec2(2.3));
  body *= 0.8 + 0.4 * grain;
  // Spiral arms, brightest between the core and the rim.
  float armA = fill((0.58 - wave) * 0.34) * smoothstep(p_hole * 0.7, p_hole * 1.8, r) * (1.0 - smoothstep(0.9, 1.0, r));
  body = mix(body, c0, armA * 0.85);
  // Hot centre.
  float coreR = p_hole * p_radius;
  float coreA = 1.0 - smoothstep(coreR * 0.15, coreR * 1.35, len);
  body = mix(body, c2, coreA);
  // Thin bright ring around the core.
  float ringA = fill(abs(len - coreR * 1.55) - 0.018);
  body = mix(body, c2, ringA * 0.85);
  // Bright rim band just inside the edge; it breathes with pulse.
  float rimA = fill(abs(d + p_rim * 0.55) - p_rim * 0.5);
  body = mix(body, mix(c2, c0, clamp(0.35 + 0.3 * p_pulse, 0.0, 1.0)), rimA * 0.95);
  // Outer halo on soft themes only.
  float haloA = EDGE * 0.5 * p_halo * halo(max(d, 0.0), 0.18) * smoothstep(-0.05, 0.0, d);
  float a = inDisc + haloA * (1.0 - inDisc);
  vec3 rgb = (body * inDisc + c0 * haloA * (1.0 - inDisc)) / max(a, 1e-4);
  return vec4(inked(rgb, d), a);
}`,
});

/** The floor pool under the gate: a gradient disc with two rings, tick marks and slow light rays. */
export const portalPool = defineShape({
  name: 'title-fold-pool',
  about: 'A glowing rune pool: a gradient disc with two rings, tick marks and slow light rays turning on it.',
  params: {
    /** Disc edge as a fraction of the quad half-size. */
    radius: 0.78,
    /** Number of tick marks on the outer band. */
    ticks: 12,
    /** Turns of the markings across the layer's life. */
    spin: 1,
    /** Offset turn. */
    turn: 0,
    /** Constant per-play starting angle in turns. */
    phase: 0,
    /** Breathing pulse, -1..1, brightens the pool. */
    pulse: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float len = length(uv);
  float r = len / p_radius;
  float d = len - p_radius;
  float ang = atan(uv.y, uv.x);
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase);
  float inside = fill(d);
  float g = clamp(1.0 - r, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, g * g);
  // Slow fan of light rays inside the pool.
  float ray = pow(max(0.0, cos(ang * 2.0 - rot * 2.0)), 5.0) * smoothstep(0.12, 0.7, r) * (1.0 - smoothstep(0.7, 0.99, r));
  rgb = mix(rgb, c0, ray * 0.55);
  // Two rings: one at 66% and one just inside the rim.
  float r1 = fill(abs(len - p_radius * 0.66) - 0.024);
  float r2 = fill(abs(d + 0.035) - 0.035);
  rgb = mix(rgb, c2, max(r1, r2));
  // Rune ticks on the outer band.
  float n = max(4.0, floor(p_ticks + 0.5));
  float cell = abs(fract((ang + rot) / 6.2831853 * n) - 0.5) * 2.0;
  float band = step(0.76, r) * step(r, 0.9);
  float tick = fillw(cell - 0.42, 0.06) * band;
  rgb = mix(rgb, c2, tick * 0.9);
  float haloA = EDGE * 0.38 * halo(max(d, 0.0), 0.17) * smoothstep(-0.04, 0.0, d);
  float a = inside + haloA * (1.0 - inside);
  vec3 col = (rgb * inside + c0 * haloA * (1.0 - inside)) / max(a, 1e-4);
  rgb = col * (0.86 + 0.28 * p_pulse);
  return vec4(inked(rgb, d), a);
}`,
});
