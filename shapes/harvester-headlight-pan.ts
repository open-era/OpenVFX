import { defineShape } from '../core/define.ts';

/** The wheat field floor: an oval bed of furrows and stubble, with the headlight swath lighting it. */
export const wheatBed = defineShape({
  name: 'harvester-wheat-bed',
  about: 'An oval furrowed wheat bed with irregular stubble tufts, lit by a beam swath sliding across it.',
  params: { panX: 0, litW: 0.3, rows: 6, seed: 0.3, lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Soft-edged oval patch so the bed sits in the scene instead of a rectangle.
  vec2 e = uv * vec2(0.86, 1.12);
  float rEdge = length(e);
  float cov = fill((rEdge - 0.94) * 0.32);

  float rows = max(p_rows, 1.0);
  float rr = (uv.y * 0.5 + 0.5) * rows;
  float rowId = floor(rr);
  float rf = fract(rr);

  // Brightness from the panning headlight swath.
  float lx = (uv.x - p_panX) / max(p_litW, 0.05);
  float lit = exp(-lx * lx) * p_lit;

  // Soil and furrow ridges.
  float furrow = (1.0 - smoothstep(0.06, 0.30, rf));
  vec3 soil = mix(c1 * 0.52, c1 * 0.30, clamp(rf, 0.0, 1.0));
  soil = mix(soil, c1 * 0.16, furrow * 0.45);
  soil = mix(soil, c0 * 0.72, lit * 0.55);

  // Scattered stubble along each row: irregular cells with random skips and heights.
  float persp = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float scale = mix(1.0, 0.6, persp);
  float cols = 15.0;
  float rowOff = hash21(vec2(rowId + 0.5, p_seed * 3.0)) * 4.0;
  float cx = (uv.x + 1.0) * 0.5 * cols + rowOff;
  float colId = floor(cx);
  float cf = fract(cx);
  float rnd = hash21(vec2(colId + p_seed * 19.0, rowId + p_seed * 7.0));
  float tuft = step(0.52, rnd);
  float wf = (cf - 0.3 - 0.4 * hash21(vec2(rowId, colId + p_seed))) * (2.0 / cols) * scale;
  float up = rf - 0.28;
  float hf = 0.28 + 0.48 * fract(rnd * 7.3);
  float stemW = 0.011 * (0.7 + 0.5 * scale);
  float stem = step(0.0, up) * step(up, hf * 0.74) * smoothstep(stemW, stemW * 0.35, abs(wf));
  float earT = (up - hf * 0.84) / max(hf * 0.28, 0.001);
  float earW = 0.030 * (0.7 + 0.5 * scale);
  float ear = step(0.0, up) * (1.0 - smoothstep(0.5, 1.0, length(vec2(wf / earW, earT))));
  float tuftM = max(stem, ear) * tuft * step(0.02, rf) * step(rf, 0.98);

  vec3 stalkC = mix(c0 * 0.66, c0, 0.4 + 0.45 * lit);
  vec3 earC = mix(c0, c2, 0.25 + 0.7 * lit);
  vec3 col = mix(soil, mix(stalkC, earC, ear), tuftM);

  // Darken toward the oval rim so the bed sits in the night.
  col = mix(col, c1 * 0.22, smoothstep(0.62, 1.0, rEdge) * 0.6);
  return vec4(col, cov);
}`,
});

/** The light pool thrown on the wheat floor, with grain glints along the rows. */
export const lightPool = defineShape({
  name: 'harvester-light-pool',
  about: 'A soft elliptical pool of headlight on a wheat floor, with grain glints riding the rows.',
  params: { rows: 8, seed: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float flatPaint = 1.0 - step(0.201, EDGE);
  float r = length(uv);
  float d = (r - 0.92) * 0.7;
  float soft = clamp(1.0 - r * r, 0.0, 1.0);
  float body = fill(d) * mix(pow(soft, 1.35), 1.0, flatPaint);
  // Grain glints riding the wheat rows inside the pool.
  vec2 g = vec2((uv.x * 0.5 + 0.5) * 13.0, (uv.y * 0.5 + 0.5) * p_rows * 1.5 + p_seed);
  vec2 gi = floor(g);
  vec2 gf = fract(g) - 0.5;
  float speck = step(0.66, hash21(gi + p_seed * 7.0));
  float glint = speck * (1.0 - smoothstep(0.06, 0.24, length(gf * vec2(1.0, 1.35))));
  glint *= (1.0 - smoothstep(0.35, 1.0, r));
  vec3 col = mix(c0, c1, (1.0 - smoothstep(0.40, 1.0, r)));
  col = mix(col, c2, (1.0 - smoothstep(0.10, 0.80, r)) * (1.0 - 0.55 * flatPaint) + glint * 0.75);
  return vec4(col, clamp(body + glint * 0.55 * fill(d) * (1.0 - flatPaint), 0.0, 1.0));
}`,
});
