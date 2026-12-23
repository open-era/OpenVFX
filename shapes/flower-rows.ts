// Shapes for an aerial view of flowers planted in parallel rows: leafy row strips (`flowerBeds`) and the
// individual blossoms along them (`blossomRows`, drawn twice, once per row parity, so two rows of colour can be
// coloured and switched apart). Both read the box as -1..1 and share the same wavy row coordinates, so every
// blossom sits on its own foliage row. The planted field sits inside the central 88% of the box, leaving a clear
// margin so nothing is cut at the quad's edge.
import { defineShape } from '../core/define.ts';

/**
 * Shared row geometry in content coordinates c (0..1 across the planted square): a gentle fold that ripples with
 * the breeze, and the cell hashes that keep each play's blossoms in the same spots in both layers (PLAY is fixed
 * for the whole play; SEED changes per loop).
 */
const ROWS = `
vec2 fieldCoords(vec2 uv) {
  return ((uv + vec2(1.0)) * 0.5 - vec2(0.06)) / 0.88;
}
float rowCycles() { return max(1.0, floor(p_wave + 0.5)); }
float rowPhase(vec2 c, float row) {
  return 6.2831853 * (U * rowCycles() - c.x * 0.7 + row * 0.23);
}
float rowWave(vec2 c) {
  float k = 0.45 * p_sway * sin(6.2831853 * rowCycles() * U + c.x * 2.6);
  return p_fold * 0.57 * sin(3.14159265 * 1.76 * p_folds * c.x + PLAY * 6.2831853 + k);
}
float cellRand(float col, float row, float salt) {
  return hash21(vec2(mod(col, 32.0) + salt * 13.0 + PLAY * 41.0, row * 7.0 + salt * 3.0));
}
`;

/** Parallel rows of leafy foliage strips. */
export const flowerBeds = defineShape({
  name: 'flower-beds',
  about: 'Leafy strips planted in wavy parallel rows, with scalloped rims, midribs and chevron leaf veins. rows and perRow set the planting grid.',
  params: { rows: 5, perRow: 8, width: 0.78, fold: 0.03, folds: 2, sway: 0.6, wave: 1, grow: 1 },
  glsl: `${ROWS}
vec4 shape(vec2 uv) {
  vec2 c = fieldCoords(uv);
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0) return vec4(0.0);
  float R = max(1.0, floor(p_rows + 0.5));
  float C = max(1.0, floor(p_perRow + 0.5));
  float gy = (c.y - rowWave(c)) * R;
  float row = floor(gy);
  if (row < 0.0 || row >= R) return vec4(0.0);
  float rowT = fract(gy);
  float lv = (rowT - 0.5) / R;
  float cr = mod(row, 2.0);
  float cx = c.x * C + cr * 0.5;
  float lx = fract(cx);
  // Scalloped leafy rim, one bump per blossom, rounded off where the planted square ends.
  float bump = 0.86 + 0.14 * sin(3.14159265 * lx * 2.0 + row * 1.3 + PLAY * 6.2831853);
  float cap = smoothstep(0.0, 0.035, c.x) * (1.0 - smoothstep(0.965, 1.0, c.x));
  float hh = p_width * 0.5 / R * bump * p_grow * cap;
  if (hh < 0.002) return vec4(0.0);
  float d = abs(lv) - hh;
  // Leaf shading: a raised pale ridge along the middle of the strip, deep shade under the rim.
  float t = clamp(lv / max(hh, 1e-4), -1.0, 1.0);
  float tone = 1.0 - 0.55 * t * t;
  vec3 col = mix(c0 * 0.36, c0 * 0.76, tone);
  // Chevron veins fan out from the midrib, one pair per blossom.
  float vx = fract(lx + abs(t) * 0.42);
  float vein = smoothstep(0.5, 0.92, 1.0 - abs(vx - 0.5) * 2.0);
  col = mix(col, c1, 0.48 * vein * (0.55 + 0.45 * (1.0 - t * t)));
  // A dark seam runs down the middle of the row.
  col = mix(col, c0 * 0.32, 0.55 * (1.0 - smoothstep(0.02, 0.18, abs(t))));
  // A hint of sunlit tips on the bright side of each bump.
  float tip = smoothstep(0.80, 1.0, t) * smoothstep(0.35, 0.8, 1.0 - abs(lx - 0.5) * 2.0);
  col = mix(col, c2, 0.18 * tip);
  float inkK = 0.28 / max(hh, 0.0075);
  col = inked(col, d * inkK);
  return vec4(col, fillw(d, 0.04));
}`,
});

