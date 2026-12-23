// Interconnected organic seam shapes for light.seam-bloom: glowing seam lines (`seamNetwork`),
// vivid multi-colour blooms swelling wide outward from each seam (`seamBloom`), and radiant
// flares aligned to the triple junctions where seams meet (`seamNodes`).
//
// All three share the exact same rotated, organically warped 7-cell Voronoi seam field and symmetric
// per-seam colour hash driven by `p_density` and `p_phase`, so seams, blooming colour waves and
// junction flares lock together seamlessly.
import { defineShape } from '../core/define.ts';

const SHARED_SEAM = `
vec2 seamHexOffset(int k) {
  if (k == 0) return vec2(0.0, 0.0);
  if (k == 1) return vec2(1.0, 0.0);
  if (k == 2) return vec2(-1.0, 0.0);
  if (k == 3) return vec2(0.0, 1.0);
  if (k == 4) return vec2(0.0, -1.0);
  if (k == 5) return vec2(1.0, -1.0);
  return vec2(-1.0, 1.0);
}

vec2 seamHexRound(vec2 p) {
  float r = p.y * 1.1547005;
  float q = p.x - 0.5 * r;
  float s = -q - r;
  float rq = floor(q + 0.5);
  float rr = floor(r + 0.5);
  float rs = floor(s + 0.5);
  float dq = abs(rq - q);
  float dr = abs(rr - r);
  float ds = abs(rs - s);
  if (dq > dr && dq > ds) {
    rq = -rr - rs;
  } else if (dr > ds) {
    rr = -rq - rs;
  }
  return vec2(rq, rr);
}

vec2 seamSite(vec2 cell, float phase) {
  vec2 base = vec2(cell.x + 0.5 * cell.y, cell.y * 0.8660254);
  vec2 key = mod(cell + 32.0, 64.0);
  float ph1 = fract(phase) * 19.3 + 1.7;
  float ph2 = fract(phase * 1.37) * 23.1 + 4.1;
  float h1 = hash21(key + vec2(ph1, 2.3));
  float h2 = hash21(key + vec2(7.3, ph2));
  float ang = h1 * 6.2831853;
  // Keeping jitter <= 0.24 guarantees the 7-cell 1-ring contains both nearest and bisector neighbours.
  float rad = 0.09 + 0.15 * h2;
  return base + vec2(cos(ang), sin(ang)) * rad;
}

float seamCellHash(vec2 cell, float phase) {
  vec2 key = mod(cell + 32.0, 64.0);
  return hash21(key + vec2(fract(phase * 1.91) * 17.1 + 3.7, 9.1));
}

// Returns vec4(dSeam1, dSeam2, seamHash, radialEnv) with distances in uv units.
vec4 seamField(vec2 uv, float density, float phase, float radius) {
  // Rotate and slightly shear per seed so the network reads as organic cracked plates, never a stiff honeycomb.
  vec2 ruv = rot2(phase * 6.2831853) * uv;
  vec2 suv = vec2(ruv.x * 1.08 + ruv.y * 0.16, ruv.y * 0.92 - ruv.x * 0.12);
  vec2 ph = vec2(fract(phase) * 13.7, fract(phase * 1.73) * 17.3);
  float nx1 = vnoise(suv * 2.4 + ph) - 0.5;
  float ny1 = vnoise(suv * 2.4 + ph + vec2(5.2, 1.3)) - 0.5;
  float nx2 = vnoise(suv * 5.6 + ph * 1.7 + vec2(2.1, 7.4)) - 0.5;
  float ny2 = vnoise(suv * 5.6 + ph * 1.7 + vec2(8.3, 3.9)) - 0.5;
  vec2 wuv = suv + vec2(nx1, ny1) * 0.135 + vec2(nx2, ny2) * 0.042;
  // Offset near a hex vertex so a strong 3-way seam junction always sits near the centre, varied gently per seed.
  vec2 originShift = vec2(0.46 + 0.14 * fract(phase * 3.1), 0.24 + 0.12 * fract(phase * 5.7));
  vec2 p = wuv * density + originShift;
  vec2 baseCell = seamHexRound(p);

  float minD2 = 100.0;
  vec2 bestRel = vec2(0.0);
  float bestH = 0.0;
  int bestK = 0;

  for (int k = 0; k < 7; k++) {
    vec2 c = baseCell + seamHexOffset(k);
    vec2 rel = seamSite(c, phase) - p;
    float d2 = dot(rel, rel);
    if (d2 < minD2) {
      minD2 = d2;
      bestRel = rel;
      bestH = seamCellHash(c, phase);
      bestK = k;
    }
  }

  float d1 = 100.0;
  float d2 = 100.0;
  float pairH = bestH;

  for (int k = 0; k < 7; k++) {
    if (k != bestK) {
      vec2 c = baseCell + seamHexOffset(k);
      vec2 rel = seamSite(c, phase) - p;
      vec2 diff = rel - bestRel;
      float lenDiff = max(length(diff), 1e-4);
      float edgeDist = dot(0.5 * (bestRel + rel), diff / lenDiff);
      if (edgeDist < d1) {
        d2 = d1;
        d1 = edgeDist;
        pairH = seamCellHash(c, phase);
      } else if (edgeDist < d2) {
        d2 = edgeDist;
      }
    }
  }

  // Symmetric pair hash gives the exact same colour on both sides of a seam.
  float loH = min(bestH, pairH);
  float hiH = max(bestH, pairH);
  float sHash = hash21(vec2(loH * 31.7 + 1.3, hiH * 47.3 + 2.9));

  float ang = atan(uv.y, uv.x);
  float organicR = radius * (0.86 + 0.12 * sin(ang * 3.0 + phase * 6.2831853) + 0.06 * cos(ang * 5.0 - phase * 9.4));
  float r = length(uv);
  float env = 1.0 - smoothstep(organicR * 0.62, organicR, r);
  return vec4(max(d1, 0.0) / density, max(d2, 0.0) / density, sHash, env);
}
`;

