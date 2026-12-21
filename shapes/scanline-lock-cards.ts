import { defineShape } from '../core/define.ts';

/** A whole row of rounded striped cards, each locking when the sweep reaches its centre. */
export const cardRow = defineShape({
  name: 'card-row',
  about: 'A row of rounded cards filled with diagonal stripes; each turns bright and bordered as its lock time arrives.',
  thin: 'fade',
  params: {
    count: 5, pitch: 1, w: 0.76, h: 1.08, halfW: 2.69, halfH: 0.69,
    t0: 0.12, sweep: 0.9, xs: -2.49, xe: 2.49, stagger: 0.012,
    fade: 1, stripes: 4, weight: 0.2,
  },
  glsl: `vec4 shape(vec2 uv) {
  float qx = uv.x * p_halfW;
  float qy = uv.y * p_halfH;
  float id = clamp(floor(qx / max(p_pitch, 1e-3) + 0.5 * p_count), 0.0, p_count - 1.0);
  float xc = (id - 0.5 * (p_count - 1.0)) * p_pitch;
  float lx = qx - xc;
  float ly = qy;

  float seed = floor(PLAY * 91.0);
  float h1 = hash21(vec2(id + 1.0, seed + 1.5));
  float h2 = hash21(vec2(id + 7.0, seed + 5.5));
  float h3 = hash21(vec2(id + 13.0, seed + 9.5));
  float bob = (h1 - 0.5) * 0.032;
  float tilt = (h2 - 0.5) * 0.044;
  float phase = h3;
  float ca = cos(tilt);
  float sa = sin(tilt);
  vec2 lp = vec2((lx) * ca + (ly - bob) * sa, -(lx) * sa + (ly - bob) * ca);

  float appearStart = 0.02 + id * p_stagger;
  if (T < appearStart) return vec4(0.0);
  float lockT = p_t0 + p_sweep * ((xc - p_xs) / max(p_xe - p_xs, 1e-3));
  float appearU = clamp((T - appearStart) / 0.16, 0.0, 1.0);
  float ax = appearU - 1.0;
  float appear = 1.0 + 2.70158 * ax * ax * ax + 1.70158 * ax * ax;
  float sc = appear * clamp(p_fade, 0.0, 1.0);
  if (sc < 0.002) return vec4(0.0);

  vec2 q = lp / (p_h * 0.5 * sc);
  vec2 hs = vec2((p_w / p_h) * 0.93, 0.93);
  float corner = 0.22;
  vec2 pq = abs(q) - (hs - vec2(corner));
  float d = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - corner;

  float ratio = max(p_w / p_h, 1e-3);
  float lane = (q.x + q.y) * (p_stripes / (2.0 * ratio)) + phase;
  float tri = p_weight - abs(fract(lane) - 0.5);
  float stripe = EDGE > 0.2 ? smoothstep(-0.025, 0.025, tri) : step(0.0, tri);

  float lockU = clamp((T - lockT) / 0.14, 0.0, 1.0);
  float lock = lockU * lockU * (3.0 - 2.0 * lockU);
  float since = T - lockT;
  float flashU = clamp(since / 0.22, 0.0, 1.0);
  float flash = step(0.0, since) * (1.0 - step(0.22, since)) * (1.0 - flashU * flashU * (3.0 - 2.0 * flashU));

  vec3 base = mix(c1, mix(c0, c1, 0.3), lock);
  vec3 band = mix(c0, c2, lock);
  vec3 paint = mix(base, band, stripe);
  float bd = abs(d + 0.078) - 0.036;
  float border = fillw(bd, 0.18);
  vec3 rimCol = mix(mix(c0, c1, 0.35), c2, max(lock, flash));
  paint = mix(paint, rimCol, border);
  paint = mix(paint, c2, 0.45 * flash);

  return vec4(inked(paint, d * sc), fill(d));
}`,
});

