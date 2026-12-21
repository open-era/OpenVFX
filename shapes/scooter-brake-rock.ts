// Side-view motor scooter and the ground marks of a hard brake. The scooter body pivots forward on its front tire,
// the front fork compresses on `dive`, the tail lamp lights on `lamp` and the wheels turn on `spin`. The road keeps a
// soft contact shadow and a scrub trail that `grow` lengthens. Colours come only from the layer's c0, c1 and c2 roles.
import { defineShape } from '../core/define.ts';

const sdf = `float bevel(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdCap(vec2 p, vec2 a, vec2 b, float r) {
  return sdSeg(p, a, b) - r;
}`;

/**
 * A step-through motor scooter in side view, facing right, drawn in a design frame whose front tire ground contact is
 * at (0, 0); the quad maps to the body box: centre (-0.34, 0.475), half-size (0.78, 0.56), leaving a margin inside the
 * quad. spin turns both spoked wheels, dive lets the front fork compress and the sprung body sink toward the road, and
 * lamp lights the tail lamp. Built from two wheels, front mudguard, raked fork, curved leg shield, headlight, deck,
 * wide rear panel, seat, exhaust and mirror, all shaded from the three role colours.
 */
export const scooterBody = defineShape({
  name: 'scooter-side',
  about: 'A step-through motor scooter seen from the side: spoked wheels, curved leg shield, deck, seat, tail lamp and mirror.',
  params: { spin: 0, dive: 0, lamp: 0 },
  glsl: `${sdf}
vec4 wheelAt(vec2 q, float r, float spin) {
  float rr = length(q);
  float a = atan(q.y, q.x) + spin;
  float sky = clamp(0.5 + 0.5 * q.y / r, 0.0, 1.0);
  float blade = abs(fract(a * 5.0 / 6.2831853) - 0.5) * 6.2831853 / 5.0;
  float spoke = max(rr * sin(blade) - r * 0.125, rr - r * 0.62);
  vec3 col = mix(c1, c0, 0.08 + 0.18 * sky);
  col = mix(col, c0, stroke(rr - r * 0.90, r * 0.045) * (0.25 + 0.45 * sky));
  col = mix(col, mix(c1, c0, 0.25), stroke(rr - r * 0.66, r * 0.03) * 0.6);
  vec3 metal = mix(c2, c0, 0.28 + 0.42 * sky);
  col = mix(col, metal, fillw(rr - r * 0.60, 0.10));
  col = mix(col, mix(c1, c0, 0.38), fillw(spoke, 0.08));
  col = mix(col, mix(c2, c1, 0.30 * sky), fillw(rr - r * 0.17, 0.07));
  return vec4(col, rr - r);
}
vec4 shape(vec2 uv) {
  // The quad covers design coordinates around the body; (0, 0) is the front tire's contact with the road.
  vec2 q = vec2(-0.34, 0.475) + uv * vec2(0.78, 0.56);
  float sink = 0.12 * clamp(p_dive, 0.0, 1.0);
  vec2 p = q + vec2(0.0, sink);
  vec2 fq = q - vec2(0.0, 0.215);
  vec2 rq = q - vec2(-0.76, 0.205);
  vec4 wf = wheelAt(fq, 0.215, p_spin);
  vec4 wr = wheelAt(rq, 0.205, p_spin * 1.4 + 1.3);
  vec3 col = wf.rgb;
  float d = wf.w;
  col = mix(col, wr.rgb, fillw(wr.w, 0.10));
  d = min(d, wr.w);

  // Front mudguard over the front wheel.
  float fa = atan(fq.y, fq.x);
  float guard = max(abs(length(fq) - 0.264) - 0.042, max(0.22 - fa, fa - 2.55) * 0.26);
  col = mix(col, mix(c1 * 0.82, c0, 0.20 + 0.28 * smoothstep(0.05, 0.35, fq.y)), fillw(guard, 0.10));
  d = min(d, guard);

  // Front fork from the headset down to the axle; it telescopes as the sprung body sinks.
  float fork = sdCap(p, vec2(0.065, 0.585), vec2(0.0, 0.215 + sink), 0.034);
  col = mix(col, mix(c1, c2, 0.30 + 0.30 * smoothstep(0.28, 0.55, p.y)), fillw(fork, 0.09));
  d = min(d, fork);

  // Exhaust pipe along the lower rear wheel.
  float pipe = sdCap(p, vec2(-0.58, 0.205), vec2(-0.93, 0.175), 0.028);
  col = mix(col, mix(c1, c0, 0.22 + 0.22 * smoothstep(0.15, 0.22, p.y)), fillw(pipe, 0.09));
  d = min(d, pipe);

  // Wide rear body panel over the rear wheel, with an accent stripe and vent slats.
  float cowl = bevel(p - vec2(-0.60, 0.445), vec2(0.33, 0.15), 0.14);
  cowl = min(cowl, length(p - vec2(-0.885, 0.50)) - 0.082);
  vec3 cowlCol = mix(c1, c0, 0.22 + 0.66 * smoothstep(0.30, 0.585, p.y));
  float stripe = max(abs(p.y - 0.405 - 0.018 * sin((p.x + 0.9) * 7.0)) - 0.020, max(-0.94 - p.x, p.x + 0.35));
  cowlCol = mix(cowlCol, c2, 0.88 * fillw(stripe, 0.06));
  float vx = abs(fract((p.x + 0.75) / 0.062) - 0.5) * 0.062 - 0.011;
  float vent = max(vx, abs(p.y - 0.505) - 0.032);
  vent = max(vent, max(-0.80 - p.x, p.x + 0.55));
  cowlCol = mix(cowlCol, c1 * 0.55, 0.8 * fillw(vent, 0.07));
  col = mix(col, cowlCol, fillw(cowl, 0.10));
  d = min(d, cowl);

  // Deck and rubber mat.
  float deck = bevel(p - vec2(-0.34, 0.345), vec2(0.215, 0.038), 0.03);
  col = mix(col, mix(c1, c0, 0.14), fillw(deck, 0.09));
  d = min(d, deck);
  float mat = bevel(p - vec2(-0.345, 0.376), vec2(0.165, 0.011), 0.01);
  col = mix(col, mix(c2, c1, 0.35), fillw(mat, 0.05));

  // Curved leg shield rising from the deck to the headset.
  float shield = sdCap(p, vec2(-0.13, 0.37), vec2(-0.02, 0.50), 0.060);
  shield = min(shield, sdCap(p, vec2(-0.02, 0.50), vec2(0.07, 0.65), 0.058));
  shield = min(shield, length(p - vec2(0.115, 0.50)) - 0.084);
  vec3 shCol = mix(c1, c0, 0.26 + 0.56 * smoothstep(0.34, 0.66, p.y));
  float shTrim = sdCap(p, vec2(-0.055, 0.42), vec2(0.045, 0.56), 0.014);
  shCol = mix(shCol, c2, 0.85 * fillw(shTrim, 0.05));
  col = mix(col, shCol, fillw(shield, 0.10));
  d = min(d, shield);

  // Headlight set into the top of the shield.
  vec2 hq = p - vec2(0.165, 0.615);
  float hl = length(hq) - 0.078;
  vec3 hlCol = mix(c1, c0, 0.16);
  hlCol = mix(hlCol, mix(c2, c0, 0.52), fillw(length(hq) - 0.054, 0.08));
  col = mix(col, hlCol, fillw(hl, 0.09));
  d = min(d, hl);

  // Stem, handlebar, grips and a mirror.
  float stem = sdCap(p, vec2(0.06, 0.63), vec2(0.085, 0.71), 0.044);
  float bar = sdCap(p, vec2(-0.09, 0.735), vec2(0.16, 0.765), 0.030);
  float grip = min(length(p - vec2(-0.105, 0.733)) - 0.042, length(p - vec2(0.175, 0.768)) - 0.040);
  float bars = min(min(stem, bar), grip);
  col = mix(col, mix(c1, c0, 0.26), fillw(bars, 0.09));
  d = min(d, bars);
  float stalk = sdCap(p, vec2(0.07, 0.755), vec2(0.115, 0.875), 0.012);
  float mirHead = length((p - vec2(0.135, 0.90)) * vec2(1.0, 0.86)) - 0.048;
  float mir = min(stalk, mirHead);
  col = mix(col, mix(c1, c2, 0.28 + 0.5 * smoothstep(0.86, 0.95, p.y)), fillw(mir, 0.08));
  d = min(d, mir);

  // Saddle seat with accent piping.
  float seat = bevel(p - vec2(-0.59, 0.625), vec2(0.30, 0.055), 0.052);
  vec3 seatCol = mix(c1, c0, 0.14 + 0.34 * smoothstep(0.58, 0.67, p.y));
  float piping = max(abs(p.y - 0.603) - 0.008, abs(p.x + 0.59) - 0.275);
  seatCol = mix(seatCol, c2, 0.72 * fillw(piping, 0.05));
  col = mix(col, seatCol, fillw(seat, 0.10));
  d = min(d, seat);

  // Tail lamp, lit when the brake is on.
  vec2 tq = (p - vec2(-0.88, 0.455)) * vec2(1.0, 1.32);
  float tr = length(tq);
  float tail = tr - 0.058;
  float lit = clamp(p_lamp, 0.0, 1.0);
  vec3 lampCol = mix(mix(c1 * 0.6, c1, 0.5), mix(c2, c0, 0.25), lit);
  lampCol = mix(lampCol, c0, 0.55 * lit * fillw(tr - 0.030, 0.05));
  col = mix(col, lampCol, fillw(tail, 0.07));
  d = min(d, tail);

  float glowA = EDGE * lit * 0.8 * halo(max(tail, 0.0), 0.15);
  vec3 rgb = inked(col, d * 1.45);
  rgb = mix(rgb, c2, clamp(glowA, 0.0, 1.0));
  return vec4(rgb, max(fillw(d, 0.15), glowA));
}`,
});

