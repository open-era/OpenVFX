import { defineShape } from '../core/index.ts';

// Shapes for light.candle-chorus: a row of wax candles that catch alight one after another, each lighting a
// warm pool and sending a musical note rising into the air with a spreading ripple on the floor.
// Colours are only ever the layer's roles (c0, c1, c2). The loops run a fixed six candles and mask the unused
// ones with a 0/1 factor, so derivatives stay well-defined on every GPU. All distances are in effect units.

/** The shared per-candle clock: rank in the lighting order and the seconds since that candle caught. */
const CLOCK = `float cRank(float fi, float n, float rev) { return mix(fi, n - 1.0 - fi, step(0.5, rev)); }
float cIgn(float fi, float n, float rev) { return p_start + cRank(fi, n, rev) * p_step; }
float cLive(float fi, float n) { return step(fi, n - 0.5); }`;

const POOL_PARAMS = {
  count: 5, spacing: 0.6, hw: 2.3, hh: 1.1, start: 0.3, step: 0.34, pool: 0.5,
  flicker: 0.35, phase: 0, dur: 4.4, reverse: 0,
};

/** Warm light pooled on the floor under each candle as it catches, with a soft music ripple spreading out. */
export const candlePools = defineShape({
  name: 'candle-pools',
  about: 'A row of warm pools of candlelight on the floor that bloom one after another, each ringing out a ripple.',
  params: POOL_PARAMS,
  glsl: `${CLOCK}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_hw, p_hh);
  float mid = (p_count - 1.0) * 0.5;
  float close = 1.0 - smoothstep(p_dur - 0.7, p_dur - 0.12, T);
  vec3 col = vec3(0.0);
  float cover = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float live = cLive(fi, p_count);
    float ti = T - cIgn(fi, p_count, p_reverse);
    float cx = (fi - mid) * p_spacing;
    float dist = length(w - vec2(cx, 0.0));
    float breathe = 1.0 + p_flicker * 0.5 * sin(T * 16.0 + p_phase + fi * 2.13)
      * sin(T * 7.3 + p_phase * 1.7 + fi * 1.21);
    float r = max(0.0, p_pool * smoothstep(0.0, 0.32, ti) * close * clamp(breathe, 0.3, 1.8));
    float d = dist - r;
    // An accent halo hugs the pool: in flat themes a crisp rim disc under the warm one, in soft themes a faint aura.
    float ra = r * 1.3;
    float aura = EDGE > 0.2
      ? 0.55 * pow(clamp(1.0 - dist / max(r * 1.6, 0.0005), 0.0, 1.0), 2.0)
      : fillw(dist - ra, max(0.5 * ra, 0.02));
    float liveC = live * step(0.002, r);
    col = mix(col, c2, aura * liveC);
    cover = max(cover, aura * liveC);
    float cov = EDGE > 0.2
      ? pow(clamp(1.0 - dist / max(r, 0.0005), 0.0, 1.0), 1.5)
      : fillw(d, max(0.6 * r, 0.02));
    cov *= liveC;
    float grad = clamp(dist / max(r, 0.0005), 0.0, 1.0);
    vec3 pc = mix(c1, c0, grad);
    col = mix(col, pc, cov);
    cover = max(cover, cov);
    // The music ripple: one soft ring racing out from the candle while its note is fresh.
    float age = max(ti, 0.0);
    float rr = p_pool * (0.4 + 1.5 * age);
    float rw = p_pool * 0.105 * (1.0 - smoothstep(0.22, 0.85, age));
    float ringMask = live * step(0.0, ti) * (1.0 - step(0.85, age)) * close * step(0.002, rw);
    float ad = abs(dist - rr);
    float rd = ad - rw;
    float ringCov = EDGE > 0.2
      ? pow(clamp(1.0 - ad / max(rw, 0.0005), 0.0, 1.0), 1.6)
      : fillw(rd, max(0.8 * rw, 0.02));
    ringCov *= ringMask;
    col = mix(col, c2, ringCov);
    cover = max(cover, ringCov);
  }
  return vec4(col, cover);
}`,
});

const NOTE_PARAMS = {
  count: 5, spacing: 0.6, hw: 1.95, hh: 1.2, cy: 2.09, base: 1.17, start: 0.3, step: 0.34, reverse: 0,
  rise: 1.45, size: 0.26, life: 1.55, drift: 0.14, phase: 0, dur: 4.4,
};

/** One flag-topped musical note rising above each candle as it catches, in the order they light. */
export const candleNotes = defineShape({
  name: 'candle-notes',
  about: 'Flag-topped musical notes rising one after another above the candles as each flame catches.',
  params: NOTE_PARAMS,
  glsl: `${CLOCK}
vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * p_hw, p_cy + uv.y * p_hh);
  float mid = (p_count - 1.0) * 0.5;
  float fade = 1.0 - smoothstep(p_dur - 0.6, p_dur - 0.1, T);
  vec3 col = vec3(0.0);
  float cover = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float live = cLive(fi, p_count);
    float ti = T - cIgn(fi, p_count, p_reverse);
    float a = ti / max(p_life, 0.05);
    float inr = live * step(0.0, ti) * (1.0 - step(1.0, a));
    float cx = (fi - mid) * p_spacing;
    float sway = p_drift * sin(a * 4.4 + p_phase + fi * 1.7);
    vec2 c = vec2(cx + sway, p_base + p_rise * (a * (1.08 - 0.18 * a)) + 0.045 * sin(a * 6.0 + fi * 1.3));
    float env = smoothstep(0.0, 0.16, a) * (1.0 - smoothstep(0.72, 1.0, a));
    float s = p_size * env * fade;
    vec2 q = (w - c) / max(s, 0.0005);
    float rot = 0.22 * sin(a * 5.0 + fi * 2.3);
    float cr = cos(rot), sr = sin(rot);
    q = vec2(q.x * cr + q.y * sr, q.y * cr - q.x * sr);
    vec2 hq = q - vec2(-0.12, -0.62);
    vec2 hr = vec2(hq.x * 0.87 + hq.y * 0.5, hq.y * 0.87 - hq.x * 0.5);
    float head = length(hr * vec2(0.78, 1.18)) - 0.30;
    float stem = max(abs(q.x - 0.12) - 0.085, max(-0.62 - q.y, q.y - 0.72));
    float fa = abs(length(q - vec2(-0.05, 0.30)) - 0.45) - 0.10;
    float flag = max(fa, max(0.14 - q.y, 0.10 - q.x));
    float d = min(min(head, stem), flag) * s;
    float body = fillw(d, max(0.8 * s, 0.004));
    float glowCov = EDGE * 0.35 * halo(max(d, 0.0), max(0.5 * s, 0.004));
    float cov = max(body, glowCov) * inr * step(0.0005, s);
    vec3 paint = mix(c0, c1, clamp(0.15 + 0.25 * q.y, 0.0, 1.0));
    paint = mix(paint, c2, fillw((head + 0.18) * s, max(0.4 * s, 0.004)));
    col = mix(col, paint, cov);
    cover = max(cover, cov);
  }
  return vec4(col, cover);
}`,
});
