import { defineShape } from '../core/define.ts';
import type { MeshSpec } from '../core/index.ts';

type Solid = MeshSpec['geometry'];

/** A snowball: a round packed ball, radius 0.5 and height 1 in local units. */
export const snowballSolid: Solid = {
  kind: 'lathe',
  segments: 11,
  profile: [
    [0, 0], [0.1913, 0.0381], [0.3536, 0.1464], [0.4619, 0.3087], [0.5, 0.5],
    [0.4619, 0.6913], [0.3536, 0.8536], [0.1913, 0.9619], [0, 1],
  ],
};

/** A fence post: a round timber pole with a rounded cap, radius fixed against height 1. */
export const postSolid: Solid = {
  kind: 'lathe',
  segments: 10,
  profile: [
    [0.068, 0], [0.066, 0.82], [0.058, 0.93], [0.042, 0.985], [0, 1],
  ],
};

/** A rail plank: cut from a flat outline, local right runs -1 to 1 and depth gives its thickness. */
export const railSolid: Solid = {
  kind: 'extrude',
  outline: [[-1, -0.034], [1, -0.034], [1, 0.034], [-1, 0.034]],
  depth: 0.052,
};

/** A gathered ridge of snow resting along the top of a rail, humped and uneven. */
export const snowCapSolid: Solid = {
  kind: 'extrude',
  outline: [
    [-1, 0], [1, 0], [1, 0.03], [0.74, 0.06], [0.46, 0.044], [0.18, 0.07],
    [-0.1, 0.05], [-0.38, 0.072], [-0.68, 0.048], [-1, 0.034],
  ],
  depth: 0.078,
};

/** A soft scalloped drift of trodden snow spread on the ground where the pile lands. */
export const snowDrift = defineShape({
  name: 'snow-drift',
  about: 'An uneven patch of snow spread flat on the ground, shading from lit core to shaded rim.',
  params: { spread: 0.9, lump: 0.6, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float wob = vnoise(uv * 1.7 + p_seed * 9.0);
  float fine = vnoise(uv * 4.3 - p_seed * 5.0);
  float edge = max(p_spread * (0.42 + 0.36 * wob + 0.12 * fine), 1e-3);
  float d = r - edge;
  float t = clamp(r / edge, 0.0, 1.0);
  float lit = 0.5 + 0.5 * dot(normalize(uv + vec2(0.0001, 0.0)), vec2(-0.42, 0.58));
  vec3 col = mix(c1, c0, clamp(0.34 + 0.66 * lit * (1.0 - 0.35 * t * t), 0.0, 1.0));
  float rim = smoothstep(0.6, 0.86, t) * (1.0 - smoothstep(0.86, 1.0, t));
  col = mix(col, c2, 0.28 * rim * p_lump);
  return vec4(inked(col, d), fill(d));
}`,
});