/** Glowing tessellated seam network igniting outward from the centre. */
export const seamNetwork = defineShape({
  name: 'seam-network',
  about: 'Interconnected glowing seams racing outward from a central junction: c0 primary, c1 hot core, c2 accent.',
  params: {
    radius: 0.88,
    density: 1.85,
    width: 0.022,
    reach: 1,
    pulse: 0.5,
    phase: 0,
    solid: 0,
  },
  glsl: `${SHARED_SEAM}
vec4 shape(vec2 uv) {
  float solidMode = clamp(p_solid, 0.0, 1.0);
  vec4 f = seamField(uv, max(p_density, 0.6), p_phase, p_radius);
  float dSeam = f.x;
  float sHash = f.z;
  float env = f.w;
  float r = length(uv);

  float waveR = p_radius * clamp(p_reach, 0.0, 1.15);
  float front = 1.0 - smoothstep(waveR - 0.16, waveR + 0.03, r);
  float wavePeak = exp(-pow(abs((r - waveR * 0.85) / 0.17), 2.0)) * p_pulse;

  float wBase = p_width * (0.82 + 0.42 * wavePeak) * front * (0.18 + 0.82 * env);
  float wOn = step(0.003, p_width) * step(0.08, env * front);
  float wFlat = max(wBase, max(PIXEL * 0.74, 0.009)) * wOn;
  float w = mix(wBase, wFlat, solidMode);

  float softMask = max(stroke(dSeam, w), EDGE * 0.74 * halo(max(dSeam - w * 0.45, 0.0), w * 3.1 + 0.018)) * step(0.001, wBase);
  float flatMask = (PIXEL > 0.0 ? stroke(dSeam, w) : fillw(dSeam - w * 0.55, 0.08)) * wOn;
  float mask = mix(softMask, flatMask, solidMode);

  float coreMask = mix(
    stroke(dSeam, w * (0.44 + 0.2 * p_pulse)),
    (PIXEL > 0.0 ? stroke(dSeam, w * 0.45) : fillw(dSeam - w * 0.26, 0.06)),
    solidMode
  ) * wOn;

  vec3 seamCol = mix(c0, c2, smoothstep(0.25, 0.75, sHash));
  vec3 col = mix(seamCol, c1, clamp(coreMask * (0.72 + 0.26 * wavePeak), 0.0, 1.0));

  float bound = 1.0 - smoothstep(0.90, 0.98, r);
  float finalA = mix(clamp(mask, 0.0, 1.0) * bound, step(0.5, flatMask) * step(r, 0.94), solidMode);
  return vec4(col, finalA);
}`,
});

