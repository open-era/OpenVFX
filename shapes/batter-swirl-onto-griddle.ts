import { defineShape } from '../core/define.ts';

/** Local right, away, height. A low round flat-iron griddle plate with a rolled edge; outer radius 1.0, top 0.12. */
export const griddleSolid: { kind: 'lathe'; profile: readonly (readonly [number, number])[]; segments: number } = {
  kind: 'lathe', segments: 24,
  profile: [[0, 0], [0.955, 0], [1.0, 0.012], [1.0, 0.085], [0.965, 0.11], [0.90, 0.12], [0, 0.12]],
};

/** Local right, away, height. A small pouring cup with a flared rim; radius 0.72, height 0.66. */
export const ladleSolid: { kind: 'lathe'; profile: readonly (readonly [number, number])[]; segments: number } = {
  kind: 'lathe', segments: 16,
  profile: [[0, 0], [0.30, 0], [0.46, 0.08], [0.56, 0.28], [0.60, 0.50], [0.72, 0.56], [0.62, 0.66], [0, 0.66]],
};

export const swirlBatter = defineShape({
  name: 'swirl-batter',
  about: 'A round of batter with spiral pour ridges that settle into a golden mottled crust with a crisp rim.',
  params: { spread: 0, bake: 0, coil: 1, turns: 2.2, phase: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = vnoise(uv * 4.6 + vec2(p_phase, p_phase * 1.7));
  float fine = vnoise(uv * 12.0 - p_phase * 0.7);
  float grow = max(p_spread, 0.0);
  float edge = (0.855 + 0.06 * (wob - 0.5) + 0.02 * (fine - 0.5)) * grow;
  float d = (r - edge) * 0.72;
  float rad = clamp(r / max(edge, 0.001), 0.0, 1.0);
  float swirl = p_coil * smoothstep(0.04, 0.3, rad) * (1.0 - smoothstep(0.82, 1.0, rad));
  float ridge = sin(6.28318 * rad * (1.6 + p_turns) - ang + p_phase);
  float noise = vnoise(uv * 5.2 + vec2(p_phase, -p_phase)) * 0.62 + vnoise(uv * 15.0 + p_phase) * 0.38;
  vec3 wet = mix(c0, c2, 0.08 + 0.17 * (ridge * 0.5 + 0.5) * swirl + 0.13 * smoothstep(0.42, 0.9, noise));
  wet *= 0.90 + 0.17 * ridge * swirl;
  float cook = smoothstep(0.03, 0.86, p_bake + 0.58 * (noise - 0.5) - 0.14 * rad + 0.12 * rad * rad) * smoothstep(0.0, 0.1, p_bake);
  vec3 toast = mix(c1 * 0.46, c1, 0.15 + 0.85 * noise);
  toast = mix(toast, c2, 0.17 * smoothstep(0.55, 0.95, ridge * 0.5 + 0.5) * swirl);
  vec3 col = mix(wet, toast, cook);
  float rim = smoothstep(0.84, 1.0, rad);
  col = mix(col, c1 * 0.45, 0.62 * rim * smoothstep(0.05, 0.5, p_bake));
  float sheet = (1.0 - smoothstep(0.0, 0.62, rad)) * 0.75 + smoothstep(0.6, 0.95, ridge * 0.5 + 0.5) * swirl * 0.9;
  col = mix(col, c2, clamp(sheet * p_gloss * 0.42 * (1.0 - 0.4 * cook), 0.0, 0.8));
  return vec4(inked(col, d), fillw(d, 0.14) * smoothstep(0.0, 0.03, p_spread));
}`,
});

export const griddlePlate = defineShape({
  name: 'griddle-plate',
  about: 'Round flat iron griddle seen from above with a rolled rim and a brushed sheen across the cooking face.',
  params: { sheen: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = vnoise(uv * 9.0 + 3.0);
  float d = (r - 0.9) * 0.72;
  float rim = smoothstep(0.74, 0.80, r);
  float lip = smoothstep(0.83, 0.885, r);
  vec3 iron = mix(c0, c1, 0.14 + 0.2 * (1.0 - smoothstep(0.0, 0.78, r)) + 0.08 * (wob - 0.5));
  iron *= 0.9 + 0.14 * (1.0 - smoothstep(0.0, 0.8, r));
  iron = mix(iron, c1, 0.5 * rim * (1.0 - lip));
  iron = mix(iron, c0 * 0.62, lip);
  float sweep = 1.0 - smoothstep(0.0, 0.42, abs(r - 0.42 - 0.10 * sin(ang * 2.0 + p_sheen * 3.0)));
  iron = mix(iron, c2, 0.34 * sweep * p_sheen * (1.0 - rim));
  float ring = smoothstep(0.60, 0.64, r) * (1.0 - smoothstep(0.66, 0.70, r));
  iron = mix(iron, c2, 0.18 * ring * p_sheen);
  return vec4(inked(iron, d), fillw(d, 0.1));
}`,
});

export const ladleCup = defineShape({
  name: 'ladle-cup',
  about: 'A pouring cup seen from above: a round rim, a handle with a hanging hole, a spout and wet batter inside.',
  params: { tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float body = r - 0.62;
  float spout = length(vec2(uv.x - 0.60, uv.y * 1.5)) - 0.16;
  float hx = clamp(uv.x, -0.94, -0.66);
  float handle = length(vec2(uv.x - hx, uv.y)) - 0.115;
  float hole = length(vec2(uv.x + 0.90, uv.y)) - 0.048;
  handle = max(handle, -hole);
  float outer = min(min(body, spout), handle);
  float cavity = min(body, spout) + 0.10;
  vec3 cup = mix(c1 * 0.72, c0, 0.55 + 0.35 * (1.0 - smoothstep(0.0, 0.62, r)));
  float rimHi = 1.0 - smoothstep(0.0, 0.05, abs(r - 0.56));
  cup = mix(cup, c0, 0.55 * rimHi);
  vec3 bat = mix(c2, c0, 0.2 + 0.1 * sin(ang * 3.0 + r * 14.0) + 0.22 * smoothstep(0.3, 0.5, r));
  vec3 col = mix(cup, bat, fillw(cavity, 0.1));
  col *= 1.0 - 0.2 * (1.0 - smoothstep(-0.8, -0.62, uv.x));
  float d = outer * 0.75;
  return vec4(inked(col, d), fillw(d, 0.12));
}`,
});
