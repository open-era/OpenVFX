// Whole-screen shapes for screen.negative-inversion-flip (fx.post):
// 1) leafShutterBlades: overlapping mechanical camera aperture blades snapping shut and open.
// 2) negativePlate: stylised film-negative tonal wash with diagonal darkroom sheen and silver grain.
// 3) negativeFilmGate: 35mm darkroom sprocket borders, viewfinder corner brackets and focus reticle.
// 4) negativeEdgeRim: crisp bright white/core photographic rim lingering around the screen edges on restore.
import { defineShape } from '../core/define.ts';

/**
 * Overlapping mechanical camera leaf-shutter blades that snap inward from the corners and reopen.
 * open = 1: blades retracted past screen corners; open = 0: blades closed tightly at centre.
 * c0: shutter blade metal body (secondary), c1: illuminated blade bevel edge (primary), c2: razor seam glint (core).
 */
export const leafShutterBlades = defineShape({
  name: 'screen-leaf-shutter-blades',
  about:
    'Overlapping polygonal camera leaf-shutter blades snapping closed to the centre and back open, with crisp tangential blade seams.',
  params: {
    /** Aperture opening: 1 fully open (clear), 0 snapped shut. */
    open: 1,
    /** Number of overlapping shutter blades (4..9). */
    blades: 6,
    /** Art pixel size from theme (0 smooth, >0 pixel-snapped). */
    px: 0,
    /** Blade twist rotation as the iris closes. */
    twist: 0.45,
    /** Scale reference units for rim thickness. */
    units: 4,
    /** 1 when recoloured by the game (uses c0 outright), 0 in default theme (dark anodized camera metal). */
    whole: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_open >= 0.996) return vec4(0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
  float n = clamp(floor(p_blades + 0.5), 4.0, 9.0);
  float seg = 6.2831853 / n;

  // Blades twist smoothly as they snap shut like a mechanical camera diaphragm.
  float rotA = (1.0 - p_open) * p_twist + PLAY * 0.5;
  vec2 p = rot2(-rotA) * q;

  float ang = atan(p.y, p.x);
  float k = floor(ang / seg + 0.5);
  float sectorA = k * seg;
  // core/glsl.ts rot2(a) rotates clockwise by a, so rot2(sectorA) aligns sector k onto +x.
  vec2 lp = rot2(sectorA) * p;
  float holeR = p_open * reach * 0.95;

  // Signed distance into the closed blade area (negative inside blade metal, positive inside open aperture).
  float dBlade = holeR - lp.x;
  float hard = step(0.5, p_px);
  float cover = mix(fillw(dBlade, 0.16), step(dBlade, 0.0), hard);
  if (p_open <= 0.002) cover = 1.0;

  // Exact unbroken tangential overlapping seam line extending from each aperture corner outward.
  float halfEdge = holeR * tan(seg * 0.5);
  vec2 cornerPt = vec2(holeR, halfEdge);
  float seamAng = seg * 0.72;
  vec2 seamDir = vec2(cos(seamAng), sin(seamAng));
  vec2 seamN = vec2(-seamDir.y, seamDir.x);
  vec2 rel = lp - cornerPt;
  float seamProj = dot(rel, seamDir);
  float seamDist = abs(dot(rel, seamN));
  float uScale = UNIT > 0.0 ? clamp(UNIT * p_units, 0.65, 2.0) : 1.0;
  float seamW = 0.016 * uScale;
  float seamMask = mix(stroke(seamDist, seamW), step(seamDist, seamW), hard) * step(-0.02, seamProj) * step(dBlade, 0.01);

  // Crisp metallic bevel lip along the inner polygonal opening.
  float lipW = 0.032 * uScale;
  float lip = mix(stroke(dBlade, lipW), step(abs(dBlade), lipW), hard) * step(0.004, p_open);

  // Subtle metallic leaf step shading so adjacent overlapping blades clearly separate.
  // Unrecoloured: dark anodized camera gunmetal tinted subtly by c0 (avoids saturated red screen fill in flat themes).
  float bladeStep = 0.78 + 0.22 * fract(k * 0.61803 + 0.15);
  float radialGrad = clamp(0.8 + 0.25 * (lp.x - holeR), 0.75, 1.1);
  vec3 leafBase = p_whole > 0.5 ? c0 : mix(INK, c0, 0.24);
  vec3 metal = leafBase * bladeStep * radialGrad;
  vec3 col = mix(metal, c1, clamp(lip * 0.9 + seamMask * 0.55, 0.0, 1.0));
  col = mix(col, c2, clamp(lip * 0.48 + seamMask * 0.58, 0.0, 0.88));

  return vec4(col, cover);
}`,
});

/**
 * Whole-screen stylised photographic colour-negative plate: clean inverted tonal wash with
 * optical darkroom corner mask, subtle diagonal halide sheen, micro film-gate grain and fine emulsion scratches.
 * c0: inverted negative exposure field (primary), c1: deep corner film-mask tone (secondary), c2: solarised exposure sheen (accent).
 */
export const negativePlate = defineShape({
  name: 'screen-negative-plate',
  about:
    'A whole-screen photographic negative plate with darkroom corner mask, diagonal solarised exposure sheen and fine silver-halide grain.',
  params: {
    /** Emulsion grain and solarised exposure sheen strength, 0.1..1. */
    grain: 0.55,
    /** Art pixel size from theme (0 smooth, >0 pixel-snapped). */
    px: 0,
    /** Darkroom corner vignette depth, 0..1. */
    vignette: 0.78,
    /** 1 when recoloured by the game, 0 in default theme (deep darkroom corner mask). */
    whole: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.35, EDGE));

  // Photographic negative tonal field: crisp inverted window deepening smoothly toward the darkroom mask at borders.
  vec2 boxUv = abs(uv);
  float frameDist = max(boxUv.x, boxUv.y) * 0.82 + len * 0.22;
  float cornerMask = mix(smoothstep(0.32, 1.48, len), step(0.86, frameDist), cel);
  vec3 cornerCol = p_whole > 0.5 ? c1 : mix(INK, c1, 0.32);
  vec3 base = mix(c0, cornerCol, clamp(cornerMask * p_vignette, 0.0, 0.9));

  // Diagonal darkroom light-reversal sheen sweeping cleanly across the negative exposure.
  float diag = q.x * 0.62 + q.y * 0.78 + (PLAY - 0.5) * 0.55;
  float sheenBand = exp(-diag * diag * 4.5);
  float subBand = exp(-pow(abs(diag + 0.58), 2.0) * 14.0) * 0.55;
  float solarised = mix(sheenBand + subBand, step(0.45, sheenBand + subBand) * 0.62, cel);
  vec3 col = mix(base, c2, clamp(solarised * (0.28 + 0.42 * p_grain), 0.0, 0.68));

  // Subtle vertical darkroom film scratch lines & crisp silver-halide emulsion grain.
  float grainCell = p_px > 0.5 ? 24.0 : 60.0;
  vec2 gUv = floor((uv + 1.0) * grainCell) + floor(fract(T * 12.0 + PLAY) * 17.0);
  float g = hash21(mod(gUv, 127.0)) - 0.5;

  float scratchX = floor((uv.x + 1.0) * 42.0 + PLAY * 13.0);
  float scratchHit = step(0.955, hash21(vec2(scratchX, floor(T * 10.0) + 3.0)));
  float scratchMask = scratchHit * p_grain * 0.22;

  col = mix(col, c2, scratchMask);
  col = clamp(col + g * p_grain * 0.16, 0.0, 1.0);

  // Translucent center keeps the underlying game picture visible through the negative inversion, deepening at edges.
  float alpha = mix(0.54 + 0.32 * cornerMask, 0.68 + 0.22 * cornerMask, cel);
  return vec4(col, alpha);
}`,
});

