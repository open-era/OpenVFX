// A chain lift: a steep rail with posts (`liftRail`), the chain links that tick up it with a pulse of light running
// along them (`liftChain`), and a train of cars riding the incline that light up toward the crest (`liftCars`).
//
// The three read the same layout and clock. Everything is a function of U (a loop's period), and the ticking is
// stepped: in one period the chain goes up `clicks` links, the train moves exactly one car spacing, and a link is
// one spacing divided by `clicks`, so the loop closes with no jump. The incline starts at (x0, y0) in quad
// coordinates and climbs at angle `ang` for `len`; its crest is the far end.
import { defineShape } from '../core/define.ts';

const LAYOUT = {
  /** Where the incline starts, in quad half-sizes. */
  x0: -0.8, y0: -0.4,
  /** Angle of the incline from the horizontal, radians. */
  ang: 0.75,
  /** Length of the incline, in quad half-sizes. */
  len: 1.4,
};

const FRAME = `
  vec2 dir = vec2(cos(p_ang), sin(p_ang));
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 r0 = uv - vec2(p_x0, p_y0);
  float al = dot(r0, dir);
  float ac = dot(r0, nrm);
`;

/** How many link pitches the chain has gone at U: it ticks, holding still, then snapping on one. */
const TICK = `
  float tickAt = floor(U * p_clicks) + smoothstep(0.55, 0.95, fract(U * p_clicks));
`;

export const liftRail = defineShape({
  name: 'lift-rail',
  about:
    'The rail of a steep incline and the posts under it: c0 the steel, c1 a bright line along the top edge. It starts ' +
    'at (x0, y0), climbs at ang for len. post is the gap between posts and ybot where they stand.',
  params: { ...LAYOUT, railw: 0.04, post: 0.4, ybot: -0.9, beam: 0 },
  glsl: `vec4 shape(vec2 uv) {
${FRAME}
  float dr = max(abs(ac) - p_railw, max(-al, al - p_len));
  // Posts stand under the rail on a fixed spacing, from the ground up to it.
  float px = uv.x - p_x0;
  float cell = floor(px / p_post + 0.5);
  float lx = px - cell * p_post;
  float railY = p_y0 + cell * p_post * tan(p_ang);
  float onRail = step(0.0, cell) * step(cell * p_post, p_len * dir.x);
  float dp = max(abs(lx) - p_railw * 0.7, max(p_ybot - uv.y, uv.y - railY));
  dp = mix(1e3, dp, onRail);
  float d = p_beam > 0.5 ? dr : min(dr, dp);
  vec3 col = p_beam > 0.5 ? c0 * 0.65 : (dr <= dp ? mix(c0, c1, smoothstep(p_railw * 0.3, p_railw * 0.9, ac)) : c1 * 0.7);
  float inkD = d * max(1.0, 0.14 / p_railw);
  return vec4(inked(col, inkD), fillw(d, p_railw));
}`,
});

export const liftChain = defineShape({
  name: 'lift-chain',
  about:
    'The chain that drags the train up: links alternate c0 and c2, ticking up the incline `clicks` links a period, and ' +
    'a pulse of c1 runs up it once a period, as bright as `lit`.',
  params: { ...LAYOUT, clicks: 3, pitch: 0.1, off: 0.07, linkh: 0.025, lit: 1, grow: 1 },
  glsl: `vec4 shape(vec2 uv) {
${FRAME}${TICK}
  float m = (al - tickAt * p_pitch) / p_pitch;
  float cell = floor(m);
  float lm = (m - cell - 0.5) * p_pitch;
  vec2 hh = vec2(p_pitch * 0.36, p_linkh);
  vec2 q = abs(vec2(lm, ac - p_off)) - hh + p_linkh * 0.7;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_linkh * 0.7;
  // Only on the incline; the chain ends at its ends.
  d = max(d, max(0.0 - al, al - p_len)) ;
  float pulse = fract(U) * p_len;
  float flash = p_lit * exp(-pow(abs((al - pulse) / (p_len * 0.09)), 2.0));
  vec3 col = mix(mod(cell, 2.0) < 0.5 ? c0 : c2, c1, flash);
  return vec4(inked(col, d * max(1.0, 0.14 / p_linkh)), fillw(d, p_linkh) * step(0.001, p_grow));
}`,
});

export const liftCars = defineShape({
  name: 'lift-cars',
  about:
    'A train of cars on the incline, riding up and over the crest: c0 the body, c1 the windshield, c2 the light a car ' +
    'takes on as it nears the crest (up to `lit`). cars is how many; cl and ch are a car\'s half-length and half-height; ' +
    'lift is how high its middle rides above the rail.',
  params: { ...LAYOUT, clicks: 3, cars: 4, cl: 0.17, ch: 0.08, lift: 0.14, lit: 0.8, grow: 1, shell: 1 },
  glsl: `vec4 shape(vec2 uv) {
${FRAME}${TICK}
  float sp = p_len / p_cars;
  float pitch = sp / p_clicks;
  float best = 1e3;
  vec3 col = c0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi, p_cars + 0.5);
    float a = fi * sp + tickAt * pitch - sp;
    // A car comes in at the foot of the incline and goes out over the crest, shrinking to nothing there.
    float scale = smoothstep(0.0, 0.5 * sp, a) * (1.0 - smoothstep(p_len - 0.5 * sp, p_len, a)) * on;
    float cl = p_cl * scale;
    float chh = p_ch * scale;
    vec2 q = vec2(al - a, ac - p_lift);
    vec2 w = abs(q) - vec2(cl, chh) + chh * 0.6;
    float d = length(max(w, 0.0)) + min(max(w.x, w.y), 0.0) - chh * 0.6;
    // Wheels under each end.
    vec2 wa = vec2(abs(q.x) - cl * 0.6, q.y + chh);
    if (p_shell > 0.5) d = min(d, length(wa) - chh * 0.38);
    d = mix(1e3, d, step(0.001, scale));
    if (d < best) {
      best = d;
      float lit = p_lit * smoothstep(0.3, 1.0, a / p_len);
      vec3 body = mix(c0, c2, 0.85 * lit);
      float glass = step(abs(q.x - cl * 0.35), cl * 0.3) * step(abs(q.y - chh * 0.25), chh * 0.35);
      col = p_shell > 0.5 ? mix(body, mix(c1, c2, lit), glass) : body * 0.62;
    }
  }
  if (best > 100.0) return vec4(0.0);
  return vec4(inked(col, best * max(1.0, 0.14 / p_ch)), fillw(best, p_ch) * step(0.001, p_grow));
}`,
});
