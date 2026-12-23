// Shapes for the sparkling bubble thread: a round glinting bubble and a slim four-point twinkle star.
import { defineShape } from '../core/define.ts';

/**
 * A round bubble: a bright rim and pale film in c0/c2, with c1 highlights and a four-point glint on the shine.
 * In soft themes the film is translucent with a soft aura; in flat themes it is solid with the theme's ink outline.
 */
export const bubbleOrb = defineShape({
  name: 'bubble-orb',
  about: 'A round glinting bubble: bright rim in c0, a pale film shading to c2 inside, and c1 highlights with a four-point glint.',
  params: { rim: 0.15, glint: 1, aura: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  // The bubble fills 86% of the quad, leaving room for the aura and ink outline.
  vec2 q = uv / 0.86;
  float r = length(q);
  float d = r - 1.0;
  // A bright round rim band just inside the edge.
  float rim = fillw(abs(r - 0.9) - p_rim, 0.2);
  // The hollow film: a filled disc, translucent in soft themes and solid in flat ones.
  float body = fillw(d, 0.25);
  float filmA = mix(1.0, 0.5, smoothstep(0.2, 0.6, EDGE));
  // Film colour: c0 on the lit top, shading to c2 toward the bottom.
  vec3 col = mix(c2, c0, 0.45 + 0.4 * (1.0 - smoothstep(-0.6, 0.9, q.y)));
  float a = body * filmA;
  // Rim over the film.
  col = mix(col, c0, rim);
  a = max(a, rim);
  // Glossy highlights in c1: a wide top-left shine and a small bottom-right crescent.
  vec2 h1 = (q - vec2(-0.34, 0.36)) / vec2(0.3, 0.15);
  float shine = 1.0 - smoothstep(0.25, 1.0, length(h1));
  vec2 h2 = (q - vec2(0.32, -0.4)) / vec2(0.2, 0.09);
  float shine2 = 0.6 * (1.0 - smoothstep(0.3, 1.0, length(h2)));
  // A four-point glint on the main shine, pulsing with p_glint.
  vec2 g = abs(q - vec2(-0.34, 0.36));
  float star = max(1.0 - (g.x * 7.0 + g.y * 2.4), 1.0 - (g.y * 7.0 + g.x * 2.4));
  float glint = clamp(star, 0.0, 1.0) * max(p_glint, 0.0) * 0.85;
  float hi = clamp(shine + shine2 + glint, 0.0, 1.0);
  col = mix(col, c1, hi);
  a = max(a, hi);
  // Soft aura just outside the bubble in soft themes only.
  float aura = EDGE * p_aura * halo(max(r - 0.9, 0.0), 0.32) * (1.0 - smoothstep(0.88, 1.0, r));
  col = mix(col, c1, aura * 0.6);
  a = max(a, aura);
  return vec4(inked(col, d), a);
}`,
});

/** A slim four-point twinkle star with a hot c1 centre and c0 rays, for the bubble's birth and pop sparkles. */
export const twinkleStar = defineShape({
  name: 'twinkle-star',
  about: 'A slender four-point twinkle star with concave rays in c0 and a hot c1 centre.',
  params: { reach: 0.84, thin: 0.2, hub: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float th = max(p_thin, 0.03);
  float dh = q.x + q.y / th - p_reach;
  float dv = q.y + q.x / th - p_reach;
  float d = min(min(dh, dv), length(uv) - p_hub);
  float a = fillw(d, 0.2);
  vec3 col = mix(c1, c0, smoothstep(0.02, p_hub * 1.8, length(uv)));
  return vec4(inked(col, d), a);
}`,
});
