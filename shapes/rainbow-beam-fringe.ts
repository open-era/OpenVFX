// Chromatic dispersion fringe around a stage spotlight beam: spectral bands running down both cone walls,
// wrapping around the floor pool rim, over a clean light shaft and floor pool.
//
// Every colour is derived from the layer's three role colours (c0, c1, c2): they set the brightness, chroma
// and starting hue of the spectrum, and a turn around the grey axis sweeps the rest of the hue wheel without
// any fixed colour. A one-colour recolour keeps a single tint; a list of colours re-hues each band.
import { defineShape } from '../core/define.ts';

// Hue wheel built from the layer's role colours. `t` is in turns (1.0 sweeps the full spectrum once).
const SPECTRUM = `
vec3 fringeSpectrum(float t) {
  vec3 base = mix(mix(c0, c1, 0.45), c2, 0.32);
  float hi = max(base.r, max(base.g, base.b));
  float lo = min(base.r, min(base.g, base.b));
  float chroma = hi - lo;
  float turn = 6.2831853 * t;
  vec3 plane = base - vec3((base.r + base.g + base.b) * 0.33333333);
  vec3 turned = plane * cos(turn) + (plane.brg - plane.gbr) * (sin(turn) * 0.57735027);
  float tlo = min(turned.r, min(turned.g, turned.b));
  float thi = max(turned.r, max(turned.g, turned.b));
  vec3 col = vec3(lo) + (turned - tlo) * (chroma / max(thi - tlo, 0.0001));
  float lum = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;
  return clamp(mix(vec3(lum), col, 1.42), 0.0, 1.0);
}
`;

/**
 * The light shaft of an overhead spotlight cone, from its rig at the top of the quad down to the floor.
 * Crisp hard-edged shaft and side rails in flat themes; soft translucent light with a gather at the floor in soft themes.
 */
