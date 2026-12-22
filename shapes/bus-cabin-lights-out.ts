import { defineShape } from '../core/index.ts';

// Shared lamp maths for every layer that has to agree on when each ceiling light cuts out and how it stutters.
const LAMP = `
float busSdBox(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float busSdRoundBox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float busLampX(float i, float count, float span, float seedX) {
  return -span * 0.5 + span * i / max(1.0, count - 1.0) + seedX;
}
float busLampPw(float t, float i, float count, float start, float stepT, float rev, float flick, float play) {
  float rank = mix(i, count - 1.0 - i, step(0.5, rev));
  float cut = start + rank * stepT;
  if (t >= cut) return 0.0;
  float shimmer = 1.0 - 0.10 * flick * (0.5 + 0.5 * sin(t * 9.0 + rank * 2.1 + play * 6.2831853));
  float w = 0.16 * (0.35 + 0.65 * flick);
  if (flick > 0.0 && t > cut - w) {
    float k = clamp((t - (cut - w)) / w, 0.0, 1.0);
    float osc = 0.5 + 0.3 * sin(t * 43.0 + rank * 2.3 + play * 6.2831853) + 0.2 * sin(t * 67.0 - rank * 1.9 + play * 3.1);
    float amp = flick * (0.35 + 0.65 * k);
    return max(0.0, shimmer * (1.0 - amp * (0.55 + 0.45 * osc)));
  }
  return shimmer;
}
float busLampLit(float x, float t, float count, float span, float start, float stepT, float rev, float flick, float play, float seedX, float reach) {
  float lit = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) < count) {
      float pw = busLampPw(t, float(i), count, start, stepT, rev, flick, play);
      float d = abs(x - busLampX(float(i), count, span, seedX)) / reach;
      lit = max(lit, pw * (1.0 - smoothstep(0.15, 1.15, d)));
    }
  }
  return lit;
}
`;

/** One glowing ceiling light panel with its halo: it dims, stutters and cuts out as its turn comes. */
export const busLamp = defineShape({
  name: 'bus-lamp',
  about: 'A glowing ceiling strip light with a soft halo that stutters and cuts out.',
  params: { qw: 0.5, qh: 0.5, pw: 0.32, ph: 0.085, gr: 0.5, power: 1 },
  glsl: `${LAMP}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_qw, p_qh);
  float soft = step(0.2, EDGE);
  float flatM = 1.0 - soft;
  float lit = mix(smoothstep(0.03, 0.22, p_power), step(0.08, p_power), flatM);
  if (lit <= 0.0) return vec4(c0, 0.0);
  float d = busSdRoundBox(p, vec2(0.0), vec2(p_pw, p_ph), p_ph * 0.85);
  float body = fillw(d, 0.09) * lit;
  float core = clamp(1.0 - length(p / vec2(p_pw, p_ph * 1.12)), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, 0.35 + 0.65 * core);
  rgb *= 0.5 + 0.5 * p_power;
  float hr = clamp(1.0 - length(vec2(p.x / (p_qw * 0.97), p.y / (p_qh * 0.97))), 0.0, 1.0);
  float hA = soft * EDGE * 0.62 * hr * hr * hr * p_power;
  float a = max(body, hA);
  return vec4(mix(c0, inked(rgb, d), clamp(body, 0.0, 1.0)), a);
}`,
});

