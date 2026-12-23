// Shapes for nature.leaf-cloak-sprouting: stitched draped cloak hem ring and twin-leaf unfurling clover shoot.
import { defineShape } from '../core/define.ts';

/** Perspective-draped cloak hem cloth band with stitched embroidery dashes and a progressive vitality sweep. */
export const cloakHemBand = defineShape({
  name: 'cloak-hem-band',
  about: 'A stitched cloak hem ellipse: c0 verdant vitality sweep, c1 pleated cloth border, c2 running hem stitches.',
  params: { rx: 0.74, ry: 0.44, band: 0.165, stitches: 12, progress: 1, start: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Elliptical signed distance approximation with gentle draped cloth scallop folds
  float ang = atan(uv.y / max(p_ry, 0.1), uv.x / max(p_rx, 0.1));
  float fold = 0.024 * sin(ang * 7.0);
  vec2 e = vec2(uv.x / max(p_rx + fold, 0.1), uv.y / max(p_ry + fold * 0.6, 0.1));
  float elen = length(e);
  float dEll = (elen - 1.0) * min(p_rx, p_ry);

  // Cloth hem border strip hugging just inside the outer edge of the ellipse
  float bandW = max(p_band, 1.9 * PIXEL);
  float dBand = abs(dEll + bandW * 0.42) - bandW * 0.5;

  // Running stitch dashes along the hem seam
  float stitchPhase = 0.5 + 0.5 * cos((ang - p_start) * max(p_stitches, 4.0));
  float stitchLine = 1.0 - smoothstep(0.0, max(bandW * 0.24, 1.2 * PIXEL), abs(dEll + bandW * 0.2));
  float isStitch = stitchLine * smoothstep(0.42, 0.74, stitchPhase);

  // Woven cloth pleats & inner fold depth across the draped hem border
  float pleat = 0.8 + 0.2 * sin(ang * 14.0);
  float innerShade = smoothstep(-bandW * 0.92, -bandW * 0.05, dEll);

  // Progressive verdant growth wave circling counter-clockwise from p_start (overdrive past 1.0 so full ring is seamless)
  float normAng = fract((ang - p_start) / 6.2831853);
  float prog = p_progress * 1.12;
  float awakened = 1.0 - smoothstep(prog - 0.08, prog + 0.02, normAng);
  // Bright leading stitch tip right at the sprouting front
  float frontGlow = exp(-pow(abs((normAng - p_progress) * 14.0), 2.0)) * step(0.02, p_progress) * step(p_progress, 0.98);

  vec3 clothCol = c1 * (pleat * (0.76 + 0.24 * innerShade));
  vec3 awakeCol = mix(clothCol, c0, 0.58 * awakened);
  vec3 col = mix(awakeCol, c2, clamp(isStitch * (0.76 + 0.24 * awakened) + frontGlow * 0.88, 0.0, 1.0));

  float a = max(fillw(dBand, bandW), EDGE * (0.28 + 0.32 * frontGlow) * halo(max(dBand, 0.0), 0.1));
  return vec4(inked(col, dBand * 1.15), a);
}`,
});

/** Single clover shoot poking out of a stitch and unrolling two heart-rounded clover leaves. */
export const cloverShoot = defineShape({
  name: 'clover-shoot',
  about: 'A sprouting clover shoot: c0 twin clover leaves, c1 tender stalk and base bud, c2 leaf midribs and dew rim.',
  params: { unfurl: 1, leafScale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float u = clamp(p_unfurl, 0.0, 1.0);
  // Stalk pokes firmly out of the hem stitch anchor (y = -0.68) up to the leaf fork (y = -0.08)
  float stemGrow = smoothstep(0.0, 0.4, u);
  float stemTop = mix(-0.52, -0.08, stemGrow);
  float stemY = clamp(uv.y, -0.68, stemTop);
  // Slight organic curve along the stalk
  float stemX = 0.04 * sin((stemY + 0.68) * 5.0);
  float stemW = max(0.085, 1.35 * PIXEL);
  float dStem = length(uv - vec2(stemX, stemY)) - stemW;
  // Stitch-base bud anchoring the shoot solidly onto the cloak hem
  float dBase = length(uv - vec2(0.0, -0.62)) - max(0.11, 1.4 * PIXEL);

  // Twin clover leaflets unfurl outward from the fork as u goes 0.18 -> 1.0
  float open = smoothstep(0.18, 1.0, u);
  float leafR = (0.14 + 0.24 * open) * p_leafScale;
  float splay = mix(0.18, 0.78, open);

  // Left and right tilted heart-oval clover leaflets mirrored symmetrically across the stalk top
  vec2 fork = vec2(stemX, stemTop + 0.02);
  vec2 pL = uv - fork;
  float cA = cos(splay);
  float sA = sin(splay);
  vec2 qL = vec2(pL.x * cA - pL.y * sA, pL.x * sA + pL.y * cA);
  vec2 qR = vec2(-pL.x * cA - pL.y * sA, -pL.x * sA + pL.y * cA);

  // Each clover leaflet: lush rounded clover lobe shifted outward along its leaf axis
  vec2 lobeOff = vec2(0.0, leafR * 0.86);
  vec2 kL = (qL - lobeOff) / vec2(leafR * 0.88, leafR * 1.04);
  vec2 kR = (qR - lobeOff) / vec2(leafR * 0.88, leafR * 1.04);
  // Crisp clover tip notch for unmistakable botanical silhouette
  float notchL = exp(-pow(abs(kL.x * 3.0), 2.0)) * smoothstep(0.32, 1.02, kL.y) * 0.18;
  float notchR = exp(-pow(abs(kR.x * 3.0), 2.0)) * smoothstep(0.32, 1.02, kR.y) * 0.18;
  float dLeafL = (length(kL) - 1.0 + notchL) * leafR * 0.88;
  float dLeafR = (length(kR) - 1.0 + notchR) * leafR * 0.88;

  // Fresh central crown bud nestled between the twin clover leaves
  float budR = max(0.085 + 0.065 * open, 1.25 * PIXEL) * p_leafScale;
  float dBud = length(uv - vec2(stemX, stemTop + 0.04)) - budR;

  float dLeaves = min(dLeafL, dLeafR);
  float dStalk = min(dStem, dBase);
  float dAll = min(min(dStalk, dLeaves), dBud);

  // Crisp midrib veins inside each clover leaflet
  float veinL = (1.0 - smoothstep(0.0, max(0.042, 0.95 * PIXEL), abs(qL.x))) * smoothstep(0.02, leafR * 0.24, qL.y) * (1.0 - smoothstep(leafR * 1.15, leafR * 1.6, qL.y));
  float veinR = (1.0 - smoothstep(0.0, max(0.042, 0.95 * PIXEL), abs(qR.x))) * smoothstep(0.02, leafR * 0.24, qR.y) * (1.0 - smoothstep(leafR * 1.15, leafR * 1.6, qR.y));
  float isVein = clamp(max(veinL, veinR), 0.0, 1.0);

  // Colour zones: c1 stalk & stitch knot, c0 twin clover leaves, c2 central bud & luminous veins/rim
  float isLeaf = 1.0 - smoothstep(-0.015, 0.015, dLeaves);
  float isBud = 1.0 - smoothstep(-0.015, 0.015, dBud);
  float leafRim = smoothstep(-leafR * 0.42, -0.01, dLeaves) * isLeaf;

  vec3 leafCol = mix(c0, c2, clamp(isVein * 0.8 + leafRim * 0.28, 0.0, 1.0));
  vec3 col = mix(c1, leafCol, isLeaf);
  col = mix(col, c2, isBud * 0.82);

  float a = max(fill(dAll), EDGE * 0.34 * halo(max(dAll, 0.0), 0.1));
  return vec4(inked(col, dAll * 1.2), a);
}`,
});
