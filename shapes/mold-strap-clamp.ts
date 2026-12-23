// Shapes for tech.mold-strap-clamp: the two steel mould halves and the cinching strap band with its ratchet buckle.
import { defineShape } from '../core/define.ts';

/**
 * One steel foundry mould half, seen face-on. Its mating face sits on the +x side of its own local frame (the
 * `face` parameter mirrors it: +1 for the left half, -1 for the right half). c0 is the cast steel plate, c1 the
 * shaded side wall and end caps, c2 the hot cavity glow, mating lip and corner bolts.
 */
export const mouldHalf = defineShape({
  name: 'mould-half',
  about: 'A chamfered steel mould half with a glowing casting cavity, machined mating face, hot parting lip and corner bolts.',
  params: { face: 1, heat: 0.8, lip: 0.7, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_face, uv.y);
  vec2 ab = abs(p);
  // Chamfered slab: x in [-0.455, 0.455], y in [-0.945, 0.945] with clipped corners.
  float dBox = max(max(ab.x - 0.455, ab.y - 0.945), (ab.x + ab.y - 1.335) * 0.7071);
  float gr = vnoise(vec2(p.x * 8.0 + p_grain, p.y * 4.0 - p_grain * 1.7));
  vec3 steel = mix(c1, c0, 0.46 + 0.22 * gr);
  // Outer side wall away from the mating face sits in shade.
  float side = 1.0 - smoothstep(-0.30, -0.26, p.x);
  steel = mix(steel, c1, side * 0.62);
  // Top and bottom end caps are darker bands.
  float cap = smoothstep(0.68, 0.72, ab.y);
  steel = mix(steel, c1, cap * 0.38);
  // Machined mating face along the +x edge, lighter steel.
  float face = smoothstep(0.28, 0.32, p.x);
  steel = mix(steel, c2, face * 0.34);
  // Hot parting lip right at the mating edge.
  float lipEdge = smoothstep(0.375, 0.425, p.x);
  steel = mix(steel, c2, lipEdge * clamp(p_lip, 0.0, 1.5) * 0.9);
  // Recessed casting cavity with rounded corners.
  vec2 cq = abs(vec2(p.x + 0.02, p.y)) - vec2(0.155, 0.505);
  float dCav = length(max(cq, vec2(0.0))) - 0.095;
  float mCav = fillw(dCav, 0.18);
  float rim = fillw(abs(dCav + 0.016) - 0.014, 0.12);
  float heat = clamp(p_heat, 0.0, 1.0);
  float swirl = vnoise(vec2(p.x * 6.0 + p_grain * 2.0, p.y * 2.6 + p_grain));
  vec3 hot = mix(c2, c0, 0.32 + 0.42 * heat);
  hot = mix(hot, c2, 0.22 * swirl * heat);
  vec3 cavCol = mix(c1, hot, 0.22 + 0.78 * heat);
  cavCol = mix(cavCol, c1, 0.38 * (1.0 - smoothstep(-0.20, -0.04, p.x)) + 0.26 * (1.0 - smoothstep(-0.55, 0.0, p.y)));
  steel = mix(steel, cavCol, mCav);
  steel = mix(steel, mix(c1, c2, 0.55), rim * 0.6);
  // Four bolt heads on the top and bottom caps.
  vec2 bp1 = vec2(p.x + 0.20, abs(p.y) - 0.79);
  vec2 bp2 = vec2(p.x - 0.20, abs(p.y) - 0.79);
  float rBolt = min(length(bp1), length(bp2));
  float dBolt = rBolt - 0.068;
  float mBolt = fillw(dBolt, 0.1);
  float mSeat = fillw(rBolt - 0.088, 0.12) * (1.0 - mBolt);
  steel = mix(steel, c1, mSeat * 0.7);
  steel = mix(steel, mix(c2, c0, 0.22), mBolt * 0.95);
  float mDot = clamp(fillw(length(bp1) - 0.026, 0.06) + fillw(length(bp2) - 0.026, 0.06), 0.0, 1.0);
  steel = mix(steel, c2, mDot * 0.7);
  return vec4(inked(steel, dBox), fill(dBox));
}`,
});

/**
 * A horizontal steel strap band with round ends, rivets along it and a central ratchet buckle. It sags when
 * `bow` is high (slack), thickens with `thigh`, tilts its pawl with `tight`, and shows a glint sliding along it
 * with `sheen`/`shine`. c0 is the strap steel, c1 the shadow, c2 the bright highlight and rivets.
 */
export const strapBand = defineShape({
  name: 'strap-band',
  about: 'A steel strap band with rounded ends, spaced rivets and a central ratchet buckle; sags slack and thickens taut.',
  params: { bow: 0, thigh: 1, tight: 0, sheen: 0.5, shine: 0, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float A = max(ASPECT, 0.2);
  vec2 q = vec2(uv.x * A, uv.y);
  float ht = 0.3125 * p_thigh;
  float s = clamp(q.x / A, -1.0, 1.0);
  float yc = -p_bow * (1.0 - s * s);
  float dy = q.y - yc;
  float ex = A - 0.42;
  float rr = ht * 0.28;
  vec2 bb = vec2(abs(q.x) - (ex - rr), abs(dy) - (ht - rr));
  float dBand = length(max(bb, vec2(0.0))) - rr;
  // Central ratchet buckle, slightly taller than the strap.
  vec2 bq = vec2(q.x, dy);
  vec2 bk = abs(bq) - vec2(0.611 * p_thigh - 0.107, 0.483 * p_thigh - 0.107);
  float dBuck = length(max(bk, vec2(0.0))) - 0.107;
  float d = min(dBand, dBuck);

  // Steel body shaded across the strap thickness.
  float ty = clamp(dy / max(ht, 0.001) * 0.5 + 0.5, 0.0, 1.0);
  vec3 steel = mix(c1, c0, smoothstep(0.06, 0.56, ty));
  steel = mix(steel, c2, 0.5 * smoothstep(0.68, 0.94, ty));
  float gr = vnoise(vec2(q.x * 1.8 + p_grain, dy * 6.0 + p_grain * 2.0));
  steel *= 0.92 + 0.15 * gr;

  // Rivet heads spaced along the strap, kept clear of the buckle.
  float cell = 0.767;
  float rx = (floor(bq.x / cell) + 0.5) * cell;
  float dRiv = length(vec2(bq.x - rx, dy)) - 0.095 * p_thigh;
  float mRiv = fillw(dRiv, 0.12) * step(0.888, abs(rx)) * step(abs(rx), ex - 0.24);
  steel = mix(steel, c2, mRiv * 0.85);
  steel = mix(steel, c1, mRiv * 0.35 * (1.0 - smoothstep(-0.10, -0.02, dy)));

  // A glint sliding along the taut steel as the straps pull tight.
  float gx = (p_sheen * 2.0 - 1.0) * A * 0.84;
  float dg = (q.x - gx) / max(0.213 * p_thigh, 0.04);
  float glint = exp(-dg * dg) * p_shine * step(abs(dy), ht * 0.94);
  steel = mix(steel, c2, clamp(glint, 0.0, 1.0) * 0.68);

  // Buckle plate: frame, slot window, tilting ratchet pawl and a tooth.
  vec3 buck = mix(c0, c2, 0.28);
  vec2 win = vec2(abs(bq.x) - (0.611 * p_thigh - 0.24), abs(dy) - (0.483 * p_thigh - 0.24));
  float mWin = fillw(max(win.x, win.y), 0.16);
  buck = mix(buck, c1, mWin * 0.86);
  float ang = mix(-0.62, 0.30, clamp(p_tight, 0.0, 1.0));
  vec2 lq = rot2(-ang) * bq;
  float dPawl = max(abs(lq.y) - 0.06 * p_thigh, abs(lq.x) - (0.611 * p_thigh - 0.327));
  float mPawl = fillw(dPawl, 0.12);
  buck = mix(buck, c2, mPawl * 0.9);
  float dTooth = max(abs(bq.y) - 0.036 * p_thigh, abs(bq.x - 0.24 * p_thigh) - 0.043 * p_thigh);
  buck = mix(buck, c0, fillw(dTooth, 0.1) * 0.75);

  float mBuck = fillw(dBuck, 0.2);
  vec3 col = mix(steel, buck, mBuck);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The molten metal seam squeezed between the two mould halves: a vertical lens that narrows from the open gap
 * down to a thin hot line as the halves close. Its quad keeps a bounded aspect so it is never sampled as a sliver;
 * `w` is the drawn width as a share of the quad. c0 is the hot rim, c1 the white-hot centre, c2 a deeper edge.
 */
export const meltSeam = defineShape({
  name: 'melt-seam',
  about: 'A vertical molten seam lens that narrows from an open gap to a thin hot line; c0 rim, c1 hot core, c2 edge.',
  params: { w: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float w = clamp(p_w, 0.001, 1.0);
  float hw = 0.82 * w;
  float hh = 0.88;
  vec2 q = vec2(uv.x / hw, uv.y / hh);
  float r = length(q);
  float d = (r - 1.0) * min(hw, hh);
  float cov = fillw(d, 0.35);
  float hot = 1.0 - smoothstep(0.1, 0.9, r);
  vec3 col = mix(c0, c1, hot);
  col = mix(col, c2, 0.22 * smoothstep(0.55, 1.0, r));
  return vec4(inked(col, d), cov);
}`,
});