/** Pools of ceiling light lying on the cabin floor under each lamp, shrinking and vanishing in sequence. */
export const busPools = defineShape({
  name: 'bus-pools',
  about: 'Elliptical pools of light on the floor beneath each ceiling lamp.',
  params: { qw: 2.2, qh: 0.4, count: 5, span: 3.2, start: 0.45, stepT: 0.3, rev: 0, flick: 0.7, play: 0, seedX: 0, sx: 0.5, sy: 0.28 },
  glsl: `${LAMP}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_qw, p_qh);
  float soft = step(0.2, EDGE);
  float flatM = 1.0 - soft;
  float cover = 0.0;
  float heat = 0.0;
  float hA = 0.0;
  float bestD = 0.0;
  float bestPw = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) < p_count) {
      float pw = busLampPw(T, float(i), p_count, p_start, p_stepT, p_rev, p_flick, p_play);
      if (pw > 0.02) {
        vec2 c = vec2(busLampX(float(i), p_count, p_span, p_seedX), 0.0);
        float sc = mix(1.0, 0.55 + 0.45 * pw, flatM);
        vec2 rad = vec2(p_sx, p_sy) * sc;
        vec2 q = (p - c) / rad;
        float r = length(q);
        float d = (r - 1.0) * min(rad.x, rad.y);
        float fill = fillw(d, 0.3);
        float a = mix(fill * pw, fill * step(0.08, pw), flatM);
        if (a > cover) { cover = a; heat = clamp(1.0 - r, 0.0, 1.0); bestD = d; bestPw = pw; }
        hA = max(hA, soft * EDGE * 0.55 * halo(max(d, 0.0), min(rad.x, rad.y) * 0.2) * pw);
      }
    }
  }
  if (cover <= 0.002 && hA <= 0.002) return vec4(c0, 0.0);
  vec3 rgb = mix(c0, c1, heat * (0.55 + 0.45 * bestPw));
  rgb = inked(rgb, bestD);
  return vec4(mix(c0, rgb, clamp(cover, 0.0, 1.0)), max(cover, hA));
}`,
});

/** The cabin side windows: glass panes that pick up the ceiling light and darken as the lamps go out. */
export const busWindows = defineShape({
  name: 'bus-windows',
  about: 'Side windows of the bus cabin glowing with interior light that dims lamp by lamp.',
  params: { qw: 2.26, qh: 1.1, cy: 1.08, halfL: 2.2, count: 5, span: 3.2, start: 0.45, stepT: 0.3, rev: 0, flick: 0.7, play: 0, seedX: 0 },
  glsl: `${LAMP}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_qw, p_cy + uv.y * p_qh);
  float wx0 = -p_halfL + 0.10;
  float wx1 = p_halfL - 0.10;
  float wy0 = 0.90;
  float wy1 = 1.64;
  float paneW = (wx1 - wx0) * 0.25;
  float cell = clamp(floor((p.x - wx0) / paneW), 0.0, 3.0);
  vec2 paneC = vec2(wx0 + (cell + 0.5) * paneW, (wy0 + wy1) * 0.5);
  vec2 paneB = vec2(paneW * 0.5 - 0.036, (wy1 - wy0) * 0.5);
  float dPane = busSdBox(p, paneC, paneB);
  float interior = p_halfL - 0.10;
  float sstep = 2.0 * interior * 0.25;
  float bh = min(0.34, sstep * 0.44);
  float dSeat = 1e6;
  for (int j = 0; j < 4; j++) {
    float cx = -interior + (float(j) + 0.5) * sstep;
    dSeat = min(dSeat, busSdRoundBox(p, vec2(cx - bh + 0.05, 0.97), vec2(0.05, 0.33), 0.045));
  }
  float d = max(dPane, -dSeat);
  float reach = max(p_span / max(1.0, p_count - 1.0) * 1.05, 0.95);
  float lit = clamp(busLampLit(p.x, T, p_count, p_span, p_start, p_stepT, p_rev, p_flick, p_play, p_seedX, reach), 0.0, 1.0);
  float vt = clamp((p.y - wy0) / (wy1 - wy0), 0.0, 1.0);
  float pw = lit * (0.55 + 0.45 * vt);
  vec3 dark = mix(c2 * 0.17, c0 * 0.10, 0.5);
  vec3 glass = mix(dark, mix(c0, c1, 0.48), smoothstep(0.06, 0.92, pw));
  float sheen = smoothstep(0.70, 0.98, sin((p.x - wx0) * 2.6 + (p.y - wy0) * 1.9 + 0.4) * 0.5 + 0.5);
  glass = mix(glass, c1, sheen * 0.28 * smoothstep(0.1, 0.9, pw));
  float body = fillw(d, 0.12);
  float soft = step(0.2, EDGE);
  float g = soft * EDGE * 0.45 * halo(max(dPane, 0.0), 0.26) * (0.2 + 0.8 * pw);
  return vec4(mix(c0, inked(glass, d), clamp(body, 0.0, 1.0)), max(body, g));
}`,
});

