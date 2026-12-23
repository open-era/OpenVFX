import { defineShape } from '../core/define.ts';

// Ground contact under the upright clay roof: the eave casts a scalloped shade pressed with clay grain and a
// darker crease where the tiles meet the floor, while the sun's pool slides along the floor as the beam sweeps.
// It lies flat on the floor through the effect origin; c0 is the hot sunlight, c1 its warm accent, c2 the shade.
export const clayRoofGround = defineShape({
  name: 'clay-roof-ground',
  about: 'Scalloped ground shade under a clay roof eave with the sun pool sliding across the floor.',
  params: { tiles: 8, roundness: 0.55, taper: 0.24, shift: 0, shine: 1, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float z = uv.y;
  float grain = vnoise(vec2(7.6 * x + p_salt, 6.4 * z - p_salt));
  float grit = vnoise(vec2(31.0 * x + p_salt * 2.0, 27.0 * z));
  float slot = (x * 0.5 + 0.5) * p_tiles;
  float u = fract(slot) * 2.0 - 1.0;
  float kiln = hash21(vec2(floor(slot) + p_salt, 2.0 + p_salt));
  float arc = p_roundness * (1.0 - sqrt(max(0.0, 1.0 - u * u)));
  float soft = step(0.2, EDGE);
  // Contact shade: scalloped by the hanging tile toes of the eave course and pressed with clay grain.
  float front = -0.60 + 0.34 * arc + 0.04 * (grain - 0.5);
  float width = 0.89 - p_taper * 0.22 * (0.42 - z) + 0.035 * (grain - 0.5);
  float back = z - 0.62;
  float d = max(max(abs(x) - width, front - z), back);
  float grip = halo(abs(z - 0.02 + 0.03 * arc), 0.22 + 0.10 * p_roundness);
  float mott = clamp(0.44 + 0.40 * (grain - 0.5) + 0.30 * p_roundness * (grit - 0.5) + 0.26 * (kiln - 0.5), 0.0, 1.0);
  float toe = 1.0 - 0.34 * (1.0 - smoothstep(0.0, 0.26, abs(z - (front + 0.18))));
  vec3 shade = mix(c2, c1, 0.24 + 0.26 * mott) * (0.27 + 0.24 * mott) * toe;
  shade = mix(shade, c0 * 0.72, 0.20 * smoothstep(0.56, 0.96, grain) * smoothstep(0.08, 0.52, z));
  shade = mix(shade, c2 * 0.40, 0.56 * grip);
  float crisp = fillw(d, 0.9);
  float pen = soft * halo(max(d, 0.0), 0.21);
  float aShade = mix(crisp, clamp(crisp * 0.74 + pen * 0.26, 0.0, 1.0) * (0.86 + 0.10 * (mott - 0.5))
    * (1.0 - smoothstep(0.30, 0.62, z)), soft);
  // Sun pool: a warm pool on the floor in front of the eave, sliding with the beam, with bright tile-toe crescents.
  float fleck = vnoise(vec2(24.0 * x + p_shift * 5.0 + p_salt, 22.0 * z + p_shift * 4.0));
  float sx = x - p_shift * 0.30;
  float reach = 0.42 + 0.08 * p_shine;
  vec2 q = vec2(sx, (z + 0.30) * 1.72);
  float r = length(q);
  float pool = halo(r, reach + 0.14);
  float core = halo(r, 0.20 + 0.07 * p_shine);
  float sfront = -0.52 + 0.34 * arc;
  float rim = halo(abs(z - (sfront + 0.10)), 0.17 + 0.05 * p_shine) * halo(abs(sx), reach * 1.05);
  float shimmer = 0.52 + 0.48 * smoothstep(0.20, 0.86, fleck + 0.30 * p_shine - 0.15);
  float hot = clamp(core * 0.95 + rim * 0.55 * shimmer, 0.0, 1.0);
  float mask = fillw(max(r - (reach + 0.02), abs(sx) - (reach + 0.08)), 0.9);
  float aSpill = mix(mask, clamp(pool * 0.74 + core * 0.36 + rim * 0.24 * shimmer, 0.0, 1.0) * (0.86 + 0.14 * grain), soft);
  vec3 spill = mix(c1, c0, clamp(0.68 + 0.32 * hot, 0.0, 1.0));
  spill = mix(spill, c0 * 1.16 + c1 * 0.10, 0.34 * core);
  float a = aSpill + aShade * (1.0 - aSpill);
  vec3 col = (spill * aSpill + shade * aShade * (1.0 - aSpill)) / max(a, 1e-4);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
