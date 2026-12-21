// Shapes for the magnet cell lineup effect: one organic cell with a membrane rim and a nucleus, a two-pole bar magnet,
// the field arcs looping round its pole, and the bright thread that links the lined-up cells.
import { defineShape } from '../core/define.ts';

/**
 * One cell: an organic round body in c0 with a c1 membrane rim and a soft sheen, a c2 nucleus offset inside with a
 * darker rim and a nucleolus, and a glow around the nucleus when lit. `nuc` is the nucleus radius in quad units,
 * `nx`/`ny` its offset, `odd` how irregular the outline is, `rim` the membrane share of the radius, `lit` 0..1 how
 * brightly the nucleus glows, `glint` the strength of the sheen.
 */
export const magnetCell = defineShape({
  name: 'magnet-cell',
  about: 'An organic cell: c0 body, c1 membrane rim, c2 nucleus and sheen. nuc, nx and ny place the nucleus, odd the outline wobble, rim the membrane band, lit its glow.',
  params: { nuc: 0.29, nx: -0.12, ny: 0.1, odd: 0.06, rim: 0.28, lit: 0.5, glint: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rad = 0.76 + p_odd * (0.6 * sin(ang * 3.0 + 1.3 + SEED * 6.2831) + 0.4 * sin(ang * 5.0 + 4.7 + SEED * 12.7));
  float d = r - rad;
  // Membrane: the outer band of the body in c1, with a thin inner line.
  float band = smoothstep(rad * (1.0 - p_rim), rad, r);
  vec3 body = mix(c0, c1, band * 0.9);
  float innerLine = 1.0 - smoothstep(0.0, 0.07, abs(r - rad * (1.0 - p_rim)));
  body = mix(body, c1, innerLine * 0.45);
  // A soft sheen across the upper left of the body in c2.
  float sheen = smoothstep(0.25, 0.95, dot(uv / max(r, 1e-4), vec2(-0.55, 0.62)))
    * smoothstep(rad * 0.28, rad * 0.66, r) * (1.0 - smoothstep(rad * 0.68, rad * 0.96, r));
  body = mix(body, c2, sheen * 0.5 * p_glint);
  // Nucleus: an offset disc in c2, shaded toward c1 at its rim, with a nucleolus and a soft glow when lit.
  vec2 q = (uv - vec2(p_nx, p_ny)) / vec2(1.0, 0.9);
  float nr = max(p_nuc, 0.95 * PIXEL);
  float qn = length(q);
  float dn = qn - nr;
  vec3 nuc = mix(mix(c1, c2, 0.5), c2, 1.0 - smoothstep(0.0, nr, qn) * (0.35 + 0.4 * p_lit));
  vec3 col = mix(body, nuc, fillw(dn, 0.34));
  col = mix(col, mix(c1, c2, 0.35), fillw(qn - nr * 0.36, 0.18) * 0.85);
  col = mix(col, c2, EDGE * (0.22 + 0.4 * p_lit) * halo(max(dn, 0.0), nr * 1.5));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A bar magnet with two poles: c0 on the left, c1 on the right, c2 shine, seam and rim light. `split` is the x of
 * the pole seam, `round` the corner rounding, `shine` how strong the highlight is, `pulse` 0..1 brightens the left
 * pole as the field starts.
 */
export const barMagnet = defineShape({
  name: 'bar-magnet',
  about: 'A two-pole bar magnet: c0 left pole, c1 right pole, c2 gloss and seam. split moves the seam, round the corner, shine the gloss, pulse brightens the left pole.',
  params: { split: 0, round: 0.28, shine: 0.65, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hb = vec2(0.95, 0.82);
  vec2 q = abs(uv) - hb + p_round;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_round;
  float side = smoothstep(p_split - 0.03, p_split + 0.03, uv.x);
  vec3 pole = mix(c0, c1, side);
  // A glossy oval highlight near the top of each pole, and shade along the underside.
  float gloss = 1.0 - smoothstep(0.0, 0.55, length((uv - vec2(0.0, 0.44)) / vec2(0.56, 0.16)));
  pole = mix(pole, c2, gloss * 0.62 * p_shine);
  float lo = 1.0 - smoothstep(-0.74, -0.34, uv.y);
  pole = mix(pole, pole * 0.62, lo * 0.55);
  // Bright seam where the two poles meet.
  float seam = 1.0 - smoothstep(0.0, 0.055, abs(uv.x - p_split));
  pole = mix(pole, c2, seam * 0.9);
  // The left pole brightens as the field turns on.
  pole = mix(pole, c2, p_pulse * smoothstep(0.15, 0.95, -uv.x) * 0.5);
  return vec4(inked(pole, d), fill(d));
}`,
});

/**
 * Nested field arcs looping left from a magnet pole (the quad's right edge middle is the pole), with a soft glow at
 * the pole face. `arcs` is how many loops (1 to 5), `sweep` 0..1 runs a brightness pulse out along them, `breath`
 * swells them, `glow` the pole glow, `width` the line width in effect units.
 */
export const magnetField = defineShape({
  name: 'magnet-field',
  about: 'Nested field arcs looping left from a magnet pole, with a pole glow. arcs is the loop count, sweep a travelling pulse, breath the swell, glow the pole halo, width the line width in effect units, margin the distance from the pole face to the quad right edge.',
  params: { arcs: 3, sweep: 0, breath: 0, glow: 1, width: 0.055, margin: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2((1.0 - uv.x) * SIZE.x - p_margin, uv.y * SIZE.y);
  float n = floor(p_arcs + 0.5);
  float L = 2.0 * SIZE.x - p_margin;
  float a = 0.0;
  float leftMask = smoothstep(0.0, 0.05, p.x);
  for (int i = 1; i <= 5; i++) {
    float fi = float(i);
    if (fi <= n) {
      float f = fi / max(n, 1.0);
      float swell = 1.0 + 0.025 * p_breath * sin(6.2831853 * (fi * 0.4 - p_sweep));
      float rx = (0.34 + 0.50 * f) * L * swell;
      float ry = (0.36 + 0.48 * f) * SIZE.y * swell;
      vec2 e = vec2(max(rx, 0.05), max(ry, 0.05));
      vec2 qv = p / e;
      float k0 = length(qv);
      float k1 = length(qv / e);
      float dE = k0 > 1e-3 ? k0 * (k0 - 1.0) / max(k1, 1e-5) : -min(e.x, e.y);
      float bright = 0.72 + 0.28 * sin(6.2831853 * (p_sweep * 1.2 - f * 1.3));
      float w = max(p_width * (1.0 - 0.25 * f) * 0.5, 0.7 * PIXEL * SIZE.y);
      float hr = min(w * 4.0, min(SIZE.y, L) * 0.09);
      float line = max(stroke(dE, w), EDGE * 0.3 * halo(abs(dE), hr)) * leftMask;
      float la = line * bright;
      if (la > a) a = la;
    }
  }
  // Soft glow at the pole face; its radius keeps it inside the quad margins.
  float gd = length(vec2(p.x * 0.85, p.y));
  float gl = clamp(EDGE * p_glow * halo(gd, 0.86 * SIZE.y), 0.0, 1.0);
  float cover = clamp(a + gl * (1.0 - a), 0.0, 1.0);
  return vec4(c0, cover);
}`,
});

/**
 * A bright horizontal thread that runs left from a magnet pole to link the lined-up cells: c1 core line and tip
 * bead, c0 glow. `fill` 0..1 is how far it reaches, `width` its half-thickness in quad units, `tip` the bead at its
 * leading end, `glow` the soft glow strongness.
 */
export const magnetThread = defineShape({
  name: 'magnet-thread',
  about: 'A bright thread linking the cells, with a leading tip bead: c1 core line and tip, c0 glow. fill 0..1 is how far it reaches, thick its half-thickness in units, tip the bead, glow the halo, margin and span its placement in the quad.',
  params: { fill: 0, thick: 0.05, tip: 0, glow: 1, margin: 0.35, span: 3, tipR: 0.13 },
  glsl: `vec4 shape(vec2 uv) {
  float on = smoothstep(0.0, 0.02, p_fill);
  vec2 p = vec2((1.0 - uv.x) * SIZE.x - p_margin, uv.y * SIZE.y);
  float tipX = p_span * clamp(p_fill, 0.0, 1.0);
  float thick = max(p_thick, 0.65 * PIXEL * SIZE.y);
  float core = fillw(max(max(abs(p.y) - thick, -p.x), p.x - tipX), 0.3);
  float gl = EDGE * p_glow * halo(max(abs(p.y) - thick, 0.0), 0.7 * SIZE.y)
    * smoothstep(-0.06, 0.06, p.x) * (1.0 - smoothstep(tipX - 0.02, tipX + 0.08, p.x));
  float td = length(vec2(p.x - tipX, p.y));
  float nr = max(p_tipR, 0.6 * PIXEL * SIZE.y);
  float tipC = fillw(td - nr, 0.3) * p_tip;
  float tipGlow = EDGE * p_tip * halo(max(td - nr, 0.0), 0.55 * SIZE.y);
  float bright = clamp(max(core, tipC), 0.0, 1.0);
  float glowA = clamp(max(gl, tipGlow), 0.0, 1.0);
  float a = (bright + glowA * (1.0 - bright)) * on;
  vec3 rgb = mix(c0, c1, bright / max(bright + glowA * (1.0 - bright), 1e-4));
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