/** Flat-view cutaway of the bus body: floor, window wall, roof beam, seats and lamp housings, dimming with the lights. */
export const busCabin = defineShape({
  name: 'bus-cabin',
  about: 'A side cutaway of bus cabin shell, seats and lamp housings that dims as the ceiling lights go out.',
  params: {
    qw: 2.26, qh: 1.1, cy: 1.08, halfL: 2.2, count: 5, span: 3.2, start: 0.45, stepT: 0.3,
    rev: 0, flick: 0.7, play: 0, seedX: 0, lampSize: 0.34, lampHX: 0.42,
  },
  glsl: `${LAMP}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_qw, p_cy + uv.y * p_qh);
  float x = p.x, y = p.y;
  float halfL = p_halfL;
  float reach = max(p_span / max(1.0, p_count - 1.0) * 1.05, 0.95);
  float lit = clamp(busLampLit(x, T, p_count, p_span, p_start, p_stepT, p_rev, p_flick, p_play, p_seedX, reach), 0.0, 1.0);
  vec3 rgb = c0;
  float a = 0.0;

  float wx0 = -halfL + 0.10;
  float wx1 = halfL - 0.10;
  float wy0 = 0.90;
  float wy1 = 1.64;

  // interior wall with the window opening cut out
  float vgrad = clamp((y - 0.06) / 1.98, 0.0, 1.0);
  vec3 mixed = mix(c0, c1, 0.56);
  vec3 wallCol = mix(mixed * 0.30, mixed, lit * (0.72 + 0.28 * vgrad));
  float dWall = busSdRoundBox(p, vec2(0.0, 1.05), vec2(halfL - 0.10, 0.99), 0.03);
  float dWin = busSdBox(p, vec2(0.0, (wy0 + wy1) * 0.5), vec2((wx1 - wx0) * 0.5, (wy1 - wy0) * 0.5));
  float dPanel = max(dWall, -dWin);
  float cw = fillw(dPanel, 0.16);
  rgb = mix(rgb, inked(wallCol, dPanel), cw); a = max(a, cw);

  // dark glass in the opening (the windows layer paints the lit glass on top when it is on)
  float cg = fillw(dWin, 0.16);
  rgb = mix(rgb, inked(mix(c2 * 0.16, c0 * 0.10, 0.5), dWin), cg); a = max(a, cg);

  // livery stripe along the wall under the windows
  float dStripe = busSdBox(p, vec2(0.0, 0.785), vec2(halfL - 0.10, 0.072));
  float cstripe = fillw(dStripe, 0.12);
  rgb = mix(rgb, inked(mix(c2 * 0.34, mix(c2, c0, 0.26), lit * 0.9), dStripe), cstripe); a = max(a, cstripe);

  // window mullions
  float paneW = (wx1 - wx0) * 0.25;
  float mx = (x - wx0) / paneW;
  float medge = min(fract(mx), 1.0 - fract(mx)) * paneW;
  float dMul = max(max(medge - 0.04, max(wy0 - y, y - wy1)), max(wx0 - x, x - wx1));
  float cm = fillw(dMul, 0.08);
  rgb = mix(rgb, inked(mix(mixed * 0.24, mixed, lit * 0.9), dMul), cm); a = max(a, cm);

  // end walls
  float dEndL = busSdRoundBox(p, vec2(-halfL + 0.05, 1.05), vec2(0.05, 0.99), 0.025);
  float dEndR = busSdRoundBox(p, vec2(halfL - 0.05, 1.05), vec2(0.05, 0.99), 0.025);
  float dEnd = min(dEndL, dEndR);
  float ce = fillw(dEnd, 0.1);
  rgb = mix(rgb, inked(mix(c2 * 0.28, mix(c2, c0, 0.36), lit * 0.9), dEnd), ce); a = max(a, ce);

  // roof beam and floor slab
  float dRoof = busSdRoundBox(p, vec2(0.0, 2.10), vec2(halfL - 0.02, 0.06), 0.02);
  float cr = fillw(dRoof, 0.1);
  rgb = mix(rgb, inked(mix(mixed * 0.26, mixed, lit), dRoof), cr); a = max(a, cr);
  float dFloor = busSdRoundBox(p, vec2(0.0, 0.03), vec2(halfL - 0.02, 0.03), 0.015);
  float cf = fillw(dFloor, 0.1);
  rgb = mix(rgb, inked(mix(mixed * 0.26, mix(mixed, c2, 0.26), lit * 0.9), dFloor), cf); a = max(a, cf);

  // ceiling grab rail
  float dRail = busSdRoundBox(p, vec2(0.0, 1.81), vec2(halfL - 0.22, 0.03), 0.015);
  float crail = fillw(dRail, 0.06);
  rgb = mix(rgb, inked(mix(c2 * 0.28, mix(c2, c1, 0.45), lit * 0.8 + 0.15), dRail), crail); a = max(a, crail);

  // ceiling lamp housings and their unlit lenses
  vec3 houseCol = mix(c2 * 0.26, mix(c2, c0, 0.42), lit * 0.85);
  vec3 lensCol = mix(c2 * 0.18, c0 * 0.22, 0.45);
  for (int i = 0; i < 8; i++) {
    if (float(i) < p_count) {
      float lx = busLampX(float(i), p_count, p_span, p_seedX);
      float dHouse = busSdRoundBox(p, vec2(lx, 1.95), vec2(p_lampHX, 0.09), 0.03);
      float ch = fillw(dHouse, 0.1);
      rgb = mix(rgb, inked(houseCol, dHouse), ch); a = max(a, ch);
      float dLens = busSdRoundBox(p, vec2(lx, 1.95), vec2(p_lampSize, 0.035), 0.02);
      float cl = fillw(dLens, 0.08);
      rgb = mix(rgb, inked(lensCol, dLens), cl); a = max(a, cl);
    }
  }
  return vec4(rgb, a);
}`,
});