/** Individual blossoms spaced along alternate rows (`parity` 0 draws even rows, 1 draws odd rows). */
export const blossomRows = defineShape({
  name: 'blossom-rows',
  about: 'Rounded-petalled blossoms arranged in rows. parity picks even or odd rows; petals, size and sway shape each bloom, and the breeze wave bends them across the field.',
  params: { rows: 5, perRow: 8, parity: 0, size: 1, petals: 5, fold: 0.03, folds: 2, sway: 0.6, wave: 1, grow: 1 },
  glsl: `${ROWS}
vec4 shape(vec2 uv) {
  vec2 c = fieldCoords(uv);
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0) return vec4(0.0);
  float R = max(1.0, floor(p_rows + 0.5));
  float C = max(1.0, floor(p_perRow + 0.5));
  float gy = (c.y - rowWave(c)) * R;
  float row = floor(gy);
  if (row < 0.0 || row >= R) return vec4(0.0);
  if (abs(mod(row, 2.0) - p_parity) > 0.5) return vec4(0.0);
  float rowT = fract(gy);
  float cr = mod(row, 2.0);
  float cx = c.x * C + cr * 0.5;
  float colId = floor(cx);
  float h1 = cellRand(colId, row, 1.0);
  float h2 = cellRand(colId, row, 2.0);
  float h3 = cellRand(colId, row, 3.0);
  float h4 = cellRand(colId, row, 4.0);
  // The breeze: each blossom leans around its own spot in a wave rolling across the rows.
  float ph = rowPhase(c, row) + h1 * 6.2831853;
  float lean = p_sway * sin(ph);
  vec2 local = vec2((fract(cx) - 0.5) / C, (rowT - 0.5) / R);
  vec2 jit = vec2(h2 - 0.5, h3 - 0.5) * vec2(1.0 / C, 1.0 / R) * 0.05;
  vec2 q = local - jit - vec2(lean * 0.04 / C, p_sway * 0.25 * cos(ph) * 0.025 / R);
  // baseR is the blossom's full outer radius, kept inside its cell so no petal is clipped.
  float baseR = min(1.0 / C, 1.0 / R) * 0.38 * p_size * p_grow * (0.88 + 0.20 * h4);
  if (baseR < 0.00075) return vec4(0.0);
  float n = clamp(floor(p_petals + 0.5), 3.0, 8.0);
  float rot = h1 * 6.2831853 + 0.4 * lean;
  float dP = 1e3;
  float tipT = 0.0;
  float pw = baseR * clamp(1.6 / n, 0.17, 0.36);
  float pl = baseR * 0.48;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    if (fk < n) {
      float ang = fk * 6.2831853 / n + rot;
      vec2 dir = vec2(cos(ang), sin(ang));
      vec2 perp = vec2(-dir.y, dir.x);
      float pu = dot(q, dir);
      float pv = dot(q, perp);
      float dd = (length(vec2((pu - baseR * 0.50) / pl, pv / pw)) - 1.0) * min(pl, pw);
      if (dd < dP) {
        dP = dd;
        tipT = clamp(pu / (baseR * 0.98), 0.0, 1.0);
      }
    }
  }
  float rc = baseR * 0.22;
  float dC = length(q) - rc;
  // Petals deepen near the heart and brighten toward their tips; the heart is a light bead with a soft core.
  vec3 petal = mix(c0 * 0.9, c1, smoothstep(0.72, 1.0, tipT));
  vec3 heart = mix(c2, c1, 0.35 * smoothstep(rc * 0.7, 0.0, length(q)));
  bool ctr = dC < 0.0;
  float d = ctr ? dC : dP;
  vec3 col = ctr ? heart : petal;
  // A bright pass of breeze rolls across the field with the same phase as the sway.
  float pass = 0.5 + 0.5 * sin(rowPhase(c, row));
  float swing = 0.22 * clamp(p_sway * 2.0, 0.0, 1.0);
  col *= 0.99 + swing * (pass - 0.5);
  float cov = ctr ? fillw(dC, 0.015) : fillw(dP, 0.025);
  float inkK = 0.43 / max(baseR, 0.02);
  col = inked(col, d * inkK);
  return vec4(col, cov);
}`,
});
