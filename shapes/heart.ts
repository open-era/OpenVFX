// Shape for pickup.heart: a crisp heart or medical plus flash with an inner highlight.
import { defineShape } from '../core/define.ts';

/**
 * A plump heart silhouette (p_medkit = 0) that morphs smoothly into a rounded medical plus (p_medkit = 1).
 * c0 is the body colour (typically 'good'), c1 is the bright inner highlight. Scales cleanly via p_size so flat
 * themes shrink out cleanly without alpha-fade ghosts or pixel checkerboards.
 */
export const heartMark = defineShape({
  name: 'heart-mark',
  about: 'A heart or medical plus flash with an inner highlight; p_medkit blends 0 (heart) to 1 (plus).',
  params: { size: 0.72, medkit: 0, gloss: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float s = max(p_size, 0.005);
  vec2 q = uv / s;
  // Exact branchless analytic heart SDF, centred near (0, 0) with upright lobes.
  vec2 hq = vec2(abs(q.x), q.y + 0.42);
  float dLobe = length(hq - vec2(0.25, 0.75)) - 0.35355339;
  float proj = 0.5 * max(hq.x + hq.y, 0.0);
  float dTip = min(length(hq - vec2(0.0, 1.0)), length(hq - vec2(proj, proj))) * sign(hq.x - hq.y);
  float dHeart = (mix(dTip, dLobe, step(1.0, hq.x + hq.y)) - 0.08) * s;

  // Exact rounded medical plus SDF.
  vec2 b = abs(q);
  vec2 b1 = b - vec2(0.22, 0.62);
  vec2 b2 = b - vec2(0.62, 0.22);
  float dV = length(max(b1, 0.0)) + min(max(b1.x, b1.y), 0.0);
  float dH = length(max(b2, 0.0)) + min(max(b2.x, b2.y), 0.0);
  float dPlus = (min(dV, dH) - 0.06) * s;

  float d = mix(dHeart, dPlus, clamp(p_medkit, 0.0, 1.0));
  float body = fill(d);
  float bound = (1.0 - smoothstep(0.74, 0.96, length(uv)));
  float glowA = EDGE * 0.6 * halo(max(d, 0.0), 0.22 * s + 0.03) * bound;

  // Bright inner plus glint (subtle on heart, crisp centre glow on medkit).
  vec2 g1 = b - vec2(0.09, 0.28);
  vec2 g2 = b - vec2(0.28, 0.09);
  float dGlint = min(length(max(g1, 0.0)) + min(max(g1.x, g1.y), 0.0), length(max(g2, 0.0)) + min(max(g2.x, g2.y), 0.0)) * s;
  float hi = smoothstep(0.05 * s + 0.01, -0.02 * s, dGlint) * p_gloss;
  vec3 col = mix(c0, c1, clamp(hi, 0.0, 0.88));
  float a = max(body, glowA) * step(0.02, p_size);
  return vec4(inked(col, d), a);
}`,
});
