import { defineShape } from '../core/define.ts';

/**
 * A straight laser grid lying on a floor: crisp lines crossing at right angles, bright nodes at every
 * intersection, and a bass pulse wave that brightens the lines as it travels outward from the centre.
 * The grid lines never bend; the wave only lights them.
 */
export const laserGrid = defineShape({
  name: 'laser-grid',
  about: 'A straight floor laser grid with bright nodes and a bass pulse ring travelling outward.',
  params: { cells: 8, gap: 0.014, dot: 0.032, wave: 0.9, beats: 2, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (max(abs(uv.x), abs(uv.y)) > 0.9) return vec4(0.0);
  float n = max(2.0, floor(p_cells + 0.5));
  float beatsN = max(1.0, floor(p_beats + 0.5));
  float margin = 0.84;
  vec2 q = uv / margin;
  vec2 g = (q * 0.5 + 0.5) * n;
  vec2 toGrid = abs(fract(g + 0.5) - 0.5) * (2.0 / n) * margin;
  float lD = min(toGrid.x, toGrid.y);
  float nD = length(toGrid);
  float bt = fract(U * beatsN + p_phase);
  float odd = mod(floor(U * beatsN + p_phase), 2.0);
  float env = smoothstep(0.0, 0.06, bt) * (1.0 - smoothstep(0.86, 1.0, bt));
  float r = length(q);
  float ringR = bt * (1.52 - 0.24 * odd);
  float bw = clamp(p_wave, 0.0, 1.0);
  float wave = halo(abs(r - ringR), 0.5) * env * bw;
  float swell = 0.5 + 0.5 * sin(r * 8.0 - U * 6.2831853 + p_phase * 6.2831853);
  wave = clamp(max(wave, 0.12 * bw * swell), 0.0, 1.0);
  float inset = 1.0 - smoothstep(0.9, 0.995, max(abs(uv.x), abs(uv.y)));
  float aL = stroke(lD, p_gap * (1.0 + 0.6 * wave));
  float gL = EDGE * 0.3 * halo(lD, p_gap * 2.8 + 0.01) * (0.35 + 0.65 * wave) * inset;
  float aN = fill(nD - p_dot * (1.0 + 0.5 * wave));
  float gN = EDGE * 0.45 * halo(nD, p_dot * 2.2 + 0.012) * (0.35 + 0.65 * wave) * inset;
  float wL = aL + gL;
  float wN = max(aN, gN);
  float a = max(wL, wN);
  vec3 cL = mix(c0, c1, wave);
  vec3 cG = mix(c1, c2, wave);
  vec3 cN = mix(c2, c1, 0.7 * wave);
  vec3 col = (cL * aL + cG * gL + cN * wN) / max(wL + wN, 1e-4);
  return vec4(col, a);
}`,
});
