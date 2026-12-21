// Shapes for earth.cracked-gypsum-rim: a rippled sand patch, a white cracked gypsum crust rim lying on it
// (with open cracks that let the sand beneath show through), and a small angular crust chip used as the
// flat fallback mark for the tumbling 3D crust chunks.
// Pure WGSL-portable GLSL ES 3.00: no loops over 8 steps, no textures, no NaN/Inf, colours purely from c0, c1, c2.
import { defineShape } from '../core/define.ts';

/**
 * A patch of rippled sand on the ground. It runs under the whole cracked crust rim, so the open cracks and the
 * broken outer crust margin reveal sand below. c0: sunlit sand body, c1: troughs and grain shade, c2: bright crests.
 */
export const sandPatch = defineShape({
  name: 'sand-patch',
  about:
    'A patch of dune-rippled sand with fine grain speckle and a pressed contact rim. ' +
    'c0 is the sand body, c1 the shaded troughs and grain, c2 the lit crests.',
  params: {
    /** Patch radius in uv units. */
    radius: 0.85,
    /** Number of ripples across the patch. */
    ripple: 5.5,
    /** Per-play shape and ripple seed 0..1. */
    phase: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float seed = fract(p_phase + PLAY * 0.61) * 13.7;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Softly wobbling sand margin.
  float edge = p_radius * (1.0
    + 0.020 * sin(3.0 * ang + seed * 2.1)
    + 0.012 * sin(5.0 * ang - seed * 1.3)
    + 0.006 * sin(9.0 * ang + seed * 3.7));
  float d = r - edge;
  float a = fill(d);
  if (a < 0.004) return vec4(c0, 0.0);

  float rel = clamp(r / max(edge, 0.001), 0.0, 1.0);

  // Wind-cut dune ripples running across the patch.
  float warp = 0.05 * sin(uv.x * 3.1 + seed * 5.0) + 0.035 * sin(uv.y * 4.3 - seed * 2.6);
  float rip = sin((uv.y * 1.15 + uv.x * 0.38 + warp) * p_ripple * 6.2831853);
  float crest = smoothstep(0.05, 0.92, rip);
  float trough = 1.0 - smoothstep(-0.95, -0.05, rip);

  // Fine grain speckle baked into the sand.
  vec2 gp = floor(uv * 96.0 + seed * 9.0);
  float g1 = hash21(gp);
  float g2 = hash21(gp + vec2(17.0, 5.0));
  float grain = smoothstep(0.78, 0.98, g1);
  float darkGrain = smoothstep(0.82, 0.99, g2);

  vec3 col = mix(c0, c1, trough * 0.46 + rel * 0.10);
  col = mix(col, c2, crest * 0.22 + grain * 0.34 * (0.35 + 0.65 * rel));
  col = mix(col, c1, darkGrain * 0.32);

  return vec4(inked(col, d), a);
}
`,
});

/**
 * A ring-shaped white gypsum crust rim lying on the sand: irregular polygonal plates separated by open cracks
 * that are holes in the crust (the sand underneath shows through), weathered bevels, bright fresh broken lips
 * and a jagged broken outer margin. Grows outward and recedes inward.
 * c0: crust plate face, c1: weathered bevel and slab shade, c2: bright fresh broken lip and broken rim edge.
 */
export const crustRim = defineShape({
  name: 'crust-rim',
  about:
    'An annular cracked crust band: warped polygonal plates split by open transparent cracks, beveled plate edges, ' +
    'bright freshly broken lips and a jagged broken margin, growing outward and receding inward.',
  params: {
    /** Inner bite radius in uv units (the clean sand centre). */
    inner: 0.36,
    /** Outer broken edge radius in uv units. */
    outer: 0.77,
    /** Half-width of the open cracks in cell units, 0.015..0.46. */
    split: 0.16,
    /** Plate density: polygonal cells per quad half-size. */
    plates: 3.8,
    /** Slab irregularity and outer edge breakup, 0..2. */
    breakup: 1,
    /** Recede the band inward from its outer edge, 0 intact .. 1 gone. */
    retract: 0,
    /** Per-play seed offset 0..1. */
    phase: 0,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
float rimTri(float x) {
  return abs(fract(x) - 0.5) * 4.0 - 1.0;
}

// Irregular polygonal plate metric: xy = cell id, z = distance to nearest seam in cell units (0 at seam, ~0.5 centre).
vec3 rimPlate(vec2 p) {
  const vec2 g = vec2(1.0, 1.7320508);
  vec2 h = g * 0.5;
  vec2 a = mod(p, g) - h;
  vec2 b = mod(p - h, g) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = p - gv;
  vec2 q = abs(gv);
  float e = 0.5 - max(dot(q, vec2(0.5, 0.8660254)), q.x);
  return vec3(id, e);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float seed = fract(p_phase + PLAY * 0.73) * 17.3;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  float band = p_outer - p_inner;
  if (band < 0.012) return vec4(c0, 0.0);

  // Wobbling inner bite where the clean sand centre shows, and a jagged broken outer margin.
  float innerR = p_inner * (1.0
    + 0.045 * sin(3.0 * ang + seed * 2.3)
    + 0.030 * sin(6.0 * ang - seed * 1.5)
    + 0.018 * rimTri(ang * 2.1 + seed * 0.9));
  float outerR = p_outer * (1.0
    + 0.060 * rimTri(ang * 0.93 + seed * 0.51)
    + 0.045 * sin(2.0 * ang + seed * 1.9)
    + 0.035 * cos(5.0 * ang - seed * 1.1));

  // Warped honeycomb plate grid broken into irregular slabs.
  float pk = max(p_plates, 1.0);
  vec2 off = vec2(seed * 0.37, seed * 0.23);
  vec2 wp = uv * pk + off;
  float br = clamp(p_breakup, 0.0, 2.0);
  vec2 warp = vec2(
    vnoise(wp * 1.45 + vec2(2.4, 6.8)) - 0.5,
    vnoise(wp * 1.45 + vec2(8.7, 3.1)) - 0.5
  ) * (0.30 + 0.16 * br);
  vec2 kink = vec2(
    rimTri(wp.y * 0.9 + seed * 0.17),
    rimTri(wp.x * 0.9 - seed * 0.21)
  ) * (0.050 + 0.022 * br);
  vec3 plate = rimPlate(wp + warp + kink);
  float cellH = hash21(mod(plate.xy, 64.0) + vec2(seed, 4.7));

  // Each slab ends at its own staggered outer length so the broken margin reads as separate slabs.
  float slabOuter = outerR * (1.0 + (cellH - 0.5) * 0.09 * clamp(br, 0.4, 1.6));
  // Recede from the outer edge inward when retracting.
  float er = clamp(p_retract, 0.0, 1.0);
  float cutR = mix(slabOuter, innerR, er);
  float d = max(innerR - r, r - cutR);
  float aRing = fill(d);
  if (aRing < 0.004) return vec4(c0, 0.0);

  float relR = clamp((r - innerR) / max(band, 0.005), 0.0, 1.0);

  // Open cracks are holes: where the plate seam is closer than the gap the crust is missing and the sand shows.
  float gap = clamp(p_split, 0.015, 0.46);
  float seam = plate.z;
  float plateM;
  if (S > 0.5) {
    plateM = step(gap, seam);
  } else {
    float aa = max(0.010, px * pk * 0.7);
    plateM = smoothstep(gap - aa, gap + aa, seam);
  }
  float alpha = aRing * plateM;
  if (alpha < 0.006) return vec4(c0, 0.0);

  // Beveled shadow band and bright fresh broken lip along every plate edge.
  float bevelM = 1.0 - smoothstep(gap, gap + 0.032, seam);
  float lipM = smoothstep(gap + 0.016, gap + 0.055, seam) * (1.0 - smoothstep(gap + 0.055, gap + 0.135, seam));

  // Sun-baked slab tone: each plate tilts a little between c0 (bright crust face) and the weathered shade c1.
  float grain = vnoise(uv * 11.0 + vec2(seed, 5.7));
  float tilt = clamp(0.08 + 0.20 * cellH + 0.16 * relR + 0.10 * grain, 0.0, 0.62);
  vec3 col = mix(c0, c1, tilt);
  col = mix(col, c1, bevelM * 0.72);
  col = mix(col, c2, lipM * (0.48 + 0.38 * cellH));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.16, grain)) * 0.10);

  // Fresh bright broken lip along both rim boundaries.
  float inside = -d;
  float edgeW = max(0.018, 2.0 * px);
  float edgeLip = smoothstep(0.0, edgeW * 0.55, inside) * (1.0 - smoothstep(edgeW * 0.55, edgeW * 2.4, inside));
  col = mix(col, c2, edgeLip * (0.42 + 0.34 * cellH));

  // Soft glow halo outside the crust in soft themes only (flat themes keep hard paint).
  float softGlow = (1.0 - S) * EDGE * 0.10 * halo(max(d, 0.0), 0.05) * (1.0 - er) * plateM;
  alpha = max(alpha, softGlow);
  if (alpha < 0.006) return vec4(c0, 0.0);

  float inkD = d * 1.6;
  return vec4(inked(col, inkD), alpha);
}
`,
});

