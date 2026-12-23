// Shapes for `charge.lance-pennant-flash`: a planted lance with a swallowtail pennant that ripples in depth, the red
// star-flare that flashes on the cloth, and the charging sigil lying flat on the ground under it.
import { defineShape } from '../core/define.ts';

export const lancePennant = defineShape({
  name: 'lance-pennant',
  about:
    'A planted lance with a leaf spearhead and a swallowtail pennant that waves in depth; c0 lights the cloth and wood, c1 shades their folds, c2 gilds the hems, lozenge, collar and steel.',
  params: {
    /** Amplitude of the cloth wave at the fly end, in effect units. */
    wave: 0.06,
    /** Cloth length from the hoist to the fly, in effect units. */
    length: 1,
    /** Full height of the cloth at the hoist, in effect units. */
    height: 0.5,
    /** Red flash heat across the cloth over the layer's cycle, 0 dim to 1 blazing. */
    hot: 0.4,
    /** Where the leading edge of the flash has reached along the cloth, 0 hoist to 1.3 fly and past. */
    front: 0.5,
    /** Number of waves across the cloth. */
    fold: 1.55,
    /** Whole waves that travel down the cloth every layer period (keep it whole for a seamless loop). */
    cycle: 2,
    /** Half-height of the cloth at the fly relative to the hoist. */
    taper: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  // World coordinates in effect units: the quad is declared at pos [0.69, 1.05], size [0.91, 1.15].
  vec2 w = vec2(0.69 + 0.91 * uv.x, 1.05 + 1.15 * uv.y);
  float pixW = PIXEL * 1.15;

  // ---- lance: slender shaft from the ground, leaf spearhead and collar under the hoist.
  float sh = mix(0.046, 0.030, clamp(w.y / 1.80, 0.0, 1.0));
  float dShaft = max(abs(w.x) - sh, max(-w.y, w.y - 1.80));
  dShaft = min(dShaft, length(w) - 0.046);
  float ty = clamp((w.y - 1.64) / 0.46, 0.0, 1.0);
  float bh = 0.108 * pow(max(sin(ty * 3.14159265), 0.0), 0.62);
  float dBlade = max(abs(w.x) - bh, max(1.64 - w.y, w.y - 2.10));
  float dCollar = max(abs(w.x) - 0.062, abs(w.y - 1.67) - 0.050);
  float dLance = min(dShaft, min(dBlade, dCollar));

  // ---- pennant cloth: hoist on the pole, swallowtail fly, a wave lifting the cloth in and out of depth.
  float hx = 0.030;
  float L = max(p_length, 0.2);
  float h0 = p_height * 0.5;
  float s = (w.x - hx) / L;
  float sc = clamp(s, 0.0, 1.0);
  float ph = 6.2831853 * p_fold * sc - 6.2831853 * p_cycle * U + 0.7;
  float lift = p_wave * sc * (sin(ph) + 0.28 * sin(2.0 * ph + 0.8));
  float yl = w.y - 1.44 - lift;
  float hh = h0 * mix(1.0, p_taper, sc);
  float ay = abs(yl) / max(hh, 1e-3);
  float notch = 0.24 * L * max(0.0, 1.0 - ay);
  float flyX = hx + L - notch;
  float dCloth = max(max(hx - w.x, w.x - flyX), abs(yl) - hh);

  // Cloth colour: the three-dimensional fold lights one flank of each wave and shades the other.
  float ridge = 0.5 + 0.5 * cos(ph + 0.55 * yl / max(hh, 0.05));
  float up = clamp(0.5 + 0.5 * yl / max(hh, 0.05), 0.0, 1.0);
  float lit = clamp(0.02 + 0.21 * up + 0.50 * ridge, 0.0, 1.0);
  vec3 cloth = mix(c1, c0, lit);

  // Hem trim along the top, bottom and forked fly (never thinner than a pixel-theme art pixel).
  float trimW = max(0.034, 1.35 * pixW);
  float border = min(hh - abs(yl), flyX - w.x);
  float trim = fillw(border - trimW, 0.12);
  vec3 trimCol = mix(c2, c0, 0.36 * p_hot);
  cloth = mix(cloth, trimCol, trim * 0.88);

  // Heraldic lozenge near the hoist with a smaller inner cut of the secondary role.
  float ex = hx + 0.33 * L;
  float ex2 = max(0.072, 0.050 + 0.035 * L);
  float ey2 = max(0.095, 0.58 * h0);
  float em = min(ex2, ey2);
  float ddia = (abs(w.x - ex) / ex2 + abs(w.y - 1.44) / ey2 - 1.0) * em;
  float ddia2 = (abs(w.x - ex) / (ex2 * 0.50) + abs(w.y - 1.44) / (ey2 * 0.50) - 1.0) * em * 0.50;
  cloth = mix(cloth, trimCol, fillw(ddia, 0.16) * 0.82);
  cloth = mix(cloth, c1, fillw(ddia2, 0.12) * 0.88);

  // Red charge flash sweeping from the hoist to the fly and blazing along its leading edge.
  float band = 1.0 - smoothstep(p_front - 0.24, p_front + 0.02, sc);
  float lead = exp(-pow(abs((sc - (p_front - 0.12)) / 0.085), 2.0));
  float heat = p_hot * (0.30 + 0.70 * band);
  cloth = mix(cloth, c2, clamp(0.82 * heat, 0.0, 0.86));
  cloth = mix(cloth, mix(c2, c0, 0.45), clamp(lead * p_hot * 0.95, 0.0, 1.0));

  // Shaft wood: long grain streaks with a lit flank.
  float grain = 0.5 + 0.5 * sin(w.y * 33.0 + 5.5 * w.x + PLAY * 4.0);
  vec3 wood = mix(c1, c0, 0.12 + 0.24 * grain + 0.16 * clamp(0.5 - w.x / 0.1, 0.0, 1.0));

  // Leaf spearhead: lit ridge down the middle, accent along the bevelled edges.
  float side = clamp(abs(w.x) / max(bh, 1e-3), 0.0, 1.0);
  vec3 steel = mix(c2, c0, 0.20 + 0.52 * (1.0 - side) * smoothstep(0.12, 0.55, ty));
  steel = mix(steel, c2, 0.45 * smoothstep(0.50, 0.95, side));
  // Collar band.
  vec3 collar = mix(c1, c2, 0.55 + 0.45 * cos((w.y - 1.67) * 58.0));

  vec3 lanceCol = mix(wood, steel, step(dBlade, dShaft));
  lanceCol = mix(lanceCol, collar, step(dCollar, min(dShaft, dBlade)));
  vec3 col = mix(cloth, lanceCol, step(dLance, dCloth));
  float d = min(dCloth, dLance);
  return vec4(inked(col, d * 1.8), fill(d));
}`,
});

export const pennantFlare = defineShape({
  name: 'pennant-flare',
  about:
    'A sharp war-flare star: c0 through the hot heart and rays, c1 along the ray fringes and short diagonal rays, c2 at the very tips.',
  params: {
    /** Heat of the flash, 0 calm to 1 blazing. */
    hot: 0.6,
    /** Half-size of the glowing heart in uv units. */
    core: 0.22,
    /** Length of the longest rays as a share of the quad half-size. */
    len: 0.86,
    /** Half-width of a ray at its root in uv units. */
    width: 0.085,
    /** Length of the diagonal rays relative to the long ones. */
    short: 0.56,
    /** Turn of the whole star in radians. */
    turn: 0,
  },
  glsl: `float rayL(vec2 v, vec2 dir, float len, float w) {
  float along = dot(v, dir);
  float across = abs(dot(v, vec2(-dir.y, dir.x)));
  float taper = w * (1.0 - clamp(along / max(len, 1e-3), 0.0, 1.0));
  return max(across - taper, max(-along, along - len));
}

vec4 shape(vec2 uv) {
  float ca = cos(p_turn), sa = sin(p_turn);
  vec2 v = vec2(uv.x * ca + uv.y * sa, -uv.x * sa + uv.y * ca);
  float r = length(v);
  float w = p_width;
  // Diamond heart with a slightly wider cross.
  float d = (abs(v.x) + abs(v.y)) * 0.68 - p_core;
  d = min(d, r * 0.72 - p_core);
  // Long cardinal rays and short diagonal ones.
  d = min(d, rayL(v, vec2(1.0, 0.0), p_len, w));
  d = min(d, rayL(v, vec2(0.0, 1.0), p_len * 0.88, w * 0.9));
  d = min(d, rayL(v, vec2(0.7071, 0.7071), p_len * p_short, w * 0.8));
  d = min(d, rayL(v, vec2(-0.7071, 0.7071), p_len * p_short, w * 0.8));
  // Bright heart and rays in c0, accent fringe in c1, only the very tips picking up c2.
  vec3 col = mix(c0, c1, smoothstep(0.24, 0.88, r));
  col = mix(col, c2, smoothstep(0.80, 0.99, r) * 0.55);
  col = mix(col, c0, (1.0 - smoothstep(0.0, 0.50, r)) * 0.92);
  col = mix(col, c0, p_hot * 0.20);
  return vec4(inked(col, d * 2.0), fillw(d, 0.22));
}`,
});

export const chargeSigil = defineShape({
  name: 'charge-sigil',
  about:
    'A charging circle lying on the ground: c0 for its outer ring and twelve ticks, c1 for the inner ring, c2 for the soft pool of energy it holds.',
  params: {
    /** Heat of the charge, 0 dim to 1 at the flash peak. */
    hot: 0.4,
    /** Turn of the sigil pattern in radians (kept in the shader so the quad stays axis-aligned). */
    turn: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ct = cos(p_turn), st = sin(p_turn);
  vec2 q = vec2(uv.x * ct + uv.y * st, -uv.x * st + uv.y * ct);
  float r = length(q);
  float ang = atan(q.y, q.x) / 6.2831853;
  // Outer ring, inner ring and twelve radial ticks between them.
  float dOuter = abs(r - 0.84) - 0.030;
  float dInner = abs(r - 0.60) - 0.020;
  float sector = abs(fract(ang * 12.0 + 0.5) - 0.5) * (6.2831853 / 12.0) * max(r, 0.01);
  float dTick = max(sector - max(0.032, 1.3 * PIXEL), max(0.63 - r, r - 0.80));
  float dRing = min(dOuter, dInner);
  float dLine = min(dRing, dTick);
  float useAccent = max(step(dOuter, dInner), step(dTick, dRing));
  vec3 lineCol = mix(c2, c0, useAccent);
  lineCol = mix(lineCol, c0, p_hot * 0.45);
  float lineA = fillw(dLine, 0.16);

  // Inner pool of charge: a soft glow in soft themes only; flat themes keep just the crisp rings and ticks.
  float flatM = step(EDGE, 0.2);
  float softPool = clamp(1.0 - r / 0.58, 0.0, 1.0);
  softPool = softPool * softPool * (0.24 + 0.30 * p_hot) + EDGE * 0.30 * halo(max(r - 0.50, 0.0), 0.32) * (0.35 + 0.55 * p_hot);
  float poolA = softPool * (1.0 - flatM);
  vec3 poolCol = mix(c2, c1, clamp(softPool * 1.5, 0.0, 1.0));
  poolCol = mix(poolCol, c1, p_hot * 0.35);

  vec3 lc = inked(lineCol, dLine * 1.6);
  vec3 col = mix(poolCol, lc, lineA);
  float a = max(lineA, poolA);
  return vec4(col, a);
}`,
});
