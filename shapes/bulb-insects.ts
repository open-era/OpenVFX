import { defineShape } from '../core/define.ts';

/** A small fly seen from above: a tapered body and head with a swept pair of wings that fold with `spread`. Faces +x. */
export const bulbGnat = defineShape({
  name: 'bulb-gnat',
  about: 'A small fly or gnat seen from above with a pair of wings that open and fold as it flutters.',
  params: { spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, abs(uv.y));
  float dBody = (length(vec2((uv.x + 0.10) / 0.50, uv.y / 0.16)) - 1.0) * 0.16;
  float dHead = length(uv - vec2(0.44, 0.0)) - 0.125;
  float dTrunk = min(dBody, dHead);
  float open = 0.30 + 0.70 * p_spread;
  float wy = (q.y - 0.10) / open;
  float dWing = (length(vec2((q.x + 0.06) / 0.54, (wy - 0.34) / 0.26)) - 1.0) * 0.26;
  float d = min(dTrunk, dWing);
  float wing = smoothstep(-0.008, 0.008, dTrunk - dWing);
  float tip = length(vec2((q.x + 0.12) / 0.60, (q.y - 0.36) / 0.36));
  vec3 paint = mix(c1, c2, smoothstep(0.42, 1.05, tip));
  paint = mix(c0, paint, wing);
  return vec4(inked(paint, d), fill(d));
}`,
});
