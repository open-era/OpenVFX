import { defineShape } from '../core/define.ts';

// Shared by the pebble bed and the flash layers so both scatter the same stones from the same seeds.
// Sixteen stones sit on a jittered golden-angle spray inside the uv square -1..1; each layer draws one parity
// (even or odd indices) in a loop of eight, so the whole play costs two shape layers per part and no grid.
const bedCommon = `
float stoneHash(float idx, float salt, float seed) {
  return hash21(vec2(idx * 1.13 + salt * 4.7 + seed * 11.3, idx * 2.71 - salt * 1.9 + seed * 5.1));
}
vec2 stoneAt(float idx, float seed) {
  float h1 = stoneHash(idx, 1.0, seed);
  float h2 = stoneHash(idx, 2.0, seed);
  float ang = idx * 2.39996 + seed * 6.2831 + (h1 - 0.5) * 1.15;
  float rad = 0.79 * sqrt((idx + 0.55 + 0.4 * h2) / 16.0);
  return vec2(cos(ang), sin(ang)) * rad;
}
float stoneRadius(float idx, float pebble, float seed) {
  return (0.065 + 0.075 * stoneHash(idx, 4.0, seed)) * pebble;
}
// x: how strongly the flash from the passing fish reaches this point, y: its envelope 0..1, z: U since it began.
vec3 reflectedFlash(vec2 p, float ang, float bow, float sweep, float reach, float decay, float u) {
  vec2 axis = vec2(cos(ang), sin(ang));
  vec2 side = vec2(-axis.y, axis.x);
  float along = dot(p, axis);
  float across = dot(p, side);
  float t = clamp(along / 1.72 + 0.5, 0.0, 1.0);
  float pathAcross = bow * sin(3.14159265 * t);
  float over = max(abs(along) - 0.86, 0.0);
  float dist = length(vec2(across - pathAcross, over));
  float reachOut = max(reach, 0.05);
  float w = 0.24 + 0.76 / (1.0 + pow(dist / (0.62 * reachOut), 2.0));
  float startAt = 0.035 + t * (sweep * 0.62) + 0.018 + 0.05 * min(dist / reachOut, 1.0);
  float du = u - startAt;
  float env = smoothstep(0.0, 0.018, du) * exp(-max(du, 0.0) / max(decay, 0.02));
  env *= 1.0 - smoothstep(0.82, 0.96, u);
  return vec3(w, env, du);
}
`;

