// Screen-space shapes for screen.slow-zoom-blurred-edges:
// a slow push-in lens warp whose margins soften with distance from the centre,
// a velvety defocused border, a soft focus rim and out-of-focus bokeh discs.
import { defineShape } from '../core/define.ts';

// Rounded screen frame measured inward from the edge, in half-screen heights: 0 at the border,
// 1 at the centre, negative at the trimmed corners. The wave gives the soft-focus field an
// organic, slowly drifting inner boundary shared by the border, rim and orbs.
const frame = `
float bandInset(vec2 q, float round) {
  vec2 d = abs(q) - (vec2(ASPECT, 1.0) - vec2(round));
  return -(length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - round);
}
float borderWave(float ang, float drift) {
  return 1.0 + 0.055 * sin(ang * 3.0 + drift * 1.05) + 0.032 * sin(ang * 7.0 - drift * 0.8 + 1.3);
}
float cloudWave(float ang, float drift) {
  return 1.0 + 0.072 * sin(ang * 9.0 + drift * 1.3) + 0.042 * sin(ang * 15.0 - drift * 0.9 + 0.7);
}`;

/**
 * Slow dolly push-in over the scene picture, with a soft multi-tap lens smear that grows with
 * distance from the centre. The mean sample sits closer to the centre by the push-in factor,
 * while the sample span spreads along a slowly turning tangent so the margin diffuses softly
 * instead of drawing radial speed lines.
 */
export const slowZoomLens = defineShape({
  name: 'slow-zoom-lens',
  about: 'A slow push-in warp that smears the margins softly out of focus while the centre stays sharp.',
  params: { pull: 0, soft: 0, swirl: 0, clear: 0.55, drift: 0 },
  warp: true, taps: 15,
  glsl: `vec2 warp(vec2 uv) {
  if (p_pull <= 0.0004) return vec2(0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float r = max(length(q), 0.0001);
  // Mean sample sits closer to the centre by the push-in factor: slow camera magnification.
  vec2 ray = q * (0.5 / (1.0 + p_pull) - 0.5);
  vec2 a = q / vec2(ASPECT, 1.0);
  float edge = smoothstep(p_clear, 1.0, length(a));
  float turn = p_swirl * 0.62 * edge + p_soft * edge * 0.32 * (vnoise(q * 2.6 + p_drift) - 0.5);
  float cs = cos(turn);
  float sn = sin(turn);
  vec2 off = vec2(ray.x * cs - ray.y * sn, ray.x * sn + ray.y * cs);
  vec2 tangent = vec2(-q.y, q.x) / r;
  float spread = p_soft * edge * (0.55 + 0.45 * vnoise(q * 3.4 - p_drift * 0.7));
  off += tangent * spread * length(ray) * 0.5;
  return off;
}`,
});

/**
 * The blurred border: a cropped-corner soft-focus field whose falloff and inner boundary undulate
 * slowly as the margin tightens with the push-in. Soft themes show a velvety haze with luminous
 * accent bloom; flat themes show an ink-outlined frame band with a crisp accent seam.
 */
export const softMargin = defineShape({
  name: 'slow-zoom-margin',
  about: 'A soft-focus border c0 primary fading to c1 secondary at the frame, with c2 accent bloom along the inner boundary.',
  params: { depth: 0.44, feather: 0.45, haze: 0.6, drift: 0, corner: 0.42 },
  glsl: `${frame}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 a = q / vec2(ASPECT, 1.0);
  float ang = atan(a.y, a.x + 0.00001);
  float wave = borderWave(ang, p_drift);
  float depth = max(p_depth, 0.02) * wave;
  float feather = clamp(p_feather, 0.05, 0.95);
  float inset = bandInset(q, p_corner);
  float cloud = 0.62 * vnoise(q * 2.2 + p_drift * 0.8) + 0.38 * vnoise(q * 4.9 - p_drift * 0.55 + vec2(3.1, 1.7));
  float hard = step(0.00001, PIXEL);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  // Soft themes: a velvety defocus falloff with a cloudy lens bloom.
  float soft = 1.0 - smoothstep(depth * (1.0 - feather), depth + 0.035, inset);
  float bloom = halo(abs(inset - depth * 0.8), depth * 0.62 + 0.03);
  vec3 softCol = mix(c0, c1, smoothstep(0.08, 0.78, inset / max(depth, 0.04)));
  softCol = mix(softCol, c2, clamp(0.72 * bloom + 0.22 * cloud, 0.0, 0.85));
  float softA = clamp(p_haze * soft * (0.66 + 0.34 * cloud) * (0.74 + 0.3 * bloom), 0.0, 0.92);

  // Flat themes: a scalloped, cloud-edged soft-focus band in three tones with an inked inner edge.
  float flatDepth = depth * cloudWave(ang, p_drift);
  float bandD = inset - flatDepth * 0.92;
  float fillBand = fillw(bandD, 0.35);
  float midMask = fillw(inset - flatDepth * 0.78, 0.3);
  float outerMask = fillw(inset - flatDepth * 0.52, 0.3);
  vec3 flatCol = c1;
  flatCol = mix(flatCol, c0, midMask * (1.0 - outerMask));
  flatCol = mix(flatCol, c2, fillBand * (1.0 - midMask));
  flatCol = inked(flatCol, bandD);

  float alpha = mix(softA, fillBand, cel);
  if (alpha <= 0.004) return vec4(0.0);
  return vec4(mix(softCol, flatCol, cel), alpha);
}`,
});

