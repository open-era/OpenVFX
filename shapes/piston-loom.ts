// Shapes for a piston loom: a machined piston body (fallback for the column meshes), a woven plaid cloth
// that grows row by row on the floor, and the glowing floor pads under the piston row.
import { defineShape } from '../core/define.ts';

/**
 * An upright machined piston filling most of its quad. Shaded as a rounded cylinder from c1 to c0 with
 * accent collars (c2), a hot crown when `heat` is high and a soft glow above the crown in soft themes.
 */
export const pistonBody = defineShape({
  name: 'piston-body',
  about: 'An upright machined piston cylinder with collars, a crown and a hot glow when p_heat rises.',
  params: {
    /** 0..1 how hard the piston is pumping; brightens the crown and the glow above it. */
    heat: 0,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sd = sdRoundBox(uv, vec2(0.84, 0.86), 0.12);
  float nx = clamp(uv.x / 0.84, -1.0, 1.0);
  float ny = clamp(uv.y / 0.86, -1.0, 1.0);
  float lit = clamp(0.5 + 0.5 * nx, 0.0, 1.0);
  float round = sqrt(max(1.0 - nx * nx, 0.0));
  float heat = clamp(p_heat, 0.0, 1.0);

  // Rounded metal body: c0 is the deep shade, c1 the lit metal: highlight left of centre, shade at the right edge.
  vec3 metal = mix(c0, c1, clamp(0.10 + 0.80 * pow(lit, 1.25) * (0.45 + 0.55 * round), 0.0, 1.0));
  float sheen = exp(-pow(abs((nx + 0.36) / 0.17), 2.0));
  metal = mix(metal, c1, 0.42 * sheen);

  // Recessed accent collars.
  float collar = (1.0 - smoothstep(0.0, 0.05, abs(ny - 0.44)))
               + (1.0 - smoothstep(0.0, 0.05, abs(ny + 0.40)));
  metal = mix(metal, mix(c2, c1, 0.30 * round), clamp(collar, 0.0, 1.0) * 0.85);

  // Crown with an accent rim that heats up as the piston drives upward.
  float crown = smoothstep(0.58, 0.66, ny);
  vec3 crownCol = mix(c0, c1, clamp(0.28 + 0.48 * lit + 0.30 * heat, 0.0, 1.0));
  crownCol = mix(crownCol, c2, 0.42 * heat * (1.0 - smoothstep(0.70, 0.86, ny)));
  metal = mix(metal, crownCol, crown);

  // Base flange band.
  float flange = 1.0 - smoothstep(0.0, 0.05, abs(ny + 0.80));
  metal = mix(metal, mix(c0, c2, 0.30 + 0.50 * heat), flange * 0.8);

  float cover = fillw(sd, 0.55);
  float topY = uv.y - 0.84;
  float glow = EDGE * 0.9 * step(0.0, topY) * halo(max(topY, 0.0), 0.44)
             * (1.0 - smoothstep(0.20, 0.75, abs(nx))) * (0.22 + 0.78 * heat);
  vec3 rgb = inked(metal, sd);
  vec3 hotCol = mix(c1, c2, 0.45);
  rgb = mix(hotCol, rgb, clamp(cover / max(max(cover, glow), 1e-4), 0.0, 1.0));
  return vec4(rgb, max(cover, glow));
}`,
});

/**
 * A colorful woven plaid lying flat: warp columns in c0/c2/c1 crossing weft courses in c1/c0/c2, in a plain
 * weave over-under with shaded threads and seams. Rows appear from the near edge as p_progress grows (the
 * active row is woven left to right up to a bright head), and p_roll lifts the finished cloth away from the
 * far edge back toward the loom.
 */
export const wovenCloth = defineShape({
  name: 'woven-cloth',
  about: 'A colorful plaid of interlaced warp and weft threads revealed row by row, then rolled away.',
  params: {
    /** Number of warp threads across the width. */
    cols: 8,
    /** Number of weft courses from near to far. */
    rows: 5,
    /** 0..1 share of rows woven so far. */
    progress: 1,
    /** 0..1 share of the finished cloth rolled away from the far edge. */
    roll: 0,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec3 warpTone(float i) {
  float m = mod(i, 6.0);
  if (m < 0.5) return c0;
  if (m < 1.5) return c2;
  if (m < 2.5) return c0;
  if (m < 3.5) return c1;
  if (m < 4.5) return c2;
  return c1;
}

vec3 weftTone(float j) {
  float m = mod(j, 4.0);
  if (m < 0.5) return c1;
  if (m < 1.5) return c0;
  if (m < 2.5) return c2;
  return c0;
}

vec4 shape(vec2 uv) {
  float cols = max(p_cols, 2.0);
  float rows = max(p_rows, 1.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  float roll = clamp(p_roll, 0.0, 1.0);

  float px = (uv.x * 0.5 + 0.5) * cols;
  float py = (uv.y * 0.5 + 0.5) * rows;
  float ix = clamp(floor(px), 0.0, cols - 1.0);
  float iy = clamp(floor(py), 0.0, rows - 1.0);
  float fx = clamp(px - ix, 0.0, 0.999);
  float fy = clamp(py - iy, 0.0, 0.999);

  // Reveal: rows below rVis are fully woven; the active row is woven up to the head column.
  float rVis = prog * rows;
  float rIdx = min(floor(rVis), rows - 1.0);
  float head = prog >= 1.0 ? cols : fract(rVis) * cols;
  float yFull = (rIdx / rows) * 2.0 - 1.0;
  float yActive = ((rIdx + 1.0) / rows) * 2.0 - 1.0;
  float xHead = (head / cols) * 2.0 - 1.0;
  float sdFull = uv.y - yFull;
  float sdActive = max(max(uv.x - xHead, yFull - uv.y), uv.y - yActive);
  float sdWoven = prog >= 1.0 ? -2.0 : min(sdFull, sdActive);
  // Roll: the finished cloth lifts away from the far edge back toward the near edge.
  float sdRoll = uv.y - (1.0 - 2.0 * roll);
  float sdEdge = sdRoundBox(uv, vec2(0.93, 0.93), 0.05);
  float sd = max(max(sdWoven, sdRoll), sdEdge);
  float cover = fillw(sd, 0.35);

  // Plain weave: alternate which thread lies on top.
  float warpTop = step(mod(ix + iy, 2.0), 0.5);
  vec3 wc = warpTone(ix);
  vec3 fc = weftTone(iy);
  float ridgeX = sin(clamp(fx, 0.03, 0.97) * 3.14159265);
  float ridgeY = sin(clamp(fy, 0.03, 0.97) * 3.14159265);
  vec3 warpShade = wc * (0.50 + 0.50 * ridgeX);
  vec3 weftShade = fc * (0.50 + 0.50 * ridgeY);
  vec3 rgb = mix(weftShade, warpShade, warpTop);
  float seamX = smoothstep(0.40, 0.50, abs(fx - 0.5));
  float seamY = smoothstep(0.40, 0.50, abs(fy - 0.5));
  float seam = warpTop * seamX + (1.0 - warpTop) * seamY;
  rgb = mix(rgb, rgb * 0.42, seam * 0.8);

  // Bright hot head where the shuttle is weaving the active row.
  float activeRow = prog < 1.0 ? step(rIdx, py) * step(py, rIdx + 1.0) : 0.0;
  float dHead = abs(px - head);
  float headGlow = activeRow * exp(-dHead * dHead / 0.55);
  vec3 hot = mix(c0, c2, 0.55);
  rgb = mix(rgb, hot, 0.72 * headGlow);

  float reachFade = (1.0 - smoothstep(0.72, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.94, abs(uv.y)));
  float glowA = EDGE * 0.8 * activeRow * halo(dHead, 1.8) * reachFade * (1.0 - cover);
  vec3 outRgb = inked(rgb, sd);
  float a = max(cover, glowA);
  outRgb = mix(mix(c0, c2, 0.6), outRgb, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * The row of glowing floor pads under the pistons: at most five elliptical pads at p_x0 + i * p_dx, each a
 * solid plate with a bright accent ring that flares as its p_heatN rises.
 */
export const loomPads = defineShape({
  name: 'loom-pads',
  about: 'Five floor pads in a row under the pistons, each ring flaring with its own heat value.',
  params: {
    /** First pad centre along the quad width, -1..1. */
    x0: -0.7,
    /** Spacing between pad centres along the quad width. */
    dx: 0.35,
    /** Pad radius across the quad width. */
    padx: 0.2,
    /** Pad radius along the quad height. */
    pady: 0.8,
    heat0: 0,
    heat1: 0,
    heat2: 0,
    heat3: 0,
    heat4: 0,
  },
  glsl: `vec4 padAt(vec2 uv, float cx, float heat) {
  vec2 d = vec2((uv.x - cx) / max(p_padx, 1e-3), uv.y / max(p_pady, 1e-3));
  float r = length(d);
  float h = clamp(heat, 0.0, 1.0);
  float sdPad = r - 0.86;
  float cover = fillw(sdPad, 0.5);
  float ring = stroke(abs(r - 0.69), 0.13);
  vec3 padCol = mix(c0, c1, 0.10 + 0.35 * h);
  vec3 ringCol = mix(c1, c2, 0.15 + 0.80 * h);
  vec3 rgb = mix(padCol, ringCol, ring);
  rgb = inked(rgb, sdPad);
  float fade = (1.0 - smoothstep(0.78, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.97, abs(uv.y)));
  float haloA = EDGE * 0.8 * halo(max(r - 0.86, 0.0), 0.42) * fade * h;
  return vec4(rgb, max(cover, haloA));
}
vec4 shape(vec2 uv) {
  vec4 outRgb = padAt(uv, p_x0, p_heat0);
  vec4 b = padAt(uv, p_x0 + p_dx, p_heat1);
  if (b.a > outRgb.a) outRgb = b;
  b = padAt(uv, p_x0 + 2.0 * p_dx, p_heat2);
  if (b.a > outRgb.a) outRgb = b;
  b = padAt(uv, p_x0 + 3.0 * p_dx, p_heat3);
  if (b.a > outRgb.a) outRgb = b;
  b = padAt(uv, p_x0 + 4.0 * p_dx, p_heat4);
  if (b.a > outRgb.a) outRgb = b;
  return outRgb;
}`,
});
