import { defineShape } from '../core/define.ts';

// The trail and rock share a folded profile. The 48-section trail samples
// both the broad saddles at thirds and the smaller ledges at sixteenths.
function fold(x: number) {
  return Math.abs(x - 2 * Math.floor((x + 1) / 2));
}

export function crest(x: number, slope: number) {
  return slope * x - 0.89 * Math.abs(x) - 0.38 * fold(4 * x) - 0.17 * fold(8 * x)
    + 0.23 * fold(3 * x) - 0.19 * fold(16 * x) * (0.55 + 0.45 * x) + 0.13 * Math.sin(15 * x);
}

export const mountainPass = defineShape({
  name: 'mountain-pass',
  about: 'A split escarpment with slanting stone faces and a moving band of reflected light under the crest.',
  params: { slope: 0.14, depth: 1, front: 0, cut: 1 },
  glsl: `float foldPass(float x) { return abs(mod(x + 1.0, 2.0) - 1.0); }
vec4 shape(vec2 uv) {
  float x = uv.x * 1.12;
  float y = uv.y * 1.72 - 1.25;
  float top = p_slope * x - 0.89 * abs(x) - 0.38 * foldPass(4.0 * x) - 0.17 * foldPass(8.0 * x)
    + 0.23 * foldPass(3.0 * x) - 0.19 * foldPass(16.0 * x) * (0.55 + 0.45 * x) + 0.13 * sin(15.0 * x);
  float h = top - y;
  float flank = max(0.0, 1.0 - abs(x));
  float foot = (0.96 + 0.23 * foldPass(13.0*x) + 0.11 * foldPass(27.0*x)) * sqrt(flank);
  float rim = smoothstep(0.0, 0.48, p_cut);
  float d = max(max(-h, h - p_depth * p_cut * foot), abs(x) - rim + 0.001);
  d += 0.08 * (1.0 - smoothstep(0.0, 0.16, p_cut));
  float z = x + y * 0.12 + 0.014 * foldPass(y*5.0 + x*8.0);
  float blade = foldPass(9.0*z + 0.5*foldPass(6.0*z));
  float side = step(0.52, blade) * 0.21 + step(0.81, blade) * 0.23;
  float vein = step(0.91, foldPass(z*32.0)) * step(0.38, blade);
  float light = 1.0 - smoothstep(p_front - 0.06, p_front + 0.04, abs(x));
  float hot = light * exp(-max(0.0,h) * (3.8 + 5.0*blade));
  vec3 stone = mix(c0, c1, side) * (0.48 + side - 0.18 * vein);
  vec3 face = mix(stone, c2, hot * (0.32 + side));
  return vec4(inked(face, d), fillw(d, 0.045));
}`,
});
