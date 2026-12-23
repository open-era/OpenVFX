// Shapes for icicle-fall effects: a long, faceted falling icicle spear and a small crystalline frost landing mark.
import { defineShape } from '../core/define.ts';

/**
 * A long, pointed, multi-faceted icicle spear pointing straight down (-y). Uses c0 for the icy body, c1 for the
 * bright specular facet and bevel glints, and c2 for the deeper shadow facet. Each icicle passes its own `seed` so
 * no two spears share the exact same jagged crown or facet bevel. Kept comfortably inside the quad so soft glow never
 * touches the quad borders.
 */
export const icicleSpear = defineShape({
  name: 'icicle-spear',
  about: 'A long pointed icicle spear pointing down with faceted c1/c0/c2 crystal shading and optional soft frost glow.',
  params: {
    /** Per-icicle variation seed, 0..1, for subtle crown and edge facet variation. */
    seed: 0.3,
    /** Overall body width scale inside the quad, 0.4..1. */
    width: 0.85,
    /** Soft glow halo strength on glowing themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.5, EDGE);
  float s = fract(p_seed * 13.71);
  // Tip at bottom (y = -0.76), jagged frozen crown near top (y = +0.62): generous margin around all sides for soft glow.
  float y = uv.y;
  float t = clamp((y + 0.76) / 1.38, 0.0, 1.0);

  // Broad, clearly readable taper from a sharp needle point at t=0 to a bold faceted shaft near t=0.8.
  float profile = pow(t, 0.72) * (1.0 - 0.18 * smoothstep(0.78, 1.0, t));
  float notch = 0.065 * sin(t * 13.0 + s * 6.2831853) * smoothstep(0.16, 0.78, t);
  float halfW = max(0.0, (profile + notch) * p_width * 0.62);

  // Jagged frozen top crown so the upper end looks snapped off an ice shelf, not a flat bar.
  float crown = 0.6 + 0.075 * sin(uv.x * 8.0 + s * 6.2831853) + 0.04 * cos(uv.x * 14.0 - s * 8.0);
  float dSide = abs(uv.x) - halfW;
  float dTop = y - crown;
  float dBot = -0.76 - y;
  float d = max(dSide, max(dTop, dBot));

  float body = fillw(d, 0.45);
  // Soft icy glow on glowing themes, tapering smoothly to zero well before the quad border.
  float edgeFade = (1.0 - smoothstep(0.68, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.95, abs(uv.y)));
  float glowA = soft * p_bloom * 0.55 * halo(max(d, 0.0), 0.28) * edgeFade;
  float a = max(body, glowA);

  // Three-facet crystal shading: off-centre central ridge with sunlit c1 left facet and deeper c2 right facet.
  float ridge = (0.1 - 0.2 * s) * halfW + 0.04 * sin(t * 6.0 + s * 4.0) * halfW;
  float side = smoothstep(-0.08 * max(halfW, 0.04), 0.08 * max(halfW, 0.04), uv.x - ridge);
  vec3 brightFace = mix(c0, c1, 0.58 + 0.26 * (1.0 - t));
  vec3 darkFace = mix(c0, c2 * 0.7, 0.52 + 0.22 * t);
  vec3 col = mix(brightFace, darkFace, side);

  // Crisp specular glint bands and bright needle tip highlight.
  float band1 = (1.0 - smoothstep(0.0, 0.14, abs((y - uv.x * 0.65) - (0.08 - 0.25 * s))));
  float band2 = (1.0 - smoothstep(0.0, 0.11, abs((y - uv.x * 0.65) + (0.3 - 0.16 * s))));
  float tipHot = (1.0 - smoothstep(0.0, 0.28, t)) * 0.6;
  float centerRidge = (1.0 - smoothstep(0.0, 0.16, abs(uv.x - ridge) / max(halfW, 0.06))) * 0.4;
  col = mix(col, c1, clamp(band1 * 0.55 + band2 * 0.4 + tipHot + centerRidge, 0.0, 0.92));

  // Scale ink distance along narrow parts of the spear so toon keeps icy blue visible right down to the tip.
  float inkD = d * max(1.0, 0.24 / max(halfW, 0.06));
  vec3 outCol = mix(c0, inked(col, inkD), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * A small crystalline frost warning circle on the floor where an icicle is about to land: a crisp icy ring with six
 * radial snowflake points and a faint frosty centre. Thins cleanly to 0 via `width` so flat and pixel themes never ghost.
 */
export const frostMark = defineShape({
  name: 'frost-mark',
  about: 'A small floor frost circle with six crystalline points marking where an icicle will land.',
  params: {
    /** Ring radius as a fraction of the quad half-size. */
    radius: 0.62,
    /** Ring stroke half-width in uv units; drive to 0 to cleanly remove the mark in flat and pixel themes. */
    width: 0.055,
    /** Subtle frosty centre fill strength, 0..1; keep 0 in pixel themes to avoid dithering. */
    pool: 0.2,
    /** Rotation offset in radians. */
    spin: 0,
    /** Soft outer glow strength on glowing themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width;
  if (w < 0.4 * px) return vec4(0.0);
  float soft = smoothstep(0.15, 0.5, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_spin;

  // Main frost ring.
  float dRing = abs(r - p_radius) - w;

  // Six crisp crystalline snowflake ticks straddling the ring.
  float sector = 6.2831853 / 6.0;
  float localA = mod(ang + sector * 0.5, sector) - sector * 0.5;
  vec2 q = vec2(r * cos(localA), abs(r * sin(localA)));
  float tickIn = p_radius * 0.54;
  float tickOut = min(0.78, p_radius + w * 1.7);
  float dTick = max(max(tickIn - q.x, q.x - tickOut), q.y - w * 0.7);

  // Small central ice glint diamond.
  float dCenter = (abs(uv.x) + abs(uv.y)) * 0.7071 - w * 1.35;
  float d = min(dRing, min(dTick, dCenter));

  float lineA = fillw(d, 0.48);
  float poolA = p_pool * fill(r - p_radius) * (0.35 + 0.65 * smoothstep(0.0, p_radius, r));
  float edgeFade = 1.0 - smoothstep(0.78, 0.94, r);
  float glowA = soft * p_bloom * 0.52 * halo(max(d, 0.0), w * 2.6 + 0.06) * edgeFade;
  float a = max(lineA, max(poolA, glowA));

  // Keep ink thin on slender frost lines so toon shows crisp icy blue inside the outline.
  float inkD = d * max(1.0, 0.1 / max(w, 1e-4));
  vec3 lineCol = inked(mix(c0, c1, 0.45 + 0.35 * (1.0 - smoothstep(0.0, p_radius, r))), inkD);
  vec3 col = mix(c0, lineCol, clamp(lineA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
