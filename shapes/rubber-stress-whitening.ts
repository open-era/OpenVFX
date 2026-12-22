import { defineShape } from '../core/define.ts';

// Pale stress-whitening marks over a taut rubber strap. The quad covers the strap's gauge in world units:
// x runs along the strap (halfW), y across it (halfH). A whitening front sweeps outward from the strained
// middle, revealing wavy pale hairlines and a fibrous whitening film that shrink away on the release.
export const rubberWhitening = defineShape({
  name: 'rubber-stress-whitening',
  about: 'Pale stress-whitening hairlines and a soft whitening film spreading over stretched rubber.',
  params: {
    halfW: 1.3, halfH: 0.37, band: 0.34, expose: 0.8, front: 0, fade: 0, lines: 6,
    wobble: 0.55, haze: 0.65, whiten: 0.85, pull: 0, seed: 0.5, time: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2);
  float wx = uv.x * p_halfW;
  float wy = uv.y * p_halfH;
  float bandH = max(p_band, 0.001);
  float edgeW = p_halfW * min(p_expose + 0.025, 0.94);
  float insideY = 1.0 - smoothstep(bandH * 0.90, bandH * 0.98, abs(wy));
  float insideX = 1.0 - smoothstep(edgeW - 0.06, edgeW, abs(wx));
  float inside = min(insideX, insideY);
  if (hard > 0.5) {
    inside = min(step(abs(wy), bandH * 0.96), step(abs(wx), edgeW - 0.01));
  }
  if (inside <= 0.0) return vec4(0.0);
  float zw = max(edgeW * 0.84, 0.001);
  float q = wx / zw;
  float aq = abs(q);
  float n = fbm(vec2(wx * 6.5 + p_seed * 17.0, wy * 2.1 + p_seed * 5.0));
  float grain = vnoise(vec2(wx * 15.0 - p_seed * 9.0, wy * 2.8 + p_seed * 3.0));
  float wf = clamp(p_front * 1.4 - aq * 0.85, 0.0, 1.0);
  wf = wf * wf * (3.0 - 2.0 * wf);
  float life = 1.0 - p_fade;
  float hazeAmt = p_haze * wf * life * (0.34 + 0.72 * n) * (0.68 + 0.55 * grain);
  // Pale hairlines across the strap: one per cell, each with its own lean, bow and seed.
  float N = max(p_lines, 1.0);
  float c = (clamp(q, -1.1, 1.1) * 0.5 + 0.5) * N;
  float k = floor(c);
  float local = c - k - 0.5;
  float h1 = hash21(vec2(k, 3.0 + p_seed * 37.0));
  float h2 = hash21(vec2(k, 11.0 + p_seed * 53.0));
  float h3 = hash21(vec2(k, 23.0 + p_seed * 71.0));
  float cellW = 2.0 * zw / N;
  float dx = (local - (h1 - 0.5) * 0.55) * cellW;
  float amp = p_wobble * (0.045 + 0.035 * h2) * (1.0 - 0.28 * p_pull);
  float freq = 5.0 + 6.0 * h3;
  float ph = h2 * 6.2831853 + p_seed * 6.2831853;
  float wave = 0.62 * sin(wy * freq + ph) + 0.38 * sin(wy * freq * 2.13 + ph * 1.7 + p_time * 1.6);
  float lean = (h3 - 0.5) * 0.20 * p_wobble;
  dx -= amp * wave + lean * wy;
  float qc = ((k + 0.5) / N) * 2.0 - 1.0 + (h1 - 0.5) * 0.55 / N * 2.0;
  float thresh = 0.05 + 0.75 * abs(clamp(qc, -1.0, 1.0));
  float reveal = clamp((p_front - thresh) / 0.22, 0.0, 1.0);
  reveal = reveal * reveal * (3.0 - 2.0 * reveal);
  float lw = (0.011 + 0.015 * h2) * (0.58 + 0.68 * p_whiten) * reveal;
  float lenF = (0.84 + 0.13 * h3) * pow(max(life, 0.0), 0.55);
  float vEnv = 1.0 - smoothstep(lenF - 0.28, lenF, abs(wy) / bandH);
  float d = abs(dx);
  float coreA = 0.0;
  float haloA = 0.0;
  if (hard > 0.5) {
    float hardW = max(lw, PIXEL > 0.0 ? PIXEL * p_halfH * 0.85 : 0.010);
    float retract = step(abs(wy) / bandH, lenF) * step(0.015, life);
    coreA = step(d, hardW) * step(0.02, reveal) * retract;
  } else {
    float w = max(lw, 1e-5);
    coreA = exp(-(d * d) / (w * w)) * vEnv;
    haloA = exp(-d / (w * 3.8 + 0.008)) * 0.70 * vEnv;
  }
  float bright = clamp(0.55 + 0.65 * p_whiten, 0.0, 1.3) * reveal * (0.35 + 0.65 * life);
  vec3 hazeCol = mix(c1, c2, clamp(0.42 + 0.42 * n, 0.0, 1.0));
  vec3 haloCol = mix(c0, c1, 0.32);
  vec3 coreCol = mix(c2, c0, 0.35);
  if (hard > 0.5) {
    float solidHaze = step(0.62, wf * life * (0.30 + 0.55 * n) * (0.45 + 0.65 * p_haze));
    if (coreA > 0.5) return vec4(coreCol, inside);
    if (solidHaze > 0.5) return vec4(hazeCol, inside);
    return vec4(0.0);
  }
  float aLine = clamp(coreA + haloA, 0.0, 1.0) * inside * clamp(bright, 0.0, 1.0);
  float aHaze = hazeAmt * inside;
  vec3 lineCol = mix(haloCol, coreCol, clamp(coreA / max(coreA + haloA, 1e-5), 0.0, 1.0));
  float outA = aLine + aHaze * (1.0 - aLine);
  vec3 col = outA > 1e-5 ? (lineCol * aLine + hazeCol * aHaze * (1.0 - aLine)) / outA : hazeCol;
  return vec4(col, outA);
}`,
});

// A heavy clamp that grips one end of the strap. Its jaw is a shallow slot on the inner (-x) side so the
// rubber visibly runs into the clamp; the left clamp is turned half a turn to face it inward.
export const rubberClamp = defineShape({
  name: 'rubber-clamp',
  about: 'A beveled grip clamp block with a jaw slot on its inner edge and two bolt heads.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 bq = abs(p) - vec2(0.68);
  float d = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.18;
  vec2 sq = abs(vec2(p.x + 0.77, p.y)) - vec2(0.08, 0.48);
  float slot = length(max(sq, 0.0)) + min(max(sq.x, sq.y), 0.0) - 0.10;
  d = max(d, -slot);
  vec2 b1 = p - vec2(0.40, 0.34);
  vec2 b2 = p - vec2(0.40, -0.34);
  float rb = min(length(b1), length(b2));
  float bolt = 1.0 - smoothstep(0.115, 0.14, rb);
  float ring = 1.0 - smoothstep(0.085, 0.10, rb);
  float seam = (1.0 - smoothstep(0.010, 0.024, abs(p.y))) * step(0.03, p.x);
  float shine = clamp(0.5 + 0.60 * (-p.x * 0.55 + p.y * 0.83), 0.0, 1.0);
  float edgeZ = smoothstep(-0.11, 0.0, d);
  float rimLit = clamp(-p.x * 0.55 + p.y * 0.83, 0.0, 1.0);
  if (EDGE < 0.2) {
    vec3 col = mix(c0, c1, 0.25 + 0.55 * step(0.35, shine));
    col = mix(col, c2, bolt);
    col *= 1.0 - 0.40 * seam;
    col *= 1.0 - 0.30 * ring * bolt;
    return vec4(inked(col, d), fill(d));
  }
  vec3 base = mix(c0 * 0.62, c1, 0.25 + 0.65 * shine);
  base = mix(base, mix(c1 * 0.62, c2, 0.30 + 0.55 * rimLit), edgeZ * 0.75);
  float nearJaw = smoothstep(-0.12, 0.0, slot) * step(p.x, -0.1);
  base *= 1.0 - 0.28 * nearJaw;
  base *= 1.0 - 0.42 * seam;
  vec3 boltCol = mix(c2, c1, 0.25 + 0.5 * shine);
  boltCol *= 1.0 - 0.30 * (1.0 - ring);
  base = mix(base, boltCol, bolt);
  return vec4(inked(base, d), fill(d));
}`,
});
