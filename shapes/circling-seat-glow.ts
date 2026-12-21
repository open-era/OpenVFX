import { defineShape } from '../core/define.ts';

/**
 * A tiered seating bowl seen from above, lying on the floor: a round arena floor in the middle and three curved rows of
 * seats around it. Seats are unrolled from the ring so one seat cell is evaluated per tier; the seat that a sweeping
 * glow head is passing lights up toward the accent colour, so the travelling glow reads on the rows themselves.
 */
export const seatBowl = defineShape({
  name: 'seat-bowl',
  about: 'Three concentric curved rows of seats around a round arena floor, lit along a circling head angle.',
  params: {
    rIn: 0.475,
    rStep: 0.186,
    n0: 7,
    n1: 9,
    n2: 12,
    bw: 0.062,
    cr: 0.044,
    head: 0,
    tail: 2.2,
    twist: 2.1,
  },
  glsl: `float sdRound(vec2 p, vec2 b, float rad) {
  vec2 d = abs(p) - b + rad;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - rad;
}
vec4 paintPut(vec4 acc, vec3 rgb, float d, float detail) {
  float m = fillw(d, detail);
  return vec4(mix(acc.rgb, rgb, m), max(acc.a, m));
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec4 acc = vec4(0.0);

  // Round arena floor inside the front tier.
  float fr = p_rIn - 0.155;
  float df = r - fr;
  vec3 floorCol = mix(c1 * 0.42, c1 * 0.72, smoothstep(0.30 * fr, fr, r));
  acc = paintPut(acc, inked(floorCol, df), df, 0.18);
  float dring = abs(r - (fr - 0.06)) - 0.014;
  acc = paintPut(acc, c2 * 0.9, dring, 0.07);

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float rad = p_rIn + fi * p_rStep;
    float count = fi < 0.5 ? p_n0 : (fi < 1.5 ? p_n1 : p_n2);
    float sec = TURN / max(count, 1.0);

    // Light from the sweeping head, both continuous on the bench and per seat cell.
    float headI = p_head - fi * p_twist;
    float daA = mod(headI - ang, TURN);
    float wA = clamp(1.0 - daA / max(p_tail, 0.04), 0.0, 1.0);
    float litA = wA * wA;

    // Curved bench band of the tier, with a bright lip on its outer edge, washed by the passing light.
    float db = abs(r - rad) - p_bw;
    vec3 benchCol = mix(c1 * 0.34, c1 * 0.66, smoothstep(rad - p_bw, rad + p_bw, r));
    float lip = abs(r - (rad + p_bw)) - 0.012;
    benchCol = mix(benchCol, c2 * 0.94, fillw(lip, 0.06) * (0.62 + 0.38 * litA));
    benchCol = mix(benchCol, c2, 0.46 * litA);
    acc = paintPut(acc, inked(benchCol, db), db, 0.17);

    // Unroll the ring into one seat cell, centred at its angle ca.
    float cell = floor(ang / sec + 0.5);
    float ca = cell * sec;
    float cs = cos(ca);
    float sn = sin(ca);
    vec2 q = vec2(uv.x * cs + uv.y * sn, -uv.x * sn + uv.y * cs);
    vec2 lp = vec2(q.x - rad, q.y);
    float len = min(0.168, sec * rad * 0.36);
    float detail = max(0.09, len * 1.15);

    // Light from the sweeping head: angular distance behind the head of this tier.
    float da = mod(headI - ca, TURN);
    float w = clamp(1.0 - da / max(p_tail, 0.04), 0.0, 1.0);
    float lit = w * w;

    // Sunken shadow under the cushion.
    float dSh = sdRound(lp, vec2(p_cr + 0.013, len + 0.013), 0.034);
    acc = paintPut(acc, c1 * 0.34, dSh, detail);

    // Backrest standing behind (outer side of) the cushion.
    vec2 bp = lp - vec2(p_cr * 1.02, 0.0);
    float dBack = sdRound(bp, vec2(p_cr * 0.46, len * 0.9), 0.02);
    vec3 backCol = mix(c1 * 0.48, c2, 0.18 + 0.72 * lit);
    acc = paintPut(acc, backCol, dBack, detail);

    // Padded seat cushion.
    float dSeat = sdRound(lp, vec2(p_cr, len), 0.03);
    float grad = smoothstep(-p_cr, p_cr, lp.x);
    vec3 seatCol = mix(c0 * 0.48, c0 * 0.88, 0.30 + 0.70 * grad);
    seatCol = mix(seatCol, c2, 0.12 + 0.68 * lit);
    acc = paintPut(acc, seatCol, dSeat, detail);
  }
  return acc;
}`,
});

/** A soft pool of light on the arena floor, with a bright rim ring. */
export const arenaPool = defineShape({
  name: 'arena-pool',
  about: 'A soft pool of light on the floor with a bright centre and an accent rim ring.',
  params: { radius: 0.72, ring: 0.78, ringW: 0.035, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float x = clamp(1.0 - r / max(p_radius, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, x);
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.20));
  vec3 rgb = inked(col, d);
  float d2 = abs(r - p_ring) - p_ringW * 0.5;
  float m2 = fillw(d2, p_ringW);
  rgb = mix(rgb, c2, m2);
  return vec4(rgb, max(a, m2));
}`,
});
