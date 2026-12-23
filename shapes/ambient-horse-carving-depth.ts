import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

// Floor pool for ambient.horse-carving: the light the carving throws on the ground and the contact shadow of its
// socle, with ripples running outward as the beat decays. It lies in space: 'ground' under the plinth only, never
// on the upright carving. Soft styles get a feathered pool and a penumbra; flat styles get a crisp two-tone floor
// ring and a solid shadow block, so the floor mark never fades as a see-through smudge.
export const horseFloorPool = defineShape({
  name: 'horse-floor-pool',
  about: 'A warm pool of light and the pedestal contact shadow on the floor, with rings spreading out on each beat.',
  params: { beat: 0, seed: 0, foot: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float grain = vnoise(vec2(uv.x * 3.4 + p_seed, uv.y * 1.7 - p_seed * 0.6));

  // The pool: a broad halo of light around the footprint and beat ripples running out as the pulse falls.
  float pool = clamp(1.0 - r, 0.0, 1.0);
  float halo = exp(-pow(abs((r - 0.60) * 2.6), 2.0));
  float wave = 0.22 + 0.62 * (1.0 - p_beat);
  float ring = exp(-pow(abs((r - wave) * 15.0), 2.0)) * p_beat;
  float echo = exp(-pow(abs((r - wave * 0.55) * 19.0), 2.0)) * p_beat;
  vec3 poolCol = mix(c0, c1, clamp(pool * 0.8 + halo * 0.7, 0.0, 1.0));
  poolCol = mix(poolCol, c2, clamp(halo * 0.55 + ring * 0.85 + echo * 0.4, 0.0, 1.0));

  // The socle's rounded footprint, its edge softened by the grain of the floor. p_foot drops it when the pedestal
  // is switched off, so a horse without a plinth keeps its pool and halo only.
  vec2 q = uv - vec2(0.0, 0.02);
  float foot = length(max(abs(q) - vec2(0.44, 0.22), 0.0)) - 0.14 + 0.05 * (grain - 0.5);
  float shadow = (1.0 - smoothstep(-0.22, 0.03, foot)) * p_foot;
  vec3 tint = mix(c0, c1, 0.3);
  float grey = dot(tint, VFX_LUMA);
  vec3 shade = mix(tint, vec3(grey), 0.6) * 0.16;
  vec3 shadeFlat = mix(tint, vec3(grey), 0.5) * 0.34;
  float rim = 1.0 - smoothstep(0.84, 0.995, r);

  // Soft styles: feathered pool, a bright halo around the socle and a dark penumbra beneath it.
  float aPool = clamp(pool * 0.34 + halo * 0.42 + ring * 0.72 + echo * 0.32, 0.0, 0.9) * rim;
  float aSoft = max(aPool * (1.0 - 0.45 * shadow), shadow * 0.86 * rim);
  vec3 softCol = mix(poolCol, shade, clamp(shadow * 1.15, 0.0, 1.0));

  // Flat styles: a crisp two-tone floor ring with an ink rim, a breathing beat ring and a solid shadow block.
  float outer = 0.93;
  float inner = 0.72;
  float ringMask = fillw(r - outer, 0.45) * (1.0 - fillw(r - inner, 0.45));
  float beatR = 0.42 + 0.10 * p_beat;
  float beatMask = fillw(abs(r - beatR) - 0.055, 0.45) * step(0.12, p_beat);
  float shMask = fillw(foot, 0.45) * step(0.5, p_foot);
  vec3 flatCol = mix(c1, c0, step(0.825, r));
  flatCol = mix(flatCol, c2, beatMask);
  flatCol = mix(flatCol, shadeFlat, shMask);
  flatCol = inked(inked(flatCol, inner - r), r - outer);
  float aFlat = max(max(ringMask, beatMask), shMask);

  vec3 col = mix(flatCol, softCol, softTheme);
  float a = mix(aFlat, aSoft, softTheme);
  return vec4(col, a);
}`,
});

// Simple silhouettes in the carving's own centred coordinates (matching horseRelief and horsePlinth uv).
// Slightly inset from the carved relief edges so the 2D flat silhouette never peeks outside the ink rim.
export const HORSE_OUTLINE: readonly Vec2[] = [
  [0.290, -0.640],
  [0.215, -0.559],
  [0.140, -0.469],
  [0.070, -0.369],
  [0.025, -0.269],
  [0.005, -0.159],
  [0.012, -0.059],
  [0.055, 0.036],
  [0.175, 0.086],
  [0.255, 0.076],
  [0.360, 0.036],
  [0.480, -0.024],
  [0.600, -0.095],
  [0.705, -0.095],
  [0.765, -0.034],
  [0.770, 0.061],
  [0.735, 0.146],
  [0.665, 0.221],
  [0.565, 0.316],
  [0.465, 0.416],
  [0.370, 0.511],
  [0.285, 0.596],
  [0.235, 0.641],
  [0.192, 0.790],
  [0.125, 0.716],
  [0.080, 0.671],
  [0.000, 0.651],
  [-0.060, 0.701],
  [-0.115, 0.765],
  [-0.158, 0.571],
  [-0.248, 0.516],
  [-0.362, 0.436],
  [-0.452, 0.341],
  [-0.512, 0.241],
  [-0.556, 0.126],
  [-0.586, 0.006],
  [-0.604, -0.124],
  [-0.614, -0.264],
  [-0.616, -0.409],
  [-0.614, -0.554],
  [-0.580, -0.640],
];

export const PLINTH_OUTLINE: readonly Vec2[] = [
  [-0.710, -0.849],
  [0.480, -0.849],
  [0.480, -0.794],
  [0.394, -0.787],
  [0.356, -0.681],
  [0.416, -0.675],
  [0.416, -0.621],
  [-0.646, -0.621],
  [-0.646, -0.675],
  [-0.586, -0.681],
  [-0.624, -0.787],
  [-0.710, -0.794],
];
