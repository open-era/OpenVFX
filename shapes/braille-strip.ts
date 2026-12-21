import { defineShape } from '../core/define.ts';

// Shared Braille cell helpers: each cell is a 2 by 3 grid of dot slots, laid out as two raised columns of up to three
// dots (a left and a right column mask, each non-empty, so every cell reads as a Braille letter). The wavefront moves
// along x and lights each cell as it reaches it, trailing by `stagger` cells on every row.
const CELLS = `
float brHash(vec2 q, float s) { return hash21(q + vec2(s * 1.73 + 0.37 + PLAY, s * 2.19 + 0.61 + PLAY * 1.7)); }
vec2 brMasks(vec2 cell, float s) {
  float l = 1.0 + floor(clamp(brHash(cell, s), 0.0, 0.9999) * 7.0);
  float r = 1.0 + floor(clamp(brHash(cell + vec2(19.0, 7.0), s * 1.31 + 0.5), 0.0, 0.9999) * 7.0);
  return vec2(l, r);
}
float brPresent(vec2 cell, float col, float row, float s) {
  vec2 m = brMasks(cell, s);
  float mask = col > 0.5 ? m.y : m.x;
  return mod(floor(mask / pow(2.0, row)), 2.0);
}
float brFront(vec2 cell, float front, float stagger) { return front - stagger * cell.y - (cell.x + 0.5); }
float brLit(vec2 cell, float front, float stagger) { return smoothstep(-0.42, 0.34, brFront(cell, front, stagger)); }
float brRBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + vec2(r);
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
`;

/**
 * The tactile paving strip: a dark slab with raised Braille cells. Each cell holds a Braille character of domed studs;
 * the dots of each cell flash hot and settle to warm amber as the wavefront reaches it, with amber light spilling
 * over the slab around them. On flat themes a lit cell is cut out of the slab so the solid pad underneath shows.
 */
export const brailleStrip = defineShape({
  name: 'braille-strip',
  about: 'A tactile paving strip of raised Braille cells whose dots flash and light up amber cell by cell along each row.',
  thin: 'power',
  params: {
    cols: 7, rows: 2, dotSize: 0.72, front: -1, stagger: 0.9, glowSize: 1.3, flicker: 0.25, relief: 0.65,
    power: 1, scale: 1, seed: 0,
  },
  glsl: `${CELLS}
vec4 shape(vec2 uv) {
  float pw = clamp(p_power, 0.0, 1.0);
  if (pw <= 0.002) return vec4(0.0);
  float k = max(p_scale, 0.001);
  vec2 w = uv * SIZE / pw;
  float cw = 0.5 * k;
  float ch = 0.75 * k;
  float L = cw * p_cols * 0.5 + 0.18 * k;
  float D = ch * p_rows * 0.5 + 0.18 * k;
  float sdSlab = brRBox(w, vec2(L - 0.10 * k, D - 0.10 * k), 0.08 * k);
  float slab = fillw(sdSlab, 0.24);
  if (slab <= 0.001) return vec4(0.0);
  vec2 c = vec2(w.x / cw + p_cols * 0.5, w.y / ch + p_rows * 0.5);
  vec2 cell = floor(c);
  vec2 f = c - cell;
  float inside = step(0.0, cell.x) * step(0.0, cell.y) * step(cell.x, p_cols - 1.0) * step(cell.y, p_rows - 1.0);
  float hCell = brHash(cell, p_seed + 5.3);
  float d = brFront(cell, p_front, p_stagger);
  float lit = smoothstep(-0.42, 0.34, d) * inside;
  float flash = lit * exp(-max(d, 0.0) * 1.1);
  float waver = 0.5 + 0.5 * cos(T * (5.0 + 5.0 * hCell) + hCell * 6.2831853 + cell.x * 0.73 + cell.y * 1.1);
  float lvl = lit * (1.0 - p_flicker * 0.55 * (1.0 - waver));

  // Nearest Braille dot slot in this cell.
  float col = f.x >= 0.5 ? 1.0 : 0.0;
  float row = clamp(floor(f.y * 3.0), 0.0, 2.0);
  vec2 dotC = vec2(col > 0.5 ? 0.75 : 0.25, (row + 0.5) / 3.0);
  vec2 dW = (f - dotC) * vec2(cw, ch);
  float dr = length(dW);
  float present = brPresent(cell, col, row, p_seed) * inside;
  float r = 0.125 * k * p_dotSize;
  float reach = max(p_glowSize * cw, 0.001);

  // Slab body: dark tile with cell grooves, a bevel edge and a socket ring around each dot.
  float border = min(min(f.x, 1.0 - f.x) * cw, min(f.y, 1.0 - f.y) * ch);
  float groove = 1.0 - smoothstep(0.008 * k, 0.032 * k, border);
  float shade = 0.29 + 0.11 * clamp(0.5 - 0.3 * w.x / max(L, 0.001) + 0.4 * w.y / max(D, 0.001), 0.0, 1.0);
  shade *= 1.0 - 0.5 * groove * inside;
  shade *= 1.0 - 0.35 * smoothstep(-0.08 * k, 0.0, sdSlab);
  float bev = smoothstep(-0.105 * k, -0.07 * k, sdSlab) * (1.0 - smoothstep(-0.055 * k, -0.025 * k, sdSlab));
  vec3 colOut = c1 * (shade + 0.5 * bev * p_relief);
  float ring = 1.0 - smoothstep(0.0, 0.028 * k, abs(dr - r * 1.24) - 0.011 * k);
  colOut *= 1.0 - 0.5 * ring * present;
  // Amber light spilling over the slab around the lit dots, and a faint cell wash.
  float gl = lit * (0.14 + 0.66 * halo(max(dr - r, 0.0), max(0.9 * reach, 0.001)));
  colOut += c0 * gl * 0.7;
  colOut += c2 * lit * 0.05;

  // The raised Braille dots: flat dark studs until lit, then hot centres settling to amber.
  float dotA = fillw(dr - r, 0.05) * present;
  vec2 qn = dW / max(r, 0.001);
  float rr = length(qn);
  float dome = sqrt(max(1.0 - rr * rr, 0.0));
  vec3 nrm = normalize(vec3(qn, dome + 0.35));
  float lam = clamp(dot(nrm, vec3(-0.5, 0.62, 0.6)), 0.0, 1.2);
  float br = 1.0 - p_relief * (0.62 - 0.82 * lam);
  float rim = smoothstep(0.7, 1.0, rr);
  vec3 unlit = c1 * (1.05 * br * (1.0 - 0.35 * rim));
  float hot = clamp(flash * 0.85 + 0.42 * dome * lvl, 0.0, 1.0);
  vec3 litCol = mix(c0, c2, hot) * (0.74 + 0.52 * br * (0.55 + 0.45 * lvl)) * (1.0 - 0.18 * rim);
  vec3 dotCol = mix(unlit, litCol, lvl);
  colOut = mix(colOut, dotCol, dotA);

  float alpha = slab;
  if (EDGE < 0.2) {
    vec2 qc = w - (cell + 0.5 - vec2(p_cols, p_rows) * 0.5) * vec2(cw, ch);
    float sdHole = brRBox(qc, vec2(cw * 0.5 - 0.035 * k, ch * 0.5 - 0.035 * k), 0.06 * k);
    float hole = fillw(sdHole, 0.13) * step(0.5, lit);
    alpha = slab * max(1.0 - hole, dotA);
  }
  return vec4(colOut, alpha);
}`,
});

