import { defineShape } from '../core/define.ts';

/** Horizontal shelf top surface drawn flat in 3D behind the upright shelf lip. */
export const shelfDeck = defineShape({
  name: 'camera-shelf-deck',
  about: 'A flat bevelled display shelf deck spanning under the cameras.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = max(abs(uv.x) - 0.96, abs(uv.y) - 0.88);
  vec3 col = mix(c1 * 0.7, c0, smoothstep(-0.8, 0.8, uv.y));
  col = mix(col, c2, 0.35 * smoothstep(0.55, 0.9, abs(uv.y)));
  return vec4(inked(col, d), fillw(d, 0.25));
}`,
});

/** A folded shelf lip, with two recessed brackets and a slim polished upper edge. */
export const ledge = defineShape({
  name: 'camera-shelf-ledge',
  about: 'A bevelled display shelf with a pair of short supports.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x) * ASPECT, uv.y) * 1.16;
  float slab = max(p.x - 0.98 * ASPECT + max(p.y, 0.0) * 0.24, abs(p.y - 0.24) - 0.38);
  float foot = max(abs(p.x - ASPECT * 0.78) - 0.6 - 0.42 * p.y, abs(p.y + 0.42) - 0.44);
  float d = min(slab, foot);
  vec3 col = mix(c1 * 0.48, c1, step(-0.14, p.y));
  col = mix(col, c0, step(0.24, p.y));
  col = mix(col, c2, step(0.42, p.y));
  return vec4(inked(col, d), fillw(d, 0.25));
}`,
});

/** Front elevation, with a raised flash shoe, knurled lens barrel and coated glass. */
export const shelfCamera = defineShape({
  name: 'shelf-camera-body',
  about: 'A compact camera with a split faceplate, lens rings and a separate flash window.',
  params: { lens: 1, charge: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv + vec2(0.0, 0.12)) - vec2(0.77, 0.43);
  float shell = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.09;
  vec2 shoe = abs(uv - vec2(0.39, 0.54));
  float box = max(shoe.x - 0.32, shoe.y - 0.22);
  vec2 key = abs(uv - vec2(-0.52, 0.43));
  float button = max(key.x - 0.17, key.y - 0.07);
  float d = min(shell, min(box, button));
  vec3 col = mix(c1 * 0.64, c0, step(0.08, uv.y));
  col = mix(col, c2, step(0.30, uv.y));
  col = mix(col, c1 * 0.44, step(0.0, -box));
  col = mix(col, mix(c0, c2, p_charge), fillw(max(shoe.x - 0.24, shoe.y - 0.135), 0.09));
  col = mix(col, c2, fillw(max(abs(uv.x + 0.65) - 0.085, abs(uv.y + 0.15) - 0.21), 0.08));
  vec2 g = (uv - vec2(0.04, -0.115)) / p_lens;
  float r = length(g);
  col = mix(col, c1 * 0.24, fillw(r - 0.47, 0.12));
  col = mix(col, c2, fillw(abs(r - 0.365) - 0.054, 0.085));
  col = mix(col, mix(c0, c1 * 0.22, smoothstep(-0.28, 0.14, g.y)), fillw(r - 0.263, 0.12));
  col = mix(col, c2, fillw(length(g - vec2(-0.09, 0.105)) - 0.087, 0.08));
  return vec4(inked(col, d), fillw(d, 0.2));
}`,
});

export const shutterStar = defineShape({
  name: 'shelf-shutter-star',
  about: 'Crossed long diffraction needles with shorter diagonal rays and a hot centre.',
  params: { wing: 0.64 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  vec2 b = abs(vec2(uv.x + uv.y, uv.x - uv.y)) * 0.7071;
  float h = a.y + 0.19 * a.x - 0.15;
  float v = a.x + 0.20 * a.y - 0.14;
  float spokes = min(b.x, b.y) + 0.175 * max(b.x, b.y) - 0.175 * p_wing;
  float r = length(uv);
  float d = min(min(h, v), min(spokes, r - 0.235));
  vec3 col = mix(c0, c1, smoothstep(0.04, 0.46, r));
  col = mix(col, c2, smoothstep(0.4, 0.9, r));
  return vec4(col, max(fillw(d, 0.13), EDGE * 0.76 * halo(r, 0.58)));
}`,
});
