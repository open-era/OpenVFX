// Shapes for ui.heart-monitor-trace-line: squared graticule paper sheet with kitchen-window sunlight,
// sweeping vertical arm with fading pulse trace, soft diagonal morning light shafts, and phosphor tip bead.
// All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/** Pale squared graticule paper card with major/minor grid lines and soft kitchen-window morning sunlight. */
export const graticulePaperGrid = defineShape({
  name: 'graticule-paper-grid',
  about: 'A rounded squared graticule chart card with crisp grid squares and a soft slanted window-light wash.',
  params: { gridFade: 1, warmth: 1, sweepX: 0, reveal: 1 },
  thin: '',
  glsl: `float sdCardBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.04) return vec4(0.0);

  // Stay strictly inside [-0.80, 0.80] horizontally and [-0.74, 0.74] vertically so halo never clips quad borders.
  float halfW = 0.78 * (0.28 + 0.72 * rev);
  float halfH = 0.70 * (0.28 + 0.72 * rev);
  float dCard = sdCardBox(uv, vec2(halfW - 0.04, halfH - 0.04)) - 0.04;

  // Minor and major graticule grid squares scaled cleanly across the chart card.
  vec2 gCoord = vec2(uv.x / max(halfW, 0.1) * 8.0, uv.y / max(halfH, 0.1) * 4.0);
  vec2 fMin = abs(fract(gCoord + 0.5) - 0.5);
  vec2 fMaj = abs(fract(gCoord * 0.5 + 0.5) - 0.5);
  float minW = max(0.055, PIXEL * 3.5);
  float majW = max(0.052, PIXEL * 2.4);
  float minorLine = max(step(fMin.x, minW), step(fMin.y, minW));
  float majorLine = max(step(fMaj.x, majW), step(fMaj.y, majW));

  // gridFade softens the grid lines smoothly into the paper toward the margins.
  float rNorm = length(vec2(uv.x / max(halfW, 0.1), uv.y / max(halfH, 0.1)));
  float gf = clamp(p_gridFade, 0.2, 2.0);
  float gridVis = clamp(1.0 - smoothstep(1.35 - 0.55 * gf, 1.45 - 0.22 * gf, rNorm), 0.12, 1.0);

  // Warm diagonal kitchen-window morning light pane slanting gently across the upper-left of the squared paper.
  vec2 winP = rot2(-0.42) * (uv - vec2(-0.18, 0.14));
  float paneA = (1.0 - smoothstep(0.12, 0.54, abs(winP.x))) * (1.0 - smoothstep(0.14, 0.62, abs(winP.y)));
  // Subtle window mullion cross separating sunlit kitchen window panes on the squared paper.
  float mullion = smoothstep(0.025, 0.085, abs(winP.x - 0.02)) * smoothstep(0.025, 0.085, abs(winP.y + 0.02));
  float sunWash = paneA * (0.42 + 0.58 * mullion) * clamp(p_warmth, 0.2, 2.0) * 0.44;

  // Faint phosphor glow pool following the sweeping vertical arm across the paper.
  float armDist = abs(uv.x - p_sweepX * halfW);
  float armPool = exp(-pow(armDist / 0.16, 2.0)) * 0.32;

  // c0: secondary (calm chart paper face), c1: primary (major grid lines & rim), c2: accent (warm kitchen-window sun patch).
  vec3 paper = c0 * (0.68 + 0.18 * (1.0 - rNorm * 0.5));
  vec3 col = mix(paper, mix(c0 * 1.18, c1, 0.40), minorLine * 0.42 * gridVis);
  col = mix(col, c1, majorLine * 0.56 * gridVis);
  // Crisp centre baseline rule across the chart.
  float baseRule = stroke(uv.y, max(0.015, PIXEL * 0.6));
  col = mix(col, mix(c1, c2, 0.35), baseRule * 0.42 * gridVis);
  // Warm sunlit kitchen-window patch softly tinting the squared paper underneath the trace.
  col = mix(col, c2, clamp(sunWash, 0.0, 0.58));
  col = mix(col, mix(c1, c2, 0.5), armPool * 0.34);

  float body = fillw(dCard, 0.30);
  float rim = stroke(dCard, max(0.018, PIXEL * 0.7)) * 0.85;
  col = mix(col, mix(c1, c2, 0.35), rim * (1.0 - step(0.1, dCard)));
  float glowA = EDGE > 0.2 ? EDGE * 0.25 * halo(max(dCard, 0.0), 0.12) * rev : 0.0;
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  return vec4(inked(col, dCard), max(body, glowA) * guard);
}`,
});

