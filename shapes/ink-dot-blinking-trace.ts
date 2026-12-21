// Shapes for a blinking dotted ink trace: one quad draws every wobbly ink dot along the S-curve, one draws every
// stamp ripple ring. Dots live in their own normalised dot coordinates so outlines and edges stay proportional.
import { defineShape } from '../core/define.ts';

/**
 * A row of wet ink dots stamped along a soft S-curve, appearing one by one, each flaring alight as a blink wave
 * travels down the trace, then sinking away. Painted with c0 (wet ink rim), c1 (deep ink core) and c2 (gloss glint
 * and blinking hot core). `seed` gives each play its own blot shapes, sizes and tiny side wobbles.
 */
export const inkDotTrace = defineShape({
  name: 'blinking-ink-dots',
  about: 'A dotted row of wobbly wet ink dots along a soft S-curve that stamp in and blink alight in a travelling wave.',
  params: {
    span: 3, curve: 0.8, dotSize: 0.15, count: 7, layStart: 0.05, layTime: 0.75, appearTime: 0.28,
    blinkStart: 0.85, period: 0.5, waves: 3, chase: 0.33, litShare: 0.42, closeStart: 2.38, closeEnd: 2.76,
    wobble: 0.55, seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pos = uv * SIZE;
  vec4 outC = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi, p_count - 0.5);
    float s = p_count > 1.5 ? fi / (p_count - 1.0) : 0.5;
    float ang = (s - 0.5) * 6.2831853;
    vec2 c = vec2((s - 0.5) * p_span, p_curve * 0.36 * sin(ang));
    vec2 tang = vec2(p_span, p_curve * 0.36 * 6.2831853 * cos(ang));
    vec2 perp = normalize(vec2(-tang.y, tang.x));
    float h1 = hash21(vec2(fi + 1.3, p_seed * 27.0 + 2.1));
    float h2 = hash21(vec2(fi + 4.7, p_seed * 41.0 + 5.3));
    float h3 = hash21(vec2(fi + 8.1, p_seed * 13.0 + 7.9));
    c += perp * ((h1 - 0.5) * 0.07);
    // Stamp-in: a brisk press that swells a little past full size and settles.
    float tArr = p_layStart + p_layTime * s;
    float ap = clamp((T - tArr) / max(p_appearTime, 0.02), 0.0, 1.0);
    float appear = T <= tArr ? 0.0 : (ap < 0.5 ? 1.16 * (1.0 - pow(1.0 - ap / 0.5, 3.0)) : 1.0 + 0.16 * pow(1.0 - (ap - 0.5) / 0.5, 3.0));
    // Blink wave: a smooth lip up and down once per wave, delayed along the trace by p_chase.
    float local = (T - p_blinkStart - p_chase * s) / max(p_period, 0.05);
    float inWave = step(0.0, local) * step(local, p_waves - 0.0001);
    float f = fract(local);
    float rise = clamp(f / 0.12, 0.0, 1.0);
    float fall = clamp((p_litShare - f) / 0.16, 0.0, 1.0);
    float lip = clamp(min(rise, fall), 0.0, 1.0);
    float lit = lip * lip * (3.0 - 2.0 * lip) * inWave;
    // Closing shrink to nothing.
    float closeK = 1.0 - pow(clamp((T - p_closeStart) / max(p_closeEnd - p_closeStart, 0.01), 0.0, 1.0), 2.0);
    float sizeJ = 0.86 + h2 * 0.28;
    float kScale = max(appear * (1.0 + 0.26 * lit) * closeK * sizeJ, 0.0);
    // Local normalised dot coordinates: the dot radius is 0.62 at kScale 1, whatever its world size.
    vec2 lq = (pos - c) * 0.62 / (max(p_dotSize, 0.001) * max(kScale, 0.001));
    float r = length(lq);
    float a2 = atan(lq.y, lq.x);
    float ph = fract(p_seed + fi * 0.6180339 + h3 * 0.13) * 6.2831853;
    float wobP = p_wobble * (0.15 * sin(a2 * 2.0 + ph * 1.7) + 0.11 * sin(a2 * 3.0 - ph * 2.3) + 0.07 * sin(a2 * 5.0 + ph * 3.1));
    float edge = 0.62 * (1.0 + wobP);
    float d = r - edge;
    float t = clamp(r / max(edge, 0.001), 0.0, 1.0);
    // Wet ink: deep c1 through most of the drop, cooling to c0 only at the outer rim.
    vec3 col = mix(c1, c0, smoothstep(0.28, 0.98, t));
    // Small wet gloss glint up and to the left inside the drop.
    vec2 glint = lq - vec2(-0.3, 0.32) * edge;
    float gloss = smoothstep(0.55 * 0.34 * edge, 0.0, length(glint)) * smoothstep(edge * 1.02, edge * 0.6, r);
    col = mix(col, c2, gloss * 0.35 * 0.55);
    // Blinking: hot centre, bright band inside the rim, and hot rim for the halo.
    col = mix(col, c2, lit * smoothstep(edge * 1.0, edge * 0.05, r) * 0.96);
    col = mix(col, c2, lit * smoothstep(edge * 0.5, edge * 0.75, r) * smoothstep(edge * 1.05, edge * 0.86, r) * 0.72);
    col = mix(col, c2, lit * smoothstep(edge * 0.86, edge * 1.0, r) * 0.92);
    // Wet bleed halo and stronger blink light halo in soft themes (EDGE is 0 in flat ones).
    float cov = fill(d);
    float bleed = EDGE * 0.2 * halo(max(d, 0.0), 0.15);
    float glow = EDGE * 0.95 * lit * halo(max(d, 0.0), 0.24);
    float aa = max(cov, max(bleed, glow)) * on * step(0.0005, kScale);
    if (aa > outC.a) outC = vec4(inked(col, d), aa);
  }
  return outC;
}`,
});

/**
 * The stamp ripple of every dot of the trace in one quad: a thin wobbly ink ring that spreads from each dot as it
 * lands and thins to nothing. Painted c0 on its outer half and c1 on its inner half.
 */
export const inkRippleTrace = defineShape({
  name: 'blinking-ink-ripples',
  about: 'A thin wobbly ink ripple ring spreading from each stamped dot and thinning away.',
  params: {
    span: 3, curve: 0.8, dotSize: 0.15, count: 7, layStart: 0.05, layTime: 0.75, ringDur: 0.48,
    wobble: 0.55, seed: 0, room: 2.2,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pos = uv * SIZE;
  vec4 outC = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi, p_count - 0.5);
    float s = p_count > 1.5 ? fi / (p_count - 1.0) : 0.5;
    float ang = (s - 0.5) * 6.2831853;
    vec2 c = vec2((s - 0.5) * p_span, p_curve * 0.36 * sin(ang));
    vec2 tang = vec2(p_span, p_curve * 0.36 * 6.2831853 * cos(ang));
    vec2 perp = normalize(vec2(-tang.y, tang.x));
    float h1 = hash21(vec2(fi + 1.3, p_seed * 27.0 + 2.1));
    float h2 = hash21(vec2(fi + 4.7, p_seed * 41.0 + 5.3));
    float h3 = hash21(vec2(fi + 8.1, p_seed * 13.0 + 7.9));
    c += perp * ((h1 - 0.5) * 0.07);
    float sizeJ = 0.86 + h2 * 0.28;
    float tArr = p_layStart + p_layTime * s;
    float u = (T - tArr) / max(p_ringDur, 0.02);
    float showK = on * step(0.0, u) * step(u, 0.9999);
    float uc = clamp(u, 0.0, 1.0);
    // Ring quad coordinates: the ring's own quad is room dot radii across each half.
    vec2 q = (pos - c) / max(p_dotSize * sizeJ * p_room, 0.001);
    float r = length(q);
    float a2 = atan(q.y, q.x);
    float ph = fract(p_seed + fi * 0.6180339 + h3 * 0.13) * 6.2831853;
    float wob = p_wobble * 0.6 * (0.13 * sin(a2 * 2.0 + ph * 1.9) + 0.09 * sin(a2 * 3.0 - ph * 2.7) + 0.06 * sin(a2 * 5.0 + ph * 3.7));
    float rr = r / (1.0 + wob);
    float rad = 0.32 + 0.5 * (1.0 - pow(1.0 - uc, 3.0));
    float w = 0.26 * (1.0 - uc * uc) + 0.02 * (1.0 - uc);
    float d = abs(rr - rad) - w * 0.5;
    float inkD = d * max(1.0, 0.12 / max(w, 1e-4));
    float a = max(fill(d), EDGE * 0.55 * halo(max(d, 0.0), w * 1.5 + 0.02));
    // Soft themes fade the ring by alpha; flat themes thin it by width alone so no ghost is left.
    float fadeA = clamp(min(uc / 0.16, (0.9999 - uc) / 0.34), 0.0, 1.0);
    a *= showK * mix(1.0, fadeA, step(0.2, EDGE));
    vec3 col = mix(c0, c1, clamp(d / max(w, 0.001) + 0.5, 0.0, 1.0));
    if (a > outC.a) outC = vec4(inked(col, inkD), a);
  }
  return outC;
}`,
});
