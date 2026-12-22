import { defineShape } from '../core/define.ts';

// The rip runs down the grain. The two halves share the same cut line until
// each pick of the weave has parted, then the raw ends pull back separately.
export const tornWeave = defineShape({
  name: 'torn-weave',
  about: 'Checked cloth with stitched hems and an advancing, ragged split.',
  params: { front: 0, gap: 0.25, roll: 0, phase: 0, half: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y + 0.036 * cos(5.5 * x + p_phase) + 0.045 * x;
  float row = (0.32 - y) / 0.64;
  float opened = smoothstep(0.0, 0.58, p_front - row);
  float pick = floor(33.0 * y);
  float barb = hash21(vec2(pick, p_phase));
  float edge = 0.046 * sin(14.0 * y + p_phase) + 0.053 * (barb - 0.5);
  float side = sign(x - edge);
  float gap = opened * (p_gap + 0.035 * sin(7.0 * y) + 0.04 * barb);
  float local = abs(x - edge) - gap;
  float end = 0.73 + 0.052 * sin(8.0 * y + side) + 0.07 * opened;
  float peel = p_roll * (0.96 + 0.09 * sin(13.0 * y + p_phase));
  float raw = local - peel;
  float selvage = abs(y) - 0.32;
  float d = max(abs(x) - end, selvage);
  d = max(d, min(-raw, p_front - row));
  float warp = x - side * (gap + peel) * (1.0 - abs(x));
  float a = abs(fract(warp * 5.0) - 0.5);
  float b = abs(fract(y * 5.0) - 0.5);
  float plaid = 0.28 * step(a, 0.23) + 0.29 * step(b, 0.23);
  float twill = sin(137.0 * (warp + y)) * 0.055;
  vec3 cloth = mix(c1, c0, 0.26 + plaid + twill + 0.09 * sin(15.0 * warp));
  float stripe = max(stroke(a - 0.32, 0.042), stroke(b - 0.32, 0.042));
  cloth = mix(cloth, c2, stripe * 0.52);
  float seam = stroke(selvage + 0.039, 0.018) * step(0.31, fract(warp * 14.0));
  float fringe = (1.0 - smoothstep(0.02, 0.084, raw)) * step(row, p_front);
  cloth = mix(cloth, c2, max(seam, fringe * (0.49 + 0.47 * barb)));
  float keep = p_half == 0.0 ? 1.0 : step(0.0, side * p_half);
  return vec4(inked(cloth, d), fillw(d, 0.17) * keep);
}`,
});
