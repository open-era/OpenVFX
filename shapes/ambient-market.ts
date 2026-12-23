// Market shapes: a row of striped stalls, the cobbles and striped shadows in front of them, and the animals that
// keep them. Each draws a whole row in ONE quad, so a lane of stalls costs three draw items however many there are.
// Units: the quad's half-size is SIZE, so `uv * SIZE` is in effect units, y up. Colours are the layer's own:
// c0 is the main colour, c1 the second (pale) one and c2 the third; nothing here names a colour.
import { defineShape } from '../core/define.ts';

/** Helpers shared by the three shapes: layer one coverage over another, and ellipse and segment distances. */
const COMMON = `
vec4 over(vec4 base, vec3 rgb, float cov) {
  float a = cov + base.a * (1.0 - cov);
  vec3 c = (rgb * cov + base.rgb * base.a * (1.0 - cov)) / max(a, 1e-4);
  return vec4(c, a);
}
float sdEll(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/**
 * A row of market stalls seen from the front: a counter and two posts under a striped awning that unrolls from a roll
 * at its top, one stall after another. `unroll` runs 0 (all rolled up) to 1 (all open); `stag` is how much of it the
 * stalls take turns in (0 all together, 1 one after another). Stripes alternate c0 and c1; the roll, the counter and
 * the posts are c2.
 */
export const marketStalls = defineShape({
  name: 'market-stalls',
  about: 'A lane of striped market stalls under awnings that unroll one by one; c0 and c1 are the stripes, c2 the wood.',
  params: { count: 3, lane: 6.4, unroll: 1, stag: 0.6, stripes: 6, drop: 0.85, scal: 0.18, sway: 1, top: 1.2, floor: -1.2, clock: 0, wave: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float n = max(2.0, floor(p_count + 0.5));
  float sw = p_lane / n;
  float x = q.x + 0.5 * p_lane;
  float cell = clamp(floor(x / sw), 0.0, n - 1.0);
  float lx = x - (cell + 0.5) * sw;
  float t0 = clamp(p_unroll * (1.0 + p_stag) - p_stag * cell / (n - 1.0), 0.0, 1.0);
  float t = 1.0 - pow(1.0 - t0, 3.0);
  float tt = T + p_clock;
  float aw = 0.46 * sw;
  float yTop = p_top;
  float fl = p_floor;
  float frame = smoothstep(0.0, 0.3, t0 + 0.12);
  vec4 o = vec4(0.0);

  // The counter, with a pale plank along its top, and the two posts.
  float cTop = fl + 0.5 * frame;
  float dCounter = max(abs(lx) - 0.84 * aw, max(q.y - cTop, fl - q.y));
  float plank = step(cTop - 0.08, q.y);
  vec3 wood = mix(c2, c1, 0.35 * plank);
  o = over(o, inked(wood, dCounter / SIZE.y), fillw(dCounter / SIZE.y, 0.1));
  float pTop = fl + (yTop - fl) * frame;
  float dPost = max(abs(abs(lx) - 0.9 * aw) - 0.04, max(q.y - pTop, fl - q.y));
  o = over(o, c2, fillw(dPost / SIZE.y, 0.05));

  // The cloth, hung from the ridge: it widens as it comes down, and its lower edge is a row of scallops, one per stripe.
  float ripple = p_sway * 0.035 * sin(2.0943951 * p_wave * tt + cell * 1.9 + lx * 1.7);
  float ye = yTop - p_drop * t + ripple * t;
  float k = clamp((yTop - q.y) / max(p_drop, 0.01), 0.0, 1.0);
  float hw = aw * mix(0.78, 1.0, k);
  float stripes = max(2.0, floor(p_stripes + 0.5));
  float u01 = clamp(lx / hw * 0.5 + 0.5, 0.0, 1.0);
  float sc = fract(u01 * stripes);
  float prof = sqrt(max(0.0, 1.0 - pow(abs(2.0 * sc - 1.0), 2.0)));
  float yb = ye - p_scal * prof * t;
  float dCloth = max(max(abs(lx) - hw, q.y - yTop), yb - q.y);
  float s = sin(6.2831853 * u01 * stripes * 0.5);
  float aa = max(fwidth(s) * 0.75, 0.0001);
  vec3 cloth = mix(c1, c0, smoothstep(-aa, aa, s));
  float cov = fillw(dCloth / SIZE.y, 0.1) * smoothstep(0.0, 0.06, t0);
  o = over(o, inked(cloth, dCloth / SIZE.y), cov);

  // The roll the awning unrolls from: at the ridge while it is rolled up, on its lower edge as it comes down.
  float roll = 0.075 * (1.0 - t);
  float hwr = aw * mix(0.78, 1.0, t);
  float dRoll = length(vec2(max(abs(lx) - hwr, 0.0), q.y - ye)) - roll;
  o = over(o, inked(c2, dRoll / SIZE.y), fillw(dRoll / SIZE.y, 0.05) * step(0.004, roll));
  return o;
}`,
});

