// Custom shapes for summon.basilisk-gaze-stone-creep:
// 1. basiliskEye: a narrow reptilian almond eye with a vertical slit pupil that narrows as the gaze fires.
// 2. stoneCrust: a creeping polygonal flagstone crust revealed behind the sweeping gaze beam
//    and eroded cleanly plate-by-plate at the end (zero see-through ghosting in flat/pixel themes).
import { defineShape } from '../core/define.ts';

/**
 * Narrow reptilian eye with a vertical slit pupil and horizontal gaze glint.
 * c0 = iris body (primary), c1 = hot inner rim and glint (core), c2 = outer iris ring & crest (accent).
 */
export const basiliskEye = defineShape({
  name: 'basilisk-eye',
  about: 'A narrow reptilian almond eye with a vertical slit pupil that narrows and flares as a gaze fires.',
  params: {
    /** How wide the eyelids are open, 0 (shut) to 1 (full glare). */
    open: 1,
    /** Half-width of the vertical slit pupil in uv units. */
    slit: 0.14,
    /** Horizontal piercing glare spike strength, 0..1. */
    flare: 0.85,
  },
  thin: '',
  glsl: `float sdAlmond(vec2 p, float w, float h) {
  p = abs(p);
  float hSafe = max(h, 0.015);
  float R = (w * w + hSafe * hSafe) / (2.0 * hSafe);
  float b = R - hSafe;
  if (p.x * b > w * (p.y + b)) {
    return length(p - vec2(w, 0.0));
  }
  return length(p - vec2(0.0, -b)) - R;
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.03) {
    return vec4(c0, 0.0);
  }
  float w = 0.66;
  float h = clamp(p_open, 0.03, 1.0) * 0.43;
  float dEye = sdAlmond(uv, w, h);

  // Subtle radial iris texture
  float ang = atan(uv.y, uv.x);
  float rad = length(uv * vec2(1.25, 1.65));
  float grain = vnoise(vec2(ang * 4.0 + fract(SEED * 9.1) * 6.0, rad * 4.2));

  // Bold vertical reptilian slit pupil, sized to stay crisp even in pixel themes
  float slitH = h * 0.88;
  float slitW = max(clamp(p_slit, 0.05, 0.28) * 0.82 * clamp(p_open, 0.3, 1.0), PIXEL * 0.9);
  float dSlit = sdAlmond(vec2(uv.y, uv.x), slitH, slitW);

  // Iris colouring: c0 core iris, c2 outer ring and flecks, c1 bright hot rim hugging the slit
  float irisGrad = smoothstep(0.18, 0.72, rad);
  vec3 irisCol = mix(c0, c2, clamp(irisGrad * 0.7 + grain * 0.22, 0.0, 1.0));
  float slitRim = stroke(dSlit, max(0.055, PIXEL * 1.5));
  irisCol = mix(irisCol, c1, clamp(slitRim * 0.92, 0.0, 1.0));

  // Darkened vertical slit pupil derived from c0 (so recolours govern it)
  float inSlit = fillw(dSlit, 0.22);
  vec3 eyeCol = mix(irisCol, c0 * 0.1, inSlit);

  // Outer soft gaze halo and horizontal piercing lance flare, cleanly contained inside the quad
  float eyeFill = fill(dEye);
  float quadMask = (1.0 - smoothstep(0.72, 0.96, max(abs(uv.x), abs(uv.y))));
  float haloA = EDGE * 0.58 * halo(max(dEye, 0.0), 0.18) * quadMask;
  float lance = exp(-abs(uv.y) * (10.5 / max(p_open, 0.25))) * exp(-abs(uv.x) * 2.6) * p_flare * quadMask;
  float flareA = EDGE * 0.78 * lance;

  float a = clamp(max(eyeFill, max(haloA, flareA)), 0.0, 1.0);
  vec3 outerCol = mix(c0, c1, clamp(lance * 1.15, 0.0, 1.0));
  vec3 col = mix(outerCol, inked(eyeCol, dEye), eyeFill);
  return vec4(col, a);
}`,
});