/** Thin vertical sweep arm and calm heartbeat trace curve that stays lit behind the arm then softens into the paper. */
export const monitorTraceCurve = defineShape({
  name: 'monitor-trace-curve',
  about: 'A thin sweeping vertical arm and a steady calm pulse trace that glows freshly behind the arm then softens away.',
  params: { sweepPos: 0.5, traceW: 1, waveAmp: 1, beats: 2, reveal: 1 },
  thin: '',
  glsl: `float sdTraceSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
// Calm gentle pulse waveform (soft P-rise, clean peak crest, gentle T-swell) across normalized x in [0, 1].
float pulseWave(float xn, float beats, float amp) {
  float ph = fract(xn * beats);
  // Soft P-wave bump
  float pWave = 0.14 * exp(-pow(abs((ph - 0.26) / 0.065), 2.0));
  // Subtle Q dip
  float qDip = -0.10 * exp(-pow(abs((ph - 0.40) / 0.025), 2.0));
  // Clean calm primary rise & crest (R-peak)
  float rPeak = 0.62 * exp(-pow(abs((ph - 0.46) / 0.032), 2.0));
  // Gentle S dip
  float sDip = -0.22 * exp(-pow(abs((ph - 0.53) / 0.030), 2.0));
  // Soft lingering T-wave recovery swell
  float tWave = 0.22 * exp(-pow(abs((ph - 0.70) / 0.085), 2.0));
  return (pWave + qDip + rPeak + sDip + tWave) * amp * 0.56;
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.04) return vec4(0.0);

  float halfW = 0.75 * (0.28 + 0.72 * rev);
  float halfH = 0.66 * (0.28 + 0.72 * rev);
  if (abs(uv.x) > halfW + 0.08 || abs(uv.y) > halfH + 0.08) return vec4(0.0);

  // Normalized chart x in [0, 1], with sweep arm at p_sweepPos in [0, 1].
  float xn = (uv.x / max(halfW, 0.1)) * 0.5 + 0.5;
  float inX = step(0.0, xn) * step(xn, 1.0);
  float beats = clamp(floor(p_beats + 0.5), 1.0, 4.0);
  float amp = clamp(p_waveAmp, 0.35, 1.85);

  // Exact local two-segment SDF around xn so steep pulse peaks keep crisp uniform stroke width with zero vertical overshoot!
  float dxEps = 0.008;
  float xm = clamp(xn - dxEps, 0.0, 1.0);
  float xp = clamp(xn + dxEps, 0.0, 1.0);
  vec2 p0 = vec2((xm * 2.0 - 1.0) * halfW, pulseWave(xm, beats, amp) * halfH);
  vec2 p1 = vec2((xn * 2.0 - 1.0) * halfW, pulseWave(xn, beats, amp) * halfH);
  vec2 p2 = vec2((xp * 2.0 - 1.0) * halfW, pulseWave(xp, beats, amp) * halfH);
  float distWave = min(sdTraceSeg(uv, p0, p1), sdTraceSeg(uv, p1, p2));

  // Seamless cyclic age behind the sweeping arm: 0 right at the arm, growing toward 1 behind it.
  float age = fract(p_sweepPos - xn);
  // Leave a narrow blank erase gap just ahead of the sweep arm (age > 0.86) like a real monitor sweep!
  float fresh = (1.0 - smoothstep(0.04, 0.86, age)) * step(age, 0.92);
  float hotHead = exp(-pow(age / 0.09, 2.0)) * step(age, 0.92);

  // Trace thickness scales by p_traceW and tapers gently as the line softens into the paper (clean shrink in flat themes!).
  float baseW = (0.022 + 0.016 * clamp(p_traceW, 0.4, 2.0)) * rev;
  float lineW = baseW * (0.22 + 0.78 * fresh);
  float waveStroke = stroke(distWave, max(lineW, PIXEL * 0.55)) * inX * step(0.08, fresh);

  // Thin vertical sweep arm gliding left to right across the squared graticule, topped with a tiny chart-arm carriage cap.
  float armX = (p_sweepPos * 2.0 - 1.0) * halfW;
  float dArm = abs(uv.x - armX);
  float armW = max(0.013 * clamp(p_traceW, 0.5, 1.8) * rev, PIXEL * 0.55);
  float armMask = step(abs(uv.y), halfH * 0.98);
  float armStroke = stroke(dArm, armW) * armMask;
  float dCap = max(abs(uv.x - armX) - 0.036 * rev, abs(uv.y - halfH * 0.96) - 0.035 * rev);
  float capFill = fillw(dCap, 0.22);

  // Phosphor glow trailing gently off the fresh trace & sweep arm in soft themes only.
  float waveGlow = EDGE > 0.2 ? EDGE * 0.68 * fresh * halo(max(distWave - lineW, 0.0), 0.11) * inX * rev : 0.0;
  float armGlow = EDGE > 0.2 ? EDGE * 0.44 * halo(max(dArm - armW, 0.0), 0.08) * armMask * rev : 0.0;

  // c0: primary (luminous green trace), c1: accent (sweeping arm & carriage cap), c2: core (hot fresh phosphor crest).
  vec3 traceCol = mix(c0 * 0.90, c0 * 1.12, fresh);
  traceCol = mix(traceCol, c2, clamp(hotHead * 0.88, 0.0, 1.0));
  vec3 armCol = mix(c1, c2, 0.52);

  float traceA = max(waveStroke * (EDGE <= 0.2 ? 1.0 : (0.28 + 0.72 * fresh)), waveGlow);
  float armA = max(max(armStroke, capFill) * (EDGE <= 0.2 ? 1.0 : 0.90), armGlow);
  vec3 col = mix(armCol, traceCol, clamp(traceA / max(traceA + armA, 1e-4), 0.0, 1.0));
  float a = clamp(max(traceA, armA), 0.0, 1.0);
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  return vec4(col, a * guard);
}`,
});

