// Shapes for light.solar-panel-wall-sweep: a plain exterior wall, the sunlit patch of a reflected
// solar panel carrying a grid of photovoltaic cells and a racing glint, and the light pool it spills
// onto the ground below. Run with LF-only line endings.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

/**
 * The receiving wall. A pale stucco exterior wall with staggered stone courses, a chamfered top
 * cornice and a painted baseboard, dim enough that the reflected sunlight patch pops off it.
 * c0: wall body (secondary), c1: cornice and upper light (primary), c2: baseboard trim (accent).
 */
export const solarWall = defineShape({
  name: 'solar-wall-sweep-wall',
  about: 'A plain exterior wall with staggered stone courses, a top cornice and a painted baseboard.',
  params: { rows: 5, cols: 4, seed: 0, light: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float asp = ASPECT;
  vec2 w = uv * vec2(asp, 1.0);
  vec2 halfW = vec2(asp * 0.95, 0.95);
  float dOut = sdRoundBox2(w, halfW, 0.022);
  float mask = fill(dOut);
  if (mask < 0.002) return vec4(0.0);

  float wy = 0.95;
  float wx = max(asp * 0.95, 0.05);
  float fy = clamp((w.y + wy) / (2.0 * wy), 0.0, 1.0);
  float fx = clamp((w.x + wx) / (2.0 * wx), 0.0, 1.0);

  float grain = vnoise(vec2(w.x * 3.4, w.y * 3.4) + p_seed * 5.3);
  float grain2 = vnoise(vec2(w.x * 10.5 + 4.1, w.y * 10.5 - 2.3) + p_seed * 2.1);
  float tex = 0.84 + 0.18 * grain + 0.12 * grain2;

  // Dim stucco body, brighter toward the top where the sky lights it. Over a light backdrop it keeps a
  // mid tone so a game's recolour still reads on the wall.
  vec3 col = mix(c0 * mix(0.16, 0.36, p_light), c0 * mix(0.33, 0.68, p_light), clamp(0.10 + 0.90 * fy, 0.0, 1.0)) * tex;
  col = mix(col, c1 * 0.34, 0.24 * smoothstep(0.35, 1.0, fy));

  // Staggered stone courses: horizontal beds and alternating vertical joints.
  float rows = max(2.0, floor(p_rows + 0.5));
  float cols = max(2.0, floor(p_cols + 0.5));
  float cy = fy * rows;
  float rowId = floor(cy);
  float fyLine = abs(fract(cy + 0.5) - 0.5) * (2.0 * wy / rows);
  float jointW = max(0.011, PIXEL * 0.55) + (EDGE < 0.2 ? 0.005 : 0.0);
  float hJoint = stroke(fyLine, jointW);
  float odd = rowId - 2.0 * floor(rowId * 0.5);
  float cxg = fx * cols + odd * 0.5;
  float vxLine = abs(fract(cxg + 0.5) - 0.5) * (2.0 * wx / cols);
  float vJoint = stroke(vxLine, jointW) * step(0.02, fy) * step(fy, 0.94);
  float joints = clamp(max(hJoint, vJoint), 0.0, 1.0);
  col = mix(col, c0 * 0.06, joints * 0.82);

  // Painted baseboard along the bottom and a cornice cap along the top.
  float baseTop = 0.085;
  float dBase = (fy - baseTop) * (2.0 * wy);
  col = mix(col, c2 * 0.60, fill(dBase) * 0.94);
  col = mix(col, c0 * 0.06, stroke(dBase, max(0.012, PIXEL * 0.6)) * 0.85);

  float capBot = 0.915;
  float dCap = (capBot - fy) * (2.0 * wy);
  col = mix(col, mix(c2 * 0.80, c0 * 0.30, 0.22), fill(dCap) * 0.95);
  float dCapShadow = (fy - (capBot - 0.018)) * (2.0 * wy);
  col = mix(col, c0 * 0.05, stroke(dCapShadow, max(0.018, PIXEL * 0.65)) * 0.85 * (1.0 - fill(dCap)));

  // Edge bevel rim, then the theme's ink outline in flat styles.
  float rim = stroke(dOut, max(0.013, PIXEL * 0.55));
  col = mix(col, mix(c1, c2, 0.5) * 0.58, rim * 0.6);
  return vec4(inked(col, dOut), mask);
}`,
});

/**
 * The reflected solar panel patch sweeping the wall: pseudo-square photovoltaic cells with
 * chamfered corners, silver busbars and fingers, a bright sunlit backsheet between them, and
 * (pass 1) the hot specular glint racing across the glass.
 * Pass 0: c0 cell wafer (secondary), c1 grid metal (accent), c2 backsheet wash (primary).
 * Pass 1: c0 hot glint (core), c1 glint wash (primary), c2 rim (accent).
 */
export const solarReflection = defineShape({
  name: 'solar-panel-wall-sweep-reflection',
  about: 'A sunlit reflected solar panel patch: a grid of chamfered photovoltaic cells with silver busbars, fingers and a racing hot glint.',
  params: {
    pass: 0, cx: 0, cy: 0, size: 0.6, tilt: 0.2, cols: 4, rows: 3,
    glintX: 0, glint: 1, flat: 0, seed: 0, light: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float asp = ASPECT;
  vec2 w = uv * vec2(asp, 1.0);
  vec2 wallHalf = vec2(asp * 0.95, 0.95);
  float dWall = sdBox2(w, wallHalf);
  float wallMask = fill(dWall);
  if (wallMask < 0.002) return vec4(0.0);

  // Patch local frame: rotated by the reflection tilt and gently sheared like an angled panel.
  vec2 q = w - vec2(p_cx, p_cy);
  float cs = cos(p_tilt);
  float sn = sin(p_tilt);
  vec2 l = vec2(cs * q.x + sn * q.y, -sn * q.x + cs * q.y);
  l.x -= 0.13 * l.y;
  float hh = max(p_size, 0.05);
  float hw = hh * 1.34;
  vec2 halfP = vec2(hw, hh);
  float dPatch = sdRoundBox2(l, halfP, hh * 0.12);
  float isFlat = p_flat > 0.5 ? 1.0 : 0.0;
  float px = PIXEL;

  if (p_pass > 0.5) {
    // ---- Pass 1: the hot specular glint sweeping across the panel glass.
    float inside = fill(dPatch) * wallMask;
    if (inside < 0.002) return vec4(0.0);
    float band = l.x * 0.86 + l.y * 0.52;
    float wBand = hw * 0.34 + 0.04;
    if (isFlat > 0.5) {
      float wb = max(wBand * 0.22, px * 0.85);
      float main = stroke(band - p_glintX, wb);
      float echo = stroke(band - p_glintX + wb * 2.8, wb * 0.55) * 0.9;
      float rim = stroke(dPatch, max(0.018, px * 0.8));
      float a = clamp(max(max(main, echo), rim * 0.85), 0.0, 1.0) * inside;
      vec3 col = mix(c1, c0, clamp(main + rim * 0.7, 0.0, 1.0));
      col = mix(col, c2, rim * 0.45 * (1.0 - main));
      return vec4(col, a * clamp(p_glint, 0.0, 1.2));
    }
    float dBand = abs(band - p_glintX);
    float core = halo(dBand, wBand * 0.42);
    float soft = halo(dBand, wBand * 1.25);
    float dTrail = abs(band - p_glintX + wBand * 1.15);
    float trail = halo(dTrail, wBand * 0.50) * 0.5;
    float rim = stroke(dPatch, max(0.016, px * 0.7)) * 0.75;
    float hot = clamp(core * p_glint * 1.05 + rim * 0.55, 0.0, 1.0);
    float glowA = clamp((soft * 0.75 + trail) * p_glint, 0.0, 1.0);
    vec3 col = mix(c2, c1, glowA);
    col = mix(col, c0, hot);
    float a = clamp(glowA * 0.85 + hot, 0.0, 1.0) * inside;
    return vec4(col, a);
  }

  // ---- Pass 0: the solar cell grid itself.
  float cols = max(2.0, floor(p_cols + 0.5));
  float rows = max(2.0, floor(p_rows + 0.5));
  vec2 n = vec2(cols, rows);
  vec2 cellArea = vec2(2.0 * hw, 2.0 * hh) / n;
  vec2 gp = (l + halfP) / (2.0 * halfP);
  vec2 cp = gp * n;
  vec2 ci = clamp(floor(cp), vec2(0.0), n - 1.0);
  vec2 cf = fract(cp) * 2.0 - 1.0;
  vec2 cl = cf * cellArea * 0.5;

  float cmin = min(cellArea.x, cellArea.y);
  float gapW = cmin * (isFlat > 0.5 ? 0.095 : 0.068);
  vec2 ch = cellArea * 0.5 - vec2(gapW);
  vec2 aq = abs(cl);
  float chamfer = min(ch.x, ch.y) * 0.34;
  float dBox = max(aq.x - ch.x, aq.y - ch.y);
  float dCham = (aq.x + aq.y - (ch.x + ch.y - chamfer)) * 0.70710678;
  float dCell = max(dBox, dCham);

  // Wafer body: dark tinted silicon with a soft diagonal sheen and per-cell variation.
  float cellKey = hash21(ci + vec2(p_seed * 1.7, 3.7));
  float diag = clamp(0.5 + 0.5 * dot(cl, vec2(0.62, 0.78)) / max(min(ch.x, ch.y), 0.001), 0.0, 1.0);
  vec3 wafer = c0 * mix(0.14 + 0.18 * diag + 0.13 * cellKey, 0.44 + 0.22 * diag + 0.14 * cellKey, p_light);

  // Busbars run along local y, fine fingers across local x.
  float busW = max(cmin * 0.048, px * 0.60);
  float dBus = abs(abs(cl.x) - ch.x * 0.38);
  float bus = fillw(dBus - busW, 0.15);
  float fingerPitch = cellArea.y / 6.0;
  float fingerD = abs(fract(cl.y / fingerPitch + 0.5) - 0.5) * fingerPitch;
  float fingerW = max(fingerPitch * 0.20, px * 0.40);
  float fingers = stroke(fingerD, fingerW) * (isFlat > 0.5 ? 0.28 : 0.55);
  float inCell = step(dCell, 0.0);
  wafer = mix(wafer, c1, 0.86 * bus * inCell);
  wafer = mix(wafer, c1, 0.58 * fingers * inCell);

  // Sunlit backsheet between the cells with a faint diagonal glass streak.
  float streak = clamp(0.5 + 0.5 * sin((l.x - l.y) * 8.5 + p_seed * 3.0), 0.0, 1.0);
  vec3 sheetCol = mix(c2 * 0.60, c2 * 0.95, 0.35 + 0.45 * streak);
  sheetCol = mix(sheetCol, c1, 0.18 * clamp(0.5 + 0.5 * sin((l.x + l.y) * 6.0), 0.0, 1.0));

  float cellMask = fillw(dCell, 0.22);
  vec3 rgb = mix(sheetCol, wafer, cellMask);

  float glowR = hw * (0.55 + 0.35 * p_glint);
  float body = fill(dPatch) * wallMask;
  if (isFlat > 0.5) {
    float rim = stroke(dPatch, max(0.018, px * 0.8)) * wallMask;
    float a = clamp(max(body, rim * 0.92), 0.0, 1.0);
    vec3 col = mix(inked(rgb, dPatch), c1, rim * (1.0 - body * 0.7));
    return vec4(col, a);
  }
  float outer = halo(max(dPatch, 0.0), glowR) * wallMask * 0.26;
  float rim = stroke(dPatch, max(0.010, px * 0.55)) * wallMask * 0.42;
  float a = clamp(body + outer * (1.0 - body) + rim * (1.0 - body), 0.0, 1.0);
  vec3 wash = mix(c2, c1, 0.25);
  vec3 col = (inked(rgb, dPatch) * body + wash * outer * (1.0 - body) + c1 * rim * (1.0 - body)) / max(a, 1e-4);
  return vec4(col, a);
}`,
});