/**
 * Amber light thrown by the lit Braille cells: soft light spilling onto the floor around each lit cell in soft
 * themes, or a flat lit pad filling each lit cell on flat themes (seen through the cell cut out of the slab).
 */
export const brailleGlow = defineShape({
  name: 'braille-glow',
  about: 'Amber light spilling from the lit Braille cells onto the floor around the strip, or flat lit pads on flat themes.',
  thin: 'power',
  params: { cols: 7, rows: 2, front: -1, stagger: 0.9, glowSize: 1.3, power: 1, scale: 1 },
  glsl: `${CELLS}
vec4 shape(vec2 uv) {
  float pw = clamp(p_power, 0.0, 1.0);
  if (pw <= 0.002) return vec4(0.0);
  float k = max(p_scale, 0.001);
  vec2 w = uv * SIZE / pw;
  float cw = 0.5 * k;
  float ch = 0.75 * k;
  vec2 g = vec2(w.x / cw + p_cols * 0.5, w.y / ch + p_rows * 0.5);
  vec2 cell = clamp(floor(g), vec2(0.0), vec2(max(p_cols - 1.0, 0.0), max(p_rows - 1.0, 0.0)));
  float lit = brLit(cell, p_front, p_stagger);
  if (lit <= 0.002) return vec4(0.0);
  vec2 qc = w - (cell + 0.5 - vec2(p_cols, p_rows) * 0.5) * vec2(cw, ch);
  if (EDGE < 0.2) {
    float sdPad = brRBox(qc, vec2(cw * 0.5 - 0.032 * k, ch * 0.5 - 0.032 * k), 0.06 * k);
    float a = fillw(sdPad, 0.13) * step(0.5, lit);
    if (a <= 0.001) return vec4(0.0);
    return vec4(c1, a);
  }
  float reach = max(p_glowSize * cw, 0.001);
  vec2 qe = abs(qc) - vec2(cw * 0.5, ch * 0.5);
  float sd = length(max(qe, 0.0)) + min(max(qe.x, qe.y), 0.0);
  float outd = max(sd, 0.0);
  float haloA = halo(outd, reach) * lit;
  if (haloA <= 0.002) return vec4(0.0);
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.75, outd / reach));
  return vec4(col, haloA * 0.95);
}`,
});
