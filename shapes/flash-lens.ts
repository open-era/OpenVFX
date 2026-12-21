import { defineShape } from '../core/define.ts';

/**
 * A horizontal lens of light for an impact flash that narrows into a line. The body fills 0.80 of the quad's
 * half-height at the middle and 0.93 of its half-width at the tips; `height` scales the body's thickness so a flat
 * theme can thin a fading line instead of shrinking its length.
 */
export const flashLens = defineShape({
  name: 'flash-lens',
  about: 'A horizontal lens of light: a hot core along its middle, tapering to points, with a soft halo on soft themes.',
  params: { waist: 0.65, core: 0.6, bloom: 1, height: 1 },
  thin: 'height',
  glsl: `vec4 shape(vec2 uv) {
  // The lens lives inside the quad: its tips end at 0.93 of the half-width and its body fills 0.80 of the half-height.
  float ex = abs(uv.x) / 0.93;
  float halfH = p_height * 0.80 * pow(max(1.0 - ex * ex, 0.0), p_waist);
  // Distance to the lens: outside its vertical profile, or past its tips in x.
  float d = max(abs(uv.y) - halfH, (ex - 1.0) * 0.18);
  // The hot core runs along the middle, brightest at the centre of the lens and fading to the tips.
  float across = 1.0 - clamp(abs(uv.y) / max(halfH, 0.002), 0.0, 1.0);
  float along = 1.0 - clamp(ex * ex, 0.0, 1.0);
  float hot = clamp(pow(across, p_core) * (0.45 + 0.55 * along), 0.0, 1.0);
  // Crisp body in every theme; a soft halo around it only on soft themes (EDGE is near 0 in flat ones),
  // faded out before the quad border so nothing is cut off there.
  float rim = 1.0 - smoothstep(0.82, 0.94, max(abs(uv.x), abs(uv.y)));
  float a = max(fill(d), EDGE * 0.45 * p_bloom * rim * halo(max(d, 0.0), 0.12));
  return vec4(mix(c0, c1, hot), a);
}`,
});
