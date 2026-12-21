import { defineShape } from '../core/define.ts';

/**
 * A patch of worn flagstone paving seen from above: three courses of irregular slabs with staggered, jittered
 * joints, chipped edges, dark grout and irregular pale worn patches. c0 is the stone face, c1 its deeper tone
 * and the joints, c2 the bevel and worn patches. Joint is the gap between slabs in the patch's own units and
 * aspect the quad's height over its width, so the joints stay even.
 */
export const flagstonePaving = defineShape({
  name: 'flagstone-paving',
  about: 'Irregular courses of worn flagstones with dark grout, bevelled chipped edges and pale mottled wear.',
  params: { joint: 0.032, aspect: 0.72, wear: 0.55, bevel: 0.055 },
  glsl: `float slabBound(float row, float k) {
  float a = mix(mix(-0.44, -0.52, step(0.5, row)), -0.38, step(1.5, row));
  float b = mix(mix(0.00, -0.06, step(0.5, row)), 0.06, step(1.5, row));
  float c = mix(mix(0.44, 0.40, step(0.5, row)), 0.50, step(1.5, row));
  return mix(mix(a, b, step(1.5, k)), c, step(2.5, k));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_aspect);
  float yb1 = -0.16 + (hash21(vec2(PLAY * 17.0, 2.0)) - 0.5) * 0.13;
  float yb2 = 0.16 + (hash21(vec2(PLAY * 23.0, 5.0)) - 0.5) * 0.13;
  float row = step(yb1, q.y) + step(yb2, q.y);

  float b1 = slabBound(row, 1.0) + (hash21(vec2(PLAY * 11.0 + row * 3.0, 1.0)) - 0.5) * 0.15;
  float b2 = slabBound(row, 2.0) + (hash21(vec2(PLAY * 13.0 + row * 5.0, 2.0)) - 0.5) * 0.15;
  float b3 = slabBound(row, 3.0) + (hash21(vec2(PLAY * 19.0 + row * 7.0, 3.0)) - 0.5) * 0.15;
  float col = step(b1, q.x) + step(b2, q.x) + step(b3, q.x);

  float left = mix(mix(mix(-0.84, b1, step(0.5, col)), b2, step(1.5, col)), b3, step(2.5, col));
  float right = mix(mix(mix(b1, b2, step(0.5, col)), b3, step(1.5, col)), 0.84, step(2.5, col));
  float bottom = mix(mix(-0.48, yb1, step(0.5, row)), yb2, step(1.5, row));
  float top = mix(mix(yb1, yb2, step(0.5, row)), 0.48, step(1.5, row));

  vec2 centre = vec2(0.5 * (left + right), 0.5 * (bottom + top));
  vec2 hs = vec2(0.5 * (right - left), 0.5 * (top - bottom)) - vec2(p_joint * 0.5);
  float rndR = min(0.014, min(hs.x, hs.y) * 0.2);
  vec2 c = q - centre;
  vec2 rq = abs(c) - (hs - vec2(rndR));
  float d = length(max(rq, 0.0)) + min(max(rq.x, rq.y), 0.0) - rndR;

  float id = row * 4.0 + col + 1.0;
  d += (vnoise(q * vec2(24.0, 29.0) + id * 1.7) - 0.5) * 0.02;

  float patchD = max(abs(q.x) - 0.86, abs(q.y) - 0.50) + (vnoise(q * vec2(6.0, 8.0) + PLAY * 4.0) - 0.5) * 0.035;
  float edge = min(patchD, d);
  float cover = fillw(edge, 0.018);

  float tone = hash21(vec2(id, PLAY * 5.3 + 1.7));
  float mottle = fbm(q * vec2(9.0, 13.0) + vec2(id * 2.1, PLAY * 3.0));
  float speck = vnoise(q * vec2(37.0, 49.0) + id);
  vec3 face = mix(c1, c0, 0.16 + 0.34 * tone);
  face *= 0.55 + 0.35 * mottle + 0.08 * speck;
  float inside = -d;
  float bevel = smoothstep(0.0, p_bevel * 0.6, inside) * (1.0 - smoothstep(p_bevel * 0.6, p_bevel * 2.0, inside));
  face = mix(face, c2 * 0.75, 0.4 * bevel);
  float blot = smoothstep(0.5, 0.78, fbm(q * vec2(7.0, 9.5) + vec2(id * 3.1, PLAY * 2.0 + 5.0)));
  float wear = blot * (0.35 + 0.45 * mottle);
  face = mix(face, c2 * 0.82, wear * p_wear);
  face *= 0.86 + 0.14 * smoothstep(0.0, 0.05, inside);
  float crackGap = smoothstep(0.0, 0.014, d);
  vec3 grout = mix(c1 * 0.18, c2 * 0.16, 0.35 + 0.35 * mottle);
  vec3 stone = mix(face, grout, crackGap);
  return vec4(inked(stone, edge * 2.0), cover);
}`,
});