/**
 * A small angular gypsum crust chip: the flat fallback mark for the tumbling 3D crust chunks.
 * c0: lit chip face, c1: shaded facet, c2: bright broken edge.
 */
export const crustChip = defineShape({
  name: 'crust-chip',
  about: 'A small angular broken crust chip used as the flat fallback for tumbling chunks.',
  params: {
    /** Rotation of the chip silhouette in radians. */
    turn: 0.4,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float a = atan(uv.y, uv.x) - p_turn;
  float r = length(uv);
  float t1 = abs(fract(a * 0.47746 + 0.13) - 0.5) * 4.0 - 1.0;
  float t2 = abs(fract(a * 0.79577 - 0.37) - 0.5) * 4.0 - 1.0;
  float edge = 0.72 + 0.16 * t1 + 0.10 * t2;
  float d = r - edge;
  float aFill = fill(d);
  if (aFill < 0.004) return vec4(c0, 0.0);
  float sh = clamp(0.5 + 0.45 * uv.x - 0.55 * uv.y, 0.0, 1.0);
  vec3 col = mix(c0, c1, sh * 0.78);
  col = mix(col, c2, smoothstep(0.55, 0.95, uv.x * 0.6 - uv.y * 0.3 + 0.35) * 0.6);
  return vec4(inked(col, d), aFill);
}
`,
});
