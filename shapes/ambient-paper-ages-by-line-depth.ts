import { defineShape } from '../core/define.ts';

// Floor mark under the standing sheet: the soft contact shadow its ragged foot presses onto the ground,
// warmer light pooling from the yellowed rows in front of it, and rust foxing settling into the shade.
// Every colour comes from the layer's roles (c0 main, c1 shade, c2 accent); no fixed colours in the GLSL.
export const paperFoot = defineShape({
  name: 'paper-floor-mark',
  about: 'A soft contact shadow and pool of warm aged light on the floor at the foot of a standing sheet.',
  params: { breadth: 0.66, rows: 7, seed: 1, wear: 0.75, progress: 0, sweep: 1, foxing: 0.68, span: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(p_seed, -p_seed);
  float fleck = vnoise(q * 29.0);
  float pulp = vnoise(q * 7.0);
  // The sheet's foot line crosses the strip at uv.y = 0: above it lies behind the page, below it is floor in
  // front of the sheet. The page's side sits at uv.x = breadth / span of the quad's half-width.
  float edgeX = p_breadth / max(0.2, p_span);
  float ext = min(edgeX + 0.14, 0.92);
  float rows = max(1.0, p_rows);
  // The same fibres bite the foot as the sheet's silhouette: a ragged deckle where it meets the floor.
  float rag = 0.04 * (pulp - 0.5) + 0.03 * (fleck - 0.5);
  float rr = length(vec2(uv.x / ext, (uv.y + 0.1) / 0.64)) + rag;
  // The ragged edge of the contact shadow; flat themes draw it solid, soft themes feather it by alpha.
  float d = (rr - 0.96) * 0.4;
  float flatTheme = 1.0 - smoothstep(0.21, 0.32, uStyle.y);
  float softFade = 1.0 - smoothstep(0.32, 0.97, rr);
  float shade = 1.0 - smoothstep(0.30, 0.97, rr);
  // How far the ageing has crossed the lines: the floor warms as the rows yellow, the light travelling left
  // to right with each row's sweep.
  float aged = clamp(p_progress / rows, 0.0, 1.0);
  float x01 = clamp(0.5 + 0.5 * uv.x / max(0.05, edgeX), 0.0, 1.0);
  float row = floor(clamp(p_progress, 0.0, rows - 0.001));
  float travel = mix(0.5, 0.1 + x01 * 0.8, p_sweep);
  float lit = smoothstep(-0.22, 0.3, p_progress - row - travel);
  float frontOn = smoothstep(0.0, 0.3, p_progress + 0.12);
  float warm = (0.28 + 0.72 * aged) * (0.55 + 0.45 * lit) * frontOn;
  // Warm light pools off the yellowed fibres onto the floor in front of the foot.
  float pool = exp(-pow(abs((uv.y + 0.2) / 0.36), 2.0));
  pool *= 1.0 - smoothstep(0.5, 0.93, abs(uv.x) / ext);
  pool *= 1.0 - smoothstep(0.6, 0.92, abs(uv.y));
  pool *= 0.65 + 0.35 * fleck;
  // A darker crease where the deckle edge touches the floor.
  float touch = exp(-pow(abs((uv.y + 0.005) / 0.15), 2.0));
  touch *= 1.0 - smoothstep(edgeX - 0.09, edgeX, abs(uv.x) + 0.05 * (pulp - 0.5));
  touch *= 0.75 + 0.25 * p_wear;
  // Rust foxing settles into the shade as the sheet spots.
  vec2 cell = q * 15.0;
  float spot = hash21(floor(cell));
  float rust = fillw((length(fract(cell) - 0.5) - (spot - 1.0 + 0.31 * p_foxing)) / 15.0, 0.015);
  rust *= smoothstep(0.12, 0.5, shade) * smoothstep(0.02, 0.35, aged) * (1.0 - smoothstep(0.8, 0.96, rr));
  vec3 shadeCol = mix(c1 * 0.16, c2 * 0.1, 0.3 + 0.3 * pulp) * mix(1.08, 0.68, shade);
  vec3 warmCol = mix(c0, c2, 0.1 + 0.2 * fleck) * 0.92;
  vec3 col = mix(shadeCol, warmCol, clamp(pool * warm, 0.0, 1.0));
  col = mix(col, c0 * 0.55, 0.4 * touch);
  col = mix(col, c0 * 0.48, 0.55 * rust);
  float cov = fillw(d, 0.6) * mix(1.0, softFade, 1.0 - flatTheme);
  // Solid interior in flat themes (no see-through paint); a translucent contact shadow in soft ones.
  float alpha = cov * mix(0.34 + 0.46 * max(shade, pool * warm), 1.0, flatTheme);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});
