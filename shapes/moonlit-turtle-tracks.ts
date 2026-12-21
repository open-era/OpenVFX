import { defineShape } from '../core/define.ts';

// Local x runs from the heel beside the belly to the long outer tip of the paddle.
export const paddlePrint = defineShape({
  name: 'turtle-paddle-print',
  about: 'A scooped flipper furrow, its trailing rake and the wet lip catching a moving reflection.',
  params: { side: 1, curve: 0.26, breadth: 1, lip: 0.065, phase: 0, front: 1, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_side;
  float t = clamp((x + 0.8) / 1.62, 0.0, 1.0);
  float bow = 4.0 * t * (1.0 - t);
  float y = uv.y - (0.28 - 0.71 * t + p_curve * bow);
  float grit = vnoise(uv * 21.0 + p_grain) - 0.5;
  float w = p_breadth * sqrt(bow) * (0.28 - 0.15 * t);
  float d = max(abs(y) - w, abs(x - 0.01) - 0.81) + 0.035 * grit;
  float rake = max(abs(y + w + 0.105 + 0.12 * t) - 0.068 * bow, abs(x + 0.16) - 0.53);
  float cut = min(d, rake + 0.024 * grit);
  float rim = y - w;
  float shine = exp(-34.0 * (t - p_phase) * (t - p_phase));
  float edge = smoothstep(-p_lip * 1.4, 0.0, rim);
  vec3 bed = mix(c1, c0, smoothstep(-0.16, 0.13, y + 0.08 * grit));
  vec3 wet = mix(bed, c2, edge * (0.8 + 0.2 * shine));
  wet = mix(wet, c2, 0.53 * (1.0 - smoothstep(0.0, 0.04, abs(y + 0.48 * w))) * bow);
  float bank = max(abs(rim) - p_lip * (0.52 + shine) * sqrt(bow), abs(x - 0.01) - 0.81);
  float wash = max(0.0, 1.04 - p_front) * (0.36 + 0.12 * x + 0.23 * grit);
  float dist = min(cut, bank) + wash;
  vec3 paint = mix(wet, c2, fillw(bank, 0.08));
  float gleam = halo(max(bank, 0.0), 0.15) * shine * (1.0 - smoothstep(0.0, 0.08, wash));
  return vec4(inked(paint, dist * 2.1), max(fillw(dist, 0.16), EDGE * 0.6 * gleam));
}`,
});

export const sandGlint = defineShape({
  name: 'turtle-sand-glint',
  about: 'A pin of reflected moonlight tapering to four rays on a wet sand ridge.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv) * vec2(1.28, 1.0);
  float d = (p.x + p.y + 5.8 * p.x * p.y - 0.89) * 0.28;
  return vec4(mix(c0, c1, smoothstep(0.05, 0.66, length(p))), max(fillw(d, 0.12), EDGE * halo(length(p), 0.56)));
}`,
});
