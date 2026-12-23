import { defineShape } from '../core/define.ts';

// A wind-packed snowfield lying on the ground: soft drifts, sunlit crests, cool hollows and
// sparse twinkling ice crystals. Its ragged outline is shared with the shadow shape so cast
// shadows stop exactly at the snow's edge.
export const picketSnow = defineShape({
  name: 'picket-snow',
  about: 'A drift-edged patch of snow with wind ripples, lit crests and tiny glinting crystals.',
  params: { seed: 1, grain: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(p_seed, 2.7);
  float amp = 0.55 + 0.45 * p_grain;
  float drift = vnoise(p * vec2(2.4, 5.6)) * 0.62 + vnoise(p * vec2(5.2, 12.0) + vec2(1.7, -0.9)) * 0.38;
  float ripple = vnoise(p * vec2(8.0, 21.0) + vec2(drift * 1.8, 0.0));
  float grit = vnoise(p * 43.0);
  float edge = length(uv * vec2(1.0, 0.94)) - 0.86 - (drift - 0.5) * 0.13 * amp - (ripple - 0.5) * 0.03 * amp;
  float ridge = drift * 0.64 + ripple * 0.36;
  vec3 snow = mix(c1, c0, smoothstep(0.16, 0.84, ridge));
  float crest = smoothstep(0.72, 0.93, ridge + 0.07 * (grit - 0.5));
  snow = mix(snow, c2, crest * 0.72);
  float hollow = (1.0 - smoothstep(0.04, 0.26, ridge));
  snow = mix(snow, c1, hollow * 0.45);
  vec2 grid = p * 9.0;
  vec2 cell = floor(grid);
  float h = hash21(cell);
  vec2 q = fract(grid) - 0.5 + 0.3 * (vec2(hash21(cell + 1.9), hash21(cell + 4.3)) - 0.5);
  float tw = 0.55 + 0.45 * sin(T * 3.4 + h * 6.2831);
  float crystal = fillw((length(q) - 0.18) / 9.0, 0.025) * step(0.88, h) * tw;
  snow = mix(snow, c2, crystal);
  return vec4(inked(snow, edge), fillw(edge, 0.16));
}`,
});

// The shadow of a comb-like picket fence lying on the snow. The fence foot sits at uv.y = 0.34.
// Below the foot line a solid base band and a thin cross-rail run across the full fence, and one
// stripe per picket fans out to a pointed tip along the lean; as the lean sweeps the tips slide
// sideways over the snow while the feet stay pinned to the fence. Snow softens the penumbra
// toward the tips and bounces some light back into the shade.
export const picketCast = defineShape({
  name: 'picket-cast',
  about: 'Long pointed picket shadows shearing and sweeping away from a fence foot across snow.',
  params: {
    seed: 1, grain: 0.6, lean: 0, length: 0.92, half: 0.62, pickets: 8,
    soft: 0.5, shade: 0.78, rail: 0.30, bar: 0.72, barT: 0.065, cap: 0.20,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(p_seed, 2.7);
  float amp = 0.55 + 0.45 * p_grain;
  float drift = vnoise(p * vec2(2.4, 5.6)) * 0.62 + vnoise(p * vec2(5.2, 12.0) + vec2(1.7, -0.9)) * 0.38;
  float ripple = vnoise(p * vec2(8.0, 21.0) + vec2(drift * 1.8, 0.0));
  float edge = length(uv * vec2(1.0, 0.94)) - 0.86 - (drift - 0.5) * 0.13 * amp - (ripple - 0.5) * 0.03 * amp;
  float onSnow = fillw(edge, 0.16);

  float below = 0.34 - uv.y;
  float xw = uv.x - p_lean * below;
  float plen = max(p_length, 1e-4);
  float t = below / plen;
  float span = abs(xw) - p_half;

  float dBase = max(max(below - plen * p_rail, -below), span);
  float dBar = max(max(abs(below - plen * p_bar) - plen * p_barT * 0.5, -below), span);

  float stepW = 2.0 * p_half / max(p_pickets, 1.0);
  float g = (xw + p_half) / stepW;
  float side = abs(fract(g) - 0.5) * stepW;
  float taper = clamp((1.0 - t) / max(p_cap, 1e-3), 0.0, 1.0);
  float hw = 0.28 * stepW * taper;
  float dTooth = max(max(side - hw, below - plen), plen * p_rail - below);
  dTooth = max(dTooth, span);

  float d = min(min(dBase, dBar), dTooth);
  float depthK = clamp(t, 0.0, 1.0);
  float soft = (0.035 + 0.16 * depthK) * (0.35 + 0.65 * p_soft);
  float cov = fillw(d, soft);
  float tone = 1.04 - p_shade + 0.10 * depthK;
  vec3 umbra = mix(c0, c1, 0.22 + 0.30 * depthK) * tone;
  return vec4(umbra, cov * onSnow * (0.97 - 0.26 * depthK * depthK));
}`,
});
