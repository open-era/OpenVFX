import { defineShape } from '../core/define.ts';

/** A radial pool of lamp light: a soft falloff in soft themes, a crisp two-tone disc in flat themes. */
export const lampHalo = defineShape({
  name: 'lamp-halo',
  about: 'A radial pool of lamp light: a soft falloff in soft themes and a crisp solid two-tone disc in flat themes.',
  params: { radius: 0.95, power: 1.9, inner: 0.34, flatScale: 0.62, ring: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = min(p_radius, 0.95);
  if (EDGE > 0.2) {
    float x = clamp(1.0 - r / rad, 0.0, 1.0);
    return vec4(mix(c0, c1, x * x), pow(x, p_power));
  }
  // Flat themes: a compact crisp halo, either a ring around a core or a two-tone disc.
  float rr = rad * p_flatScale;
  if (p_ring > 0.5) {
    float ringD = abs(r - rr * 0.86) - rr * 0.2;
    float coreD = r - rr * 0.44;
    float d = min(ringD, coreD);
    vec3 col = coreD < 0.0 ? c1 : c0;
    return vec4(inked(col, d), fill(d));
  }
  float d = r - rr;
  float di = r - rr * p_inner;
  vec3 col = di < 0.0 ? c1 : c0;
  return vec4(inked(col, d), fill(d));
}`,
});

/** A railway track strip lying on the ground: gravel bed, sleepers across, two rails along it and a red glint near the lamp. */
export const railTrack = defineShape({
  name: 'rail-track',
  about: 'A railway track strip on the ground: sleepers across a gravel bed, two rails along it and a lamp glint on the steel.',
  params: { lampU: 0, glow: 1, salt: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // uv.x runs along the track (-1 .. 1), uv.y across it. The lamp sits at p_lampU along the track.
  float across = abs(uv.y);
  float period = 0.2857;
  float sp = fract((uv.x + p_salt * 0.53) / period + 0.5);
  float tieD = max((abs(sp - 0.5) - 0.15) * period, across - 0.66);
  float tie = fillw(tieD, 0.35);
  float railD = across - 0.40;
  float rail = stroke(railD, 0.052);
  float bed = fillw(across - 0.78, 0.4);
  float ends = smoothstep(-1.0, -0.82, uv.x) * (1.0 - smoothstep(0.82, 1.0, uv.x));
  float grit = 0.58 + 0.42 * fbm(vec2(uv.x * 8.5 + p_salt * 11.0, uv.y * 4.5 - p_salt * 3.0));
  float dU = (uv.x - p_lampU) * 1.35;
  float lit = clamp(p_glow, 0.0, 1.0) * exp(-dU * dU) * ends;
  vec3 bedCol = mix(c0, c1, 0.14) * (0.52 + 0.34 * grit);
  bedCol = mix(bedCol, c2, lit * 0.34);
  vec3 tieCol = mix(c0, c1, 0.28) * (0.62 + 0.26 * grit) + c2 * lit * 0.32;
  vec3 railCol = mix(mix(c0, c1, 0.5), c1, 0.35 + 0.65 * lit);
  railCol = mix(railCol, c2, lit * lit * 0.85);
  vec3 col = mix(bedCol, tieCol, tie);
  col = mix(col, railCol, rail);
  float a = max(max(bed * (0.85 + 0.15 * grit), tie), rail) * ends;
  if (EDGE > 0.2) {
    float haloA = halo(abs(railD) - 0.052, 0.34) * lit * 0.55;
    col = mix(col, c2, clamp(haloA, 0.0, 1.0) * 0.6);
    a = max(a, haloA * ends);
  }
  return vec4(col, a * ends);
}`,
});

/** A ragged dark veil lying across the ground from the right, its uneven leading edge swallowing the track. */
export const shadowVeil = defineShape({
  name: 'shadow-veil',
  about: 'A ragged dark veil rolling over the ground from one side, its uneven soft edge swallowing what lies ahead.',
  params: { front: 0.2, width: 0.12, salt: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  // Shadow covers uv.x > edge; p_front is the middle of its ragged leading edge.
  float rag = fbm(vec2(uv.y * 3.6 + p_salt * 7.0, 2.3 + p_salt)) - 0.5;
  float rag2 = vnoise(vec2(uv.y * 9.0 + p_salt * 3.0, 5.1)) - 0.5;
  float w = max(p_width, 0.02);
  float edge = p_front + (rag * 1.5 + rag2 * 0.4) * w;
  float d = uv.x - edge;
  // Keep the veil inside its own quad: taper across the band and at the far end.
  if (EDGE > 0.2) {
    float a = smoothstep(-0.55 * w, 0.55 * w, d);
    float mott = 0.86 + 0.14 * fbm(uv * vec2(4.2, 3.1) + vec2(p_salt * 5.0, T * 0.12));
    float keep = (1.0 - smoothstep(0.84, 1.0, uv.x)) * (1.0 - smoothstep(0.78, 1.0, abs(uv.y)));
    return vec4(c0, a * mott * keep);
  }
  float keep = step(uv.x, 0.90) * step(abs(uv.y), 0.86);
  return vec4(c0, fill(-d) * keep);
}`,
});