/**
 * Creeping polygonal flagstone & mineral crust left across the courtyard behind the sweeping gaze beam.
 * Uses a 7-cell staggered hex Voronoi lattice (no loops > 7) for interlocked cracked stone plates that creep
 * outward with jagged stone-tile boundaries and split/erode plate-by-plate at the end (no flat-theme ghosting).
 * c0 = matte stone slab (secondary), c1 = mineral fracture veins & crystal seams (accent),
 * c2 = fresh beam-touched calcifying edge (primary).
 */
export const stoneCrust = defineShape({
  name: 'stone-crust',
  about: 'A creeping cracked flagstone crust revealed behind a sweeping gaze and eroded cleanly plate by plate.',
  params: {
    /** World x of the quad centre relative to the basilisk origin. */
    cx: 1.8,
    /** Quad half-width in world units. */
    hw: 1.8,
    /** Quad half-height in world units. */
    hh: 2.5,
    /** Inner radius where the crust begins, in world units. */
    rIn: 0.65,
    /** Outer radius of the crust sector, in world units. */
    rOut: 3.2,
    /** Half of the total sweep angle, in radians. */
    halfSweep: 0.825,
    /** Sweep progress 0..1 (angular sweep when radial=0, outward bloom when radial=1). */
    swept: 1,
    /** Plate-by-plate erosion progress 0..1 at the end of the effect; 0 = intact, 1 = gone. */
    dissolve: 0,
    /** Crust thickness & coverage, 0.35..1.6. */
    density: 1,
    /** Brightness of the fresh leading calcifying edge, 0..1. */
    rimGlow: 0.9,
    /** 0 = angular sweep behind beam; 1 = calm radial bloom for reduced motion. */
    radial: 0,
  },
  thin: '',
  glsl: `vec3 hexVoronoi(vec2 p) {
  float hy = 0.8660254;
  float ry = floor(p.y / hy + 0.5);
  float sx0 = mod(abs(ry), 2.0) * 0.5;
  float rx = floor(p.x - sx0 + 0.5);
  float dir = sx0 > 0.25 ? 1.0 : -1.0;

  float d1 = 10.0;
  float d2 = 10.0;
  float bestId = 0.0;

  for (int i = 0; i < 7; i++) {
    float ox = 0.0;
    float oy = 0.0;
    if (i == 1) { ox = -1.0; oy = 0.0; }
    else if (i == 2) { ox = 1.0; oy = 0.0; }
    else if (i == 3) { ox = 0.0; oy = -1.0; }
    else if (i == 4) { ox = dir; oy = -1.0; }
    else if (i == 5) { ox = 0.0; oy = 1.0; }
    else if (i == 6) { ox = dir; oy = 1.0; }

    float cy = ry + oy;
    float cxCell = rx + ox;
    float rowShift = mod(abs(cy), 2.0) * 0.5;
    vec2 cellKey = vec2(mod(cxCell + 40.0, 64.0), mod(cy + 40.0, 64.0));
    float h1 = hash21(cellKey);
    float h2 = hash21(cellKey + vec2(17.3, 31.7));
    vec2 center = vec2(cxCell + rowShift, cy * hy) + (vec2(h1, h2) - 0.5) * 0.54;
    float dist = length(p - center);
    if (dist < d1) {
      d2 = d1;
      d1 = dist;
      bestId = h1;
    } else if (dist < d2) {
      d2 = dist;
    }
  }
  return vec3(d1, d2 - d1, bestId);
}

vec4 shape(vec2 uv) {
  if (p_swept <= 0.005 || p_dissolve >= 0.95) {
    return vec4(c0, 0.0);
  }
  vec2 w = vec2(p_cx + uv.x * p_hw, uv.y * p_hh);
  float r = length(w);
  float ang = atan(w.y, max(w.x, 0.001));

  // Per-play offset kept small for precision
  vec2 seedOff = vec2(fract(SEED * 7.31) * 7.0, fract(SEED * 13.73) * 7.0);
  vec2 pCell = rot2(0.28) * (w * 1.48) + seedOff;
  vec3 cell = hexVoronoi(pCell);
  float crackDist = cell.y;
  float plateId = cell.z;

  // Fine chalky surface grain
  float grain = vnoise(w * 3.8 + seedOff * 1.7);
  float macro = fbm(w * 1.15 + seedOff);

  // Polygonal stone plate perimeter: jagged along tile identities so the crust reads as creeping stone plates
  float dens = clamp(p_density, 0.35, 1.6);
  float plateJag = (plateId - 0.5) * 0.44 + (macro - 0.5) * 0.34;
  float rTarget = mix(p_rOut * (0.9 + 0.06 * dens), p_rIn + (p_rOut - p_rIn) * clamp(p_swept, 0.0, 1.0), p_radial);
  float dOuter = r - (rTarget + plateJag);
  float dInner = (p_rIn + plateJag * 0.42) - r;
  float dStart = (ang - p_halfSweep) * r + plateJag * 0.38;

  // Leading beam front (sweeps from +halfSweep to -halfSweep; stays at -halfSweep in radial mode)
  float angFront = mix(p_halfSweep - clamp(p_swept, 0.0, 1.0) * (2.0 * p_halfSweep), -p_halfSweep, p_radial);
  float dFront = (angFront - ang) * r + plateJag * 0.4;
  float dSector = max(max(dOuter, dInner), max(dStart, dFront));

  // Solid interlocked flagstones while intact; plates split and erode cleanly during dissolve
  float tileOrder = plateId * 0.56 + macro * 0.44;
  float keepBias = (0.35 - 0.21 * dens) + p_dissolve * 1.06;
  float dTile = (keepBias - tileOrder) * 1.18;
  float crackOpen = smoothstep(0.02, 0.22, p_dissolve);
  float dCrackCut = mix(-1.0, (0.04 + p_dissolve * 0.3) - crackDist, crackOpen);
  float dWorld = max(max(dSector, dTile), dCrackCut * 0.65);

  float unitScale = max(min(p_hw, p_hh), 0.28);
  float d = dWorld / unitScale;

  // Crisp mineral fracture veins glowing in c1 (accent) between interlocked flagstones
  float veinW = 0.095 + 0.025 * (1.0 - clamp(EDGE, 0.0, 1.0));
  float vein = 1.0 - smoothstep(0.012, veinW, crackDist);

  // Matte chalky stone slabs (c0 = secondary) with per-plate tone variation + mineral fracture veins (c1 = accent)
  vec3 slab = c0 * (0.76 + 0.3 * plateId + 0.16 * grain);
  vec3 col = mix(slab, c1, clamp(vein * 0.94, 0.0, 1.0));

  // Luminous calcifying front hugging the passing beam and outer creeping border (c2 = primary)
  float nearFront = exp(-max(0.0, -dFront) * 3.4) * p_rimGlow * (1.0 - p_radial);
  float nearOuter = smoothstep(-0.34, 0.02, dOuter) * (0.55 + 0.35 * p_radial);
  float rimMix = clamp(max(nearFront, nearOuter), 0.0, 1.0);
  col = mix(col, c2, rimMix * 0.88);

  float bodyA = fill(d);
  float glowA = EDGE * 0.32 * p_rimGlow * halo(max(d, 0.0), 0.055);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0);

  // Crisp graphic outline around stone plates in toon mode without swallowing small tiles
  float inkD = d * 1.25;
  vec3 finalCol = mix(c2, inked(col, inkD), bodyA);
  return vec4(finalCol, a);
}`,
});