/**
 * 35mm darkroom film-strip registration rails, punched sprocket holes, corner viewfinder brackets and focus reticle.
 * c0: illuminated sprocket rims & viewfinder brackets (accent), c1: film rail band (secondary), c2: crisp focus reticle (core).
 */
export const negativeFilmGate = defineShape({
  name: 'screen-negative-film-gate',
  about:
    '35mm film-strip sprocket rails along the screen edges with punched sprocket holes, viewfinder crop corners and a focus reticle.',
  params: {
    /** Width/weight multiplier for sprocket rails, crop corners and reticle marks. */
    weight: 1,
    /** Art pixel size from theme (0 smooth, >0 pixel-snapped). */
    px: 0,
    /** Scale reference units for thickness scaling. */
    units: 4,
    /** 1 when recoloured by the game, 0 in default theme (dark 35mm celluloid film rail). */
    whole: 0,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float hard = step(0.5, p_px);
  float uScale = UNIT > 0.0 ? clamp(UNIT * p_units, 0.65, 2.0) : 1.0;
  float railH = clamp(0.125 * p_weight * uScale, 0.045, 0.25);

  // Top and bottom 35mm film strip rails.
  float distTopBot = 1.0 - abs(uv.y);
  float dRail = distTopBot - railH;
  float railMask = mix(fillw(dRail, 0.22), step(dRail, 0.0), hard);

  // Cleanly spaced punched sprocket holes along both rails.
  float holeStep = 0.25 / max(ASPECT, 0.6);
  float cellX = mod(uv.x + 1.0 + PLAY * 0.18, holeStep) - holeStep * 0.5;
  float holeY = abs(uv.y) - (1.0 - railH * 0.5);
  float dHole = sdRoundBox(vec2(cellX * ASPECT, holeY), vec2(0.052 * p_weight, railH * 0.3), 0.012);
  float holeFill = mix(fillw(dHole, 0.22), step(dHole, 0.0), hard);
  float holeRim = mix(stroke(dHole, 0.013 * p_weight), step(abs(dHole), 0.013 * p_weight), hard);

  // Inner film-gate frame rule line.
  float ruleW = 0.01 * p_weight * uScale;
  float dRule = abs(distTopBot - railH) - ruleW;
  float ruleMask = mix(fillw(dRule, 0.2), step(dRule, 0.0), hard);

  // Four crisp SLR viewfinder L-corner brackets inside the picture window.
  vec2 aq = abs(uv);
  vec2 bp = aq - vec2(0.76, 1.0 - railH - 0.16);
  float bThick = max(0.011, 0.015 * p_weight * uScale);
  float bLen = max(0.09, 0.13 * p_weight);
  float brH = max(abs(bp.y) - bThick, max(bp.x - bThick, -bp.x - bLen));
  float brV = max(abs(bp.x) - bThick, max(bp.y - bThick, -bp.y - bLen));
  float dBracket = min(brH, brV);
  float bracketMask = mix(fillw(dBracket, 0.08), step(dBracket, 0.0), hard);

  // Optical viewfinder split-prism focus reticle anchored to the effect position.
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float rLen = length(q);
  float tickW = max(0.01, 0.014 * p_weight * uScale);
  float crossH = max(abs(q.y) - tickW, abs(abs(q.x) - 0.17) - 0.09);
  float crossV = max(abs(q.x) - tickW, abs(abs(q.y) - 0.17) - 0.09);
  float ringD = abs(rLen - 0.24) - tickW * 0.95;
  float dReticle = min(min(crossH, crossV), ringD);
  float reticleMask = mix(fillw(dReticle, 0.08), step(dReticle, 0.0), hard);

  float accentMarks = max(ruleMask, bracketMask);
  float gateAlpha = max(railMask * 0.86, max(accentMarks * 0.95, reticleMask * 0.95));
  vec3 railBase = p_whole > 0.5 ? c1 : mix(INK, c1, 0.34);
  vec3 railCol = mix(railBase, c0, clamp(holeFill * 0.92 + holeRim * 0.88 + accentMarks * 0.95, 0.0, 1.0));
  vec3 col = mix(railCol, c2, clamp(reticleMask, 0.0, 1.0));
  return vec4(col, gateAlpha);
}`,
});

/**
 * Crisp bright white/core photographic rim framing all four screen edges as colours snap back to normal.
 * c0: bright edge rim core (core), c1: inner solarised fringe (accent), c2: soft outer glow tint (primary).
 */
export const negativeEdgeRim = defineShape({
  name: 'screen-negative-edge-rim',
  about:
    'A crisp photographic light rim around all four screen edges that lingers briefly as the negative snaps back to normal.',
  params: {
    /** Width and intensity multiplier of the edge rim. */
    rim: 1,
    /** Art pixel size from theme (0 smooth, >0 pixel-snapped). */
    px: 0,
    /** Scale reference units for thickness scaling. */
    units: 4,
    /** Receding inset progress: 0 tight at screen border, 1 pushed outward off the edge. */
    recede: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(0.5, p_px);
  float uScale = UNIT > 0.0 ? clamp(UNIT * p_units, 0.65, 2.2) : 1.0;
  float w = clamp(0.062 * p_rim * uScale, 0.02, 0.22);

  // Distance inward from the nearest of the four screen borders (chamfered subtly at the corners).
  vec2 edgeD = 1.0 - abs(uv);
  float borderD = min(edgeD.x * ASPECT, edgeD.y);
  vec2 corner = max(vec2(0.0), vec2(0.18) - vec2(edgeD.x * ASPECT, edgeD.y));
  float gateD = borderD - length(corner) * 0.35;

  // As recede goes 0 -> 1, the rim thins crisply outward toward the screen edge.
  float activeW = w * (1.0 - p_recede * 0.85);
  float dRim = gateD - activeW;
  float solid = mix(fillw(dRim, 0.3), step(dRim, 0.0), hard);

  // Inner Sabattier light bloom on soft themes only.
  float bloom = EDGE * (1.0 - hard) * 0.72 * halo(max(dRim, 0.0), activeW * 2.5 + 0.07);

  // Crisp bright c0 core right along the edge, transitioning through c1 fringe into c2 bloom.
  float coreBand = mix(1.0 - smoothstep(activeW * 0.32, activeW * 0.95, gateD), step(gateD, activeW * 0.62), hard);
  vec3 rimCol = mix(c1, c0, coreBand);
  float cover = max(solid, bloom);
  vec3 col = mix(c2, rimCol, clamp(solid / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});
