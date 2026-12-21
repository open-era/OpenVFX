// Shapes for light.jewel-bearing-drill: a watchmaker's loupe opening a sharp circle of light over a ruby bearing
// set in a brushed brass plate, sliding optical focus from the jewel rim to its polished bore before closing.
import { defineShape } from '../core/define.ts';

type CustomSolid = { readonly kind: 'custom'; readonly positions: readonly number[]; readonly indices: readonly number[] };

/**
 * Revolves a closed (radius, away) profile around the away axis so local coordinates are [right, away, up].
 * Profile points run inner-back -> inner-front -> outer-front -> outer-back (solid on the left) for outward CCW normals.
 */
function addRevolved(
  positions: number[],
  indices: number[],
  profile: readonly (readonly [number, number])[],
  segments: number,
  spin = 0,
): void {
  const base = positions.length / 3;
  const m = profile.length;
  for (let i = 0; i < segments; i++) {
    const a = spin + (i * Math.PI * 2) / segments;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let j = 0; j < m; j++) {
      const [r, y] = profile[j]!;
      positions.push(r * c, y, r * s);
    }
  }
  for (let i = 0; i < segments; i++) {
    const k = (i + 1) % segments;
    for (let j = 0; j < m; j++) {
      const n = (j + 1) % m;
      const a0 = base + i * m + j;
      const b0 = base + i * m + n;
      const b1 = base + k * m + n;
      const a1 = base + k * m + j;
      indices.push(a0, b0, b1, a0, b1, a1);
    }
  }
}

/** Adds a flat cap facing toward the viewer (front = true, -away) or backward (front = false, +away). */
function addDiskCap(
  positions: number[],
  indices: number[],
  cx: number,
  cz: number,
  radius: number,
  y: number,
  segments: number,
  front: boolean,
  spin = 0,
): void {
  const center = positions.length / 3;
  positions.push(cx, y, cz);
  const ring = center + 1;
  for (let i = 0; i < segments; i++) {
    const a = spin + (i * Math.PI * 2) / segments;
    positions.push(cx + Math.cos(a) * radius, y, cz + Math.sin(a) * radius);
  }
  for (let i = 0; i < segments; i++) {
    const r0 = ring + i;
    const r1 = ring + ((i + 1) % segments);
    if (front) indices.push(center, r0, r1);
    else indices.push(center, r1, r0);
  }
}

/** Adds a raised cylindrical boss facing toward the viewer from yBack out to yFront. */
function addBoss(
  positions: number[],
  indices: number[],
  cx: number,
  cz: number,
  radius: number,
  yBack: number,
  yFront: number,
  segments: number,
  spin = 0,
): void {
  const backRing = positions.length / 3;
  for (let i = 0; i < segments; i++) {
    const a = spin + (i * Math.PI * 2) / segments;
    positions.push(cx + Math.cos(a) * radius, yBack, cz + Math.sin(a) * radius);
  }
  const frontRing = backRing + segments;
  for (let i = 0; i < segments; i++) {
    const a = spin + (i * Math.PI * 2) / segments;
    positions.push(cx + Math.cos(a) * radius, yFront, cz + Math.sin(a) * radius);
  }
  for (let i = 0; i < segments; i++) {
    const k = (i + 1) % segments;
    indices.push(backRing + i, frontRing + k, frontRing + i, backRing + i, backRing + k, frontRing + k);
  }
  addDiskCap(positions, indices, cx, cz, radius, yFront, segments, true, spin);
}

/** Builds the machined watchmaker loupe housing bezel, recessed backing plate, and 3 mounting screw heads. */
export function buildLoupeHousingSolid(lensUv: number, spin = 0): CustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const inner = Math.max(0.32, lensUv - 0.045);
  const outer = lensUv + 0.032;
  // Hollow bezel barrel rising forward in front of the recessed brass plate.
  addRevolved(positions, indices, [
    [inner, 0.14],
    [inner, -0.14],
    [inner + 0.024, -0.175],
    [outer - 0.018, -0.175],
    [outer, -0.135],
    [outer, 0.14],
  ], 18, spin);
  // Solid recessed backing plate closing the housing behind the shader surface (away = 0.025..0.14).
  addDiskCap(positions, indices, 0, 0, inner + 0.008, 0.025, 18, true, spin);
  addDiskCap(positions, indices, 0, 0, outer, 0.14, 18, false, spin);
  // Three mounting screw heads aligned with the shader's screw angles.
  for (let s = 0; s < 3; s++) {
    const ang = s * 2.0943951 - 2.0943951 + 0.45;
    addBoss(
      positions,
      indices,
      Math.cos(ang) * lensUv * 0.78,
      Math.sin(ang) * lensUv * 0.78,
      0.062,
      0.018,
      -0.036,
      6,
      ang,
    );
  }
  return { kind: 'custom', positions, indices };
}

