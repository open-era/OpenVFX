// Shapes for weather.sky-column-sequence: pools and ripple rings on the floor, a billowing cloud bank
// lit from below by the columns, and a soft halo behind the deck. All are driven by the same sequence
// timing the effect passes in as parameters, so the red sky brightens above whichever column is pulsing.
import { defineShape } from '../core/define.ts';

/**
 * Ground pools and expanding ripple rings under every column, igniting one after another with a second
 * beat. Crisp filled pools and thin rings in flat themes; soft light pools and glowing rings in soft ones.
 */
export const columnPools = defineShape({
  name: 'column-pools',
  about: 'A row of glowing ground pools with ripple rings that ignite one column after another.',
  params: { n: 5, span: 1.9, gap: 0.375, lead: 0.1, fade0: 2.25, fade1: 3.14, r0: 1.0, half: 3.5, swell: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float isFlat = step(EDGE, 0.201);
  float t = T;
  float fade = clamp(1.0 - smoothstep(p_fade0, p_fade1, t), 0.0, 1.0);
  float n = max(p_n, 1.0);
  float glow = 0.0;
  float core = 0.0;
  float ring = 0.0;
  float ring2 = 0.0;
  float pool = 0.0;
  float hot = 0.0;
  float px = PIXEL * p_half;
  float vis = mix(smoothstep(0.0, 0.40, fade), step(0.30, fade), isFlat);
  for (int i = 0; i < 6; i++) {
    float fi = n > 1.5 ? float(i) / max(n - 1.0, 1.0) : 0.5;
    float lt = t - (p_lead + float(i) * p_gap);
    float on = step(float(i), n - 0.5) * step(0.0, lt);
    float cx = (-p_span + 2.0 * p_span * fi) / p_half;
    float r = length(vec2(uv.x - cx, uv.y) * p_half);
    float p1 = smoothstep(0.0, 0.10, lt) * exp(-max(lt - 0.10, 0.0) * 3.3);
    float l2 = lt - 0.46;
    float p2 = l2 > 0.0 ? smoothstep(0.0, 0.09, l2) * exp(-max(l2 - 0.09, 0.0) * 3.5) : 0.0;
    float pl = clamp(p1 + 0.58 * p2, 0.0, 1.2) * p_swell;
    float steady = smoothstep(0.0, 0.22, lt);
    float rg = p_r0 * (0.64 + 0.46 * pl + 0.12 * steady);
    float h = max(0.0, 1.0 - r / max(rg, 0.001));
    float hs = h * h * (3.0 - 2.0 * h);
    glow += (0.30 * steady + 0.85 * pl) * hs * on;
    core += (0.22 * steady + 0.80 * pl) * hs * hs * h * on;
    // Flat themes use a small crisp disc whose radius swells with the pulse, so the rings read outside it.
    float rgF = p_r0 * (0.30 + 0.14 * pl + 0.05 * steady) * (0.30 + 0.70 * fade);
    pool = max(pool, fillw(r - rgF, 0.30) * on);
    hot = max(hot, clamp(0.15 + 0.75 * pl + 0.12 * steady, 0.0, 1.0) * on);
    // Two ripple rings per pulse: the first at ignition, the second on the softer beat.
    float k1 = clamp(lt / 0.52, 0.0, 1.0);
    float a1 = 1.0 - k1;
    float r1 = p_r0 * (0.34 + 1.05 * (1.0 - a1 * a1)) * (0.4 + 0.6 * fade);
    float w1 = max((0.070 * a1 + 0.016) * p_r0, 0.75 * px);
    ring = max(ring, fillw(abs(r - r1) - w1, 0.16) * a1 * a1 * on);
    float l3 = l2 > 0.0 ? l2 / 0.50 : 1.0;
    float a3 = l2 > 0.0 ? 1.0 - clamp(l3, 0.0, 1.0) : 0.0;
    float r3 = p_r0 * (0.30 + 0.95 * (1.0 - a3 * a3)) * (0.4 + 0.6 * fade);
    float w3 = max((0.055 * a3 + 0.013) * p_r0, 0.75 * px);
    ring2 = max(ring2, fillw(abs(r - r3) - w3, 0.16) * a3 * a3 * 0.8 * on);
  }
  float rings = clamp(max(ring, ring2) * vis, 0.0, 1.0);
  vec3 col;
  float a;
  if (isFlat > 0.5) {
    col = mix(c1, c0, clamp(0.10 + 0.65 * hot, 0.0, 1.0));
    col = mix(col, c2, rings);
    a = max(pool * step(0.04, fade), rings);
  } else {
    float g = clamp(glow * 1.05 + core * 0.6, 0.0, 1.6);
    col = mix(c1, c0, clamp(glow * 0.95 + core * 0.7, 0.0, 1.0));
    col = mix(col, c2, rings * 0.92);
    a = clamp(g * 0.62 + rings * 1.0, 0.0, 1.0) * smoothstep(0.0, 0.22, fade);
  }
  return vec4(col, a);
}`,
});

/**
 * A wide billowing cloud bank lit from underneath by whichever column is pulsing, with the bright
 * underbelly travelling along the row in sequence. Also the fallback of the volume deck.
 */
export const skyBank = defineShape({
  name: 'sky-bank',
  about: 'A lumpy cloud deck whose underside lights up in sequence above the pulsing columns.',
  params: { n: 5, span: 1.9, gap: 0.375, lead: 0.1, turb: 1, phase: 0, halfw: 3.5, r: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float isFlat = step(EDGE, 0.201);
  float t = T;
  float ph = 6.2831853 * p_phase;
  vec2 q = uv + vec2(0.045 * sin(t * 0.8 + ph), 0.02 * sin(t * 1.15 + ph * 1.7));
  float n1 = fbm(q * vec2(1.9, 2.2) + vec2(ph, 1.3 + 0.30 * t));
  float n2 = fbm(q * vec2(3.8, 3.2) + vec2(4.1, ph * 1.6 - 0.22 * t));
  float mass = 0.72 - length(vec2(q.x * 0.70, q.y * 1.12));
  mass += (n1 - 0.5) * 1.10 * p_turb + (n2 - 0.5) * 0.42 * p_turb;
  mass -= smoothstep(0.70, 0.99, max(abs(uv.x), abs(uv.y))) * 2.4;
  float n = max(p_n, 1.0);
  float here = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = n > 1.5 ? float(i) / max(n - 1.0, 1.0) : 0.5;
    float on = step(float(i), n - 0.5);
    float cx = (-p_span + 2.0 * p_span * fi) / p_halfw;
    float lt = t - (p_lead + float(i) * p_gap);
    float p1 = lt > 0.0 ? smoothstep(0.0, 0.10, lt) * exp(-max(lt - 0.10, 0.0) * 3.3) : 0.0;
    float l2 = lt - 0.46;
    float p2 = l2 > 0.0 ? smoothstep(0.0, 0.09, l2) * exp(-max(l2 - 0.09, 0.0) * 3.5) : 0.0;
    float pl = clamp(p1 + 0.58 * p2, 0.0, 1.2);
    float dx = (uv.x - cx) * p_halfw;
    here += pl * on * exp(-(dx * dx) / max(p_r * p_r, 0.0001));
  }
  here = clamp(here, 0.0, 1.25);
  float under = (1.0 - smoothstep(-0.75, 0.55, q.y));
  float edgeIn = (1.0 - smoothstep(0.02, 0.30, mass));
  float glow = here * (0.18 + 0.95 * under);
  float bodyMix = clamp(0.12 + 0.56 * under + 0.26 * edgeIn + 0.10 * n1, 0.0, 0.95);
  vec3 col = mix(c2, c1, bodyMix);
  float hot = clamp(edgeIn * 0.20 + glow * (0.40 + 0.85 * edgeIn), 0.0, 1.0);
  col = mix(col, c0, hot * 0.92);
  float dSoft = -mass * 0.50;
  float dFlat = -mass * 0.75;
  if (isFlat > 0.5) {
    col = mix(c2, c1, step(0.30, under + 0.5 * edgeIn));
    col = mix(col, c0, step(0.46, hot));
  }
  float d = mix(dSoft, dFlat, isFlat);
  float a = fill(d);
  if (isFlat < 0.5) a = max(a, EDGE * 0.50 * halo(max(d, 0.0), 0.20) * (0.30 + 0.70 * here));
  return vec4(inked(clamp(col, 0.0, 1.0), d * 1.4), a);
}`,
});

/**
 * A soft glow behind the cloud deck, swelling with each pulse in sequence. A crisp filled pool of light
 * in flat themes instead of a soft halo.
 */
export const skyHalo = defineShape({
  name: 'sky-halo',
  about: 'A broad soft glow behind the cloud deck that swells as the columns pulse in sequence.',
  params: { pulse: 0.4, fade0: 2.25, fade1: 3.14 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 1.45);
  float e = length(q);
  float t = T;
  float fade = clamp(1.0 - smoothstep(p_fade0, p_fade1, t), 0.0, 1.0);
  float appear = smoothstep(0.0, 0.16, t);
  float p = clamp(p_pulse, 0.0, 1.0);
  vec3 tone = mix(c1, c0, smoothstep(0.0, 0.85, e));
  tone = mix(tone, c2, p * 0.62 * (1.0 - smoothstep(0.15, 0.85, e)));
  if (EDGE < 0.201) {
    float r = (0.46 + 0.16 * p) * (0.35 + 0.65 * fade) * appear;
    return vec4(tone, fill(e - r) * step(0.04, fade));
  }
  float a = pow(max(0.0, 1.0 - e), 2.3) * (0.35 + 0.65 * p) * fade * appear;
  return vec4(tone, a);
}`,
});
