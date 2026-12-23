import { defineShape } from '../core/define.ts';

/**
 * Plump pomegranate fruit with a spiky dry calyx crown that cracks along a hairline seam and hinges wide open,
 * exposing pale cream pith membranes and crowded rows of glossy aril seeds inside.
 * Kept strictly inside [-0.70, +0.70] in UV so soft halos never clip the quad border.
 * c0: ripe pomegranate rind & glossy jewel seeds (primary), c1: shaded rind & dry crown (secondary), c2: pale pith & crack gleam (accent).
 */
export const pomegranateSplitBody = defineShape({
  name: 'pomegranate-split-body',
  about: 'A crowned pomegranate fruit that splits down a hairline crown seam and hinges wide open to reveal its seeds.',
  params: {
    seam: 0.0,
    open: 0.0,
    depth: 0.78,
    crown: 1.0,
    glow: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float dep = clamp(p_depth, 0.35, 1.0);
  float side = (uv.x >= 0.0) ? 1.0 : -1.0;

  // Hinge left & right halves OUTWARD around the fruit base (0, -0.44):
  // rotating sampling coord counter-clockwise (+theta) swings the right half clockwise (outward right)!
  vec2 pivot = vec2(0.0, -0.44);
  float hingeAng = side * op * (0.34 * dep);
  float ch = cos(hingeAng);
  float sh = sin(hingeAng);
  vec2 hp = uv - pivot;
  vec2 q = vec2(hp.x * ch - hp.y * sh, hp.x * sh + hp.y * ch) + pivot;
  // Clean lateral parting gap as the halves swing apart.
  q.x -= side * op * 0.075 * dep;

  // Plump slightly fluted pomegranate globe centered at (0, -0.06) with radius ~0.40.
  vec2 gp = q - vec2(0.0, -0.06);
  float gAng = atan(gp.y, gp.x);
  float flute = 1.0 + 0.025 * cos(gAng * 5.0);
  float dGlobe = length(vec2(gp.x * 0.96, gp.y * 1.05)) - 0.39 * flute;

  // Signature spiky dry calyx crown sitting atop the pomegranate, splitting cleanly into two halves!
  float cH = clamp(0.15 * p_crown, 0.07, 0.22);
  float crownT = clamp((q.y - 0.30) / max(cH, 0.04), 0.0, 1.0);
  float crownHalfW = mix(0.13, 0.21, crownT);
  float toothWave = 0.058 * p_crown * (0.5 + 0.5 * cos(q.x * 36.0));
  float dCrownX = abs(q.x) - crownHalfW;
  float dCrownY = max(0.28 - q.y, q.y - (0.32 + cH + toothWave));
  float dCrown = length(max(vec2(dCrownX, dCrownY), vec2(0.0))) + min(max(dCrownX, dCrownY), 0.0) - 0.015;

  float dFruitHalf = min(dGlobe, dCrown);
  // Clip each hinged half along its inner cut plane (q.x * side >= 0) above the split base.
  float splitBottom = mix(0.28, -0.34, dep);
  float cleftMask = step(splitBottom, q.y);
  float dSplitPlane = -(q.x * side);
  float dHalf = mix(dFruitHalf, max(dFruitHalf, dSplitPlane), smoothstep(0.0, 0.12, op) * cleftMask);

  // Lush V-shaped exposed interior seed chamber nestled flush against the hinged cream pith walls!
  float vFrac = clamp((uv.y - splitBottom) / max(0.36 - splitBottom, 0.1), 0.0, 1.0);
  float cleftHalfW = op * (0.065 + 0.30 * dep * vFrac);
  float chamberTop = 0.34 - 0.24 * abs(uv.x);
  float dChamberX = abs(uv.x) - cleftHalfW;
  float dChamberY = max(splitBottom - uv.y, uv.y - chamberTop);
  float dChamber = length(max(vec2(dChamberX, dChamberY), vec2(0.0))) + min(max(dChamberX, dChamberY), 0.0) - 0.015;
  float inChamber = fillw(dChamber, 0.16) * step(0.05, op);

  // Crowded rows of glossy faceted pomegranate aril seeds packed inside the open chamber.
  vec2 seedGrid = fract(uv * 15.5 + vec2(0.25, 0.15)) - 0.5;
  float seedR = length(seedGrid);
  float seedBody = (1.0 - smoothstep(0.20, 0.45, seedR));
  float seedGlint = (1.0 - smoothstep(0.05, 0.22, length(seedGrid - vec2(-0.10, 0.12))));

  // Pale cream rind pith rim framing the freshly split cut edges of both halves.
  float dPith = abs(q.x * side) - (0.048 + 0.018 * op);
  float pithMask = fillw(max(dPith, dFruitHalf), 0.14) * cleftMask * smoothstep(0.02, 0.18, op);

  // Hairline crown crack racing downward from the dry crown before the halves hinge apart.
  float seamLen = clamp(p_seam, 0.0, 1.0) * (0.44 - splitBottom);
  float jag = 0.016 * sin(uv.y * 40.0 + SEED * 6.2831853);
  float dCrack = max(abs(uv.x - jag) - 0.020, max((0.44 - seamLen) - uv.y, uv.y - 0.48));
  float crackMask = fillw(dCrack, 0.14) * (1.0 - smoothstep(0.08, 0.32, op)) * step(0.02, p_seam);

  // Outer fruit shading: plump ripe rind (c0 -> c1), dry darker calyx crown (c1), bright highlight crescent.
  float shade = smoothstep(-0.32, 0.36, gp.x - gp.y * 0.45);
  float rindSpec = (1.0 - smoothstep(0.04, 0.18, length(gp - vec2(-0.15, 0.12))));
  vec3 outerCol = mix(c0, c1, 0.46 * shade);
  outerCol = mix(outerCol, c1, fillw(dCrown, 0.18) * 0.65);
  outerCol = mix(outerCol, c2, rindSpec * 0.40);
  outerCol = mix(outerCol, c2, max(pithMask * 0.96, crackMask * 0.98));
  outerCol = inked(outerCol, dHalf);

  // Exposed interior seed chamber: creamy pith membrane (c2) cradling glistening ruby seeds (c0 + c2 facets).
  vec3 chamberCol = mix(c2, c0, seedBody * 0.85);
  chamberCol = mix(chamberCol, c2, seedGlint * 0.88);
  chamberCol = mix(chamberCol, c1, (1.0 - seedBody) * 0.28);
  chamberCol = inked(chamberCol, dChamber);

  float aHalf = fillw(dHalf, 0.24);
  float aBody = max(aHalf, inChamber);
  vec3 col = mix(chamberCol, outerCol, clamp(aHalf / max(aBody, 1e-4), 0.0, 1.0));

  float softHalo = EDGE * 0.38 * p_glow * halo(max(min(dHalf, dChamber), 0.0), 0.14);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c0, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Warm slatted wooden market counter surface under the splitting pomegranate where rind chips and seeds settle.
 * c0: wooden plank base (secondary), c1: plank seam lines & border trim (accent), c2: warm sunlit wood grain (primary).
 */
export const woodenMarketCounter = defineShape({
  name: 'wooden-market-counter',
  about: 'A slatted wooden market counter oval catching the fruit shadow and settling rind chips.',
  params: {
    radius: 0.64,
    sheen: 0.4,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dPad = r - p_radius;

  // Horizontal wooden counter plank seams & subtle timber grain.
  float plank = fillw(abs(fract(uv.y * 3.2 + 0.5) - 0.5) - 0.045, 0.16);
  float grain = vnoise(vec2(uv.x * 5.5, uv.y * 18.0) + vec2(SEED * 9.1, PLAY * 4.3));
  float dRim = abs(r - p_radius * 0.86) - 0.048;
  float rimMask = fillw(dRim, 0.16);

  vec3 col = mix(c0, c2, clamp(p_sheen * (0.45 + 0.35 * (1.0 - r / max(p_radius, 0.1))) + (grain - 0.5) * 0.22, 0.0, 0.62));
  col = mix(col, c1, max(rimMask * 0.85, plank * 0.55));
  col = inked(col, dPad);

  float aPad = fillw(dPad, 0.28) * mix(1.0, 0.64, smoothstep(0.15, 0.35, EDGE));
  float aBody = max(aPad, rimMask * 0.85);
  float softHalo = EDGE * 0.32 * halo(max(dPad, 0.0), 0.14);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
