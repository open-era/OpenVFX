import { defineShape } from '../core/define.ts';

/** The glowing register plate: rounded slab face, beveled rim and a thin inner border that lights on every tick. */
export const tallyPanel = defineShape({
  name: 'drip-tally-panel',
  about: 'A rounded register plate with a beveled glowing rim and a recessed dark face whose border flashes on each tick.',
  params: { pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 b = vec2(0.86 * ASPECT, 0.86);
  float r = 0.2;
  vec2 q = abs(p) - b + r;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float body = fillw(d, 0.08);
  float inner = fillw(d + 0.15, 0.055);
  float rimMask = clamp(body - inner, 0.0, 1.0);
  float glow = clamp(p_pulse, 0.0, 1.0);
  float lift = clamp(0.5 - 0.5 * p.y / b.y, 0.0, 1.0);
  vec3 faceCol = mix(c0, c1, 0.14 + 0.24 * lift + 0.26 * glow);
  vec3 rimCol = mix(c2, c1, 0.28 + 0.35 * glow);
  vec3 rgb = mix(faceCol, rimCol, rimMask);
  float line = stroke(d + 0.146, 0.022);
  rgb = mix(rgb, c2, line * (0.45 + 0.55 * glow));
  rgb = mix(rgb, c1, 0.12 * glow);
  return vec4(inked(rgb, d), body);
}`,
});
