// Custom shapes for tech.smt-reel-tape-peel: an embossed plastic SMT carrier strip with sprocket feed holes and
// recessed component pockets unsealing behind a bright peel seam, plus a turning three-spoke component reel flange.
import { defineShape } from '../core/define.ts';

/**
 * A horizontal embossed SMT carrier strip (`[-0.82, 0.82] x [-0.44, 0.44]`).
 * Draws the plastic carrier body (`c1`), a top track of punched round sprocket feed holes, and a row of square
 * embossed component pockets containing tiny gleaming SMD parts (`c0` body, `c2` metallic caps).
 * As `p_peel` sweeps left-to-right (-1..1), a crisp glowing heat-seal seam travels across the strip and reveals the
 * brightly lit unsealed pockets behind it. Uses `fillw` on small details so neon stays razor-sharp.
 */
export const smtCarrierStrip = defineShape({
  name: 'smt-carrier-strip',
  about: 'An embossed SMT plastic carrier strip with sprocket holes, recessed component pockets and a moving bright peel seam.',
  params: {
    pockets: 6,
    peel: 0,
    scale: 1,
    tug: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = uv / s;

  // Outer plastic carrier strip comfortably inside [-0.82, 0.82] x [-0.50, 0.50]
  vec2 stripHalf = vec2(0.80, 0.46);
  vec2 b = abs(q) - (stripHalf - vec2(0.05));
  float dStrip = (length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.05) * s;

  // Row of round sprocket feed holes along the upper margin (y = +0.27)
  float count = max(p_pockets, 3.0);
  float span = 1.44;
  float pitch = span / count;
  float holeCell = floor((q.x + 0.72) / pitch);
  float cellX = -0.72 + (clamp(holeCell, 0.0, count - 1.0) + 0.5) * pitch;
  float holeR = min(0.078, pitch * 0.27);
  float dHole = (length(q - vec2(cellX, 0.27)) - holeR) * s;

  // Square embossed component pockets along the lower track (y = -0.10)
  float pockHalfX = min(0.125, pitch * 0.38);
  float pockHalfY = 0.20;
  vec2 pp = abs(q - vec2(cellX, -0.10)) - vec2(pockHalfX - 0.015, pockHalfY - 0.015);
  float dPocket = (length(max(pp, vec2(0.0))) + min(max(pp.x, pp.y), 0.0) - 0.015) * s;

  // Miniature SMD chip seated inside each pocket (body + bright end caps)
  float chipHalfX = pockHalfX * 0.65;
  float chipHalfY = pockHalfY * 0.58;
  vec2 cp = abs(q - vec2(cellX, -0.10)) - vec2(chipHalfX, chipHalfY);
  float dChip = (length(max(cp, vec2(0.0))) + min(max(cp.x, cp.y), 0.0)) * s;
  float capMask = smoothstep(chipHalfX * 0.45, chipHalfX * 0.72, abs(q.x - cellX));

  // Peel seam advancing from left (-0.82) to right (+0.82)
  float peelX = p_peel * 0.82;
  // 1 behind the peel (exposed/unsealed!), 0 ahead (still covered under film)
  float unsealed = smoothstep(peelX + 0.07, peelX - 0.05, q.x);
  // Crisp bright zip-seam flash across the tape right at peelX
  float seamLine = exp(-pow(abs((q.x - peelX) / (0.045 + 0.03 * p_tug)), 2.0)) * step(-0.78, peelX) * step(peelX, 0.80);
  // Thin glowing unsealed heat-seal rail along the bottom edge behind peelX
  float railEdge = exp(-pow(abs((q.y + 0.31) / 0.04), 2.0)) * unsealed;

  // Punch sprocket holes cleanly through the plastic strip
  float dBody = max(dStrip, -dHole);

  float vis = step(0.08, p_scale);
  float cBody = fill(dBody) * vis;
  float cPocket = fillw(dPocket, max(pockHalfX * 2.2 * s, 0.07)) * vis;
  float cChip = fillw(dChip, max(chipHalfX * 2.2 * s, 0.06)) * vis;

  float bloom = (1.0 - flatMode) * EDGE * (0.34 + 0.35 * seamLine + 0.22 * unsealed) * vis
    * halo(max(dStrip, 0.0), 0.09)
    * (1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y))));

  float cover = max(cBody, bloom);

  // Carrier plastic (c1) with subtle lighter film haze ahead of peel; exposed chips shine bright (c0 + c2 caps)
  vec3 plasticCol = mix(c1, mix(c1, c2, 0.25), (1.0 - unsealed) * 0.5);
  plasticCol = mix(plasticCol, c2, clamp(railEdge * 0.75 + seamLine * 0.92, 0.0, 1.0));

  vec3 pocketWell = mix(c1, c0, 0.22 + 0.25 * unsealed);
  vec3 chipBody = mix(mix(c0, c1, 0.4), c0, 0.35 + 0.65 * unsealed);
  vec3 chipCap = mix(c0, c2, 0.55 + 0.45 * unsealed);
  vec3 chipCol = mix(chipBody, chipCap, capMask);
  chipCol = mix(chipCol, c2, clamp(seamLine * 0.85, 0.0, 1.0));

  vec3 inkedStrip = inked(plasticCol, dBody * 1.15);
  vec3 inkedPocket = inked(pocketWell, dPocket * max(1.0, 0.09 / max(pockHalfX * s, 0.02)));
  vec3 inkedChip = inked(chipCol, dChip * max(1.0, 0.09 / max(chipHalfX * s, 0.02)));

  vec3 rgb = mix(inkedStrip, inkedPocket, clamp(cPocket * 0.85, 0.0, 1.0));
  rgb = mix(rgb, inkedChip, clamp(cChip, 0.0, 1.0));
  rgb = mix(mix(c0, c2, 0.5), rgb, clamp(cBody / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});

