import { defineShape } from '../core/define.ts';

/**
 * One shingled half of a roof seen face-on, with its inner edge (the split seam) on one side. `side` is 1 for the
 * left half and -1 for the right, so the same drawing serves both. `courses` is the number of shingle rows, and `seam`
 * how brightly the inner edge catches the starlight. The panel is drawn inside the middle 94% of its quad so its edge
 * fades cleanly inside the quad and its ink outline shows.
 */
export const roofPanel = defineShape({
  name: 'roof-panel',
  about: 'One shingled half of a roof with a ridge cap and a starlit inner seam; mirror it with side.',
  params: { side: 1, courses: 6, seam: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float s = 0.94;
  vec2 q = uv / s;
  float lx = q.x * p_side;
  float d = (max(abs(q.x), abs(q.y)) - 1.0) * s;
  float rows = max(p_courses, 1.0);
  float vrow = (q.y + 1.0) * 0.5 * rows;
  float row = floor(vrow);
  float rowF = fract(vrow);
  float stagger = hash21(vec2(mod(row, 17.0), 2.0 + p_side));
  float col = (lx + 0.5 * stagger + 0.25) * 2.4;
  float colF = fract(col);
  float jointW = max(0.055, min(0.17, PIXEL * 2.0));
  float lipW = max(0.14, min(0.32, PIXEL * 1.3 * rows * 0.5));
  float joint = 1.0 - smoothstep(0.0, jointW, min(colF, 1.0 - colF));
  float lip = 1.0 - smoothstep(0.0, lipW, rowF);
  float l = clamp(0.5 + 0.35 * q.y + 0.15 * lx, 0.0, 1.0);
  vec3 paint = mix(c1, c0, 0.25 + 0.75 * l);
  paint *= 1.0 - 0.42 * max(joint, lip);
  float cap = smoothstep(0.72, 0.82, lx);
  paint = mix(paint, mix(c2, c1, 0.15), cap * 0.92);
  float eave = (1.0 - smoothstep(-0.88, -0.76, q.y));
  paint = mix(paint, c1 * 0.72, eave * 0.8);
  float trim = smoothstep(0.84, 0.90, q.y) * (1.0 - smoothstep(0.96, 1.0, q.y));
  paint = mix(paint, c2, trim * 0.75);
  float edgeD = 1.0 - lx;
  float seamRim = (1.0 - smoothstep(0.0, 0.075, edgeD)) * p_seam;
  paint = mix(paint, c2, clamp(seamRim, 0.0, 1.0) * 0.9);
  return vec4(inked(paint, d * 1.2), fillw(d, 0.14));
}`,
});

/**
 * A horizontal roof beam framing the opening, with a cornice and an accent band along its top. Drawn inside the middle
 * 94% of its quad.
 */
export const roofRail = defineShape({
  name: 'roof-rail',
  about: 'A horizontal roof beam with a cornice and an accent top band.',
  params: { edge: 0.94 },
  glsl: `vec4 shape(vec2 uv) {
  float s = p_edge;
  vec2 q = uv / s;
  float d = (max(abs(q.x), abs(q.y)) - 1.0) * s;
  float h = clamp(q.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 paint = mix(c1, c0, 0.25 + 0.55 * h);
  float topBand = smoothstep(0.55, 0.88, h);
  paint = mix(paint, c2, topBand * 0.85);
  float low = 1.0 - smoothstep(0.0, 0.28, h);
  paint = mix(paint, c1 * 0.68, low * 0.6);
  return vec4(inked(paint, d * 1.2), fillw(d, 0.14));
}`,
});

/**
 * A rectangular view of night sky: a deep star field with a soft nebula band and twinkling stars. `stars` is the grid
 * density (cells across each half), `starSize` scales the stars, `twinkle` their pulse speed, `band` the nebula and
 * `tilt` its angle. c0 is the deep sky, c1 the nebula and c2 the stars. The field fades out inside its quad border so
 * no hard quad edge ever shows.
 */
export const starfield = defineShape({
  name: 'roof-starfield',
  about: 'A night sky field: deep backdrop, soft nebula band and twinkling stars.',
  params: { stars: 8, starSize: 1, twinkle: 1.1, band: 0.7, tilt: -0.5 },
  glsl: `vec3 starCell(vec2 q, float cells, float prob, float radBase, float bright, float off) {
  vec2 g = q * cells + vec2(PLAY * 23.1 + off, PLAY * 13.7 - off);
  vec2 c = floor(g);
  vec2 f = fract(g);
  vec2 cw = mod(c, 61.0);
  float h1 = hash21(cw + vec2(1.3 + off, 7.1));
  float h2 = hash21(cw + vec2(5.7, 2.3 + off));
  float h3 = hash21(cw + vec2(9.2, 4.8 + off * 1.7));
  float h4 = hash21(cw + vec2(3.4 + off * 2.1, 6.6));
  float present = step(h3, prob);
  vec2 sc = 0.30 + 0.40 * vec2(h1, h2);
  vec2 dv = (f - sc) / cells;
  float cSize = 1.0 / cells;
  float flatStyle = step(EDGE, 0.2);
  float rad = radBase * (0.55 + 0.85 * h4) * p_starSize * mix(1.0, 1.8, flatStyle);
  rad = min(rad, 0.30 * cSize);
  rad = max(rad, PIXEL * 0.75);
  float dd = length(dv) - rad;
  float tw = 0.58 + 0.42 * sin(T * (1.0 + 2.6 * h1) * p_twinkle + h4 * 6.2831853 + PLAY * 9.7);
  float twAmt = clamp(p_twinkle * 0.8, 0.0, 1.0);
  float lit = mix(1.0, tw, twAmt);
  float body = fillw(dd, max(rad * 0.9, 0.025)) * present * lit;
  float glowA = EDGE * 0.55 * halo(max(dd, 0.0), rad * 3.4 + 0.02) * present * lit;
  float a = clamp(max(body, glowA), 0.0, 1.0);
  return vec3(a * bright * (0.5 + 0.7 * h4));
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float rr = length(q * vec2(0.9, 1.0));
  vec3 sky = mix(c0 * 0.34, c0 * 0.72, (1.0 - smoothstep(0.0, 1.15, rr)));
  vec2 bq = rot2(p_tilt) * q;
  float sway = 0.11 * sin(bq.x * 2.3 + 0.7 + PLAY * 6.0) + 0.05 * sin(bq.x * 5.2 - 1.1);
  float bd = abs(bq.y - sway);
  float cloud = fbm(vec2(bq.x * 2.4, bq.y * 3.2) + vec2(PLAY * 7.3, 1.9));
  float wisp = vnoise(q * 4.3 + vec2(3.1, PLAY * 5.7));
  float bandMask = exp(-bd * bd * 4.8) * p_band;
  float bmix = clamp((0.35 + 0.85 * cloud) * bandMask, 0.0, 1.0);
  vec3 neb = mix(c0, c1, clamp(0.35 + 0.65 * cloud, 0.0, 1.0));
  sky = mix(sky, neb, bmix);
  sky += c1 * wisp * bandMask * 0.12;
  float flatNeed = step(EDGE, 0.2);
  float dens = p_stars * mix(1.0, 0.72, flatNeed) * mix(1.0, 0.85, step(0.001, PIXEL));
  vec3 st = vec3(0.0);
  st += starCell(q, dens, 0.62, 0.0145, 0.72, 0.0);
  st += starCell(q, dens * 0.42, 0.48, 0.034, 1.15, 4.3);
  sky += c2 * st * 1.5;
  float m = max(abs(uv.x), abs(uv.y));
  float mask = 1.0 - smoothstep(0.84, 0.955, m);
  return vec4(sky, mask);
}`,
});

/**
 * A fan of narrow starlight rays from the centre outward. `rays` is the number of shafts, `len` their reach as a share
 * of the quad, `width` their base width and `twist` turns the fan. Coverage is solid; the tips are c0 and the core c1.
 */
export const starRays = defineShape({
  name: 'star-rays',
  about: 'A fan of tapered starlight shafts radiating from a bright centre.',
  params: { rays: 7, len: 0.85, width: 0.11, twist: 0 },
  thin: 'len',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float r = length(q);
  float turn = atan(q.y, q.x) / 6.2831853 + 0.5 + p_twist;
  float cellF = turn * p_rays;
  float cell = floor(cellF);
  float loc = (fract(cellF) - 0.5) * 6.2831853 / max(p_rays, 1.0);
  float h = hash21(vec2(mod(cell, 19.0), 3.7));
  float lenVar = p_len * (0.5 + 0.5 * h) * 0.98;
  float rr = clamp(r / max(lenVar, 0.001), 0.0, 1.0);
  float perp = abs(r * sin(loc));
  float halfW = max(p_width * (1.0 - rr) * (0.55 + 0.45 * h), 0.008 + PIXEL * 0.5);
  float d = max(perp - halfW, r - lenVar);
  vec3 paint = mix(c1, c0, smoothstep(0.0, 0.85, rr));
  return vec4(paint, fillw(d, 0.12));
}`,
});

/**
 * A closed rectangular slab for fx.mesh in local solid axes: half extents `halfW` (right) and `halfH` (up), thickness
 * `thickness` through depth (local away). Every triangle is wound so its outward normal faces out, and the
 * viewer-facing cap (local -away) is listed last, so paint order without depth writes shows the lit front face.
 */
export function roofSlab(halfW: number, halfH: number, thickness: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const d = thickness / 2;
  return {
    kind: 'custom',
    positions: [
      -halfW, -d, -halfH, halfW, -d, -halfH, halfW, -d, halfH, -halfW, -d, halfH,
      -halfW, d, -halfH, halfW, d, -halfH, halfW, d, halfH, -halfW, d, halfH,
    ],
    indices: [
      5, 4, 7, 5, 7, 6, // away cap
      1, 5, 6, 1, 6, 2, // right side
      4, 0, 3, 4, 3, 7, // left side
      3, 2, 6, 3, 6, 7, // top
      4, 5, 1, 4, 1, 0, // bottom
      0, 1, 2, 0, 2, 3, // viewer-facing cap, drawn last
    ],
  };
}
