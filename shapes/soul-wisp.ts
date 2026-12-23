// A rising spirit wisp: a soft teardrop body with a curving small tail, flickering edge and bright inner core.
// Designed for death.soul-rise across soft (neon) and flat (toon, pixel) themes.
import { defineShape } from '../core/define.ts';

export const soulWisp = defineShape({
  name: 'soul-wisp',
  about:
    'A teardrop-shaped spirit wisp with a small curving tail, flickering edge and luminous heart: c0 outer body, ' +
    'c1 pale inner core, c2 deeper tail tint. Animate lean with horizontal sway and dissolve near the end.',
  params: {
    /** Head radius in uv units. Leaves comfortable margin inside -1..1 for the outer glow. */
    radius: 0.42,
    /** Length of the small tapered tail below the head, in uv units. */
    tail: 0.72,
    /** Horizontal tail curve opposite the sway velocity (-0.28..0.28). */
    lean: 0,
    /** Edge flicker strength (0 is smooth, 1 is lively ghostly ripple). */
    flicker: 1,
    /** Speed of the upward edge ripple. */
    flickerRate: 6.2,
    /** End erosion 0..1: thins and wisps the silhouette away cleanly without grey fade ghosts. */
    dissolve: 0,
    /** Outer soft halo strength on glowing themes. */
    bloom: 1,
  },
  glsl: `float sdWispDrop(vec2 p, float rTail, float rHead, float h) {
  p.x = abs(p.x);
  float b = (rTail - rHead) / max(h, 0.05);
  float a = sqrt(max(1.0 - b * b, 0.001));
  float k = dot(p, vec2(-b, a));
  if (k < 0.0) return length(p) - rTail;
  if (k > a * h) return length(p - vec2(0.0, h)) - rHead;
  return dot(p, vec2(a, b)) - rTail;
}

vec4 shape(vec2 uv) {
  // Curve the lower tail subtly opposite the spirit's horizontal sway.
  float tailT = clamp((0.24 - uv.y) / 0.9, 0.0, 1.0);
  float bend = p_lean * tailT * tailT;
  vec2 q = vec2(uv.x - bend, uv.y);

  // Upward-scrolling ghostly edge flicker (wrapped to keep hash precision on all GPUs).
  float phase = mod(T * p_flickerRate + PLAY * 19.3, 64.0);
  float n1 = vnoise(vec2(q.x * 3.8 + PLAY * 5.7, q.y * 4.0 - phase)) - 0.5;
  float n2 = vnoise(vec2(q.x * 7.8 - phase * 0.5, q.y * 6.8 - phase * 1.45)) - 0.5;
  float wave = n1 * 0.65 + n2 * 0.35;

  // Gently narrow the upper brow into an ethereal spirit teardrop silhouette.
  float brow = 1.0 + 0.22 * smoothstep(0.14, 0.62, q.y);
  vec2 p = vec2(q.x * brow, q.y);

  float h = max(p_tail, 0.12);
  float headY = 0.2;
  float tailY = headY - h;
  float rHead = max(p_radius * (1.0 - 0.34 * p_dissolve), 0.02);
  float rTail = max(0.032 * (1.0 - 0.72 * p_dissolve), 0.008);

  float baseD = sdWispDrop(p - vec2(0.0, tailY), rTail, rHead, h);

  // Lively ghostly edge flicker stronger along the flanks, lower tail, and while stretching away at the top.
  float edgeAmp = p_flicker * (0.075 + 0.06 * tailT + 0.08 * p_dissolve);
  float erode = p_dissolve * (0.32 + 0.18 * (0.5 + n2));
  float d = baseD + wave * edgeAmp + erode;

  float body = fill(d);
  // Soft outer halo on glowing themes, fading to exact zero well inside the quad border.
  float edgeFade = 1.0 - smoothstep(0.7, 0.95, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * p_bloom * 0.68 * halo(max(d, 0.0), 0.26) * edgeFade * (1.0 - 0.55 * p_dissolve);
  float a = max(body, glowA);

  // Pale glowing heart inside the head, transitioning to c0 at the flickering rim and c2 down the tail.
  float headDist = length((q - vec2(0.0, headY - 0.02)) * vec2(1.12, 0.9));
  float heart = 1.0 - smoothstep(0.0, rHead * 0.98, headDist);
  float shimmer = 1.0 + 0.12 * p_flicker * n1;
  vec3 outer = mix(c0, c2, (1.0 - smoothstep(-0.45, 0.14, q.y)) * 0.72);
  vec3 inner = mix(outer, c1, clamp(heart * (0.76 + 0.2 * EDGE) * shimmer, 0.0, 1.0));
  vec3 painted = inked(inner, d);

  // Outside the body (in the soft glow halo), blend cleanly into outer colour without ink bleed.
  vec3 rgb = mix(outer, painted, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