/**
 * The pool of reflected sunlight spilled on the floor below the wall. A soft warm ellipse with a
 * bright core and faint cell-gap bars sliding through it; crisp ellipse with bars in flat styles.
 * c0: pool light (primary), c1: deep pool shade (secondary), c2: hot core (core).
 */
export const solarFloorSpill = defineShape({
  name: 'solar-panel-wall-sweep-spill',
  about: 'A soft pool of reflected sunlight on the floor with a hot core and faint cell-gap bars.',
  params: { power: 0.8, flat: 0, seed: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float isFlat = p_flat > 0.5 ? 1.0 : 0.0;
  float d = length(uv * vec2(1.0, 1.06)) - 0.72;
  float bars = smoothstep(0.42, 0.62, abs(sin((uv.x * 2.6 + p_seed * 0.7) * 3.14159)));
  if (isFlat > 0.5) {
    float m = fill(d);
    float inner = fill(length(uv * vec2(1.35, 1.42)) - 0.36);
    float rim = stroke(d, max(0.03, PIXEL * 0.9));
    vec3 col = mix(c1 * 0.7, c0, clamp(0.35 + 0.65 * (1.0 - max(d, 0.0)), 0.0, 1.0));
    col = mix(col, c2, inner * 0.75);
    col = mix(col, c0 * 0.62, bars * 0.35 * (1.0 - inner));
    col = mix(col, c2, rim * 0.55);
    return vec4(col, clamp(m, 0.0, 1.0));
  }
  float body = halo(max(d, 0.0), 0.60);
  float core = halo(max(length(uv * vec2(1.50, 1.70)) - 0.06, 0.0), 0.50);
  vec3 col = mix(c1 * 0.40, c0 * 0.95, clamp(body, 0.0, 1.0));
  col = mix(col, c2, core * 0.50);
  col = mix(col, c0 * 0.40, bars * 0.32 * body);
  float a = clamp(body * clamp(p_power, 0.0, 1.2) * 0.88, 0.0, 1.0);
  return vec4(col, a);
}`,
});
