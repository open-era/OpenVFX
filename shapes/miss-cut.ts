import { defineShape } from '../core/define.ts';

/**
 * A flash split by a clean horizontal gap: two pointed lens halves above and below the cut, hottest along the gap.
 * Its body fills 0.94 of the quad's half-width and 0.72 of its half-height at the middle; `span` scales the body's
 * height so a flat theme can shrink or thin a fading flash instead of leaving a ghost.
 */
export const missCut = defineShape({
  name: 'miss-cut',
  about: 'A pointed flash cut cleanly in two by a horizontal gap, with a hot rim along the cut and a soft halo on soft themes.',
  params: { gap: 0.22, span: 0.8, core: 1.15, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ex = clamp(abs(uv.x) / 0.94, 0.0, 1.0);
  float halfH = p_span * 0.9 * pow(max(1.0 - ex * ex, 0.0), 1.35);
  float ay = abs(uv.y);
  // Distance to the band between the central gap and the lens profile.
  float d = max(p_gap - ay, ay - halfH);
  float rim = 1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y)));
  float across = clamp((ay - p_gap) / max(halfH - p_gap, 0.001), 0.0, 1.0);
  float hot = clamp(pow(1.0 - across, p_core) * (0.45 + 0.55 * (1.0 - ex * ex)), 0.0, 1.0);
  float a = max(fill(d), EDGE * 0.34 * p_bloom * rim * halo(max(d, 0.0), 0.09));
  return vec4(mix(c0, c1, hot), a);
}`,
});