/** The riverbed: water-worn submerged cobbles whose crowns catch a travelling flash. */
export const pebbleBed = defineShape({
  name: 'pebble-bed',
  about: 'A scatter of submerged river pebbles whose crowns catch a travelling flash.',
  thin: 'scale',
  params: { seed: 0, count: 11, pebble: 1, scale: 1, parity: 0, ang: 0, bow: 0.38, sweep: 0.74, reach: 1, decay: 0.24 },
  glsl: `${bedCommon}
vec4 shape(vec2 uv) {
  float best = 1e3;
  vec2 be = vec2(0.0);
  float bd = 1.0, bfoot = 1.0, br = 0.01, bshade = 0.5, bturn = 0.0, bhash = 0.0, blit = 0.0;
  for (int i = 0; i < 8; i++) {
    float idx = float(i) * 2.0 + p_parity;
    float on = step(idx + 0.5, p_count) * step(0.02, p_scale);
    float r = max(stoneRadius(idx, p_pebble, p_seed) * max(p_scale, 0.0), 0.002);
    vec2 c = stoneAt(idx, p_seed);
    float turn = stoneHash(idx, 5.0, p_seed) * 6.2831853;
    float slim = 0.62 + 0.34 * stoneHash(idx, 6.0, p_seed);
    vec2 q = rot2(turn) * (uv - c);
    vec2 e = vec2(q.x, q.y / slim);
    float wob = 0.016 * sin(q.x / r * 2.3 + turn) * sin(q.y / r * 1.9 - turn * 1.7);
    float d = length(e) - r - wob * r;
    float footD = length(vec2(e.x + 0.09 * r, e.y - 0.11 * r)) - r * 1.16;
    float m = min(d, footD) + (1.0 - on) * 20.0;
    if (m < best) {
      best = m;
      be = e;
      bd = d;
      bfoot = footD;
      br = r;
      bturn = turn;
      bhash = stoneHash(idx, 4.0, p_seed);
      bshade = clamp(0.42 + 0.20 * (e.x * 0.55 + e.y * 0.83) / r + 0.45 * wob, 0.0, 1.0);
      vec3 fl = reflectedFlash(c, p_ang, p_bow, p_sweep, p_reach, p_decay, U);
      blit = clamp(fl.x * fl.y * 1.25, 0.0, 1.0) * on;
    }
  }
  if (best > 0.5) return vec4(0.0);
  float pick = step(0.56, bhash);
  vec3 mainCol = mix(c0, c1, pick);
  vec3 body = mix(mainCol * 0.36, mainCol, bshade);
  float crown = fillw(length((be - vec2(-0.3 * br, -0.36 * br)) * vec2(0.82, 1.14)) - (0.46 + 0.26 * blit) * br, 0.08);
  body = mix(body, mix(mainCol, c2, 0.5), 0.24 * crown);
  body = mix(body, c2, clamp(0.18 + 0.65 * blit, 0.0, 0.94) * crown);
  float seam = fillw(abs(be.y - 0.17 * be.x + 0.1 * br * sin(be.x / br * 1.7 + bturn)) - 0.055 * br, 0.05);
  body = mix(body, c2, seam * (0.3 + 0.5 * blit));
  body = mix(body, c2, 0.24 * blit);
  float ink = bd * (0.5 / br);
  vec3 col = mix(mainCol * 0.22, inked(body, ink), fillw(bd, 0.085));
  return vec4(col, fillw(min(bd, bfoot), 0.09));
}`,
});

