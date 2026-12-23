// Radial zoom-burst speed wedges converging toward a beam collision point.
import { defineShape } from '../core/define.ts';

export const clashZoomLines = defineShape({
  name: 'clash-zoom-lines',
  about: 'Sharp radial speed-line wedges snapping outward around a central impact point. c0 inner highlight, c1 primary rays, c2 secondary rays.',
  thin: 'width',
  params: {
    rays: 24,
    inner: 0.26,
    outer: 0.94,
    width: 0.34,
    sweep: 0.5,
    twist: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (p_width <= 0.002 || p_outer <= p_inner + 0.01) return vec4(c0, 0.0);
  float ang = fract((atan(uv.y, uv.x) + p_twist) / 6.2831853 + 1.0);
  float rays = max(6.0, floor(p_rays + 0.5));
  float cell = floor(ang * rays);
  float seedSlot = floor(fract(SEED) * 89.0);
  float h1 = hash21(vec2(cell, seedSlot));
  float h2 = hash21(vec2(cell + 19.7, seedSlot + 7.3));
  float h3 = hash21(vec2(cell + 43.1, seedSlot + 13.1));

  // Strong variation between bold hero zoom-wedges and fine secondary speed needles, strictly inside r < 0.96.
  float hero = step(0.62, h3);
  float baseIn = clamp(p_inner + mix(0.06, -0.06, hero) + (h1 - 0.5) * 0.16, 0.14, 0.68);
  float baseOut = clamp(p_outer - mix(0.14, 0.02, hero) - h2 * 0.10, baseIn + 0.18, 0.96);

  // Sweep animates the wedge snapping outward (0..0.28), holding punch, then zipping off the outer rim (0.32..1.0).
  float grow = clamp(p_sweep / 0.28, 0.0, 1.0);
  float leave = clamp((p_sweep - 0.32) / 0.68, 0.0, 1.0);
  float rIn = mix(baseIn, baseOut, leave * leave);
  float rOut = mix(baseIn, baseOut, 1.0 - (1.0 - grow) * (1.0 - grow));
  float span = rOut - rIn;
  if (span <= 0.015) return vec4(c0, 0.0);

  // True manga/anime zoom-burst wedge: needle-sharp tip pointing at the clash, widening outward toward the rim.
  float t = clamp((r - rIn) / max(span, 0.001), 0.0, 1.0);
  float profile = pow(t, 0.72) * (1.0 - smoothstep(0.84, 1.0, t));
  float sectorArc = 6.2831853 * max(r, 0.05) / rays;
  float fracCenter = abs(fract(ang * rays) - 0.5);
  float arcDist = fracCenter * sectorArc;

  // Keep max half-width strictly below 0.34 of the sector so adjacent cells never collide at boundaries.
  float sizeVar = mix(0.45, 1.15, hero) * mix(0.75, 1.05, h1);
  float rawHalfW = min(0.34 * sectorArc, p_width * 0.30 * sectorArc * sizeVar * profile);
  float minPx = max(PIXEL * 0.75, 0.0);
  float halfW = max(rawHalfW, step(0.16, profile) * minPx);
  float alive = step(0.004, rawHalfW);

  float dAng = arcDist - halfW;
  float dRad = max(rIn - r, r - rOut);
  float d = max(dAng, dRad);

  float cov = fillw(d, max(0.08, halfW * 2.0)) * alive;
  float glowAdd = EDGE * 0.45 * halo(max(d, 0.0), max(0.04, halfW * 1.4)) * alive;
  float a = max(cov, glowAdd);

  // Alternate primary and secondary across rays, with hot inner needle tips in c0.
  vec3 rayTone = mix(c1, c2, step(0.5, h2));
  vec3 col = mix(c0, rayTone, smoothstep(0.05, 0.50, t));
  float inkD = d * max(1.0, 0.10 / max(halfW, 0.014));
  return vec4(inked(col, inkD), a);
}`,
});
