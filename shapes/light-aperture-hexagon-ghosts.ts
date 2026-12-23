// Custom shapes for light.aperture-hexagon-ghosts: a hexagonal-blade lens diffraction lamp source
// and a multi-coated polygonal diaphragm ghost reflection with crisp rim and hollow bokeh control.
import { defineShape } from '../core/define.ts';

const NGON_GLSL = `
float sdNgon(vec2 p, float r, float n) {
  float sides = max(3.0, floor(n + 0.5));
  float an = 3.14159265 / sides;
  float a = atan(p.y, p.x);
  float b = 2.0 * an;
  float sector = a + an - b * floor((a + an) / b) - an;
  return length(p) * cos(sector) - r * cos(an);
}`;

/** Corner streetlamp diffraction source: N-blade polygonal iris core with N crisp optical diffraction spikes. */
export const apertureLamp = defineShape({
  name: 'aperture-lamp',
  about: 'A bright corner lens-flare source: c0 diffraction spikes, c1 coated iris halo ring, c2 hot hexagonal core.',
  params: {
    /** Number of diaphragm blades and diffraction spikes (5..8). */
    blades: 6,
    /** Source brightness scaling spike reach and iris bloom, 0.3..1.6. */
    bright: 1,
    /** Rotation offset in radians. */
    spin: 0,
  },
  glsl: `${NGON_GLSL}
vec4 shape(vec2 uv) {
  // Generous quad margin so soft diffraction halos never clip the border.
  vec2 q = rot2(p_spin) * (uv * 1.34);
  float sides = clamp(floor(p_blades + 0.5), 5.0, 8.0);
  float br = clamp(p_bright, 0.2, 1.6);

  // Inner polygonal lamp aperture core.
  float coreR = 0.26 * (0.7 + 0.3 * br);
  float dCore = sdNgon(q, coreR, sides);

  // Crisp coated outer diaphragm ring hugging the lamp source.
  float ringR = 0.49 * (0.76 + 0.24 * br);
  float ringW = 0.095;
  float dRing = abs(sdNgon(q, ringR, sides)) - ringW * 0.5;

  // Sharp N-fold diffraction starburst spikes aligned with the diaphragm blades.
  float r = length(q);
  float ang = atan(q.y, q.x);
  float rayWave = pow(max(0.0, cos(ang * sides)), 6.0);
  float rayLen = (0.56 + 0.36 * br) * (0.28 + 0.72 * rayWave);
  float dRays = r - rayLen;

  float dMain = min(dCore, dRays) / 1.34;
  float dRingUv = dRing / 1.34;
  float dAll = min(dMain, dRingUv);

  float coreA = fill(dCore / 1.34);
  float rayA = max(fill(dRays / 1.34) * 0.88, EDGE * 0.55 * halo(max(dRays / 1.34, 0.0), 0.10));
  float ringA = max(fill(dRingUv), EDGE * 0.42 * halo(max(dRingUv, 0.0), 0.06));
  float softHalo = EDGE * 0.42 * halo(max(dCore / 1.34, 0.0), 0.22);

  float a = clamp(max(max(coreA, rayA), max(ringA * 0.9, softHalo)), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(ringA * (1.0 - coreA) * 0.9, 0.0, 1.0));
  col = mix(col, c2, clamp(coreA * 0.92 + (1.0 - smoothstep(0.0, 0.32, r)) * 0.6, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.10 / max(ringW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** Stepped multi-coated polygonal lens diaphragm ghost: crisp N-gon rim, coated bokeh body and directional glint. */
export const hexGhost = defineShape({
  name: 'hex-ghost',
  about: 'A polygonal lens aperture ghost reflection: c0 coated interior fill, c1 luminous polygon rim, c2 specular coating glint.',
  params: {
    /** Number of aperture diaphragm sides (5..8). */
    blades: 6,
    /** Outer polygon radius inside the quad, 0.1..0.85. */
    radius: 0.75,
    /** Rim thickness in uv units. */
    width: 0.13,
    /** Interior hollowness, 0.1..0.9: lower gives rich bokeh fill, higher gives crisp coated ring. */
    hollow: 0.55,
    /** Orientation angle of the polygon in radians. */
    spin: 0,
  },
  glsl: `${NGON_GLSL}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_radius <= 0.04 || p_width <= 0.006) return vec4(0.0);

  // Generous margin inside the quad so neon edge halos never touch the quad border even when shrunk small.
  vec2 q = rot2(p_spin) * (uv * 1.38);
  float sides = clamp(floor(p_blades + 0.5), 5.0, 8.0);
  float r = clamp(p_radius, 0.06, 0.85);
  float rimW = min(max(p_width, 1.15 * px), 0.16);

  float dOuter = sdNgon(q, r, sides);
  float dRim = abs(dOuter + rimW * 0.5) - rimW * 0.5;
  float dOuterUv = dOuter / 1.38;
  float dRimUv = dRim / 1.38;

  // On flat themes (toon/pixel), hollow cuts a clean coaxial polygonal aperture out of the centre so the
  // reflection reads as a crisp bevelled jewel-like hexagonal ring (never a floating dot or grey patch).
  float holeR = r * clamp(p_hollow * 0.86, 0.0, 0.82);
  float dCut = (holeR > 0.08) ? max(dOuter, -sdNgon(q, holeR, sides)) : dOuter;
  float dCutUv = dCut / 1.38;

  float haloR = min(rimW * 0.78 + 0.015, 0.10);
  float rimA = max(fill(dRimUv), EDGE * 0.45 * halo(max(dRimUv, 0.0), haloR));
  float bodySoft = fill(dOuterUv) * clamp(1.0 - p_hollow * 0.78, 0.16, 0.92);
  float bodyFlat = fill(dCutUv);

  float a = (EDGE < 0.2) ? clamp(max(bodyFlat, rimA), 0.0, 1.0) : clamp(max(rimA, bodySoft), 0.0, 1.0);
  if (a <= 0.002) return vec4(0.0);

  // Directional lens-coating crescent glint along the top-left rim facing the lamp source.
  float glintDir = smoothstep(-0.2, 0.65, (-q.x + q.y) / max(r, 0.1));
  float rimMask = fill(dRimUv);
  float onRim = (EDGE < 0.2) ? rimMask : clamp(rimA / max(a, 1e-4), 0.0, 1.0);

  vec3 col = mix(c0, c1, smoothstep(0.18, 0.82, onRim));
  col = mix(col, c2, clamp(rimMask * glintDir * 0.78, 0.0, 1.0));

  float dInk = (EDGE < 0.2) ? dCutUv : min(dRimUv, dOuterUv);
  float bandW = (EDGE < 0.2) ? max(r - holeR, rimW) / 1.38 : rimW / 1.38;
  float inkD = dInk * max(1.0, 0.12 / max(bandW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
