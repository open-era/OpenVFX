import { defineShape } from '../core/index.ts';

/** The dark circular face the score digits sit on, with a bright rim and a soft outer glow; no ink outline. */
export const scoreDialPlate = defineShape({
  name: 'score-dial-plate',
  about:
    'A shaded circular plate with a bright rim and soft outer glow, no ink outline (c0 shaded face, c1 rim, c2 centre ' +
    'glint). Put it behind a dial of ticks and a score number.',
  params: {
    /** Plate radius as a share of its quad half-size. */
    radius: 0.7,
    /** Width of the bright rim band as a share of the quad half-size. */
    rim: 0.06,
    /** 1 for flat styles with a hard edge and no glow; 0 for soft glowing styles. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float S = clamp(p_solid, 0.0, 1.0);
  float rim = smoothstep(p_radius - p_rim, p_radius - p_rim * 0.2, r);
  vec3 face = c0 * mix(0.26, 0.46, smoothstep(0.0, p_radius, r));
  face = mix(face, c1, rim * 0.85);
  face = mix(face, c2, smoothstep(p_radius * 0.26, 0.0, r) * 0.16);
  float glow = (1.0 - S) * EDGE * 0.42 * halo(max(d, 0.0), 0.14);
  float a = max(fillw(d, 0.7), glow);
  return vec4(face, clamp(a, 0.0, 1.0));
}`,
});

/** An open dial arc of tick marks that light in order, with a filled inner track and a hot head tick. */
export const scoreTickDial = defineShape({
  name: 'score-tick-dial',
  about:
    'An open gauge arc of tick marks that light one by one along an inner track, with a hot head tick (c0 lit tick ' +
    'and lit track, c1 unlit tick and track, c2 hot head). Animate lit up to the tick count and hot as a decaying pulse.',
  params: {
    /** Number of tick marks around the arc, rounded. */
    ticks: 9,
    /** Continuous count of lit ticks, 0 to ticks. */
    lit: 0,
    /** Heat of the newest lit tick, 0 to 1, for its grow and flash. */
    hot: 0,
    /** Arc span as a share of a full turn, centred on the top. */
    span: 0.76,
    /** Length of each tick mark as a share of the dial half-size. */
    len: 0.24,
    /** Half-thickness of each tick mark as a share of the dial half-size. */
    weight: 0.03,
    /** 1 for flat styles with hard edges and no halo; 0 for soft glowing styles. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  const float PI = 3.14159265;
  float N = max(2.0, floor(p_ticks + 0.5));
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float halfSpan = PI * clamp(p_span, 0.05, 0.95);
  // d is the angle from 12 o'clock, positive to the left.
  float d = mod(ang + PI * 0.5, TAU) - PI;
  // t runs 0 at the left end of the arc to 1 at the right end, clockwise over the top.
  float t = clamp((halfSpan - d) / (2.0 * halfSpan), 0.0, 1.0);
  float soft = (1.0 - S) * EDGE;

  // Inner progress track: an unlit arc in c1 with the part up to the newest lit tick in c0.
  float rTrack = 0.885 - p_len - 0.068;
  float wT = max(0.014, p_weight * 0.66);
  float dTrack = max(abs(r - rTrack) - wT, (abs(d) - halfSpan) * r);
  float baseTrack = fillw(dTrack, 0.05);
  float tEnd = clamp((p_lit - 1.0) / max(1.0, N - 1.0), 0.0, 1.0);
  float dLit = max(dTrack, (t - tEnd) * 2.0 * halfSpan * r);
  float litTrack = fillw(dLit, 0.05);
  vec3 trackCol = mix(c1, c0, clamp(litTrack, 0.0, 1.0));
  float trackHalo = soft * 0.4 * halo(max(dLit, 0.0), 0.06);

  // Nearest tick mark in the local frame of the tick's own angle.
  float f = t * (N - 1.0);
  float idx = clamp(floor(f + 0.5), 0.0, N - 1.0);
  float spanStep = 2.0 * halfSpan / max(1.0, N - 1.0);
  float dIdx = halfSpan - idx * spanStep;
  float dd = d - dIdx;
  float xr = r * cos(dd);
  float yt = r * sin(dd);
  float major = max(step(mod(idx + 0.1, 4.0), 0.25), step(N - 1.5, idx));
  float litAmt = clamp(p_lit - idx, 0.0, 1.0);
  float headIdx = clamp(floor(p_lit - 0.0001), 0.0, N - 1.0);
  float head = step(0.01, p_lit) * step(abs(idx - headIdx), 0.5);
  float heat = head * clamp(p_hot, 0.0, 1.0);
  float rOut = 0.885 - (1.0 - major) * 0.024 + 0.03 * heat;
  float rIn = 0.885 - p_len * (0.72 + 0.28 * litAmt);
  float wHalf = p_weight * (0.78 + 0.22 * litAmt) * (0.9 + 0.24 * major) * (1.0 + 0.75 * heat);
  float dx = max(rIn - xr, xr - rOut);
  float dy = abs(yt) - wHalf;
  float dTick = max(dx, dy);
  float tickCov = fillw(dTick, 0.07);
  vec3 tickCol = mix(mix(c1, c0, smoothstep(0.0, 1.0, litAmt)), c2, 0.9 * heat);
  float tickHalo = soft * 0.85 * halo(max(dTick, 0.0), 0.08) * (0.22 * litAmt + heat);

  float solidCov = max(baseTrack, tickCov);
  float glow = max(trackHalo, tickHalo);
  float cov = clamp(max(solidCov, glow), 0.0, 1.0);
  vec3 col = mix(trackCol, tickCol, tickCov);
  vec3 glowCol = mix(c0, c2, clamp(heat * 1.2, 0.0, 1.0));
  col = mix(glowCol, col, smoothstep(0.0, 0.35, solidCov));
  return vec4(col, cov);
}`,
});

/** A flat starburst with a short inner disc and no ink outline, for the moment a counter settles. */
export const scoreSettleBurst = defineShape({
  name: 'score-settle-burst',
  about:
    'A clean starburst of uneven spikes with no ink outline (c1 at the core through c0 on the spikes, c2 at the tips). ' +
    'Shrink its size to zero to close it cleanly in every style.',
  params: {
    /** Number of spikes around the star, rounded. */
    spikes: 9,
    /** Narrowness of the spikes: higher is sharper. */
    sharp: 2.1,
    /** Radius of the solid inner disc as a share of the star. */
    inner: 0.24,
    /** How much individual spikes differ in length, 0 to 1. */
    jitter: 0.22,
  },
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / TAU;
  float N = max(3.0, floor(p_spikes + 0.5));
  float cell = floor(turn * N + SEED);
  float s = abs(fract(turn * N + SEED) - 0.5) * 2.0;
  float vary = 1.0 - p_jitter * hash21(vec2(cell, floor(SEED * 71.0)));
  float edge = 0.92 * mix(p_inner, vary, pow(1.0 - s, p_sharp));
  float d = r - edge;
  vec3 col = mix(c1, c0, smoothstep(p_inner * 0.5, 0.9, r));
  col = mix(col, c2, smoothstep(0.72, 0.92, r) * 0.45);
  return vec4(col, fill(d));
}`,
});

/** A flat ring with a soft outer halo and no ink outline, for a settling pulse around a dial. */
export const scoreSettleRing = defineShape({
  name: 'score-settle-ring',
  about:
    'A clean flat ring shading from c1 at its inner rim to c0 at its outer rim and halo, with no ink outline. Animate ' +
    'its radius outward and width to zero so it closes cleanly in every style.',
  params: {
    /** Ring radius as a share of the dial half-size. */
    radius: 0.7,
    /** Band thickness as a share of the dial half-size; 0 draws nothing. */
    width: 0.08,
    /** Strength of the soft outer halo in soft styles. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - p_radius) - p_width * 0.5;
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), p_width * 0.9 + 0.015));
  vec3 col = mix(c1, c0, clamp(d / max(p_width, 0.001) + 0.5, 0.0, 1.0));
  return vec4(col, a);
}`,
});