/**
 * The cobbles in front of the stalls, with the awnings' striped shadows lying across them. Lie it on the ground
 * (space: 'ground'), its top edge at the foot of the stalls. Shadow stones are c0, sunlit stones c1, the odd flecked
 * stone c2. `slide` is how far the shadow is thrown sideways for each unit it falls forward, so a low sun throws long
 * slanting stripes and a high one short upright ones.
 */
export const cobbleShadows = defineShape({
  name: 'cobble-shadows',
  about: 'A patch of cobbles in front of a row of stalls with the awnings\' striped shadows across it; c0 shadow, c1 sunlit, c2 flecks.',
  params: { count: 3, lane: 6.4, unroll: 1, stag: 0.6, stripes: 6, slide: 0.4, reach: 1.2, stone: 0.42, lit: 0.7, clock: 0, wave: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float n = max(2.0, floor(p_count + 0.5));
  float sw = p_lane / n;
  float x0 = q.x + 0.5 * p_lane;
  float dy = SIZE.y - q.y;
  float tt = T + p_clock;
  float slide = p_slide + 0.03 * sin(2.0943951 * p_wave * tt);

  // The shadow of each awning, thrown sideways by the sun and cut into stripes like the cloth.
  float xs = x0 - slide * dy;
  float cell = floor(xs / sw);
  float cc = clamp(cell, 0.0, n - 1.0);
  float lx = xs - (cell + 0.5) * sw;
  float aw = 0.46 * sw;
  float t0 = clamp(p_unroll * (1.0 + p_stag) - p_stag * cc / (n - 1.0), 0.0, 1.0);
  float reach = p_reach * (1.0 - pow(1.0 - t0, 3.0));
  float stripes = max(2.0, floor(p_stripes + 0.5));
  float s = sin(6.2831853 * (lx / aw * 0.5 + 0.5) * stripes * 0.5);
  float aa = max(fwidth(s) * 0.75, 0.0001);
  float inLane = step(0.0, cell) * step(cell, n - 1.0);
  float edge = 1.0 - smoothstep(aw - 0.03, aw, abs(lx));
  float shade = inLane * edge * smoothstep(-aa, aa, s) * (1.0 - smoothstep(reach - 0.05, reach, dy));

  // The cobbles: rows of rounded stones, every other row shifted half a stone, kept to the lane.
  float sh = p_stone * 0.74;
  float r = floor(dy / sh);
  float odd = mod(r, 2.0);
  float gx = x0 / p_stone + 0.5 * odd;
  float ix = floor(gx);
  float cx = (ix + 0.5 - 0.5 * odd) * p_stone;
  vec2 loc = vec2((gx - ix - 0.5) * p_stone, (dy / sh - r - 0.5) * sh);
  vec2 hs = vec2(0.5 * p_stone - 0.035, 0.5 * sh - 0.035);
  vec2 b = abs(loc) - hs + 0.07;
  float dStone = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.07;
  float there = step(0.5 * p_stone, cx) * step(cx, p_lane - 0.5 * p_stone) * step(0.0, r) * step((r + 1.0) * sh, 2.0 * SIZE.y);
  float hv = hash21(vec2(ix + 13.0 * odd, r));
  vec3 lit = mix(c1, c2, step(0.84, hv) * 0.7);
  lit *= 0.82 + 0.18 * hv;
  vec3 dim = mix(c0, c2, step(0.9, hv) * 0.35) * (0.5 + 0.12 * hv);
  float cover = fillw(dStone / SIZE.y, 0.1) * there;
  return vec4(mix(lit, dim, shade), cover * mix(p_lit, 1.0, shade));
}`,
});

/**
 * A row of animals, each stall with up to three: a hen, a badger or a goose, each with a basket it carries in and
 * sets down. `walk` runs 0 (none there yet) to 1 (all in place, baskets on the ground) and `stag` staggers the stalls
 * as in the stalls shape. The body is c0, the pale marks c1 and the beak, comb and basket c2.
 */
export const marketAnimals = defineShape({
  name: 'market-animals',
  about: 'Hens, badgers and geese at their stalls, each carrying in a basket of produce and setting it down; c0 body, c1 pale marks, c2 beaks and baskets.',
  params: { count: 3, lane: 6.4, walk: 1, stag: 0.6, crowd: 2, size: 1.1, peck: 1, clock: 0, wave: 1 },
  glsl: `${COMMON}
float cov2(float d, float sc) { return fillw(d * sc / SIZE.y, 0.08); }

// One animal, feet at the origin, facing +x, in its own units (a hen is about 0.45 high). rgb has the ink on its rim.
vec4 critter(vec2 p, float kind, float dip, float sc) {
  vec4 o = vec4(0.0);
  float dU;
  if (kind < 0.5) {
    vec2 hp = vec2(0.17 + 0.7 * dip, 0.4 - dip);
    float dLeg = min(sdSeg(p, vec2(-0.03, 0.08), vec2(-0.03, 0.0)), sdSeg(p, vec2(0.07, 0.08), vec2(0.07, 0.0))) - 0.024;
    float dBody = sdEll(p - vec2(0.0, 0.2), vec2(0.2, 0.15));
    float dTail = sdSeg(p, vec2(-0.16, 0.25), vec2(-0.27, 0.42)) - 0.045;
    float dNeck = sdSeg(p, vec2(0.12, 0.3), hp) - 0.06;
    float dHead = length(p - hp) - 0.078;
    float dBeak = sdEll(p - hp - vec2(0.095, -0.01), vec2(0.05, 0.026));
    float dComb = length(p - hp - vec2(-0.01, 0.08)) - 0.036;
    float dWing = sdEll(p - vec2(-0.02, 0.2), vec2(0.11, 0.065));
    dU = min(min(min(dBody, dTail), min(dHead, dNeck)), min(dBeak, min(dComb, dLeg)));
    o = over(o, c2, cov2(dLeg, sc));
    o = over(o, c0, cov2(dTail, sc));
    o = over(o, c0, cov2(dBody, sc));
    o = over(o, c0, cov2(dNeck, sc));
    o = over(o, c0, cov2(dHead, sc));
    o = over(o, c1, cov2(dWing, sc));
    o = over(o, c2, cov2(dBeak, sc));
    o = over(o, c2, cov2(dComb, sc));
  } else if (kind < 1.5) {
    vec2 hp = vec2(0.28 + 0.6 * dip, 0.19 - 0.7 * dip);
    float dLeg = min(sdSeg(p, vec2(-0.14, 0.06), vec2(-0.14, 0.0)), sdSeg(p, vec2(0.15, 0.06), vec2(0.15, 0.0))) - 0.035;
    float dBody = sdEll(p - vec2(0.0, 0.17), vec2(0.27, 0.125));
    float dHead = sdEll(p - hp, vec2(0.14, 0.085));
    float dEar = length(p - hp - vec2(-0.05, 0.08)) - 0.04;
    float dTail = length(p - vec2(-0.27, 0.19)) - 0.05;
    float dStripe = sdEll(p - hp - vec2(0.02, 0.025), vec2(0.115, 0.02));
    float dStripe2 = sdEll(p - hp - vec2(0.02, -0.03), vec2(0.1, 0.014));
    float dNose = length(p - hp - vec2(0.14, -0.005)) - 0.028;
    dU = min(min(min(dBody, dHead), min(dEar, dTail)), min(dNose, dLeg));
    o = over(o, c0, cov2(dLeg, sc));
    o = over(o, c0, cov2(dTail, sc));
    o = over(o, c0, cov2(dBody, sc));
    o = over(o, c0, cov2(dEar, sc));
    o = over(o, c0, cov2(dHead, sc));
    o = over(o, c1, cov2(dStripe, sc));
    o = over(o, c1, cov2(dStripe2, sc));
    o = over(o, c2, cov2(dNose, sc));
  } else {
    vec2 hp = vec2(0.28 + 0.55 * dip, 0.64 - 2.2 * dip);
    float dLeg = min(sdSeg(p, vec2(-0.03, 0.1), vec2(-0.03, 0.0)), sdSeg(p, vec2(0.08, 0.1), vec2(0.08, 0.0))) - 0.024;
    float dBody = sdEll(p - vec2(0.0, 0.23), vec2(0.26, 0.13));
    float dNeck = sdSeg(p, vec2(0.17, 0.3), hp) - 0.04;
    float dHead = length(p - hp) - 0.058;
    float dBeak = sdEll(p - hp - vec2(0.07, -0.015), vec2(0.06, 0.026));
    float dTail = sdSeg(p, vec2(-0.2, 0.27), vec2(-0.32, 0.33)) - 0.04;
    float dWing = sdEll(p - vec2(-0.03, 0.24), vec2(0.15, 0.07));
    dU = min(min(min(dBody, dNeck), min(dHead, dBeak)), min(dTail, dLeg));
    o = over(o, c2, cov2(dLeg, sc));
    o = over(o, c1, cov2(dTail, sc));
    o = over(o, c1, cov2(dBody, sc));
    o = over(o, c1, cov2(dNeck, sc));
    o = over(o, c1, cov2(dHead, sc));
    o = over(o, c0, cov2(dWing, sc));
    o = over(o, c2, cov2(dBeak, sc));
  }
  vec3 rgb = inked(o.rgb, dU * sc / SIZE.y);
  return vec4(rgb, o.a);
}

// A basket with fruit on it, its flat top at the origin.
vec4 basket(vec2 p, float sc) {
  vec4 o = vec4(0.0);
  float dB = max(length(p) - 0.15, p.y);
  float dRim = max(abs(p.x) - 0.165, abs(p.y + 0.002) - 0.026);
  float dA = length(p - vec2(-0.075, 0.035)) - 0.05;
  float dB2 = length(p - vec2(0.0, 0.055)) - 0.052;
  float dC = length(p - vec2(0.075, 0.035)) - 0.05;
  float dU = min(min(dB, dRim), min(dA, min(dB2, dC)));
  o = over(o, c2, cov2(dB, sc));
  o = over(o, c0, cov2(dA, sc));
  o = over(o, c1, cov2(dB2, sc));
  o = over(o, c0, cov2(dC, sc));
  o = over(o, c1, cov2(dRim, sc));
  return vec4(inked(o.rgb, dU * sc / SIZE.y), o.a);
}

vec4 shape(vec2 uv) {
  // The animals' feet stand 0.85 of the way down the quad.
  vec2 q = vec2(uv.x * SIZE.x, (uv.y + 0.85) * SIZE.y);
  float n = max(2.0, floor(p_count + 0.5));
  float sw = p_lane / n;
  float x = q.x + 0.5 * p_lane;
  float cell0 = floor(x / sw);
  float m = clamp(floor(p_crowd + 0.5), 1.0, 3.0);
  float tt = T + p_clock;
  vec4 acc = vec4(0.0);
  for (int ci = -1; ci <= 1; ci++) {
    float cell = cell0 + float(ci);
    float ok = step(0.0, cell) * step(cell, n - 1.0);
    float cc = clamp(cell, 0.0, n - 1.0);
    float w0 = clamp(p_walk * (1.0 + p_stag) - p_stag * cc / (n - 1.0), 0.0, 1.0);
    float w = 1.0 - pow(1.0 - w0, 3.0);
    float grow = smoothstep(0.0, 0.2, w0);
    for (int j = 0; j < 3; j++) {
      float jf = float(j);
      float on = ok * step(jf + 0.5, m) * step(0.02, w0);
      float h = hash21(vec2(cc * 3.7 + 1.0, jf * 5.3 + 2.0));
      float kind = floor(h * 2.999);
      float entry = mod(jf + cc, 2.0) < 1.0 ? -1.0 : 1.0;
      float face = -entry;
      float es = min(p_size, 1.36 * sw / m);
      float gap = min(0.66 * es, 0.9 * sw / m);
      float cx = (cc + 0.5) * sw + (jf - 0.5 * (m - 1.0)) * gap;
      float sc = max(es * grow, 0.001);
      float hop = abs(sin(w * 9.4247779)) * 0.14 * (1.0 - w);
      float dx = entry * (1.0 - w) * 0.45 * sw;
      float bob = 0.012 * abs(sin(2.0943951 * p_wave * tt * 2.0 + h * 6.2831853)) * w;
      float dip = p_peck * 0.07 * pow(max(0.0, sin(2.0943951 * p_wave * tt * 2.0 + h * 17.0)), 4.0) * w;
      vec2 p = vec2((x - cx - dx) * face, q.y - hop * sc - bob) / sc;
      vec4 a = critter(p, kind, dip, sc);
      // The basket: carried in front of the animal on the way in, then set down on the ground before it.
      float down = smoothstep(0.55, 0.95, w0);
      vec2 bp = mix(vec2(0.36, 0.3), vec2(0.58, 0.08), down);
      vec4 bk = basket(p - bp, sc);
      acc = over(acc, a.rgb, a.a * on);
      acc = over(acc, bk.rgb, bk.a * on);
    }
  }
  return acc;
}`,
});
