import { defineShape } from '../core/define.ts';

// Floor marks for the dusk curtain. Both lie on the ground just in front of the wall base (uv.y = +1 at the
// wall, -1 toward the room) and share the curtain's pleat phase so the light pool, the shadow edge and the
// faceted folds line up with the shade hanging above them.

/** The last sunset light spilled across the floor through the open pane under the lowering shade. */
export const duskCurtainLight = defineShape({
  name: 'dusk-curtain-light',
  about: 'A warm pool of last sunset light on the floor below a window, narrowing as a pleated shade lowers over it.',
  params: { travel: 0, close: 0, depth: 1.04, sag: 0.135, folds: 5, phase: 0, gust: 0, sun: 0, radius: 0.235, aspect: 1.2 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float soft = step(0.2, EDGE);

  // Same pleat phase as the shade: the hem's scallops carry onto the floor.
  float warp = x * (1.05 - 0.05 * (0.9 - y));
  float cell = warp * p_folds / 1.84;
  float billow = 0.5 + 0.5 * cos(6.2831853 * cell);

  // Hem of the lowering shade, in window coordinates (-0.88 sill .. +0.88 top), mapped onto the floor strip:
  // +1 at the wall base, -1 at the far room edge. Light stays on the wall side of the hem's shadow.
  float hem = 0.55 - p_depth * p_travel - p_sag * (0.6 * billow + 0.4 * (1.0 - x * x))
            + 0.058 * sin(3.5 * x + p_phase + p_gust * 14.0);
  float front = -hem / 0.88;
  float side = abs(x) - 0.86;
  float d = front - y;

  // Crisp pane-shaped pool in flat themes (no see-through paint); graded spill in soft ones.
  float crisp = fillw(max(side, d), 0.6);
  float pool = (1.0 - smoothstep(-0.14, 0.06, side)) * (1.0 - smoothstep(-0.02, 0.16, y - front));
  // Never cut off at the quad border: hard inside the pane in flat themes, feathered in soft ones (gone by 0.9).
  float edgeY = mix(step(abs(y), 0.9), 1.0 - smoothstep(0.72, 0.9, abs(y)), soft);
  float cover = mix(crisp, pool, soft);
  cover *= edgeY;

  // The setting sun's reflection runs across the strip at the sun's place in the sky, a warm shaft that slides
  // toward the wall as the sun goes down.
  float xSun = p_sun / 0.97;
  float sunX = abs(x - xSun) * p_aspect / max(p_radius, 0.04);
  float shaft = halo(sunX, 2.5);
  float core = halo(sunX, 0.95);

  // Dusk colours from the roles: violet outer spill, amber body, pale-hot sun core, and a warm graze on the
  // lit side of the hem's shadow edge.
  float wallNear = smoothstep(-0.55, 0.95, y);
  vec3 col = mix(c0 * 0.58, c1 * 0.95, 0.34 + 0.46 * wallNear);
  col = mix(col, c1 * 1.08, 0.55 * shaft);
  col = mix(col, mix(c2, c1, 0.1), 0.88 * core);
  float graze = (1.0 - smoothstep(0.0, 0.12, y - front)) * step(front, y);
  col = mix(col, c2 * 1.06, 0.44 * graze * (0.35 + 0.65 * shaft));

  float aSoft = clamp(cover, 0.0, 1.0) * (0.78 + 0.18 * shaft + 0.1 * graze) * (1.0 - 0.35 * p_close);
  float a = mix(cover, aSoft, soft);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The shade's cast shadow and wall-base contact shade on the floor below it. */
export const duskCurtainShadow = defineShape({
  name: 'dusk-curtain-shadow',
  about: 'A pleated cast shadow with a scalloped hem edge and a wall-base contact shade on the floor below a shade.',
  params: { travel: 0, close: 0, depth: 1.04, sag: 0.135, folds: 5, phase: 0, gust: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float soft = step(0.2, EDGE);

  // Same pleat phase as the shade, so its shadowed folds read directly under the hanging fabric.
  float wu = x / 0.97;
  float crosswind = p_gust * 0.6 * (0.52 + 0.34 * cos(4.3 * wu + p_phase));
  float warp = (wu - crosswind) * 1.05 + 0.035 * sin(5.0 * wu + p_phase);
  float cell = warp * p_folds / 1.84;
  float a = 6.2831853 * cell;
  float billow = 0.5 + 0.5 * cos(a);
  float hem = 0.55 - p_depth * p_travel - p_sag * (0.6 * billow + 0.4 * (1.0 - wu * wu))
            + 0.058 * sin(3.5 * wu + p_phase + p_gust * 14.0);
  float front = -hem / 0.88;

  // Cast shadow lies beyond the hem edge toward the room: y < front. It advances to the wall as the shade drops.
  float side = abs(x) - 0.9;
  float d = y - front;
  float crisp = fillw(max(side, d), 0.6);
  float body = (1.0 - smoothstep(-0.2, 0.0, side)) * (1.0 - smoothstep(-0.04, 0.12, d));
  float edgeY = mix(step(abs(y), 0.9), 1.0 - smoothstep(0.72, 0.9, abs(y)), soft);
  // Contact shade where the window wall meets the floor.
  float baseBand = smoothstep(0.6, 0.82, y);
  float baseSoft = baseBand * (1.0 - smoothstep(-0.2, 0.0, side));

  // Deep velvet shade with alternating fold stripes, darkest in the belly of the shadow.
  float blot = mix(0.6, 1.0, smoothstep(-0.9, 0.95, cos(a - 0.62) + 0.23 * sin(2.0 * a)));
  float belly = 1.0 - smoothstep(-0.42, 0.0, d);
  vec3 shade = mix(c0 * 0.3, c1 * 0.17, 0.4 + 0.25 * (1.0 - billow)) * blot * mix(1.0, 0.62, belly);
  // A little last amber light catches the hem edge from the lit side.
  float rim = halo(abs(d), 0.07) * (1.0 - smoothstep(-0.12, 0.0, d));
  shade = mix(shade, c2 * 0.6, 0.32 * rim * (0.4 + 0.6 * billow));
  vec3 baseCol = mix(c0, c1, 0.3) * 0.2;
  vec3 col = mix(shade, baseCol, clamp(baseBand * 0.9, 0.0, 1.0));

  float aSoft = clamp(body * (0.7 + 0.14 * belly) + baseSoft * 0.62, 0.0, 1.0) * (1.0 - 0.3 * p_close) * edgeY;
  float aCrisp = max(crisp, fillw(max(side, 0.6 - y), 0.5)) * step(abs(y), 0.9);
  float alpha = mix(aCrisp, aSoft, soft);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});
