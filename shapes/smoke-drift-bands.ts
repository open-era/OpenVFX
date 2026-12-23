// Seamless looping stratified smoke bands shader for smoke.drift-bands.
// Draws distinct horizontal bands of drifting smoke suspended at staggered vertical levels,
// undulating smoothly with periodic multi-octave curl noise and open air lanes between strata.
// Soft themes (flat = 0) draw velvety feathered smoke ribbons; flat themes (flat = 1) draw opaque
// cel/pixel stratified bands with clean outlines and zero half-transparent ghosts.
import { defineShape } from '../core/define.ts';

export const smokeBandStrata = defineShape({
  name: 'smoke-band-strata',
  about: 'Stratified horizontal bands of drifting smoke separated by open air lanes that loop seamlessly.',
  params: {
    /** Number of horizontal bands stacked across the quad (1..6). */
    bands: 3,
    /** Vertical thickness multiplier for each band. */
    thickness: 1,
    /** Opacity / fullness of the smoke bands. */
    density: 1,
    /** Horizontal drift in whole periodic tile cycles per loop; rounded to an integer so U = 0 matches U = 1. */
    scroll: 1,
    /** Vertical undulation and curling eddy amplitude. */
    wave: 1,
    /** Horizontal pattern scale (higher = finer curls). */
    scale: 1,
    /** Vertical lane offset so stacked depth layers interleave cleanly. */
    offset: 0,
    /** Per-play phase offset (0..1). */
    phase: 0,
    /** Per-layer noise seed offset. */
    seed: 0,
    /** Dissolution factor animated from 1 to 0 on stop() so bands part and vanish cleanly. */
    thin: 1,
    /** Set to 1 on flat themes (fx.look.solid > 0) for opaque cel/pixel smoke bands with zero ghosts. */
    flat: 0,
  },
  glsl: `float sbHash(vec2 c, float per) {
  vec2 w = vec2(mod(c.x, per), mod(c.y, 32.0));
  return hash21(w + 19.3);
}
float sbNoise(vec2 p, float per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = sbHash(i, per);
  float b = sbHash(i + vec2(1.0, 0.0), per);
  float c = sbHash(i + vec2(0.0, 1.0), per);
  float d = sbHash(i + vec2(1.0, 1.0), per);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
vec4 shape(vec2 uv) {
  float nBands = clamp(floor(p_bands + 0.5), 1.0, 6.0);
  // Integer scroll cycles per loop guarantee U = 0 and U = 1 evaluate identically.
  float scBase = floor(p_scroll + 0.5);
  float scDir = scBase > 0.5 ? 1.0 : (scBase < -0.5 ? -1.0 : 0.0);
  float ang = 6.2831853 * (U + p_phase);
  float wx = uv.x * p_scale;

  // Soft vertical clamp near top/bottom edges so thick bands never hit the quad border.
  float yBorder = (1.0 - smoothstep(0.74, 0.96, abs(uv.y)));

  float maxBand = 0.0;
  float sumBand = 0.0;
  float bestCrest = 0.5;
  float bestCurl = 0.5;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float bandOn = step(fi + 0.5, nBands);

    float frac = nBands > 1.5 ? (fi / (nBands - 1.0)) * 2.0 - 1.0 : 0.0;
    // Slight organic spacing variation so bands never look mechanically ruled.
    float jitterY = sin(fi * 2.9 + p_seed * 7.3) * 0.055;
    float baseY = frac * 0.60 + p_offset + jitterY;

    // Slight integer parallax between odd and even bands while staying 100% seamless.
    float sc = scBase + (mod(fi, 2.0) > 0.5 ? scDir : 0.0);
    float bandPhase = p_phase + fi * 0.37 + p_seed * 0.61;

    // Three-octave horizontally periodic noise: broad drift billows, mid curls, fine wispy smoke eddies.
    float n1 = sbNoise(vec2(wx * 1.15 - sc * 6.0 * U + bandPhase * 6.0, fi * 2.7 + p_seed * 5.3 + 0.14 * sin(ang)), 6.0);
    float n2 = sbNoise(vec2(wx * 2.65 - sc * 12.0 * U + bandPhase * 12.0 + 3.1, fi * 4.9 + p_seed * 9.1 + 0.18 * cos(ang)), 12.0);
    float n3 = sbNoise(vec2(wx * 5.2 - sc * 24.0 * U + bandPhase * 24.0 + 6.7, uv.y * 3.8 + fi * 3.3 + p_seed * 11.7), 24.0);
    float curl = n1 * 0.52 + n2 * 0.32 + n3 * 0.16;

    // Sinusoidal laminar undulation + billowing smoke curl. When scroll is 0, a gentle standing sway keeps it alive.
    float wavePhase = uv.x * (2.1 + 0.45 * mod(fi, 3.0)) - sc * 6.2831853 * U + bandPhase * 6.2831853;
    float standSway = (1.0 - abs(scDir)) * 0.48 * sin(ang + fi * 1.9);
    float waveY = sin(wavePhase + standSway) * 0.085 * p_wave + (n1 - 0.5) * 0.18 * p_wave + (n2 - 0.5) * 0.08 * p_wave;
    float dy = uv.y - (baseY + waveY);

    // Stagger each band's horizontal centre and reach so the silhouette flows organically instead of forming a box.
    float bandShiftX = sin(fi * 2.35 + p_seed * 6.4) * 0.18;
    float bandReach = mix(0.76, 0.94, fract(fi * 0.41 + p_seed * 0.73));
    float localX = abs(uv.x - bandShiftX) / bandReach;
    float xEdge = (1.0 - smoothstep(0.32, 1.0, localX + (0.5 - n1) * 0.28));

    // Organic pinching and drifting breaks along each band so smoke separates into flowing wisps and billowing knots.
    float gapWave = sbNoise(vec2(wx * 0.95 - sc * 4.0 * U + bandPhase * 4.0 + 1.4, fi * 1.9 + p_seed * 3.7), 4.0);
    float streamMask = smoothstep(0.18, 0.76, gapWave * 0.58 + n1 * 0.28 + n2 * 0.14 + 0.18);

    // Middle bands are slightly fuller; outer bands taper into wispier tendrils.
    float centerWeight = 1.08 - 0.26 * abs(frac);
    float countFit = mix(1.08, 0.76, clamp((nBands - 2.0) / 3.0, 0.0, 1.0));
    float halfT = p_thickness * countFit * centerWeight * (0.068 + 0.082 * n1 + 0.036 * n2) * (0.48 + 0.52 * xEdge);

    // Real drifting smoke has a calmer laminar underside and loftier billowing curls along its upper edge.
    float asymDy = dy > 0.0 ? dy * 0.84 : dy * 1.18;
    float normD = abs(asymDy) / max(halfT, 0.014);
    float edgeWisp = (0.5 - n2) * 0.42 + (0.5 - n3) * 0.34;
    float profile = (1.0 - smoothstep(0.06, 1.42, normD + edgeWisp)) * xEdge * streamMask * yBorder * bandOn;

    if (profile > maxBand) {
      maxBand = profile;
      bestCrest = clamp(0.46 + dy / max(halfT * 1.55, 0.02), 0.0, 1.0);
      bestCurl = curl;
    }
    sumBand += profile * 0.62;
  }

  float field = mix(maxBand, min(1.0, sumBand), 0.38);

  if (p_flat > 0.5) {
    // Opaque stylized cel/pixel stratified smoke bands: crisp separation, 3-tone shading, zero ghosts.
    float thresh = mix(0.55, 0.25, clamp(p_density * 0.52, 0.0, 1.0)) + (1.0 - p_thin) * 0.68;
    float d = (thresh - field) * 0.86;
    float cover = fillw(d, 0.22) * step(0.24, p_thin);
    float upper = step(0.55, bestCrest * 0.62 + bestCurl * 0.42);
    float lower = step(bestCrest, 0.38 - (bestCurl - 0.5) * 0.14);
    vec3 col = mix(c0, c1, upper * 0.78);
    col = mix(col, c2, lower * 0.80);
    float inkScale = mix(1.9, 1.32, clamp(p_thin, 0.0, 1.0));
    return vec4(inked(col, d * inkScale), cover);
  }

  // Soft-theme velvety drifting smoke bands: rich billowing core + feathery wispy mist edges.
  float body = smoothstep(0.09, 0.66, field);
  float veil = smoothstep(0.01, 0.46, field) * 0.46;
  float smoke = clamp(body * 0.78 + veil, 0.0, 1.0);
  float cover = clamp(smoke * (0.48 * p_density + 0.17) * p_thin, 0.0, 0.78);

  vec3 col = mix(c2, c0, smoothstep(0.16, 0.60, bestCrest * 0.60 + bestCurl * 0.44));
  col = mix(col, c1, smoothstep(0.48, 0.88, bestCrest * 0.58 + bestCurl * 0.48) * 0.80);
  return vec4(col, cover);
}`,
});