/**
 * The focus boundary: a soft luminous rim where the clear centre gives way to the blurred border,
 * with a slow grain of light across it. A thin inked ribbon in the flat themes.
 */
export const focusRim = defineShape({
  name: 'slow-zoom-rim',
  about: 'A softly glowing boundary of c2 accent and c0 primary where the sharp centre meets the blur; an inked ribbon in flat styles.',
  params: { depth: 0.44, feather: 0.45, drift: 0, strength: 0.55, corner: 0.42 },
  glsl: `${frame}
vec4 shape(vec2 uv) {
  if (p_strength <= 0.003) return vec4(0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  vec2 a = q / vec2(ASPECT, 1.0);
  float ang = atan(a.y, a.x + 0.00001);
  float depth = max(p_depth, 0.02) * borderWave(ang, p_drift);
  float feather = clamp(p_feather, 0.05, 0.95);
  float inset = bandInset(q, p_corner);
  float line = inset - depth;
  float grain = 0.55 + 0.45 * vnoise(q * 3.1 + p_drift * 0.9 + vec2(5.3, 2.7));
  float hard = step(0.00001, PIXEL);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  // Soft themes: a blurred luminous boundary with a wider veil.
  float w = (0.032 + depth * 0.3 * feather) * (0.75 + 0.35 * grain);
  float core = exp(-(line * line) / max(w * w, 0.0002));
  float veil = halo(abs(line), w * 2.6 + 0.05) * 0.4;
  vec3 softCol = mix(c1, c2, smoothstep(0.2, 0.85, core));
  softCol = mix(softCol, c0, 0.66 * core * grain);
  float softA = clamp(p_strength * (0.86 * core * (0.7 + 0.3 * grain) + veil), 0.0, 0.95);

  // Flat themes: a clean ink-outlined ribbon hugging the clear window.
  float lineFlat = inset - depth * cloudWave(ang, p_drift);
  float wf = max(0.045, depth * 0.16);
  float d = abs(lineFlat + wf * 0.5) - wf * 0.5;
  float flatMask = mix(fillw(d, 0.12), step(d, 0.0), hard);
  vec3 flatCol = mix(c2, c0, 0.45 * fillw(lineFlat + wf * 0.72, 0.12));
  flatCol = inked(flatCol, d);
  float flatA = flatMask * 0.96;

  float alpha = mix(softA, flatA, cel);
  if (alpha <= 0.004) return vec4(0.0);
  return vec4(mix(softCol, flatCol, cel), alpha);
}`,
});

/**
 * Out-of-focus light discs riding the blurred border: soft photographic bokeh in the soft themes,
 * flat inked discs in primary and accent for the flat themes, slowly drifting around the frame.
 */
export const edgeOrbs = defineShape({
  name: 'slow-zoom-orbs',
  about: 'Out-of-focus bokeh discs drifting in the blurred margin: c0 primary and c2 accent with c1 secondary rims in flat styles.',
  params: { count: 6, size: 1, depth: 0.44, drift: 0, strength: 0.78 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_count < 0.5 || p_strength <= 0.003) return vec4(0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float depth = max(p_depth, 0.02);
  float hard = step(0.00001, PIXEL);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float soft = 0.0;
  float w0 = 0.0;
  float w2 = 0.0;
  vec3 flatCol = c0;
  float flatA = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float lane = fract(fi * 0.618 + PLAY * 3.7);
    float phase = fi * 2.399963 + p_drift * (0.55 + 0.25 * lane);
    float breathe = 0.5 + 0.5 * sin(p_drift * 0.9 + fi * 1.9 + PLAY * 5.0);
    float insetI = depth * (0.22 + 0.58 * lane + 0.12 * breathe);
    vec2 dir = vec2(cos(phase) * ASPECT, sin(phase));
    vec2 c = dir * (1.0 - insetI / max(length(dir), 0.001));
    float rad = min(depth * p_size * (0.14 + 0.24 * lane) * (0.82 + 0.36 * breathe), 0.28);
    float d = length(q - c) - rad;
    float isAcc = step(0.5, fract(fi * 0.37 + PLAY * 2.3));

    // Soft themes: photographic circle of confusion with a bright caustic rim.
    float rimW = max(0.03, rad * 0.42);
    float disc = exp(-max(d, 0.0) / max(0.04, rad * 0.5)) * (0.42 + 0.4 * smoothstep(rad * 0.35, -rad * 0.15, d));
    float caustic = exp(-(d * d) / max(rimW * rimW, 0.0008)) * 0.5;
    float orb = clamp(disc + caustic, 0.0, 1.0) * on;
    soft = max(soft, orb);
    w0 += orb * (1.0 - isAcc);
    w2 += orb * isAcc;

    // Flat themes: clean inked discs in primary and accent.
    float vis = step(0.03, rad);
    float discF = mix(fillw(d, 0.3), step(d, 0.0), hard) * vis;
    float orbA = discF * on;
    vec3 orbCol = mix(c0, c2, isAcc);
    orbCol = inked(orbCol, d);
    flatCol = mix(flatCol, orbCol, orbA);
    flatA = max(flatA, orbA);
  }
  vec3 softCol = mix(c0, c2, w2 / max(w0 + w2, 0.001));
  float softA = clamp(soft * p_strength, 0.0, 0.92);

  float alpha = mix(softA, flatA, cel);
  if (alpha <= 0.004) return vec4(0.0);
  return vec4(mix(softCol, flatCol, cel), alpha);
}`,
});
