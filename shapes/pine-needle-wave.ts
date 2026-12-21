import { defineShape } from '../core/define.ts';

// A matted carpet of fallen pine needles lying flat on the forest floor. As the gust front sweeps the quad from left
// to right the strands behind it peel away, and those right on the front lean up and brighten.
export const pineLitter = defineShape({
  name: 'pine-litter',
  about: 'A matted carpet of fallen pine needles on the forest floor that a travelling gust strips clean.',
  params: { progress: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pix = PIXEL;
  float pxD = max(fwidth(uv.x) * ASPECT, fwidth(uv.y));
  vec2 p = uv * vec2(ASPECT, 1.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  float frontX = mix(-ASPECT - 0.25, ASPECT + 0.25, prog);
  float ragged = frontX + 0.17 * (vnoise(vec2(p.y * 2.7, 4.7 + p_seed * 13.0)) - 0.5);
  float liftBand = exp(-(p.x - ragged) * (p.x - ragged) / 0.05);
  vec2 curl = vec2(vnoise(p * 1.05 + p_seed * 7.0), vnoise(p * 1.05 + 3.7 + p_seed * 5.0)) - 0.5;
  vec2 q = p - vec2(0.07 * liftBand, 0.06 * liftBand + 0.07 * liftBand * p_seed) + curl * 0.42;
  float pxMode = step(0.0001, pix);
  float best = 1e3;
  float tone = 0.5;
  float tone2 = 0.5;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float live = 1.0 - pxMode * step(1.5, fi);
    float ang = 0.42 + fi * 1.11 + p_seed * 0.73 + 0.18 * sin(fi * 2.3 + p_seed * 4.0);
    ang = mix(ang, 0.14 + 0.34 * p_seed + fi * 0.36, pxMode);
    float cs = cos(ang);
    float sn = sin(ang);
    vec2 r = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
    float spacing = (0.24 + 0.035 * fi) * (1.0 - 0.1 * pxMode);
    float warpA = 1.35 * (vnoise(vec2(r.x * 0.34, r.y * 0.95) + fi * 5.3 + p_seed * 7.0) - 0.5);
    float flow = r.y / spacing + warpA;
    float cell = floor(flow);
    float off = fract(flow) - 0.5;
    float jit = 0.42 * (hash21(vec2(cell, fi * 3.1 + p_seed * 17.0)) - 0.5);
    float thick = 0.72 + 0.55 * hash21(vec2(cell * 0.7 + 2.3, fi + 4.1));
    float hw = max(0.17 * spacing * thick, pix * 0.8);
    float dLine = abs(off + jit) * spacing - hw;
    float along = r.x * 0.62 + 4.2 * hash21(vec2(cell + 1.7, fi + p_seed * 5.0));
    float dash = vnoise(vec2(along, cell * 0.41 + fi * 9.1 + p_seed * 3.0));
    dLine = max(dLine, (mix(0.44, 0.30, pxMode) - dash) * 0.3);
    dLine = dLine + (1.0 - live) * 100.0;
    if (dLine < best) {
      best = dLine;
      tone = hash21(vec2(cell * 1.9 + 0.3, fi * 2.7 + p_seed * 11.0));
      tone2 = hash21(vec2(cell - 4.2, fi * 5.3 + 1.0));
    }
  }
  // Ragged oval bed of litter in quad units.
  vec2 el = p / vec2(ASPECT, 0.94);
  float rim = (length(el) - 0.9) * 0.9;
  rim += 0.14 * (vnoise(vec2(p.x * 1.25, p.y * 2.4) + p_seed * 9.0) - 0.5);
  // The gust front peels the mat clean behind it.
  float behind = (ragged - p.x) * 0.9 - 0.015 * liftBand;
  float d = max(best, max(rim, behind));
  vec3 col = mix(c1, c0, smoothstep(0.15, 0.9, tone) * 0.85);
  col = mix(col, c2, smoothstep(0.72, 0.97, tone2) * 0.85);
  col = mix(col, c2, liftBand * 0.45);
  float ew = max(pxD * 0.75 + 0.0005, EDGE * 0.12 * 0.08);
  float soft = 1.0 - smoothstep(-2.0 * ew, 0.0, d);
  return vec4(col, mix(soft, step(d, 0.0), pxMode));
}`,
});

// A whole wave of fallen pine-needle fascicles drawn in one quad, positioned in effect units (SIZE is the quad's
// half-width and half-height in units). Each fascicle has its own place on the forest floor, depth, delay on the
// passing gust front, lift arc, downwind carry, tumble and edge-on turn. Eight fascicles per layer.
export const windNeedleWave = defineShape({
  name: 'wind-needle-wave',
  about: 'A wave of fallen pine-needle fascicles peeling off the forest floor and tumbling downwind.',
  thin: 'size',
  params: {
    total: 12, slot: 0, seed: 0, cx: 0, cy: 0, duration: 2.4, start: 0.12, crossing: 0.62,
    flight: 1.52, span: 4.2, height: 1.9, size: 0.42, drift: 1.2, turn: 5.0, fan: 0.42, depth: 1.25,
  },
  glsl: `vec4 shape(vec2 uv) {
  float pix = PIXEL;
  float pxD = max(fwidth(uv.x), fwidth(uv.y));
  float pxMode = step(0.0001, pix);
  vec2 q = uv * SIZE + vec2(p_cx, p_cy);
  float t = U * p_duration;
  float best = 1e3;
  float wTip = 0.0;
  float wWhich = 0.0;
  float wRatio = 1.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float g = fi * 3.0 + p_slot;
    float live = step(g + 0.5, p_total);
    float h1 = hash21(vec2(fi * 1.7 + p_slot * 7.3, p_seed * 31.0));
    float h2 = hash21(vec2(fi * 2.9 + 4.1, p_slot * 3.7 + p_seed * 17.0));
    float h3 = hash21(vec2(fi * 0.9 + 9.2, p_slot * 5.1 + p_seed * 23.0));
    float h4 = hash21(vec2(fi * 3.3 + 1.3, p_slot * 9.7 + h1 * 11.0));
    float h5 = hash21(vec2(fi * 5.7 + 6.4, p_slot * 2.3 + h2 * 13.0));
    float f = clamp((g + 0.2 + 0.6 * h1) / max(p_total, 1.0), 0.0, 1.0);
    float z = (h2 * 2.0 - 1.0) * p_depth * 0.5;
    float near = 1.0 + (z / max(p_depth * 0.5, 0.001)) * 0.11;
    float x0 = p_span * (f - 0.5) + (h3 - 0.5) * 0.24;
    float delay = p_start + p_crossing * f + (h4 - 0.5) * 0.06;
    float air = p_flight * (0.84 + 0.16 * h5);
    float v = clamp((t - delay) / max(air, 0.001), 0.0, 1.0);
    float env = smoothstep(0.0, 0.045, v) * (1.0 - smoothstep(0.7, 1.0, v));
    float sz = p_size * near * (0.82 + 0.3 * h2) * env;
    live *= step(0.015, sz);
    float peak = p_height * (0.74 + 0.28 * h3) * (0.72 + 0.28 * sin(3.14159265 * f));
    float go = p_drift * (0.78 + 0.34 * h5);
    float rise = sin(3.14159265 * pow(v, 0.72));
    float ex = 1.0 - pow(1.0 - v, 3.0);
    vec2 pos = vec2(x0 + go * ex + 0.1 * sin(h1 * 6.2831853 + v * 6.5),
                    -z * 0.5 + peak * rise + 0.07 * sin(h2 * 6.2831853 + v * 8.1));
    float spin = p_turn * (0.68 + 0.44 * h4) * (h5 > 0.5 ? 1.0 : -1.0);
    float rot = (h1 - 0.5) * 0.84 + (h3 > 0.66 ? 3.14159265 : 0.0) + spin * ex
      + 0.18 * sin(h2 * 6.2831853 + v * 8.4);
    float face = 0.45 + 0.55 * abs(cos(h1 * 4.4 + v * (2.4 + abs(spin) * 0.55)));
    float fanA = p_fan * (0.7 + 0.45 * h4);
    float bend = 0.18 * (0.65 + 0.65 * h5);
    vec2 dv = q - pos;
    float cr = cos(rot);
    float sr = sin(rot);
    vec2 l = vec2(dv.x * cr + dv.y * sr, -dv.x * sr + dv.y * cr);
    float inv = 1.0 / max(sz, 1e-4);
    vec2 uvn = vec2(l.x * inv, l.y * inv / 0.55);
    float dbest = 1e3;
    float tipness = 0.0;
    float which = 0.0;
    for (int k = 0; k < 3; k++) {
      float fi2 = float(k) - 1.0;
      float x0n = uvn.x + 0.84;
      float tt = clamp(x0n / 1.76, 0.0, 1.0);
      float spr = abs(fi2) * 0.11 * (1.0 - 0.5 * tt);
      float yc = spr + fi2 * fanA * x0n
        + bend * (0.55 + 0.45 * abs(fi2)) * x0n * x0n * 0.62
        - fi2 * 0.06 * x0n * x0n * fanA;
      float w = 0.19 * face * (1.0 - 0.72 * tt) * smoothstep(0.0, 0.06, x0n);
      w = max(w, pix * SIZE.y * 0.85 / max(0.55 * sz, 1e-4));
      float dk = max(abs(uvn.y - yc) - w, max(-0.86 - uvn.x, uvn.x - 0.92));
      if (dk < dbest) {
        dbest = dk;
        tipness = tt;
        which = fi2;
      }
    }
    float dsh = length(vec2((uvn.x + 0.82) * 0.46, uvn.y)) - 0.086;
    if (dsh < dbest) {
      dbest = dsh;
      tipness = 0.02;
      which = 3.0;
    }
    float ratio = SIZE.y / max(0.55 * sz, 1e-4);
    float dcmp = dbest / max(ratio, 1e-4);
    dcmp = dcmp + (1.0 - live) * 4.0;
    if (dcmp < best) {
      best = dcmp;
      wTip = tipness;
      wWhich = which;
      wRatio = ratio;
    }
  }
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.35, wTip));
  col = mix(col, c2, 0.72 * smoothstep(0.55, 1.0, wTip));
  col = mix(col, c1, 0.2 * abs(wWhich));
  col = mix(col, mix(c0, c1, 0.5) * 0.48, step(2.5, wWhich));
  float ew = max(pxD * 0.75 + 0.0005, EDGE * 0.12 * (0.16 / max(wRatio, 1.0)));
  float soft = 1.0 - smoothstep(-2.0 * ew, 0.0, best);
  return vec4(col, mix(soft, step(best, 0.0), pxMode));
}`,
});
