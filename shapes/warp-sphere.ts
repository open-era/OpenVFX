// Growing energy sphere that starts as a sharp pinpoint star, holds luminous, then peels off in organic wisps.
// Coloured purely from c0 (primary), c1 (core) and c2 (secondary). Keeps outer glow well inside uv = +-1.
import { defineShape } from '../core/define.ts';

export const warpSphere = defineShape({
  name: 'warp-sphere',
  about:
    'A sphere of light that swells from a pinpoint star, holds bright, then hollows and peels away in organic wisps. ' +
    'c0 is the main light colour, c1 the hot core, and c2 the deeper outer rim.',
  params: {
    /** Outer radius of the sphere in uv space (keep <= 0.68 so outer glow never clips the quad edge). */
    radius: 0.62,
    /** 0 during swell and hold; 0 -> 1 as the glow hollows and peels off the body. */
    peel: 0,
    /** Intensity of the organic peeling turbulence and energy bands, 0.4..2. */
    energy: 1,
    /** Swirl rate of the internal energy pattern. */
    swirl: 0.8,
    /** Pinpoint 4-point star flare strength (1 at pinpoint start, 0 once swelled). */
    glint: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.02);
  if (p_peel >= 0.99) return vec4(0.0);

  // Subtle swirling noise pattern for the energy surface and jagged peel-off dissolve.
  float ang = atan(uv.y, uv.x);
  vec2 peelUv = vec2(uv.x, uv.y - p_peel * 0.22);
  vec2 spun = rot2(p_swirl * U * 2.2 + PLAY * 6.2831853) * peelUv;
  float n = fbm(spun * (2.8 + 1.5 * p_energy) + vec2(PLAY * 11.3, U * 1.6));

  // Outer sphere edge plus organic rising rift pockets peeling the shell off the body as peel goes 0 -> 1.
  float outerD = r - rad - (n - 0.48) * 0.22 * p_peel * p_energy;
  float holeR = rad * (p_peel * 1.24);
  float innerD = holeR - r + (n - 0.46) * (0.36 * p_energy) * smoothstep(0.0, 0.22, p_peel);
  float d = p_peel > 0.001 ? max(outerD, innerD) : outerD;

  // Sharp tapered 4-point pinpoint star flare right at arrival before the sphere swells out.
  float glintA = 0.0;
  if (p_glint > 0.01) {
    float len = 0.56 * p_glint;
    float ax = abs(uv.x);
    float ay = abs(uv.y);
    float wH = 0.062 * p_glint * pow(clamp(1.0 - ax / max(len, 0.01), 0.0, 1.0), 1.45);
    float wV = 0.062 * p_glint * pow(clamp(1.0 - ay / max(len, 0.01), 0.0, 1.0), 1.45);
    float dH = max(ay - wH, ax - len);
    float dV = max(ax - wV, ay - len);
    float starD = min(dH, dV);
    // On flat themes keep the shrinking pinpoint star at full alpha (it already narrows and shortens to 0),
    // avoiding pixel checkerboard dithering when p_glint is between 0.2 and 0.6.
    float glintFade = mix(1.0, p_glint, clamp(EDGE * 2.0, 0.0, 1.0));
    glintA = max(fill(starD), EDGE * 0.72 * halo(max(starD, 0.0), 0.09)) * glintFade;
  }

  float body = fill(d);
  // Keep halo tightly bounded well inside uv = +-1 so the quad border stays 0% brightness.
  float edgeGuard = (1.0 - smoothstep(0.72, 0.96, r));
  float glowA = EDGE * 0.62 * halo(max(d, 0.0), 0.18) * (1.0 - p_peel * 0.85) * edgeGuard;
  float alpha = max(max(body, glowA), glintA * edgeGuard);
  if (alpha <= 0.003) return vec4(0.0);

  // Shading: hot core (c1) at centre and bright hold, main colour (c0) across the sphere, deeper c2 at rim and wisps.
  float radialT = clamp(r / rad, 0.0, 1.0);
  float band = 0.5 + 0.5 * sin(ang * 3.0 + radialT * 5.0 - U * 8.0 + PLAY * 6.2831853);
  vec3 col = mix(c1, c0, smoothstep(0.12, 0.72, radialT) * (0.65 + 0.35 * p_peel));
  col = mix(col, c2, smoothstep(0.55, 1.0, radialT) * (0.55 + 0.35 * band));
  col = mix(col, c1, clamp(glintA * 0.85 + (1.0 - p_peel) * (1.0 - smoothstep(0.0, 0.55, radialT)) * 0.65, 0.0, 1.0));

  vec3 finalRgb = mix(col, inked(col, d), body);
  return vec4(finalRgb, alpha);
}`,
});