/** Builds the stepped brass chaton setting collar around the ruby jewel (normalized to jewelRadius). */
export function buildChatonSolid(spin = 0): CustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  addRevolved(positions, indices, [
    [0.72, 0.02],
    [0.72, -0.22],
    [0.75, -0.27],
    [0.84, -0.27],
    [0.87, -0.19],
    [0.87, 0.02],
  ], 16, spin);
  return { kind: 'custom', positions, indices };
}

/** Builds the 8-cut faceted ruby bearing ring with a hollow drilled central pivot bore. */
export function buildRubyBearingSolid(boreRatio: number, spin = 0): CustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const jewelR = 0.74;
  const boreR = Math.max(0.16, Math.min(0.52, boreRatio)) * jewelR;
  addRevolved(positions, indices, [
    [boreR, 0.02],
    [boreR, -0.29],
    [boreR + 0.045, -0.35],
    [0.56, -0.35],
    [jewelR, -0.14],
    [jewelR, 0.02],
  ], 16, spin);
  return { kind: 'custom', positions, indices };
}

/** Watchmaker's circular loupe aperture: brushed brass movement plate inside sharp light, dim hazy bench outside. */
export const jewelLoupeField = defineShape({
  name: 'jewel-loupe-field',
  about: 'A circular loupe light opening over a brushed brass watch plate surrounded by a softly blurred dim bench haze.',
  params: {
    rimBlur: 0.62,
    focus: 0.0,
    depth: 0.80,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float blurW = mix(0.06, 0.26, clamp(p_rimBlur, 0.0, 1.0));
  float outerR = 0.94;
  float lensR = clamp(0.76 - blurW * 0.35, 0.54, 0.74);

  // Outer dim bench haze surrounding the sharp loupe circle (softens outward cleanly before quad edge).
  float dOuter = r - outerR;
  float dLens = r - lensR;
  float lensMask = fillw(dLens, 0.36);

  // Subtle brushed brass watch-plate texture with Geneva stripes and 3 tiny slotted brass chaton screws.
  float ang = atan(uv.y, uv.x);
  float radialBrush = 0.5 + 0.5 * sin(r * 46.0 + vnoise(uv * 8.0) * 1.4);
  float geneva = 0.5 + 0.5 * sin(uv.x * 22.0 + sin(uv.y * 4.0) * 0.8);
  // As focus pulls inward toward the bore (p_focus -> 1), the outer brass plate softly falls into warm optical bokeh.
  float dofShift = clamp(p_focus, 0.0, 1.0) * clamp(p_depth, 0.0, 1.0);
  float plateSharp = 1.0 - 0.72 * dofShift;
  float brush = mix(0.5, 0.6 * radialBrush + 0.4 * geneva, plateSharp);
  float topLight = clamp(0.56 - 0.32 * uv.x + 0.42 * uv.y, 0.0, 1.0);

  // Three tiny precision watch-plate mounting screws spaced evenly near the outer rim so large chatons never overlap them.
  float sector = floor((ang + 3.14159265) / 2.0943951);
  float screwAng = sector * 2.0943951 - 2.0943951 + 0.45;
  vec2 screwPos = vec2(cos(screwAng), sin(screwAng)) * (lensR * 0.78);
  vec2 sp = uv - screwPos;
  float screwR = 0.066;
  float dScrew = length(sp) - screwR;
  float screwWell = fillw(length(sp) - (screwR + 0.025), 0.24) * lensMask;
  float screwMask = fillw(dScrew, 0.24) * lensMask;
  float slot = (1.0 - smoothstep(0.0, 0.018, abs(sp.x * 0.7 + sp.y * 0.7))) * screwMask;

  // Engraved circular recess groove around the brass plate inside the loupe.
  float groove = (1.0 - smoothstep(0.0, 0.022, abs(r - lensR * 0.85))) * lensMask;

  // Sharp brushed brass plate in c0 (accent), outer stepped watch-movement bridge & housing bezel in c2 (secondary), crisp rim in c1 (core).
  float outerBridge = smoothstep(lensR * 0.62, lensR * 0.72, r);
  vec3 innerBrass = c0 * (0.66 + 0.34 * topLight) * (0.82 + 0.18 * brush);
  vec3 outerHousing = c2 * (0.68 + 0.32 * topLight) * (0.84 + 0.16 * brush);
  vec3 brass = mix(innerBrass, outerHousing, outerBridge * 0.72);
  brass = mix(brass, c2 * 0.45, groove * (0.55 * plateSharp + 0.15));
  brass = mix(brass, c2 * 0.42, screwWell * 0.45);
  brass = mix(brass, mix(c0, c1, 0.52), screwMask * (0.55 + 0.35 * topLight) * (0.55 + 0.45 * plateSharp));
  brass = mix(brass, c2 * 0.30, slot * 0.85 * (0.45 + 0.55 * plateSharp));

  // Optical bokeh vignette deepens smoothly around the outer plate as focus pulls inward onto the central bore.
  float vig = smoothstep(lensR * 0.44, lensR, r);
  brass = mix(brass, c2 * 0.58, vig * (0.20 + 0.22 * p_rimBlur + 0.32 * dofShift));
  // Crisp metallic watchmaker loupe housing bezel separating the sharp aperture from the dim bench haze.
  float bezelBand = (1.0 - smoothstep(0.0, 0.044, abs(dLens))) * fillw(dOuter, 0.35);
  float rimSpecular = (1.0 - smoothstep(0.0, 0.020, abs(dLens + 0.015))) * fillw(dOuter, 0.35) * (0.45 + 0.55 * topLight);

  // Soft out-of-focus dim bench haze ring outside the sharp loupe circle (vivid c2 secondary so all 3 list colours read!).
  float hazeA;
  if (EDGE < 0.2) {
    // Flat styles (toon/pixel): clean stepped outer eyepiece collar ring instead of a translucent grey smudge.
    float bandOuter = lensR + blurW * 0.72;
    hazeA = fillw(r - bandOuter, 0.38) * (1.0 - lensMask);
  } else {
    float hazeSpan = smoothstep(outerR, lensR - 0.01, r);
    hazeA = pow(clamp(hazeSpan, 0.0, 1.0), 1.40) * (0.55 + 0.34 * p_rimBlur) * (1.0 - smoothstep(0.88, 0.99, r));
  }

  vec3 hazeCol = c2 * (0.64 + 0.28 * topLight);
  vec3 col = mix(hazeCol, brass, lensMask);
  col = mix(col, mix(c2 * 0.75, c0 * 0.90, topLight), bezelBand * 0.76);
  col = mix(col, c1, rimSpecular * 0.85);

  float a = max(lensMask, max(hazeA, bezelBand * 0.94));
  vec3 finalCol = mix(col, inked(col, EDGE < 0.2 ? (r - (lensR + blurW * 0.72)) : dLens), clamp(a, 0.0, 1.0));
  return vec4(finalCol, clamp(a, 0.0, 1.0));
}`,
});

/** Faceted ruby bearing seated in a gold/brass chaton bezel with focus sliding from outer rim to central polished bore. */
export const jewelRubyBearing = defineShape({
  name: 'jewel-ruby-bearing',
  about: 'A faceted ruby watch bearing with a chaton bezel and central polished pivot bore whose focus slides inward.',
  params: {
    focus: 0.0,
    depth: 0.80,
    bore: 0.34,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float foc = clamp(p_focus, 0.0, 1.0);
  float dep = clamp(p_depth, 0.0, 1.0);

  // Outer brass chaton setting collar, faceted ruby ring, and central precision-drilled polished pivot bore.
  float chatonR = 0.88;
  float jewelR = 0.74;
  float boreR = clamp(p_bore, 0.16, 0.52) * jewelR;

  float dChaton = r - chatonR;
  float chatonMask = fillw(dChaton, 0.38);
  float dJewel = r - jewelR;
  float jewelMask = fillw(dJewel, 0.34);

  // Focus blur widens out-of-focus edges and snaps the active focal plane razor-sharp.
  float rimSharp = mix(1.0, 1.0 - 0.65 * dep, foc);
  float boreSharp = mix(1.0 - 0.68 * dep, 1.0, foc);

  // Chaton bevel collar in vivid c1 (secondary) with bright upper-left rim glint when focus is at the rim.
  float topLight = clamp(0.55 - 0.38 * uv.x + 0.44 * uv.y, 0.0, 1.0);
  float chatonBevel = sin(clamp((r - jewelR) / max(chatonR - jewelR, 0.01), 0.0, 1.0) * 3.14159);
  vec3 chatonCol = mix(c1 * 0.72, mix(c1, c2, 0.42), 0.35 + 0.65 * chatonBevel * (0.55 + 0.45 * topLight));

  // 8-facet radial ruby crown cut: razor-crisp facets when focus is on the outer rim (foc ~ 0), softly blurred as focus dives into bore.
  float facetWave = abs(sin(ang * 4.0 + 0.35));
  float facetSharp = mix(smoothstep(0.15, 0.85, facetWave), smoothstep(0.42, 0.58, facetWave), rimSharp);
  float crownBand = smoothstep(boreR * 1.15, jewelR * 0.88, r);
  float rimCrownHighlight = (1.0 - smoothstep(0.0, mix(0.11, 0.045, rimSharp), abs(r - jewelR * 0.90))) * jewelMask;

  // Deep luminous ruby body in c0 (primary), alternating faceted internal reflections in c1 (secondary), optical fire in c2 (core).
  vec3 ruby = mix(c1 * (0.68 + 0.24 * topLight), c0 * (0.76 + 0.30 * topLight), 0.38 + 0.62 * facetSharp);
  // Internal caustic crescent opposite the lamp direction (refracted jewel light trap!).
  float causticArc = smoothstep(0.25, 0.95, 0.45 * uv.x - 0.55 * uv.y + 0.35) * smoothstep(boreR * 1.05, jewelR * 0.82, r);
  ruby = mix(ruby, mix(c0, c2, 0.65), causticArc * (0.42 + 0.28 * rimSharp));
  ruby = mix(ruby, c2, rimCrownHighlight * (0.28 + 0.62 * rimSharp) * (0.45 + 0.55 * topLight));

  // Central polished pivot bore: soft & muted at rim focus, then snaps into a dark light-trap well with a dazzling sharp rim at bore focus!
  float boreEdgeW = mix(0.11, 0.032, boreSharp);
  float boreWell = 1.0 - smoothstep(boreR - boreEdgeW, boreR + boreEdgeW * 0.45, r);
  float boreLip = (1.0 - smoothstep(0.0, mix(0.10, 0.042, boreSharp), abs(r - boreR * 1.06))) * jewelMask;
  float boreSpec = boreLip * (0.35 + 0.65 * boreSharp) * (0.45 + 0.55 * topLight);
  // Subtle micro-glint dot inside the polished cylindrical bore wall.
  float innerWall = (1.0 - smoothstep(0.0, 0.05, abs(r - boreR * 0.72))) * boreWell * clamp(-uv.x * 0.7 + uv.y * 0.7 + 0.3, 0.0, 1.0);

  vec3 boreCol = c1 * mix(0.32, 0.16, boreSharp);
  boreCol = mix(boreCol, c2, innerWall * (0.25 + 0.65 * boreSharp));

  vec3 col = mix(chatonCol, ruby, jewelMask);
  col = mix(col, boreCol, boreWell * jewelMask);
  col = mix(col, c2, boreSpec * 0.92);

  if (EDGE < 0.2) {
    col = mix(col, c2, step(0.45, boreSpec) * 0.85);
    col = mix(col, c2, step(0.55, rimCrownHighlight * rimSharp) * 0.72);
  }

  float haloA = EDGE * 0.24 * halo(max(dChaton, 0.0), 0.10)
    * (1.0 - smoothstep(0.86, 0.99, abs(uv.x)))
    * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float a = max(chatonMask, haloA);
  vec3 finalCol = mix(c0, inked(col, dChaton), clamp(chatonMask / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/** Sliding optical focus-plane ring with rotating lamp-reflection arcs that contract from jewel rim to bore. */
export const jewelFocusRing = defineShape({
  name: 'jewel-focus-ring',
  about: 'A sharp circular optical focus ring with sweeping lamp-reflection crescents contracting onto the ruby bore.',
  params: {
    radius: 0.68,
    width: 0.07,
    sweep: 0.0,
    gain: 1.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = clamp(p_radius, 0.06, 0.90);
  float w = clamp(p_width, 0.015, 0.18);
  float d = abs(r - rad) - w * 0.5;
  float ringBody = fillw(d, 0.26);

  // Two opposing optical lamp-reflection crescents gliding smoothly around the focus ring.
  float ang = atan(uv.y, uv.x) - p_sweep;
  float arc = 0.5 + 0.5 * cos(ang * 2.0);
  float hotArc = smoothstep(0.32, 0.95, arc);

  // Four subtle optical reticle ticks around the active focus circle.
  float tickAng = abs(sin(ang * 2.0));
  float ticks = (1.0 - smoothstep(0.0, 0.12, tickAng)) * (1.0 - smoothstep(0.0, w * 1.4, abs(r - rad)));

  vec3 col = mix(c1, c0, 0.35 + 0.65 * hotArc);
  col = mix(col, c2, ticks * 0.55);

  float haloA = EDGE * 0.45 * clamp(p_gain, 0.3, 1.8) * halo(max(d, 0.0), w * 2.0 + 0.03)
    * (0.45 + 0.55 * hotArc)
    * (1.0 - smoothstep(0.86, 0.99, abs(uv.x)))
    * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float a = max(ringBody * (0.42 + 0.58 * hotArc), max(ticks * 0.72, haloA));
  if (EDGE < 0.2) {
    a = max(ringBody, ticks * 0.85);
    col = mix(c1, c0, step(0.45, hotArc));
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Crisp four-point optical specular star glint flashing when focus locks cleanly onto the polished pivot bore. */
export const jewelBoreGlint = defineShape({
  name: 'jewel-bore-glint',
  about: 'A sharp four-point optical star glint flashing cleanly off the polished ruby bore at peak focus.',
  params: {
    gain: 1.0,
    spin: 0.0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  vec2 p = rot2(p_spin) * uv;
  float r = length(p);
  if (r > 0.98) return vec4(0.0);

  // Crisp four-ray diamond optical star (long horizontal/vertical rays + small diagonal sub-rays).
  float rayX = max(abs(p.y) / 0.09, abs(p.x) / 0.86) - 1.0;
  float rayY = max(abs(p.x) / 0.09, abs(p.y) / 0.86) - 1.0;
  float dStar = min(
    length(vec2(p.x * 0.24, p.y * 2.2)) - 0.18,
    length(vec2(p.x * 2.2, p.y * 0.24)) - 0.18
  );
  vec2 dp = rot2(0.785398) * p;
  float dDiag = min(
    length(vec2(dp.x * 0.45, dp.y * 2.8)) - 0.14,
    length(vec2(dp.x * 2.8, dp.y * 0.45)) - 0.14
  );
  float dCore = r - 0.20;
  float dAll = min(min(dStar, dDiag), dCore);
  float body = fillw(dAll, 0.22);

  float g = clamp(p_gain, 0.3, 1.8);
  float haloA = EDGE * 0.50 * g * halo(max(dAll, 0.0), 0.16)
    * (1.0 - smoothstep(0.84, 0.99, abs(uv.x)))
    * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float a = max(body, haloA);
  // Hot centre in c0 (core), ray tips shifting cleanly through c1 (primary) and c2 (accent).
  vec3 col = mix(c0, mix(c1, c2, smoothstep(0.25, 0.78, r)), smoothstep(0.10, 0.62, r));
  if (EDGE < 0.2) {
    col = mix(c0, c1, step(0.24, r));
    col = inked(col, dAll);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