export const rainbowBeam = defineShape({
  name: 'rainbow-beam',
  about: 'The light shaft of a stage spotlight cone falling from an overhead rig onto the origin.',
  params: {
    /** Half-width of the cone at its base on the floor, in effect units. */
    baseW: 1.25,
    /** Half-width of the cone at its top rig as a share of baseW. */
    topRatio: 0.22,
    /** Height of the cone above the origin, in effect units. */
    height: 3.8,
    /** Width multiplier (1 standing, animated to 0 on stop so the cone narrows away). */
    narrow: 1,
    /** Interior light strength (in flat themes, how wide the solid central shaft is). */
    fill: 0.45,
    /** Brightness of the highlighted wall rims. */
    rim: 1,
    /** Soft ceiling fade start height as a share of the cone height. */
    topFade: 0.64,
    /** Gentle brightness wave travelling down the shaft (0 holds still). */
    shimmer: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float H = max(p_height, 0.1);
  float v = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float y = v * H;
  float SX = max(SIZE.x, 0.1);
  float invW = 1.0 / max(SIZE.x, 0.15);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float narrow = clamp(p_narrow, 0.0, 1.25);
  float halfW = mix(p_baseW, p_baseW * p_topRatio, v) * narrow;
  float ax = abs(uv.x * SX);
  float dSide = ax - halfW;
  float dCone = max(dSide, max(-y, y - H));
  float dUv = dCone * invW;
  float hum = 1.0 + p_shimmer * 0.10 * sin(6.2831853 * (v * 1.5 + U));

  if (EDGE <= 0.2) {
    float d = max(max(dCone, y - H * 0.94), 0.08 - y);
    float dUvF = d * invW;
    float body = fillw(dUvF, 0.14) * step(px, halfW * invW);
    float wallF = 1.0 - smoothstep(0.0, 0.42, max(0.0, -dSide) / max(halfW, 0.02));
    vec3 col = mix(c0, c1, clamp(0.16 + 0.30 * p_fill + 0.42 * wallF * clamp(p_rim, 0.0, 2.0), 0.0, 0.88));
    col = mix(col, c2, 0.16 * (1.0 - v));
    return vec4(inked(col, dUvF), body);
  }

  float soft = smoothstep(0.15, 0.5, EDGE);
  float cov = fillw(dUv, 0.14) * step(px * 1.2, halfW * invW);
  float topStart = mix(0.86, clamp(p_topFade, 0.35, 0.85), soft);
  float ceiling = 1.0 - smoothstep(topStart, 0.97, v);
  float quadGuard = (1.0 - smoothstep(0.92, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.92, 0.99, abs(uv.y)));
  float wallDist = max(0.0, -dSide);
  float rimW = max(halfW * 0.20, 0.025);
  float rimSoft = exp(-wallDist / rimW);
  float rimFlat = 1.0 - smoothstep(rimW * 0.6, rimW * 1.05, wallDist);
  float rimF = mix(rimFlat, rimSoft, soft) * smoothstep(-0.02, 0.06, v);
  float gather = 0.60 + 0.40 * (1.0 - v * 0.7);
  float baseA = clamp(p_fill * gather, 0.10, 0.85);
  float rimBoost = rimF * 0.34 * clamp(p_rim, 0.0, 2.5);
  float botBlend = smoothstep(0.02, 0.22, v);
  float a = clamp((baseA + rimBoost) * hum, 0.0, 0.92) * cov * ceiling * botBlend * quadGuard;
  float hotMix = clamp(0.12 + rimF * 0.50 * clamp(p_rim, 0.0, 2.5) + (1.0 - v) * 0.14, 0.0, 0.72);
  vec3 col = mix(mix(c0, c1, hotMix), c2, 0.18 * (1.0 - v));
  return vec4(col, a);
}`,
});

/**
 * Spectral dispersion bands hugging both side walls of the spotlight cone, from just inside the beam edge
 * outward. In flat themes they are crisp opaque ink-outlined stripes; in soft themes they are feathered glow bands.
 */
export const fringeBeam = defineShape({
  name: 'rainbow-fringe-beam',
  about: 'Rainbow dispersion bands tracing both edges of a spotlight cone from top to floor.',
  params: {
    /** Half-width of the cone at its base on the floor, in effect units. */
    baseW: 1.25,
    /** Half-width of the cone at its top rig as a share of baseW. */
    topRatio: 0.22,
    /** Height of the cone above the origin, in effect units. */
    height: 3.8,
    /** Width multiplier (animated to 0 on stop so the fringe closes with the cone). */
    narrow: 1,
    /** Radial width of the fringe outside each wall as a share of the local beam half-width. */
    spread: 0.35,
    /** Number of full spectral sweeps across the fringe width. */
    turns: 1,
    /** Brightness of the fringe. */
    strength: 1,
    /** Amplitude of the brightness wave travelling down the fringe (0 holds still). */
    shimmer: 0.5,
  },
  glsl: `${SPECTRUM}
vec4 shape(vec2 uv) {
  float H = max(p_height, 0.1);
  float v = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float y = v * H;
  float SX = max(SIZE.x, 0.1);
  float halfW = mix(p_baseW, p_baseW * p_topRatio, v) * clamp(p_narrow, 0.0, 1.25);
  float ax = abs(uv.x * SX);
  float inner = halfW * 0.92;
  float outer = halfW * (1.0 + max(p_spread, 0.02));
  float span = max(outer - inner, 0.02);
  float s = (ax - inner) / span;
  float turns = clamp(p_turns, 0.1, 3.0);
  float shimmer = 1.0 + p_shimmer * 0.30 * sin(6.2831853 * (v * 1.5 + U));

  if (EDGE <= 0.2) {
    float bands = max(2.0, floor(6.0 * turns + 0.5));
    float bi = floor(clamp(s, 0.0, 0.9999) * bands);
    float t = ((bi + 0.5) / bands) * turns;
    vec3 col = fringeSpectrum(t) * (0.92 + 0.08 * shimmer);
    float dBand = max(inner - ax, ax - outer);
    float dTop = y - H * 0.93;
    float dBot = 0.10 - y;
    float d = max(dBand, max(dTop, dBot));
    float sc = 1.0 / max(0.5 * (SX + H * 0.5), 0.1);
    float dUv = d * sc;
    return vec4(inked(col, dUv), fillw(dUv, 0.14));
  }

  float t = clamp(s, 0.0, 1.0) * turns;
  vec3 col = fringeSpectrum(t);
  float env = smoothstep(-0.08, 0.10, s) * (1.0 - smoothstep(0.66, 1.0, s));
  float top = 1.0 - smoothstep(0.78, 0.985, v);
  float bot = smoothstep(0.02, 0.10, v);
  float a = env * top * bot * clamp(p_strength, 0.0, 2.0) * 0.88 * shimmer;
  return vec4(col, clamp(a, 0.0, 0.96));
}`,
});

/**
 * The floor junction of the spectral fringe: rainbow bands wrapping around the pool rim on the ground.
 * Use with space: 'ground'.
 */
export const fringePool = defineShape({
  name: 'rainbow-fringe-pool',
  about: 'Rainbow dispersion bands wrapping around the rim of a spotlight floor pool. Use with space: "ground".',
  params: {
    /** Inner radius of the fringe ring in quad uv units (the pool edge). */
    inner: 0.65,
    /** Outer radius of the fringe ring in quad uv units (keep under 0.9 so the quad edge stays clear). */
    outer: 0.88,
    /** Number of full spectral sweeps across the ring width. */
    turns: 1,
    /** Brightness of the ring. */
    strength: 1,
    /** Amplitude of the slow wave travelling around the ring (0 holds still). */
    shimmer: 0.5,
  },
  glsl: `${SPECTRUM}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float R1 = clamp(p_outer, 0.08, 0.94);
  float R0 = clamp(p_inner, 0.04, R1 - 0.02);
  float span = max(R1 - R0, 0.02);
  float s = (r - R0) / span;
  float ang = atan(uv.y, uv.x);
  float turns = clamp(p_turns, 0.1, 3.0);
  float shimmer = 1.0 + p_shimmer * 0.32 * sin(6.2831853 * (2.0 * U) - ang * 2.0 + 0.6);

  if (EDGE <= 0.2) {
    float bands = max(2.0, floor(6.0 * turns + 0.5));
    float bi = floor(clamp(s, 0.0, 0.9999) * bands);
    float t = ((bi + 0.5) / bands) * turns;
    vec3 col = fringeSpectrum(t) * (0.92 + 0.08 * shimmer);
    float dRing = max(R0 - r, r - R1);
    return vec4(inked(col, dRing), fillw(dRing, 0.14));
  }

  float t = clamp(s, 0.0, 1.0) * turns;
  vec3 col = fringeSpectrum(t);
  float env = smoothstep(-0.10, 0.10, s) * (1.0 - smoothstep(0.76, 1.0, s));
  float a = env * clamp(p_strength, 0.0, 2.0) * 0.95 * shimmer;
  return vec4(col, clamp(a, 0.0, 0.97));
}`,
});

/**
 * The bright floor pool of the spotlight at the origin. Use with space: 'ground'.
 */
export const rainbowPool = defineShape({
  name: 'rainbow-beam-pool',
  about: 'A spotlight floor pool with a hot centre and bright rim. Use with space: "ground".',
  params: {
    /** Pool radius in quad uv units. */
    radius: 0.65,
    /** Interior fill strength in soft themes. */
    fill: 0.55,
    /** Amplitude of the gentle breathing shimmer (0 holds still). */
    shimmer: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = clamp(p_radius, 0.05, 0.94);
  float d = r - R;
  float hot = 1.0 - smoothstep(0.0, R, r);
  float q = (r - R * 0.93) / max(R * 0.09, 0.02);
  float rim = exp(-q * q);
  float shimmer = 1.0 + 0.07 * p_shimmer * sin(6.2831853 * (2.0 * U));

  if (EDGE <= 0.2) {
    vec3 col = mix(c0, c1, clamp(0.20 + 0.50 * hot + 0.30 * rim, 0.0, 1.0));
    col = mix(col, c2, 0.18 * (1.0 - hot));
    return vec4(inked(col, d), fillw(d, 0.16));
  }

  vec3 col = mix(c0, c1, clamp(0.18 + 0.52 * hot + 0.30 * rim, 0.0, 1.0));
  col = mix(col, c2, 0.22 * (1.0 - hot));
  float cov = fillw(d, 0.6);
  float a = cov * clamp(p_fill * (0.52 + 0.48 * hot), 0.0, 0.92) * (0.94 + 0.06 * shimmer);
  return vec4(col, clamp(a, 0.0, 0.95));
}`,
});
