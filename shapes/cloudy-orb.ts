import { defineShape } from '../core/define.ts';

// Painted clear glass shell for flat and lightweight hosts: a bright grazing lip, an inner return line and a
// milky film of condensation on the inside of the wall that thins away as the haze clears.
export const orbGlass = defineShape({
  name: 'cloudy-orb-glass',
  about: 'A clear glass sphere with a bright lip and a milky film of condensation that clears.',
  params: { milk: 0.5, thickness: 0.055, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 n = uv / max(r, 0.001);
  float key = dot(n, vec2(-0.62, 0.78));
  float light = 0.5 + 0.5 * key;
  float w = max(PIXEL * 1.1, p_thickness * (0.85 + 0.5 * key * key + 0.3 * p_flat));
  float depth = 0.9 - r;
  float edge = fillw(abs(depth - 0.5 * w) - 0.5 * w, w);
  float back = fillw(abs(depth - 1.6 * w) - 0.18 * w, 0.42 * w);
  back *= smoothstep(0.16, 0.62, -key + 0.3 * n.x);
  float rim = max(edge, back);
  float lip = smoothstep(0.16, 0.82, depth / w);
  vec3 body = mix(c1, c0, 0.2 + 0.7 * light);
  vec3 glass = mix(body, c2, (1.0 - lip) * (0.28 + 0.66 * key * key));
  glass = mix(glass, c1, back * 0.58);
  // Milkiness of the wall: a grainy condensation band on the upper-left side of the inner wall. In flat themes it
  // is solid paint that shrinks with p_milk instead of a translucent haze.
  float grain = 0.62 + 0.38 * vnoise(uv * 3.8 + 7.0 * SEED);
  float band = fillw(abs(r - 0.72) - (0.03 + 0.12 * p_milk), 0.24);
  float side = 0.5 + 0.5 * key;
  float flatPaint = step(0.5, p_flat);
  float film = band * step(0.015, p_milk) * smoothstep(0.3, 0.78, side);
  float filmFlat = band * step(0.015, p_milk) * step(0.3, side);
  float filmA = mix(0.42 * film * grain * p_milk, filmFlat, flatPaint);
  glass = mix(glass, mix(c1, c2, 0.4), clamp(film * grain * p_milk * mix(0.72, 1.0, flatPaint), 0.0, 0.86));
  float alpha = max(rim, filmA);
  return vec4(mix(inked(glass, depth * 4.0), glass, back), alpha);
}`,
});

// The cloud of haze painted inside the glass orb for flat and lightweight hosts: its middle opens first and the
// ragged cloud thins out to the wall as clear rises from 0 to 1.
export const orbHaze = defineShape({
  name: 'cloudy-orb-haze',
  about: 'A swirling cloud inside a glass orb that opens from the centre and clears.',
  params: { clear: 0, billow: 0.85, swirl: 0.8, phase: 0.2, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float t = U * (0.5 + 0.8 * p_swirl) + p_phase;
  vec2 q = rot2(t * 0.5) * uv * 1.55;
  vec2 flow = q + vec2(0.0, -t * 0.4);
  float warp = fbm(flow) - 0.47;
  float n = fbm(flow + vec2(1.6, 0.8) * warp * p_billow);
  float lace = vnoise(flow * 2.6 + vec2(t * 0.6, 1.7));
  float cloud = mix(n, lace, 0.3);
  float inside = r * (0.92 + 0.12 * r) - 0.9 - (cloud - 0.47) * 0.62 * p_billow;
  float hole = p_clear * 1.7 - 0.3 - r * 0.85 - (cloud - 0.47) * 0.6;
  float d = max(inside, hole);
  d = max(d, r - 0.95);
  float shade = clamp(0.52 + (cloud - 0.47) * 1.35 - r * 0.26 + 0.24 * dot(uv, vec2(-0.55, 0.8)), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.24, 0.54, shade));
  rgb = mix(rgb, c2, smoothstep(0.54, 0.88, shade));
  return vec4(inked(rgb, d), fillw(d, 0.7));
}`,
});

// The soft contact mark under the orb: a grounded shadow and the crescent of focused light that grows as the
// glass clears. On a floor it lies flat; in a flat 2D view it reads as a round shadow with a bright edge.
export const orbPool = defineShape({
  name: 'cloudy-orb-pool',
  about: 'A soft ground shadow under a glass orb with a growing caustic crescent.',
  params: { shadow: 0.7, caustic: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = step(0.2, EDGE);
  float shadow = 1.0 - smoothstep(0.1, 0.95, r);
  float ring = abs(r - (0.38 + 0.12 * p_caustic)) - (0.035 + 0.05 * p_caustic);
  float sel = 0.05 - uv.y + 0.3 * uv.x;
  float crescentSoft = fillw(ring, 0.2) * smoothstep(-0.35, 0.35, sel);
  // Flat themes draw only contact arcs below the orb's base, so nothing shows through its clear interior.
  float front = step(uv.y, 0.0);
  float crescentFlat = fillw(ring, 0.2) * step(-0.08, sel) * step(0.02, p_caustic) * front;
  float crescent = mix(crescentFlat, crescentSoft, soft);
  float flatShadow = fillw(abs(r - (0.3 + 0.08 * p_shadow)) - 0.08, 0.16) * front;
  float shadowA = mix(flatShadow, shadow * (0.32 + 0.34 * p_shadow), soft);
  float causticA = mix(crescentFlat, crescentSoft * (0.24 + 0.36 * p_caustic) * step(0.02, p_caustic), soft);
  vec3 rgb = mix(c2, c1, clamp(shadow * 1.1, 0.0, 1.0));
  rgb = mix(rgb, c0, crescent);
  return vec4(rgb, max(shadowA, causticA));
}`,
});