/**
 * A rotating three-spoke SMT component reel flange seated at the feed end of the carrier strip.
 * Draws an outer flange rim (`c0`), spoked reel disc (`c1`), and luminous arbor hub + rim accents (`c2`).
 */
export const smtReelHub = defineShape({
  name: 'smt-reel-hub',
  about: 'A rotating three-spoke SMT component reel flange with an arbor hole and bright rim sheen.',
  params: {
    spin: 0,
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float s = max(p_scale, 0.001);
  vec2 q = rot2(p_spin) * (uv / s);
  float r = length(q);

  // Outer flange disc (radius 0.72, comfortable margin inside quad [-1, 1]) and central arbor hole (0.19)
  float outerR = 0.72;
  float arborR = 0.19;
  float dDisc = max(r - outerR, arborR - r) * s;

  // Three radial fan cutouts between r = 0.30 and r = 0.58
  float ang = atan(q.y, q.x);
  float sector = 2.0943951; // TAU / 3
  float relAng = abs(mod(ang + sector * 0.5, sector) - sector * 0.5);
  float cutAng = relAng - 0.54;
  float dCut = max(max(0.31 - r, r - 0.58), cutAng * max(r, 0.25)) * s;

  float dReel = max(dDisc, -dCut);
  float dRimBand = (abs(r - (outerR - 0.06)) - 0.065) * s;
  float dHubRing = (abs(r - (arborR + 0.055)) - 0.055) * s;

  float vis = step(0.08, p_scale);
  float solid = fill(dReel) * vis;
  float cRim = fillw(dRimBand, 0.12 * s) * vis;
  float cHub = fillw(dHubRing, 0.11 * s) * vis;

  float bloom = (1.0 - flatMode) * EDGE * 0.38 * vis
    * halo(max(dReel, 0.0), 0.09)
    * (1.0 - smoothstep(0.80, 0.96, r * s));

  float cover = max(solid, bloom);

  vec3 col = mix(c1, c0, clamp(cRim, 0.0, 1.0));
  col = mix(col, c2, clamp(cHub, 0.0, 1.0));
  vec3 inkedReel = inked(col, dReel * 1.15);
  vec3 rgb = mix(c0, inkedReel, clamp(solid / max(cover, 1e-4), 0.0, 1.0));

  return vec4(rgb, clamp(cover, 0.0, 1.0));
}`,
});
