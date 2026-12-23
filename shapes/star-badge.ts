// Shape for reward.star-rating: an exact five-pointed star badge that draws either a dim empty outline slot
// (fill = 0) or a gleaming bevelled medal star with a sweeping highlight gleam (fill = 1).
// Every colour comes from c0, c1 and c2 so theme roles, elements and game recolours reach all of them.
import { defineShape } from '../core/define.ts';

/** Five-pointed trophy star badge: empty slot outline when fill = 0, bevelled gleaming star when fill = 1. */
export const starBadge = defineShape({
  name: 'star-badge',
  about: 'A five-pointed rating star: dim recessed outline when empty (fill = 0), embossed gleaming star with sweeping shine when earned (fill = 1).',
  params: {
    /** Outer tip radius in uv units; keep well under 0.8 so the halo never clips the quad. */
    radius: 0.72,
    /** Inner valley radius as a share of outer radius (0.34 sharp .. 0.58 plump). */
    inner: 0.46,
    /** 0 draws an empty outline slot; 1 draws a filled bevelled star. */
    fill: 1,
    /** Outline stroke thickness in uv units when empty. */
    outline: 0.085,
    /** Subtle interior tint for empty slots (0 in pixel themes to avoid dithering). */
    slotFill: 0.16,
    /** Diagonal shine sweep progress 0..1 across a filled star (0 or 1 = off). */
    gleam: 0,
    /** Overall shrink factor 0..1 so flat themes close solid with no ghost. */
    shrink: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float r = length(uv);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, r));

  // Exact five-pointed star SDF folded into one half-sector (top tip along +y).
  float R = p_radius * sc;
  float rIn = R * clamp(p_inner, 0.25, 0.72);
  float sector = 1.25663706;
  float halfSec = 0.62831853;
  float a = atan(uv.x, uv.y);
  float rawA = mod(a + halfSec, sector) - halfSec;
  float fa = abs(rawA);
  vec2 q = vec2(sin(fa), cos(fa)) * r;

  vec2 tip = vec2(0.0, R);
  vec2 val = vec2(sin(halfSec), cos(halfSec)) * rIn;
  vec2 e = val - tip;
  vec2 w = q - tip;
  float proj = clamp(dot(w, e) / max(dot(e, e), 1e-6), 0.0, 1.0);
  float dist = length(w - e * proj);
  float sgn = (e.x * w.y - e.y * w.x) < 0.0 ? -1.0 : 1.0;
  float d = dist * sgn;

  if (p_fill < 0.5) {
    // Empty unearned slot: crisp recessed outline (not inked so it stays readable and coloured in flat themes).
    float ow = max(p_outline * sc, PIXEL * 1.15);
    float dRing = abs(d + ow * 0.35) - ow * 0.5;
    float strokeA = fillw(dRing, 0.18);
    float innerA = p_slotFill * fill(d);
    float glowA = EDGE * 0.36 * halo(max(dRing, 0.0), 0.14 * sc);
    float alpha = clamp(max(max(strokeA, glowA), innerA), 0.0, 1.0) * edgeFade;
    float rimHi = smoothstep(ow * 0.35, -ow * 0.25, d + ow * 0.35) * strokeA;
    vec3 baseCol = mix(c2, c0, 0.32 + 0.62 * strokeA);
    vec3 col = mix(baseCol, c1, rimHi * 0.42);
    return vec4(col, alpha);
  }

  // Filled earned star: crisp embossed five-facet shading, bright centre crest, sweeping diagonal gleam and soft halo.
  float bodyA = fill(d);
  float rn = clamp(r / max(R, 1e-4), 0.0, 1.0);
  float facet = rawA < 0.0 ? 1.0 : 0.0;
  float topBias = clamp(0.54 + uv.y / max(R, 1e-4) * 0.46, 0.0, 1.0);
  float shade = mix(0.22, 0.96, facet * 0.62 + topBias * 0.38);
  vec3 col = mix(c2, c0, smoothstep(0.08, 0.68, shade));
  // Bright embossed centre ridge and inner bevel rim.
  float crest = (1.0 - smoothstep(0.0, 0.58, rn)) * 0.65 + (1.0 - smoothstep(0.0, 0.14, abs(d + 0.08 * sc))) * 0.36;
  col = mix(col, c1, clamp(crest * (0.48 + 0.52 * facet), 0.0, 0.88));

  // Diagonal shine sweep across the face right after slam.
  float gOn = step(0.01, p_gleam) * step(p_gleam, 0.99);
  float gPos = mix(-1.15 * R, 1.15 * R, p_gleam);
  float gBand = smoothstep(0.24 * R, 0.0, abs(uv.x * 0.78 + uv.y * 0.62 - gPos)) * gOn;
  col = mix(col, c1, gBand * 0.88);
  col = inked(col, d);

  float haloA = EDGE * 0.7 * halo(max(d, 0.0), 0.22 * sc);
  float alpha = clamp(max(bodyA, haloA), 0.0, 1.0) * edgeFade;
  vec3 outCol = mix(c0, col, bodyA);
  return vec4(outCol, alpha);
}`,
});