/** Vivid multi-colour bloom waves swelling wide outward from every seam. */
export const seamBloom = defineShape({
  name: 'seam-bloom',
  about: 'Bright multi-colour waves blooming wide outward from interconnected seams: c0 primary, c1 secondary, c2 accent.',
  params: {
    radius: 0.88,
    density: 1.85,
    spread: 0.24,
    reach: 1,
    intensity: 1,
    phase: 0,
    solid: 0,
  },
  glsl: `${SHARED_SEAM}
vec4 shape(vec2 uv) {
  float solidMode = clamp(p_solid, 0.0, 1.0);
  vec4 f = seamField(uv, max(p_density, 0.6), p_phase, p_radius);
  float dSeam = f.x;
  float dSeam2 = f.y;
  float sHash = f.z;
  float env = f.w;
  float r = length(uv);

  float waveR = p_radius * clamp(p_reach, 0.0, 1.15);
  float front = 1.0 - smoothstep(waveR - 0.24, waveR + 0.02, r);
  // Billowing organic petal-like swell along each seam so the colour genuinely blooms outward.
  float lobe = 0.78 + 0.22 * sin((dSeam2 * p_density) * 6.2831853 + sHash * 6.2831853 - U * 4.2);
  float bloomW = p_spread * lobe * front * (0.25 + 0.75 * env);

  float t = clamp(dSeam / max(bloomW, 0.001), 0.0, 1.0);
  // Rotate all three colour roles symmetrically across seams so primary, secondary and accent each claim ~1/3.
  vec3 innerCol = sHash < 0.34 ? c0 : (sHash < 0.67 ? c1 : c2);
  vec3 outerCol = sHash < 0.34 ? c1 : (sHash < 0.67 ? c2 : c0);
  vec3 softCol = mix(innerCol, outerCol, smoothstep(0.08, 0.78, t));

  // Soft themes: lush radiant multi-colour bloom pouring wide off every seam with a rich inner surge.
  float innerSurge = pow(1.0 - t, 1.0);
  float outerWash = pow(clamp(1.0 - dSeam / max(bloomW * 1.5, 0.001), 0.0, 1.0), 1.95) * 0.58;
  float softA = clamp(max(innerSurge, outerWash) * p_intensity * env * front, 0.0, 1.0) * step(0.002, bloomW);

  // Flat themes: two bold cel-shaded bloom ribbons swelling outward and retracting cleanly without ghosting.
  float bOn = step(0.016, p_spread) * step(0.12, env * front);
  float outerBand = fillw(dSeam - bloomW * 0.78, 0.14) * bOn;
  float innerBand = fillw(dSeam - bloomW * 0.38, 0.10) * bOn;
  vec3 flatCol = mix(outerCol, innerCol, step(0.5, innerBand));

  vec3 col = mix(softCol, flatCol, solidMode);
  float bound = 1.0 - smoothstep(0.89, 0.98, r);
  float finalA = mix(softA * bound, step(0.5, outerBand) * step(r, 0.94), solidMode);
  return vec4(col, finalA);
}`,
});

/** Radiant star flares blooming at every triple junction where three seams intersect. */
export const seamNodes = defineShape({
  name: 'seam-nodes',
  about: 'Star-shaped radiant light flares aligned to the triple junctions of the seam network: c0 accent, c1 core, c2 primary.',
  params: {
    radius: 0.88,
    density: 1.85,
    nodeSize: 0.1,
    reach: 1,
    phase: 0,
    solid: 0,
  },
  glsl: `${SHARED_SEAM}
vec4 shape(vec2 uv) {
  float solidMode = clamp(p_solid, 0.0, 1.0);
  vec4 f = seamField(uv, max(p_density, 0.6), p_phase, p_radius);
  float d1 = f.x;
  float d2 = f.y;
  float sHash = f.z;
  float env = f.w;
  float r = length(uv);

  float waveR = p_radius * clamp(p_reach, 0.0, 1.15);
  float front = 1.0 - smoothstep(waveR - 0.15, waveR + 0.02, r);
  // Star-shaped distance centred at every triple junction, naturally pointing along the meeting seams.
  float dStar = (d1 + d2) * 0.65 + min(d1, d2) * 0.62;
  float sz = p_nodeSize * (0.76 + 0.38 * sHash) * front * (0.28 + 0.72 * env);

  float softMask = max(fillw(dStar - sz * 0.5, 0.12), EDGE * 0.85 * halo(max(dStar - sz * 0.44, 0.0), sz * 1.15 + 0.018)) * step(0.002, sz);
  float nOn = step(0.012, p_nodeSize) * step(0.12, env * front);
  float flatMask = (PIXEL > 0.0 ? stroke(dStar, sz * 1.12) : fillw(dStar - sz * 0.6, 0.1)) * nOn;

  float coreT = clamp(1.0 - dStar / max(sz * 0.55, 0.001), 0.0, 1.0);
  vec3 outerCol = mix(c0, c2, step(0.5, sHash));
  vec3 col = mix(outerCol, c1, smoothstep(0.18, 0.8, coreT));

  float bound = 1.0 - smoothstep(0.89, 0.98, r);
  float finalA = mix(clamp(softMask, 0.0, 1.0) * bound, step(0.5, flatMask) * step(r, 0.94), solidMode);
  return vec4(col, finalA);
}`,
});