/** A whole row of padlock badges, each popping onto its card once that card locks. */
export const lockRow = defineShape({
  name: 'lock-row',
  about: 'A row of round lock badges with closed padlocks and keyholes, each popping in above a card as it locks.',
  thin: 'fade',
  params: {
    count: 5, pitch: 1, t0: 0.12, sweep: 0.9, xs: -2.49, xe: 2.49,
    lockK: 0.235, halfW: 2.75, halfH: 0.34, fade: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float qx = uv.x * p_halfW;
  float qy = uv.y * p_halfH;
  float id = clamp(floor(qx / max(p_pitch, 1e-3) + 0.5 * p_count), 0.0, p_count - 1.0);
  float xc = (id - 0.5 * (p_count - 1.0)) * p_pitch;
  float lx = qx - xc;

  float lockT = p_t0 + p_sweep * ((xc - p_xs) / max(p_xe - p_xs, 1e-3));
  if (T < lockT) return vec4(0.0);
  float popU = clamp((T - lockT) / 0.24, 0.0, 1.0);
  float px = popU - 1.0;
  float pop = 1.0 + 2.70158 * px * px * px + 1.70158 * px * px;
  float sc = pop * clamp(p_fade, 0.0, 1.0);
  if (sc < 0.002) return vec4(0.0);

  float seed = floor(PLAY * 91.0);
  float h1 = hash21(vec2(id + 1.0, seed + 1.5));
  float h2 = hash21(vec2(id + 7.0, seed + 5.5));
  float bob = (h1 - 0.5) * 0.032;
  float tilt = (h2 - 0.5) * 0.044;
  float ca = cos(tilt);
  float sa = sin(tilt);
  float ly = qy - bob;
  vec2 lp = vec2(lx * ca + ly * sa, -lx * sa + ly * ca);
  vec2 q = lp / (p_lockK * sc);

  float r = length(q);
  float dBadge = r - 0.93;
  vec2 bq = q - vec2(0.0, -0.12);
  vec2 pb = abs(bq) - (vec2(0.46, 0.33) - vec2(0.10));
  float dBody = length(max(pb, 0.0)) + min(max(pb.x, pb.y), 0.0) - 0.10;
  vec2 sq = q - vec2(0.0, 0.24);
  float dRing = abs(length(sq) - 0.30) - 0.075;
  float dLock = min(dBody, dRing);
  float dKeyC = length(q - vec2(0.0, -0.07)) - 0.085;
  float dKeyS = max(abs(q.x) - 0.05, abs(q.y + 0.22) - 0.11) - 0.02;
  float dKey = min(dKeyC, dKeyS);

  float lockMask = fillw(dLock, 0.24);
  float keyMask = fillw(dKey, 0.16);
  float rim = EDGE > 0.2 ? smoothstep(0.77, 0.81, r) : step(0.79, r);
  vec3 discCol = mix(c1, c2, rim);
  vec3 col = mix(discCol, c0, lockMask);
  col = mix(col, c1, keyMask);
  return vec4(inked(col, dBadge), fill(dBadge));
}`,
});

/** A vertical scan bar with a hot core, a soft glow in soft themes, and stepping afterimage bars in flat ones. */
export const scanBeam = defineShape({
  name: 'scan-beam',
  about: 'A vertical scan bar with a bright core and a one-sided wake behind it.',
  params: { core: 0.07, trail: 0.6, halo: 0.32, halfW: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  float qx = uv.x * p_halfW;
  float ay = abs(uv.y);
  float coreD = abs(qx) - p_core;
  float coreCov = fillw(coreD, max(p_core / max(p_halfW, 1e-3), 0.05));

  if (EDGE > 0.2) {
    float vFade = 1.0 - smoothstep(0.72, 0.86, ay);
    float glow = halo(max(abs(qx) - p_core, 0.0), p_halo);
    float w = clamp(-qx / max(p_trail, 1e-3), 0.0, 1.0);
    float wake = qx < 0.0 ? (1.0 - w) * (1.0 - w) * (1.0 - w) * 0.7 : 0.0;
    float light = max(coreCov, max(glow * 0.85, wake));
    return vec4(mix(c1, c0, max(coreCov, wake * 0.92)), light * vFade);
  }

  float coreA = coreCov * fillw(ay - 0.84, 0.25);
  float tw = max(p_trail, 1e-3);
  float bw = max(0.025, 0.09 * tw);
  float bar1 = fillw(abs(qx + 0.18 * tw) - bw, 0.16) * fillw(ay - 0.66, 0.22);
  float bar2 = fillw(abs(qx + 0.52 * tw) - bw, 0.16) * fillw(ay - 0.45, 0.22);
  float bar3 = fillw(abs(qx + 0.86 * tw) - bw, 0.16) * fillw(ay - 0.25, 0.22);
  float tailA = max(bar1, max(bar2, bar3));
  return vec4(mix(c1, c0, coreA), max(coreA, tailA));
}`,
});
