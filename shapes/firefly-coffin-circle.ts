// Shapes for one effect: a standing hexagonal coffin that catches firefly light, and the packed earth patch
// beneath a ring of them that takes the flickering reflection.
import { defineShape } from '../core/define.ts';

const face = `float coffinFace(vec2 p) {
  float ax = abs(p.x);
  float w = p.y > 0.34 ? 0.20 + 0.3077 * (0.86 - p.y) : 0.20 + 0.1333 * (p.y + 0.86);
  return max(ax - w, max(p.y - 0.86, -0.86 - p.y));
}`;

export const uprightCoffin = defineShape({
  name: 'upright-coffin',
  about: 'A tall hexagonal casket standing on its foot, with a lid rim, recessed panel, two straps with rivets and a lozenge medallion that lights up.',
  params: { lit: 0.12 },
  glsl: `${face}
float coffinCover(float dd) {
  if (uStyle.x > 0.5) return step(dd, 0.0);
  float w = max(min(fwidth(dd) * 0.75 + 0.0005, 0.05), EDGE * 0.12 * 0.45);
  return 1.0 - smoothstep(-2.0 * w, 0.0, dd);
}
vec4 shape(vec2 uv) {
  float lit = clamp(p_lit, 0.0, 1.0);
  // The lid face and the casket body behind it, offset a sliver down-right for thickness.
  vec2 pf = uv + vec2(0.016, -0.004);
  vec2 pb = uv + vec2(-0.024, 0.016);
  float dF = coffinFace(pf);
  float dB = coffinFace(pb);
  float d = min(dF, dB);
  float soft = smoothstep(0.15, 0.40, EDGE);

  // Front lid shading: light from the upper left.
  float top = smoothstep(-0.86, 0.86, pf.y);
  float sx = (pf.x + 0.09) / 0.22;
  float sheen = exp(-sx * sx) * smoothstep(-0.80, 0.55, pf.y);
  vec3 lid = mix(c0 * 0.42, c0 * 0.78, 0.25 + 0.55 * top);
  lid = mix(lid, c1, 0.14 * top + 0.26 * sheen);

  // Inset rim line and recessed lid panel.
  float rim = stroke(dF + 0.052, 0.015);
  float panel = fillw(dF + 0.100, 0.40) * fillw(dF, 0.5);
  lid = mix(lid, c0 * 0.36, panel * 0.55);
  lid = mix(lid, c1, rim * 0.62);

  // Two straps across the lid with rivets.
  float band1 = fillw(max(abs(pf.y - 0.52) - 0.038, dF + 0.015), 0.20);
  float band2 = fillw(max(abs(pf.y + 0.42) - 0.038, dF + 0.015), 0.20);
  float bands = max(band1, band2);
  float riv = min(
    length(vec2(abs(pf.x) - 0.200, pf.y - 0.52)) - 0.018,
    length(vec2(abs(pf.x) - 0.185, pf.y + 0.42)) - 0.018);
  float rivCov = fillw(riv, 0.09) * fillw(dF, 0.4);
  lid = mix(lid, mix(c1, c0, 0.40), bands * 0.85);
  lid = mix(lid, c1, rivCov * (0.55 + 0.45 * lit));

  // Lozenge medallion at the chest and a slender ridge down the panel.
  vec2 mc = pf - vec2(0.0, 0.30);
  float med = abs(mc.x) * 0.85 + abs(mc.y) - 0.075;
  float medOuter = fillw(med, 0.13);
  float medInner = fillw(med + 0.026, 0.10);
  float spine = fillw(max(abs(pf.x) - 0.011, max(0.20 - pf.y, pf.y + 0.78)), 0.10);
  lid = mix(lid, mix(c1, c0, 0.30), spine * 0.45);
  lid = mix(lid, mix(c0, c1, 0.40), medOuter * 0.90);
  lid = mix(lid, mix(c1, c2, 0.30 + 0.70 * lit), medInner * (0.65 + 0.35 * lit));

  // The body sliver along the right and foot, shaded deep.
  float sideMask = smoothstep(-0.004, 0.004, dF - dB);
  vec3 side = mix(c0, c1, 0.06) * 0.30;
  vec3 col = mix(lid, side, sideMask);

  // The lit wash as a firefly flashes beside it: smooth in soft themes, a clean flat pop in flat ones.
  float flash = mix(smoothstep(0.30, 0.64, lit), lit, soft);
  float wash = clamp(flash * (0.34 + 0.45 * panel + 0.55 * rim + 0.35 * medInner + 0.22 * sheen), 0.0, 0.94);
  col = mix(col, c2, wash);
  col = mix(col, c2, 0.16 * flash * sideMask);
  float bevel = stroke(dF + 0.020, 0.010) * (1.0 - sideMask);
  col = mix(col, c1, bevel * (0.35 + 0.45 * flash));

  float cov = coffinCover(d);
  float haze = soft * (0.10 + 0.90 * flash) * halo(max(d, 0.0), 0.10);
  float a = max(cov, 0.55 * haze);
  return vec4(inked(col, d * 0.5), a);
}`,
});

export const coffinGround = defineShape({
  name: 'coffin-ground',
  about: 'A packed earth patch with a worn path ring where the coffins stand, glowing faintly with the fireflies\' reflected light.',
  params: { lit: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float soft = smoothstep(0.15, 0.40, EDGE);
  float lit = clamp(p_lit, 0.0, 1.0);
  float edge = 0.80 + 0.028 * sin(5.0 * ang + 0.6) + 0.016 * sin(11.0 * ang + 1.3);
  float d = r - edge;

  // Packed earth, dimmer toward the rim.
  vec3 earth = mix(c0 * 0.28, c0 * 0.52, (1.0 - smoothstep(0.10, 0.86, r)));
  // Worn path ring where the coffins stand (radius 0.705 of the patch).
  float path = fillw(abs(r - 0.705) - 0.075, 0.2) * fillw(d + 0.04, 0.4);
  earth = mix(earth, c0 * 0.24, path * 0.70);

  // Firefly light washing over the earth: a soft pool in light themes, a small crisp disc in flat ones.
  float spill = mix(fillw(r - (0.10 + 0.30 * lit), 0.35) * (0.55 + 0.45 * lit), halo(r, 0.88) * (0.30 + 0.70 * lit), soft) * lit;
  vec3 col = mix(earth, c1, 0.34 * spill);
  float hot = mix(fillw(r - 0.10, 0.28), halo(r, 0.62) * 0.9, soft);
  col = mix(col, c2, 0.40 * spill * hot);

  // The path ring catches the flashes.
  float ring = fillw(abs(r - 0.705) - 0.042, 0.14);
  col = mix(col, mix(c1, c0, 0.28), ring * 0.46);
  col = mix(col, c2, 0.58 * ring * (0.16 + 0.84 * mix(smoothstep(0.25, 0.6, lit), lit, soft)));

  float cov = fillw(d, 0.45);
  float a = cov * mix(1.0, 0.74, soft);
  return vec4(inked(col, d * 0.8), a);
}`,
});