/**
 * Road marks of the brake on the ground plane, laid out along the quad's x axis: uv.x = +0.86 is the front tire
 * contact and uv.x = -0.86 is the far end of the quad, leaving a margin inside the quad's edges. It draws a soft
 * contact shadow under the scooter and a ragged rubber scrub trail from the front tire; grow (0..1) is the share of
 * the trail laid down so far, fit is the scooter's length over the quad's, reach the full trail's share.
 */
export const roadSkid = defineShape({
  name: 'scooter-road-skid',
  about: 'A soft contact shadow under a scooter and a ragged rubber scrub trail behind its front tire that grows along the road.',
  params: { grow: 1, fit: 0.9, reach: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float grow = clamp(p_grow, 0.0, 1.0);
  float fit = clamp(p_fit, 0.05, 0.95);
  // Contact shadow under the whole scooter (firm in flat themes, soft in soft ones).
  vec2 sq = vec2((uv.x - (0.86 - 0.9116 * fit)) / (0.8772 * fit), uv.y / 0.48);
  float shadow = (length(sq) - 1.0) * 0.5;
  // Scrub trail: wavy ragged band that appears as the tire bites and lengthens with grow.
  float off = 0.040 * sin(uv.x * 21.0 + 1.4) + 0.020 * sin(uv.x * 49.0 + PLAY * 6.0);
  float y = uv.y - off;
  float tail = 0.86 - 1.72 * clamp(p_reach, 0.0, 0.95) * grow;
  float n1 = hash21(floor(vec2(uv.x * 38.0 + PLAY * 13.0, 2.0)));
  float n2 = hash21(floor(vec2(uv.x * 74.0 - PLAY * 7.0, 5.0)));
  float halfW = 0.145 + 0.040 * sin(uv.x * 29.0 + PLAY * 5.0) + 0.035 * (n1 - 0.5);
  float band = max(abs(y) - halfW, max(tail - uv.x, uv.x - 0.86));
  vec3 rub = mix(c2, c1, clamp(0.20 + 0.30 * n2 + 0.30 * smoothstep(0.05, 0.22, abs(y)), 0.0, 1.0));
  rub *= 0.54;
  rub = mix(rub, c0, 0.42 * smoothstep(0.68, 0.86, uv.x) * (0.45 + 0.55 * n1));
  vec3 shCol = c2 * 0.26 + c1 * 0.05;
  vec3 col = mix(shCol, rub, fillw(band, 0.30));
  return vec4(col, max(fillw(shadow, 0.9), fillw(band, 0.22)));
}`,
});
