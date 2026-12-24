import { defineShape } from '../core/index.ts';

/**
 * Ink filling a clear pen reservoir, drawn upright inside the barrel. `level` lifts a wavy surface from the rounded
 * bottom (0) to the brim (1); darker swirl bands turn inside the body, a bright meniscus rides the surface and a few
 * bubbles climb through the ink.
 */
export const reservoirInk = defineShape({
  name: 'pen-reservoir-ink',
  about: 'Ink filling a clear pen reservoir: a rising wavy surface, swirling bands and climbing bubbles.',
  params: { level: 0.8, wave: 0.12, swirl: 0.6, bubbles: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float lvl = clamp(p_level, 0.0, 1.0);
  float x = uv.x;
  float y = uv.y;
  float surf = -1.0 + 1.9 * lvl
    + p_wave * (0.085 * sin(x * 4.2 + T * 5.5 + SEED * 4.0) + 0.045 * sin(x * 8.5 - T * 7.5));
  float w = 0.84;
  float d = max(y - surf, abs(x) - w);
  d = max(d, -0.96 - y);
  float depth = clamp((surf - y) / 1.9, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.08 + 0.42 * smoothstep(0.35, 1.0, depth));
  float bands = sin(x * (3.5 + p_swirl * 4.5) + (y + 1.0) * 3.6 - T * 5.0 + 1.3 * sin(y * 2.6 + T * 2.2 + SEED * 3.0));
  col = mix(col, c1, 0.42 * (0.5 + 0.5 * bands));
  col = mix(col, c2, 0.26 * smoothstep(0.55, 1.0, bands) * (1.0 - 0.5 * depth));
  float topBand = 1.0 - smoothstep(0.02, 0.24, surf - y);
  col = mix(col, c2, 0.92 * topBand);
  float glint = (1.0 - smoothstep(0.0, 0.18, abs(x + 0.44))) * (1.0 - smoothstep(0.0, 0.6, depth));
  col = mix(col, c2, 0.45 * glint);
  vec2 b1 = vec2((fract(SEED * 3.7 + 0.18) - 0.5) * 1.3, fract(T * 0.62 + 0.15) * 1.9 - 1.0);
  float br1 = 0.045 + 0.018 * fract(SEED * 1.9 + 0.3);
  float bm1 = (1.0 - smoothstep(0.002, 0.022, abs(length(uv - b1) - br1))) * step(b1.y, surf - 0.05);
  col = mix(col, c2, 0.72 * bm1 * p_bubbles);
  vec2 b2 = vec2((fract(SEED * 5.3 + 0.61) - 0.5) * 1.3, fract(T * 0.78 + 0.52) * 1.9 - 1.0);
  float br2 = 0.032 + 0.016 * fract(SEED * 2.3 + 0.7);
  float bm2 = (1.0 - smoothstep(0.002, 0.020, abs(length(uv - b2) - br2))) * step(b2.y, surf - 0.05);
  col = mix(col, c2, 0.62 * bm2 * p_bubbles);
  vec2 b3 = vec2((fract(SEED * 7.1 + 0.34) - 0.5) * 1.1, fract(T * 0.52 + 0.81) * 1.9 - 1.0);
  float br3 = 0.028 + 0.014 * fract(SEED * 2.9 + 0.1);
  float bm3 = (1.0 - smoothstep(0.002, 0.018, abs(length(uv - b3) - br3))) * step(b3.y, surf - 0.05);
  col = mix(col, c2, 0.55 * bm3 * p_bubbles);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A glossy pool of spilled ink on the floor: a wobbling wet outline, a darker rim and a sheen streak across the top.
 * `radius` sets the reach inside the quad, `edge` the wobble and `sheen` the gloss.
 */
export const inkPool = defineShape({
  name: 'pen-ink-pool',
  about: 'A glossy puddle of ink on the floor with a wobbling edge, darker rim and wet sheen.',
  params: { radius: 0.86, edge: 0.16, sheen: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float rr = length(uv);
  float wob = 1.0 + p_edge * (0.55 * sin(ang * 3.0 + SEED * 5.0 + T * 0.7) + 0.35 * sin(ang * 5.0 - SEED * 8.0 - T * 1.1));
  float d = rr - p_radius * wob;
  float rim = smoothstep(-0.26, 0.0, d);
  vec3 col = mix(c0, c1, 0.28 + 0.62 * rim);
  float sheen = 1.0 - smoothstep(0.02, 0.40, length((uv - vec2(-0.24, 0.26)) * vec2(0.85, 1.5)));
  col = mix(col, c2, p_sheen * 0.8 * sheen * (1.0 - 0.7 * rim));
  float ring = (1.0 - smoothstep(0.002, 0.020, abs(rr - p_radius * 0.52) - 0.012)) * (1.0 - 0.6 * rim);
  col = mix(col, c2, 0.35 * ring * p_sheen);
  return vec4(inked(col, d), fill(d));
}`,
});