/** Benches along the window wall: the cabin's seats, lit by the nearest ceiling light and dimming with it. */
export const busSeats = defineShape({
  name: 'bus-seats',
  about: 'A row of bus benches in side view, lit by the ceiling lights and dimming in sequence.',
  params: {
    qw: 2.26, qh: 1.1, cy: 1.08, halfL: 2.2, count: 5, span: 3.2, start: 0.45, stepT: 0.3,
    rev: 0, flick: 0.7, play: 0, seedX: 0,
  },
  glsl: `${LAMP}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_qw, p_cy + uv.y * p_qh);
  float halfL = p_halfL;
  float reach = max(p_span / max(1.0, p_count - 1.0) * 1.05, 0.95);
  float lit = clamp(busLampLit(p.x, T, p_count, p_span, p_start, p_stepT, p_rev, p_flick, p_play, p_seedX, reach), 0.0, 1.0);
  vec3 rgb = c0;
  float a = 0.0;
  float interior = halfL - 0.10;
  float sstep = 2.0 * interior * 0.25;
  float bh = min(0.34, sstep * 0.44);
  vec3 seatCol = mix(c0 * 0.20, mix(c0, c1, 0.34), lit * 0.85 + 0.12);
  for (int j = 0; j < 4; j++) {
    float cx = -interior + (float(j) + 0.5) * sstep;
    float dBack = busSdRoundBox(p, vec2(cx - bh + 0.05, 0.97), vec2(0.05, 0.33), 0.045);
    float cb = fillw(dBack, 0.1);
    rgb = mix(rgb, inked(seatCol, dBack), cb); a = max(a, cb);
    float dCush = busSdRoundBox(p, vec2(cx, 0.54), vec2(bh, 0.10), 0.05);
    float cc = fillw(dCush, 0.1);
    vec3 cushCol = mix(seatCol, c2, 0.30 * lit);
    rgb = mix(rgb, inked(cushCol, dCush), cc); a = max(a, cc);
  }
  return vec4(rgb, a);
}`,
});
