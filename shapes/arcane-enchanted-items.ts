// Shapes for the chisel-line effect: the steel of a sword blade and the smith's chisel.
import { defineShape } from '../core/define.ts';

/**
 * A sword blade seen from its flat, hilt end at the left and the point at the right: a straight spine along the top, an
 * edge that rises to meet it at the point, a bright bevel along the edge and a crossguard at the heel. Sizes are in
 * units. c0 is the steel, c1 its lit face and c2 the bright bevel, spine and guard.
 */
export const bladeSteel = defineShape({
  name: 'blade-steel',
  about: 'A sword blade lying flat: spine, edge bevel, point and crossguard. For a smith, an enchanted weapon or a showcase.',
  params: { len: 2.4, hh: 0.45, belly: 0.25, guard: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float L = p_len;
  float hh = p_hh;
  vec2 halfBox = vec2(L + 0.35, hh * 1.55 + 0.30);
  vec2 q = uv * halfBox;
  float k = max(halfBox.x, halfBox.y);
  float s = smoothstep(p_belly * L - L * 0.2, L, q.x);
  float yEdge = mix(-hh, hh, pow(s, 1.35));
  float dTop = q.y - hh;
  float dBot = yEdge - q.y;
  float dEnd = -q.x - L + 0.12;
  float dBlade = max(max(dTop, dBot), dEnd);

  // The crossguard and a short grip stub at the heel.
  vec2 g = abs(q - vec2(-L + 0.14, 0.0)) - vec2(0.085, hh * 1.52 * p_guard);
  float dGuard = length(max(g, 0.0)) + min(max(g.x, g.y), 0.0);
  vec2 h = abs(q - vec2(-L - 0.01, 0.0)) - vec2(0.11, hh * 0.44 * p_guard);
  float dHilt = length(max(h, 0.0)) + min(max(h.x, h.y), 0.0);
  float dHeel = min(dGuard, dHilt);
  float d = min(dBlade, mix(1.0, dHeel, step(0.01, p_guard))) / k;

  float t = clamp((q.y - yEdge) / max(hh - yEdge, 0.001), 0.0, 1.0);
  float sheen = 0.5 + 0.5 * sin(q.x * 2.1 + t * 3.2);
  vec3 col = mix(c0, c1, 0.22 + 0.28 * t + 0.16 * sheen);
  float e = -dBot;
  float bevel = smoothstep(0.0, 0.02, e) * (1.0 - smoothstep(0.045, 0.11, e));
  float spine = smoothstep(0.84, 0.98, t);
  float guardLit = (1.0 - smoothstep(-0.02, 0.03, dGuard)) * (0.45 + 0.35 * (1.0 - abs(q.y) / max(hh * 1.52, 0.01)));
  col = mix(col, c2, clamp(bevel * 0.78 + spine * 0.65 + guardLit * 0.55, 0.0, 1.0));
  return vec4(inked(col, d), fillw(d, 0.26));
}`,
});

/**
 * A stonemason's or smith's chisel, tip at the right end of its quad. c0 is the steel blade, c1 the handle and c2 the
 * collar between them. Sizes are in units.
 */
export const smithChisel = defineShape({
  name: 'smith-chisel',
  about: 'A chisel with a tapered steel blade, a collar and a handle, tip to the right.',
  params: { len: 0.7, wide: 0.1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 halfBox = vec2(p_len + 0.1, 0.3);
  vec2 q = uv * halfBox;
  float k = max(halfBox.x, halfBox.y);
  float x = q.x;
  float blade = smoothstep(-p_len * 0.25, p_len, x);
  float hwBlade = mix(p_wide * 0.85, 0.014, blade);
  float hw = mix(p_wide, hwBlade, smoothstep(-p_len * 0.30, -p_len * 0.20, x));
  float d = max(abs(q.y) - hw, max(-p_len - x, x - p_len)) / k;
  float collar = (1.0 - smoothstep(0.0, 0.03, abs(x + p_len * 0.25) - 0.048));
  float steel = smoothstep(-p_len * 0.27, -p_len * 0.23, x);
  vec3 col = mix(c1, c0, steel);
  col = mix(col, c2, collar);
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});
