// An astronomical N-pointed star glint for shooting stars, twinkles and celestial flares.
import { defineShape } from '../core/define.ts';

/**
 * A crisp N-pointed astronomical star with a hot centre, sleek diffraction spikes and an optional soft radial halo.
 * Built from an exact polar-folded star polygon SDF so edges stay sharp in flat/pixel themes and bloom cleanly in neon.
 */
export const starGlint = defineShape({
  name: 'shooting-star-star-glint',
  about: 'A sharp astronomical star with a bright core, sleek diffraction rays and a soft radial halo.',
  params: {
    /** Outer reach of the star rays, as a share of the quad half-size; leaves room inside the quad for the soft halo. */
    radius: 0.72,
    /** Inner waist of the star as a share of radius; larger values make a fuller star body in flat themes. */
    inner: 0.22,
    /** Number of main diffraction rays (rounded to a whole number, 3..12). */
    rays: 4,
    /** Strength of the soft radial halo in soft-edged themes. */
    bloom: 1,
    /** Strength of shorter secondary diagonal rays between the main ones (0..1). */
    cross: 0.35,
  },
  glsl: `float starSdf(vec2 uv, float R, float inner, float n) {
  float sector = 6.2831853 / n;
  float halfSec = sector * 0.5;
  float ang = mod(atan(uv.y, uv.x) + halfSec, sector) - halfSec;
  vec2 q = vec2(cos(abs(ang)), sin(abs(ang))) * length(uv);
  vec2 a = vec2(R, 0.0);
  vec2 b = vec2(cos(halfSec), sin(halfSec)) * (R * inner);
  vec2 pa = q - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dist = length(pa - ba * h);
  float sgn = (ba.x * pa.y - ba.y * pa.x) >= 0.0 ? -1.0 : 1.0;
  return dist * sgn;
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = clamp(floor(p_rays + 0.5), 3.0, 12.0);
  // Keep the star centre readable in pixel themes by holding the waist at least one art pixel wide.
  float waist = max(p_inner, PIXEL * 0.95 / max(p_radius, 0.1));
  float dMain = starSdf(uv, p_radius, waist, n);
  // Add a crisp round star pinprick at the centre so thin diffraction spikes still have a bright jewel heart.
  float dCore = r - p_radius * max(waist * 1.15, 0.16);
  float d = min(dMain, dCore);
  if (p_cross > 0.02) {
    vec2 ruv = rot2(3.14159265 / n) * uv;
    float dCross = starSdf(ruv, p_radius * (0.34 + 0.2 * p_cross), waist * 0.9, n);
    d = min(d, dCross);
  }
  float body = fillw(d, 0.42);
  // Soft radial halo only in soft-edged themes, faded strictly to zero before the quad border.
  float border = (1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y))));
  float glowA = EDGE * p_bloom * border * max(0.72 * halo(max(d, 0.0), 0.18), 0.44 * halo(r, p_radius * 0.88));
  float a = max(body, glowA);
  // Hot core (c1) at the centre, primary (c0) along the spikes, accent (c2) toward the ray tips.
  float coreMix = smoothstep(p_radius * 0.36, 0.0, r);
  float tipMix = smoothstep(p_radius * 0.25, p_radius * 0.82, r);
  vec3 col = mix(c0, c2, tipMix * 0.72);
  col = mix(col, c1, coreMix);
  return vec4(inked(col, d), a);
}`,
});
