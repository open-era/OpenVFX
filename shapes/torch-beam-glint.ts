// Shapes for the torch beam glint effect: the pool of torchlight on the floor, the riveted metal plate it finds,
// and the star glint that answers. Each is an ordinary fragment shape placed in the scene; the floor ones are drawn
// with space: 'ground' so they lie flat in three dimensions and are the projection of that design in 2D.
import { defineShape } from '../core/define.ts';

/** A soft pool of torchlight on the floor: hot core, dim spill, faint radial streaks. */
export const torchPool = defineShape({
  name: 'torch-pool',
  about: 'A pool of light on the floor, hot in the middle with a soft spill and faint radial streaks.',
  params: { radius: 0.84, hot: 0.8, streak: 0.4, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float body = fill(d);
  float soft = EDGE * halo(max(d, 0.0), 0.13);
  float k = clamp(1.0 - r / max(p_radius, 0.001), 0.0, 1.0);
  float heat = pow(k, 1.5) * p_hot;
  float ang = atan(uv.y, uv.x + 1e-5);
  float rays = 0.5 + 0.5 * sin(ang * 11.0 + p_grain * 6.2831853);
  float q = r / max(p_radius, 0.001);
  vec3 col = mix(c0, c1, clamp(heat * 0.85, 0.0, 1.0));
  col = mix(col, c2, clamp((heat - 0.45) * 1.9, 0.0, 1.0));
  col = mix(col, c0, p_streak * 0.4 * (1.0 - rays) * smoothstep(0.15, 0.85, q));
  return vec4(col, max(body, soft));
}`,
});

/** A riveted hexagonal metal plate lying on the floor, with a brushed face, a passing sheen and a flood when lit. */
export const torchMetal = defineShape({
  name: 'torch-metal',
  about: 'A riveted hexagonal metal plate: bevel rim, brushed face, a sliding sheen band and a hot flood when the beam locks on.',
  params: { radius: 0.82, sheen: 0, hot: 0, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-5);
  float a = mod(ang + 0.5235988, 1.0471976) - 0.5235988;
  float rb = p_radius * 0.86 / max(cos(a), 0.5);
  float d = r - rb;
  float body = fill(d);
  float edge = clamp(r / max(rb, 1e-4), 0.0, 1.0);
  float rim = smoothstep(0.74, 0.99, edge);
  float brush = 0.5 + 0.5 * sin((uv.x * 1.3 + uv.y * 0.5) * 26.0 + p_grain * 23.0);
  vec3 col = mix(c1, c0, clamp(0.16 + 0.52 * rim + 0.16 * brush, 0.0, 1.0));
  // A bright sheen band sliding across the face as the searching pool passes.
  float band = (1.0 - smoothstep(0.0, 0.34, abs(uv.x * 0.82 + uv.y * 0.42 - p_sheen)));
  col = mix(col, c2, clamp(band * 0.82, 0.0, 1.0));
  // The lock floods the face and catches the bevel.
  float flood = p_hot * (0.18 + 0.82 * (1.0 - smoothstep(0.15, 0.92, edge)));
  col = mix(col, c2, clamp(flood * 0.78, 0.0, 1.0));
  col = mix(col, c2, clamp(p_hot * rim * 0.6, 0.0, 1.0));
  // Six rivets around the rim, one per hex corner.
  float cell = floor(ang / 1.0471976 + 0.5);
  float ca = cos(-cell * 1.0471976), sa = sin(-cell * 1.0471976);
  vec2 loc = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
  float dr = length(loc - vec2(0.62 * p_radius, 0.0)) - 0.085 * p_radius;
  float rivet = fillw(dr, 0.16) * fill(d + 0.02);
  vec3 rivetCol = mix(c0, c2, clamp(0.35 + 0.55 * p_hot, 0.0, 1.0));
  col = mix(col, rivetCol, rivet);
  return vec4(inked(col, d), body);
}`,
});

/** A sharp reflection star: long and short spikes round a white-hot core. */
export const torchGlint = defineShape({
  name: 'torch-glint',
  about: 'A reflection star with alternating long and short spikes around a hot core.',
  params: { radius: 0.86, spikes: 8, sharp: 1.45, inner: 0.1, core: 0.2, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-5) + p_turn;
  float turn = ang / 6.2831853 + 0.5;
  float cell = floor(turn * p_spikes);
  float s = abs(fract(turn * p_spikes) - 0.5) * 2.0;
  float len = mod(cell, 2.0) < 0.5 ? 1.0 : 0.46;
  float edge = (p_inner + (1.0 - p_inner) * pow(1.0 - s, p_sharp)) * len * p_radius;
  float d = r - edge;
  float spike = fill(d);
  float dc = r - p_core * p_radius;
  float core = fill(dc);
  float q = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  vec3 col = mix(c2, c1, clamp((1.0 - q) * 1.6, 0.0, 1.0));
  col = mix(col, c0, pow(clamp(1.0 - q * 1.3, 0.0, 1.0), 2.0));
  float a = max(max(spike, core), EDGE * 0.5 * halo(max(r - p_core * p_radius, 0.0), p_radius * 0.85));
  return vec4(col, a);
}`,
});
