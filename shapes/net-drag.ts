import { defineShape } from '../core/define.ts';

/**
 * Ripples shed along a dragged mesh edge: rings fanning from points along the edge's earlier positions,
 * a V wake from its two ends, churned froth and a bright bow crest along the edge itself.
 * Drawn on the receiving floor in ground coordinates (uv * SIZE), seconds since the layer began in T.
 */
export const netRipples = defineShape({
  name: 'net-ripples',
  about: 'Spreading ripple rings along a dragged mesh edge, with edge froth and a trailing V wake.',
  params: {
    sweep: 1.3, span: 0.88, reach: 0.95, thick: 0.06, fronts: 5,
    dur: 2.8, t0: 0.043, t1: 0.679, life: 0.66, foam: 0.95, wake: 0.42,
  },
  glsl: `float edgeAt(float t) {
  float ta = p_t0 * p_dur;
  float tb = p_t1 * p_dur;
  float a = clamp((t - ta) / max(tb - ta, 1e-4), 0.0, 1.0);
  float e = 0.72 * a + 0.28 * a * a * (3.0 - 2.0 * a);
  return -p_sweep + 2.0 * p_sweep * e;
}
float segDist(float px, float py, float ex) {
  float dx = px - ex;
  float dy = max(abs(py) - p_span, 0.0);
  return sqrt(dx * dx + dy * dy);
}
// Leading (x) and trailing (y) crest coverage of a ring train centred on (ex, sy).
vec2 ringCrest(float px, float py, float ex, float sy, float r, float w0, float lam, float S, float ph0, float te) {
  float dx = px - ex;
  float dy = py - sy;
  float d = sqrt(dx * dx + dy * dy);
  float ph = r - d + 0.032 * sin(py * 6.0 + te * 3.0 + ph0 * 6.2832);
  float a0 = stroke(ph / S, w0 / S);
  float a1 = stroke((ph - lam) / S, w0 * 0.80 / S);
  float a2 = stroke((ph - lam * 2.0) / S, w0 * 0.62 / S);
  return vec2(a0, max(a1 * 0.92, a2 * 0.8));
}
vec4 shape(vec2 uv) {
  float S = max(SIZE.x, 1e-4);
  float px = uv.x * SIZE.x;
  float py = uv.y * SIZE.y;
  float ta = p_t0 * p_dur;
  float tb = p_t1 * p_dur;
  float flatM = step(EDGE, 0.2);
  float actv = smoothstep(ta - 0.02, ta + 0.10, T) * (1.0 - smoothstep(tb - 0.04, tb + 0.07, T));
  float act = mix(actv, step(0.03, actv), flatM);
  float cov = 0.0;
  vec3 col = c0;
  float ex = edgeAt(T);

  // V wake trailing from the two ends of the dragged edge.
  float db = ex - px;
  float wakeLen = p_reach * 1.05;
  float tw = clamp(db / max(wakeLen, 1e-3), 0.0, 1.0);
  float yLine = p_span + p_wake * max(db, 0.0);
  float dv = abs(abs(py) - yLine) / sqrt(1.0 + p_wake * p_wake);
  float wob = 0.028 * sin(db * 10.0 - T * 4.0 + PLAY * 6.2832);
  float ww = (p_thick * 1.05) * (0.5 + 0.95 * tw);
  float wa = stroke((dv + wob) / S, ww / S) * step(0.0, db) * act * (1.0 - smoothstep(0.66, 1.0, tw)) * mix(0.92, 1.0, flatM);
  if (wa >= cov && wa > 0.0) { cov = wa; col = c2; }

  // Ripple rings fanning from three points along the edge (both corners and the middle) at earlier moments.
  float v = p_reach / max(p_life, 1e-3);
  float lam = p_thick * 5.4;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float sel = step(fi + 0.5, p_fronts);
    float age = ((fi + 0.35) / p_fronts) * p_life;
    float te = T - age;
    float on = smoothstep(ta, ta + 0.08, te) * (1.0 - smoothstep(tb - 0.03, tb + 0.06, te));
    float fade = on * pow(max(0.0, 1.0 - age / p_life), 0.85) * sel;
    float vis = step(0.02, fade);
    float r = v * age;
    float w0 = p_thick * (0.95 + 0.7 * age / p_life) * (0.45 + 0.55 * fade);
    float soft = mix(fade, 1.0, flatM) * vis;
    float exi = edgeAt(te);
    vec2 ca = ringCrest(px, py, exi, -p_span, r, w0, lam, S, PLAY, te);
    vec2 cb = ringCrest(px, py, exi, 0.0, r, w0, lam, S, PLAY + 0.37, te);
    vec2 cc = ringCrest(px, py, exi, p_span, r, w0, lam, S, PLAY + 0.71, te);
    float raw = 0.78 + 0.22 * sin(py * 5.3 + te * 2.6 + PLAY * 6.2832) * sin(py * 2.1 - te * 1.7 + 1.3);
    float brk = mix(raw, step(0.5, raw), flatM);
    float lead = max(ca.x, max(cb.x, cc.x)) * brk * soft;
    float trail = max(ca.y, max(cb.y, cc.y)) * brk * soft;
    if (trail >= cov && trail > 0.0) { cov = trail; col = mix(c0, c2, clamp(age / p_life, 0.0, 1.0)); }
    if (lead >= cov && lead > 0.0) { cov = lead; col = mix(c1, c0, clamp(age / p_life * 0.9, 0.0, 1.0)); }
  }

  // Churned froth and a bright bow crest hugging the current edge.
  float d0 = segDist(px, py, ex);
  float n = vnoise(vec2(px * 10.5 + T * 2.6 + PLAY * 11.0, py * 10.5 - T * 1.9));
  float nv = n * (0.62 + 0.38 * p_foam);
  float speck = mix(smoothstep(0.34, 0.64, nv), step(0.46, nv), flatM);
  float fw = 0.095 * p_foam;
  float froth = fill((d0 - fw) / S) * speck * act;
  float rim = stroke((d0 - p_thick * 0.9) / S, p_thick * 0.95 * p_foam / S) * act;
  if (froth >= cov && froth > 0.0) { cov = froth; col = mix(c0, c1, 0.55); }
  if (rim >= cov && rim > 0.0) { cov = rim; col = c1; }

  if (cov <= 0.003) return vec4(col, 0.0);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * The shallow netting dragged behind its leading edge: a diamond lattice trailing from the bowed corkline
 * out to a weighted hem, with a row of cork floats riding the leading edge. Lies on the water floor.
 * Local quad coordinates: lx = uv.x * SIZE.x, ly = uv.y * SIZE.y; ax is distance behind the leading edge.
 */
export const netMesh = defineShape({
  name: 'net-mesh',
  about: 'Shallow diamond netting trailing behind a corkline, with a weighted hem and cork floats.',
  params: { span: 0.88, trail: 0.82, bow: 0.26, mesh: 0.15, twine: 0.03, floats: 7, win: 1, lead: 0.085, coarse: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float S = max(SIZE.x, 1e-4);
  float span = max(p_span, 1e-4);
  float halfW = SIZE.x;
  float lx = uv.x * SIZE.x;
  float ly = uv.y * SIZE.y;
  float q = clamp(ly / span, -1.0, 1.0);
  float ax = halfW - p_lead - lx - p_bow * (1.0 - q * q);
  float trailNow = max(p_trail * p_win, 1e-3);
  float hem = trailNow * (0.74 + 0.18 * (0.5 + 0.5 * cos(q * 3.1 + PLAY * 6.2832)));
  float yIn = span - abs(ly);
  float dIn = -min(min(ax, hem - ax), yIn) / S;
  float sheet = fillw(dIn, 0.05);
  float endM = fillw(-yIn / S, 0.05);
  float winOn = step(0.003, p_win);

  // diamond lattice, gently warped as the water drags it
  float wob = 0.028 * sin(ly * 4.6 + T * 2.6 + PLAY * 6.2832);
  float axw = ax + wob;
  float mz = max(p_mesh * p_coarse, 1e-3);
  float d1 = abs(fract((axw + ly) / mz + 0.5) - 0.5) * mz * 0.70711;
  float d2 = abs(fract((axw - ly) / mz + 0.5) - 0.5) * mz * 0.70711;
  float tw = p_twine * (0.78 + 0.22 * (1.0 - clamp(ax / trailNow, 0.0, 1.0)));
  float twine = max(stroke(d1 / S, tw / S), stroke(d2 / S, tw / S));
  float cov = twine * sheet * winOn;
  vec3 col = c0;

  // weighted hem rope at the trailing edge
  float hemBand = stroke((ax - hem + p_twine * 1.4) / S, p_twine * 1.05 / S) * winOn * endM;
  if (hemBand >= cov && hemBand > 0.0) { cov = hemBand; col = c2; }

  // corkline rope along the leading edge
  float cork = stroke(ax / S, p_twine * 1.35 / S) * winOn * endM;
  if (cork >= cov && cork > 0.0) { cov = cork; col = c2; }

  // cork floats spaced along the leading edge
  float cells = max(p_floats, 1.0);
  float cell = (2.0 * span) / cells;
  float fy = abs(fract((q * 0.5 + 0.5) * cells) - 0.5) * cell;
  float rl = min(0.085, cell * 0.34) * p_win;
  float ra = 0.062 * p_win;
  float dscale = max(min(ra, rl), 1e-4);
  vec2 ell = vec2((ax - 0.004) / max(ra, 1e-4), fy / max(rl, 1e-4));
  float df = (length(ell) - 1.0) * dscale;
  float flost = fillw(df / S, 0.05) * step(0.1, p_win);
  if (flost >= cov && flost > 0.0) { cov = flost; col = c1; }

  if (cov <= 0.003) return vec4(col, 0.0);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});