/** Star glints and expanding ripple rings that spring from the pebbles as the fish's light reaches them. */
export const flashField = defineShape({
  name: 'flash-field',
  about: 'Four-point glints with a short halo and an expanding ring on stones struck by a travelling flash.',
  thin: 'flare',
  params: { seed: 0, count: 11, pebble: 1, parity: 0, ang: 0, bow: 0.38, sweep: 0.74, reach: 1, decay: 0.24, flare: 0.85 },
  glsl: `${bedCommon}
vec4 shape(vec2 uv) {
  float cover = 0.0;
  vec3 col = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float idx = float(i) * 2.0 + p_parity;
    float on = step(idx + 0.5, p_count);
    vec2 c = stoneAt(idx, p_seed);
    vec3 fl = reflectedFlash(c, p_ang, p_bow, p_sweep, p_reach, p_decay, U);
    float wgt = fl.x * (0.78 + 0.22 * stoneHash(idx, 7.0, p_seed));
    float e = wgt * fl.y * on;
    float pr = stoneRadius(idx, p_pebble, p_seed) * on + 0.002;
    float turn = stoneHash(idx, 5.0, p_seed) * 6.2831853;
    vec2 s = rot2(turn * 1.7) * (uv - c);
    float rr = length(s);
    float a = atan(s.y, s.x);
    float env = clamp(e * 1.35, 0.0, 1.0);
    float room = max(0.965 - max(abs(c.x), abs(c.y)), pr * 0.85);
    float fr = min(pr * 2.1 * p_flare * (0.6 + 0.4 * wgt) * (0.42 + 0.58 * sqrt(env)), room);
    float pix = PIXEL;
    float edge = 0.0;
    float coreR = 0.24;
    if (pix > 0.001) {
      edge = fr * (0.26 + 0.74 * pow(abs(cos(2.0 * a)), 4.0) + 0.22 * pow(abs(sin(2.0 * a)), 8.0));
      coreR = 0.32;
    } else {
      edge = fr * (0.12 + 0.88 * pow(abs(cos(2.0 * a)), 6.0) + 0.4 * pow(abs(sin(2.0 * a)), 14.0));
    }
    float star = min(rr - edge, rr - fr * coreR);
    float starA = fillw(star, 0.3);
    float spanU = clamp(fl.z / max(p_decay, 0.02), 0.0, 1.0);
    float rRing = min(pr * (1.05 + 1.75 * spanU), room);
    float rw = 0.015 * (1.0 - 0.5 * spanU) + pix * 0.32;
    float ringD = abs(rr - rRing) - rw;
    float ringMask = fillw(ringD, 0.07) * step(0.0, fl.z);
    float ringStrength = smoothstep(0.0, 0.18, spanU) * (1.0 - smoothstep(0.5, 1.0, spanU));
    float cv = 0.0;
    if (EDGE < 0.2) {
      float live = step(0.04, e);
      cv = max(step(0.5, starA), ringMask * step(0.25, ringStrength)) * live;
    } else {
      cv = max(starA, ringMask * 0.88 * ringStrength) * smoothstep(0.0, 0.3, env);
      float glowA = halo(max(rr - pr * 0.9, 0.0), pr * 2.3) * env * 0.42;
      cv = max(cv, glowA);
    }
    cv *= step(0.004, e);
    float tone = clamp(1.0 - rr / max(fr, 0.001), 0.0, 1.0);
    vec3 starCol = vec3(0.0);
    if (EDGE < 0.2) {
      if (tone > 0.62) starCol = c0;
      else if (tone > 0.34) starCol = c1;
      else starCol = c2;
    } else {
      starCol = mix(c2, c1, smoothstep(0.0, 0.38, tone));
      starCol = mix(starCol, c0, smoothstep(0.33, 0.85, tone));
    }
    starCol = inked(starCol, star * (0.28 / max(fr, 0.001)));
    vec3 newCol = mix(c2, starCol, clamp(starA, 0.0, 1.0));
    float win = step(cover, cv) * step(0.002, cv);
    col = mix(col, newCol, win);
    cover = max(cover, cv);
  }
  if (cover < 0.002) return vec4(0.0);
  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/** A darting fish seen from above, with a bright flank sheen that sweeps past as it swims. */
export const dartFish = defineShape({
  name: 'dart-fish',
  about: 'A slender fish seen from above with paired fins, a forked tail and a travelling flank sheen.',
  params: { bend: 0, beat: 0, fin: 0.35, sheen: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float tailT = clamp((0.12 - x) / 0.9, 0.0, 1.0);
  float spine = p_bend * x * x - p_beat * tailT * tailT * 0.62;
  float v = y - spine;
  float h = abs(v);
  vec2 bq = vec2((x - 0.1) / 0.72, v / 0.25);
  float body = (length(bq) - 1.0) * 0.24;
  float u = -x - 0.44;
  float tail = max(max(-u, u - 0.53), max(h - (0.055 + 0.52 * u), (0.03 + 0.36 * u) - h)) * 0.5;
  vec2 fp = vec2(x - 0.06, h - (0.2 + 0.07 * p_fin));
  vec2 fr = rot2(-0.8 - 0.25 * p_fin) * fp;
  float fin = (length(vec2(fr.x / 0.21, fr.y / 0.08)) - 1.0) * 0.08;
  float d = min(body, min(tail, fin));
  vec3 scales = mix(c0 * 0.52, c0, smoothstep(0.02, 0.18, h));
  float lat = abs(v - 0.065 * sin(5.0 * x + 0.7)) - 0.022;
  scales = mix(scales, c2, 0.68 * fillw(lat, 0.06) * smoothstep(-0.48, -0.1, x));
  float band = fillw(abs(x - p_sheen) - 0.075, 0.12);
  scales = mix(scales, c2, 0.72 * band * (1.0 - smoothstep(0.03, 0.24, h)));
  float eye = length(vec2(x - 0.57, h - 0.11)) - 0.048;
  scales = mix(scales, c2, fillw(eye, 0.05));
  scales = mix(scales, c0 * 0.2, fillw(eye - 0.025, 0.03));
  vec3 fins = mix(c1, c2, 0.42 * smoothstep(0.08, 0.3, h));
  vec3 paint = mix(fins, scales, fillw(body, 0.14));
  return vec4(inked(paint, d * 0.65), fillw(d, 0.34));
}`,
});