/** Soft diagonal morning sunlight beams entering from a kitchen window over the graticule card. */
export const kitchenWindowRays = defineShape({
  name: 'kitchen-window-rays',
  about: 'Warm slanted morning sunlight rays falling gently from a kitchen window across the upper graticule.',
  params: { breath: 0.5, warmth: 1, reveal: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  float w = clamp(p_warmth, 0.15, 2.0);
  if (rev < 0.04) return vec4(0.0);

  // Warm kitchen-window halo & slanted morning rays streaming from upper-left BEHIND the graticule card.
  vec2 p = rot2(-0.46) * (uv - vec2(-0.18, 0.22));
  float breathe = 0.88 + 0.12 * clamp(p_breath, 0.0, 1.0);
  float env = (1.0 - smoothstep(0.16, 0.84, abs(p.y))) * (1.0 - smoothstep(0.16, 0.84, abs(p.x)));

  // Broad warm morning window-pane shafts separated by a delicate sash bar.
  float ray1 = 1.0 - smoothstep(0.0, 0.26 * rev * breathe, abs(p.x + 0.22));
  float ray2 = 1.0 - smoothstep(0.0, 0.26 * rev * breathe, abs(p.x - 0.20));
  float shafts = max(ray1, ray2) * env;

  float guard = (1.0 - smoothstep(0.82, 0.97, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.97, abs(uv.y)));

  if (EDGE <= 0.2) {
    // Flat / pixel themes: tidy graphic kitchen-window light wedge peeking cleanly behind the upper-left card rim.
    float wFlat = 0.13 * rev * clamp(w * 0.65, 0.35, 1.0);
    float b1 = fillw(abs(p.x + 0.22) - wFlat, 0.22);
    float b2 = fillw(abs(p.x - 0.20) - wFlat, 0.22);
    float span = step(abs(p.y), 0.64 * rev);
    float a = max(b1, b2) * span * step(0.18, guard);
    vec3 col = mix(c0, c2, 0.36 * b1);
    return vec4(col, a);
  }

  float a = clamp(shafts * 0.38 * w * rev, 0.0, 0.85) * guard;
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.7, shafts));
  col = mix(col, c2, clamp(pow(shafts, 2.4) * 0.65, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** Crisp glowing phosphor bead riding the leading tip of the trace curve as the arm sweeps left to right. */
export const traceBeadGlint = defineShape({
  name: 'trace-bead-glint',
  about: 'A luminous phosphor dot with a subtle cross glint riding the leading tip of the monitor sweep.',
  params: { open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(p_open, 0.0, 1.0);
  if (s < 0.05) return vec4(0.0);
  vec2 q = abs(uv) / s;

  // Compact glowing dot + delicate cross flare strictly inside [-0.66, 0.66].
  float dDot = length(q) - 0.28;
  float dH = max(q.x - 0.64, q.y - max(0.0, (1.0 - q.x / 0.64) * 0.12));
  float dV = max(q.y - 0.64, q.x - max(0.0, (1.0 - q.y / 0.64) * 0.12));
  float dAll = min(dDot, min(dH, dV)) * s;

  float fillA = fillw(dAll, 0.28);
  float dotFill = fillw(dDot * s, 0.22);
  float rad = length(q) / 0.64;

  // c0: core (hot phosphor centre), c1: primary (trace glow), c2: accent (outer cross sparkle).
  vec3 col = mix(c1, c2, smoothstep(0.32, 0.92, rad));
  col = mix(col, c0, max(dotFill, 1.0 - smoothstep(0.0, 0.34, rad)));

  float haloA = EDGE > 0.2 ? EDGE * 0.65 * halo(max(dAll, 0.0), 0.22 * s) * s : 0.0;
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  vec3 finalRgb = fillA > 0.01 ? inked(col, dAll * 1.8) : c1;
  return vec4(finalRgb, max(fillA, haloA) * guard);
}`,
});
