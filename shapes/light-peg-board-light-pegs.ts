// Shapes for light.peg-board-light-pegs: a dark perforated pegboard grid of pinholes and a translucent domed
// light peg pressing down into the center socket with a bright seat flash and steady backlit glow.
//
// Written in clean WGSL-portable GLSL ES 3.00.
import { defineShape } from '../core/define.ts';

const PEG_HELPERS_GLSL = `
float sdRoundBox2(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}`;

/**
 * Rounded dark perforated pegboard tile with an odd-sized grid of circular pinholes
 * catching radial spill light from the central seated peg.
 * c0: matte pegboard plate body (secondary), c1: warm backlit spill light & lit center socket (primary), c2: illuminated pinhole rim rings & board frame bevel (accent).
 */
export const pegBoardGrid = defineShape({
  name: 'peg-board-grid',
  about:
    'Perforated c0 pegboard tile with a grid of pinholes whose c2 rims brighten under a radial c1 spill halo when the center peg seats.',
  params: {
    /** Half-size of the pegboard square in uv units. */
    halfSize: 0.74,
    /** Number of pinholes across each row (rounded to odd 3, 5, or 7 so a hole always sits at center). */
    grid: 5,
    /** Strength of the warm light spill radiating from the seated center hole, 0..2. */
    spill: 1,
    /** Radial spread multiplier of the spill halo across neighbouring holes, 0.35..1.85. */
    spread: 1,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `${PEG_HELPERS_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float hs = max(p_halfSize, 0.12);
  float dBoard = sdRoundBox2(uv, vec2(0.0), vec2(hs), hs * 0.14);
  float boardA = fillw(dBoard, 0.22) * (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));

  // Snap grid count to odd integer (3, 5, 7) so a pinhole always sits cleanly at (0, 0).
  float rawN = clamp(floor(p_grid + 0.5), 3.0, 7.0);
  float n = floor(rawN * 0.5) * 2.0 + 1.0;

  // Map inside padded board interior (-0.82..+0.82 of hs) into n x n pinhole cells.
  vec2 inner = uv / (hs * 0.84);
  float inGrid = step(max(abs(inner.x), abs(inner.y)), 1.0);
  vec2 cellUv = (inner * 0.5 + 0.5) * n;
  vec2 cellPos = fract(cellUv) - 0.5;
  float holeR = 0.23;
  float dHole = length(cellPos) - holeR;
  float holeA = fillw(dHole, 0.25) * inGrid;
  float holeRimA = fillw(abs(dHole) - 0.065, 0.22) * inGrid;

  // Distance from the center pinhole for the warm backlit seat spill halo.
  float rCenter = length(uv) / hs;
  float spillStr = clamp(p_spill, 0.0, 2.2);
  float spread = clamp(p_spread, 0.3, 2.0);
  float spillSoft = exp(-rCenter * rCenter / max(0.24 * spread * spread, 0.03));
  float spillFlat = smoothstep(0.62 * spread, 0.52 * spread, rCenter) * 0.55
    + smoothstep(0.32 * spread, 0.24 * spread, rCenter) * 0.45;
  float spillAmt = clamp(mix(spillSoft, spillFlat, S) * spillStr * 0.72, 0.0, 0.92);

  // Board outer bezel trim in c2 (accent), kept at least 1.15 art pixels wide so pixel themes draw all 4 edges evenly.
  float bezW = max(0.036, 1.15 * PIXEL * S);
  float dBezel = abs(dBoard + bezW * 1.1) - bezW;
  float bezelA = fillw(dBezel, 0.18);

  // Subtle target glow ring right on the central pinhole so the eye locks onto where the peg is pressing in.
  float dCenterHole = length(uv) - (hs * 0.84 * 0.24 / n);
  float targetRingA = fillw(abs(dCenterHole) - max(0.018, 0.85 * PIXEL * S), 0.18);

  // Color composition:
  // - Board body: deep matte c0 (secondary) warming under the seated peg's c1 (primary) spill
  // - Board bezel & lit pinhole rim collars: crisp c2 (accent)
  // - Dark pinholes: deep c0 * 0.2 shadow wells, glowing softly in c1/c2 near the seated peg
  vec3 col = mix(c0 * 0.46, c0 * 0.72, (1.0 - smoothstep(0.15, 1.0, rCenter)));
  col = mix(col, c1, spillAmt * 0.65);
  if (bezelA > 0.35) {
    col = mix(c0, c2, 0.84);
  }
  if (holeRimA > 0.35) {
    col = mix(col, c2, clamp(0.48 + 0.46 * spillAmt, 0.38, 0.94));
  }
  if (holeA > 0.45) {
    vec3 holeDark = c0 * 0.18;
    vec3 holeLit = mix(c1, c2, 0.38);
    col = mix(holeDark, holeLit, clamp(spillAmt * 0.75, 0.0, 0.86));
  }
  if (targetRingA > 0.35) {
    col = mix(col, mix(c1, c2, 0.5), 0.55);
  }

  // Soft outer board spill halo on glowing themes only, safely guarded from quad border.
  float edgeGuard = (1.0 - smoothstep(0.85, 0.97, max(abs(uv.x), abs(uv.y))));
  float outerHalo = (1.0 - S) * EDGE * 0.26 * spillStr * halo(max(dBoard, 0.0), 0.10) * edgeGuard;
  float a = max(boardA, outerHalo);

  return vec4(inked(col, dBoard), clamp(a, 0.0, 1.0));
}`,
});

/**
 * Translucent domed light peg with a cylindrical collar, glossy lens dome, curved highlight,
 * and brilliant seat flash that settles into a steady warm glow.
 * c0: glowing translucent peg dome (primary), c1: brilliant seat flash & lens specular (core), c2: collar rim & refraction bevel (accent).
 */
export const domedLightPeg = defineShape({
  name: 'domed-light-peg',
  about:
    'Translucent domed light peg: c0 glowing plastic lens, c2 collar rim bevel, c1 seat flash bloom and curved specular highlight.',
  params: {
    /** Peg dome radius in quad half-size units. */
    radius: 0.48,
    /** Seat flash spike 0..1 (1 at the moment the peg clicks home, sinking to 0 as steady glow takes over). */
    flash: 0.6,
    /** Steady internal glow level 0..1. */
    glow: 0.85,
    /** Seat progress 0..1 (0 raised showing peg stem below dome, 1 fully seated flush in socket). */
    seated: 0.5,
    /** 1 for flat/solid themes; 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `${PEG_HELPERS_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.08);
  float seated = clamp(p_seated, 0.0, 1.0);
  float fl = clamp(p_flash, 0.0, 1.4);
  float gl = clamp(p_glow, 0.15, 1.4);

  // Peg cylindrical shaft visible beneath the dome while raised, retracting cleanly into the pinhole as seated -> 1!
  float stemLen = R * 0.72 * (1.0 - seated);
  float dStem = sdRoundBox2(uv, vec2(0.0, -R * 0.35 - stemLen * 0.5), vec2(R * 0.42, max(0.01, stemLen * 0.5 + R * 0.2)), R * 0.14);
  float stemA = fillw(dStem, 0.18) * step(0.04, 1.0 - seated);

  // Peg outer flanged collar ring + glossy rounded dome cap.
  float dCollar = length(uv - vec2(0.0, -R * 0.06)) - R * 1.02;
  float dDome = length(uv) - R * 0.88;
  float collarA = fillw(dCollar, 0.18);
  float domeA = fillw(dDome, 0.18);

  // Spherical dome shading & curved glossy specular highlight at upper-left.
  vec2 s = uv / max(R * 0.88, 0.05);
  float r2 = min(dot(s, s), 1.0);
  float z = sqrt(max(1.0 - r2, 0.0));
  float domeRim = 1.0 - z;

  vec2 hUv = rot2(0.65) * (s - vec2(-0.32, 0.34));
  float dSpec = (length(hUv / vec2(0.28, 0.13)) - 1.0) * 0.12;
  float specA = fillw(dSpec, 0.25);

  // 4-point internal lens star glint pulsing brightly at the exact moment of seating!
  vec2 auv = abs(uv) / max(R, 0.05);
  float starCross = max(
    exp(-auv.y * 12.0) * exp(-auv.x * 2.4),
    exp(-auv.x * 12.0) * exp(-auv.y * 2.4)
  ) * clamp(fl, 0.0, 1.2);

  // Color composition:
  // - Stem & outer flanged collar: vibrant c2 (accent) rim bevel
  // - Domed body: translucent c0 (primary) glowing warmly from the core (z) toward c2 at the outer flange
  // - Curved specular highlight + seat-flash bloom: luminous c1 (core)
  vec3 domeCol = mix(c0, c2, smoothstep(0.55, 0.98, domeRim) * 0.65);
  domeCol = mix(domeCol, c1, clamp(z * z * (0.28 * gl + 0.62 * fl) + starCross * 0.85, 0.0, 0.96));
  if (specA > 0.35) {
    domeCol = mix(domeCol, c1, 0.9);
  }

  vec3 collarCol = mix(c2 * 0.72, c2, 0.4 + 0.6 * smoothstep(-R, R, uv.y));
  vec3 stemCol = mix(c0 * 0.62, c2, 0.45);

  vec3 col = stemCol;
  if (collarA > 0.35) {
    col = collarCol;
  }
  if (domeA > 0.35) {
    col = domeCol;
  }

  float dMain = min(dCollar, stemA > 0.35 ? dStem : dCollar);
  float edgeGuard = (1.0 - smoothstep(0.82, 0.97, length(uv)));
  // Brilliant soft seat-flash bloom expanding around the dome on glowing themes, settling to a steady soft halo!
  float haloR = 0.18 + 0.22 * clamp(fl, 0.0, 1.2);
  float glowA = (1.0 - S) * EDGE * clamp(0.38 * gl + 0.58 * fl, 0.0, 1.0) * halo(max(dDome, 0.0), haloR) * edgeGuard;
  float solidA = max(max(domeA, collarA), stemA);
  float a = max(solidA * (1.0 - smoothstep(0.9, 0.99, length(uv))), glowA);

  float inkD = dMain * 1.15;
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});
