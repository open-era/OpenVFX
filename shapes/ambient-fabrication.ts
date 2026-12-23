// Shapes for the 3D-printing effect: a tower laid down layer by layer, the nozzle that lays it, and the plate it
// stands on. Every length is in the effect's own units, so the layers keep their real height at any size.
import { defineShape } from '../core/define.ts';

/**
 * A stepped tower seen from the side, printed from the plate up one thin layer at a time. `clock` is the seconds
 * since the effect's period began; layers start at `start` and take `layerT` seconds each, left to right and then
 * right to left. A finished layer starts hot (c0 mixed toward the white-hot c1) and cools to a matte c2 with a soft
 * sheen over `tau` seconds. The tower's half-width steps in every `tier` layers by `step`, down to 0.3 of `width`.
 * `gone` (1 to 0) draws the tower away, the top layer first, each one narrowing to nothing. `margin` is the world height of the empty strip under the plate line.
 */
export const printTower = defineShape({
  name: 'print-tower',
  about: 'A stepped tower of thin layers laid one by one, hot at first, cooling to matte. clock, start, layerT drive it.',
  params: { clock: 0, start: 0.3, layerT: 0.2, layers: 12, pitch: 0.12, width: 0.9, step: 0.2, tier: 4, tau: 0.6, gone: 1, margin: 0.15 },
  glsl: `vec4 shape(vec2 uv) {
  float wx = uv.x * SIZE.x;
  float wy = (uv.y + 1.0) * SIZE.y - p_margin;
  float built = clamp((p_clock - p_start) / p_layerT, 0.0, p_layers);
  float li = max(floor(wy / p_pitch), 0.0);
  float f = wy / p_pitch - li;
  float tr = floor(li / max(p_tier, 1.0));
  float rank = (p_layers - 1.0 - li) / max(p_layers, 1.0);
  float gi = 1.0 - clamp(((1.0 - p_gone) - rank * 0.7) / 0.3, 0.0, 1.0);
  float hw = p_width * max(0.3, 1.0 - p_step * tr) * gi;
  float lead = built - li;
  float dirn = mod(li, 2.0) < 0.5 ? 1.0 : -1.0;
  float reach = dirn > 0.0 ? wx - (-hw + 2.0 * hw * lead) : (hw - 2.0 * hw * lead) - wx;
  float laid = lead >= 1.0 ? -1.0 : (lead > 0.0 ? reach : 1.0);
  float bar = (abs(f - 0.5) - 0.42) * p_pitch;
  float d = max(max(abs(wx) - hw, bar), laid) / max(SIZE.x, SIZE.y);
  float age = max(0.0, p_clock - (p_start + (li + 1.0) * p_layerT));
  float heat = lead < 1.0 ? 1.0 : exp(-age / max(p_tau, 0.05));
  vec3 col = mix(mix(c2, c0, 0.4), c0, heat);
  col = mix(col, c1, heat * heat * 0.5);
  float sheen = (1.0 - heat) * 0.32 * exp(-pow(abs((wx / max(hw, 0.01) + 0.45) * 2.4), 2.0));
  col = mix(col, c1, sheen);
  float a = max(fill(d), EDGE * 0.55 * heat * halo(max(d, 0.0), 0.05)) * step(0.02, hw);
  return vec4(inked(col, d), a);
}`,
});

/**
 * A print nozzle pointing down, its tip at the bottom middle of the quad (0, -0.667): a heater block (c2), a cone (c0)
 * and a hot tip (c1) that glows by `heat` (0 to 1).
 */
export const printNozzle = defineShape({
  name: 'print-nozzle',
  about: 'A 3D-printer nozzle pointing down: c2 heater block, c0 cone, c1 glowing tip; heat 0 to 1 brightens the tip.',
  params: { heat: 0.7 },
  glsl: `vec4 shape(vec2 uv0) {
  vec2 uv = uv0 * 1.2;
  vec2 q = abs(uv - vec2(0.0, 0.45)) - vec2(0.5, 0.4);
  float body = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float neck = max(abs(uv.x) - 0.2, max(uv.y - 1.0, 0.85 - uv.y));
  body = min(body, neck);
  float hw = mix(0.1, 0.5, clamp((uv.y + 0.7) / 0.75, 0.0, 1.0));
  float cone = max(abs(uv.x) - hw, max(uv.y - 0.05, -0.7 - uv.y)) * 0.9;
  float d = min(body, cone) / 1.2;
  float tipD = length(uv - vec2(0.0, -0.8)) - 0.1 * (0.6 + p_heat);
  vec3 col = mix(c2, c0, step(cone, body));
  col = mix(col, c1, fillw(tipD / 1.2, 0.1));
  float a = max(fill(d), max(fill(tipD / 1.2), EDGE * p_heat * halo(max(tipD, 0.0), 0.22)));
  return vec4(inked(col, d), a);
}`,
});

/** The build plate: a rounded bar, c0 body with a c1 line along the top. `top` is the line's width as a share of the quad's height. */
export const printPlate = defineShape({
  name: 'print-plate',
  about: 'A rounded bar: c0 body, c1 line along its top edge. top is that line\'s share of the height.',
  params: { top: 0.35, round: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = clamp(p_round, 0.05, 0.95) * 0.5;
  vec2 w = abs(uv) - vec2(0.85 - r * 0.5, 0.85 - r);
  float d = length(max(w, 0.0)) + min(max(w.x, w.y), 0.0) - r;
  float line = smoothstep(0.85 - p_top * 1.7, 0.85 - p_top * 1.7 + 0.1, uv.y);
  return vec4(inked(mix(c0, c1, line), d * 0.5), fill(d * 0.5));
}`,
});
