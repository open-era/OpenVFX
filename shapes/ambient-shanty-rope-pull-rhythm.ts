import { defineShape } from '../core/define.ts';

/**
 * Top-down wooden ship's capstan head encircled by a dark iron ratchet band, chunky brass pawls
 * that click sequentially in light, and four bold sweeping wooden capstan bars.
 * c0: wooden capstan head & sweeping bars, c1: dark iron pawl band & central bolt, c2: clicking brass pawls & bar lantern glint.
 */
export const capstanHead = defineShape({
  name: 'capstan-head',
  about: 'A turning wooden ship capstan head with four sweeping bars, an iron pawl band, and sequentially clicking brass pawls.',
  thin: '',
  params: {
    pawls: 8,
    sweep: 1,
    turns: 2,
    pitch: 1,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // 4-fold symmetric wooden capstan bars rotating smoothly by whole quarter-turns per period (seamless loop!).
  float quarterSteps = max(1.0, floor(p_turns + 0.5));
  float spinAng = ang - U * 1.5707963 * quarterSteps;
  float barSector = 1.5707963;
  float barFold = abs(mod(spinAng + barSector * 0.5, barSector) - barSector * 0.5);

  // Four bold tapered capstan bars projecting prominently beyond the iron pawl collar (max outer r <= 0.80).
  float barOuter = 0.58 + 0.145 * clamp(p_sweep, 0.55, 1.45);
  vec2 bp = vec2(r * cos(barFold), r * sin(barFold));
  vec2 bpa = bp - vec2(0.24, 0.0);
  vec2 bba = vec2(barOuter - 0.24, 0.0);
  float bh = clamp(dot(bpa, bba) / max(dot(bba, bba), 1e-5), 0.0, 1.0);
  float barD = length(bpa - bba * bh) - mix(0.088, 0.056, bh);
  // Square-socketed capstan bar pockets on the wooden drum rim.
  float capTipD = length(bp - vec2(barOuter, 0.0)) - 0.062;
  float barsD = min(barD, capTipD);

  // Wooden capstan head (r <= 0.30) ringed by the iron pawl ratchet band (r = 0.30..0.41).
  float drumD = r - 0.30;
  float bandD = abs(r - 0.36) - 0.058;
  float hubD = r - 0.115;

  // Chunky stationary brass pawl wedges ringing the iron ratchet band, clicking as each bar passes.
  float pawlN = max(5.0, floor(p_pawls + 0.5));
  float pawlSec = 6.2831853 / pawlN;
  float pawlFold = abs(mod(ang + pawlSec * 0.5, pawlSec) - pawlSec * 0.5);
  vec2 pp = vec2(r * cos(pawlFold), r * sin(pawlFold));
  vec2 ppa = pp - vec2(0.39, 0.0);
  vec2 pba = vec2(0.115, 0.0);
  float ph = clamp(dot(ppa, pba) / max(dot(pba, pba), 1e-5), 0.0, 1.0);
  float pawlD = length(ppa - pba * ph) - mix(0.044, 0.020, ph);

  float bodyD = min(min(drumD, bandD), min(barsD, pawlD));
  float cov = fillw(bodyD, 0.36);
  float glowA = EDGE * 0.32 * p_bloom * halo(max(bodyD, 0.0), 0.10);
  float a = max(cov, glowA);

  // Sequential pawl clack flash whenever one of the four capstan bars aligns with a brass pawl.
  float clickAlign = pow(0.5 + 0.5 * cos(spinAng * 4.0), 3.0);
  float clickPulse = 0.5 + 0.5 * sin(U * 6.2831853 * quarterSteps * 2.0 - 0.5);
  float pitchGain = clamp(p_pitch, 0.65, 1.5);
  float pawlFlash = clickAlign * (0.45 + 0.55 * clickPulse) * (0.7 + 0.3 * pitchGain);

  float isBand = fillw(bandD, 0.38) * (1.0 - fillw(drumD, 0.40));
  float isPawl = fillw(pawlD, 0.36) * (1.0 - fillw(barsD, 0.38));
  float isHub = fillw(hubD, 0.38);
  float isBar = fillw(barsD, 0.36) * (1.0 - fillw(r - 0.38, 0.38));

  // Concentric turned wood grain on the capstan head + polished lantern sweep highlight along the bars.
  float grain = 0.5 + 0.5 * sin(r * 46.0 + spinAng * 2.0);
  vec3 woodCol = mix(c0, c1, 0.22 * (1.0 - grain));
  float barGlint = (1.0 - smoothstep(0.0, 0.07, abs(bp.y))) * smoothstep(0.36, barOuter, r) * (0.45 + 0.5 * clickPulse);
  woodCol = mix(woodCol, c2, clamp(barGlint * isBar * 0.80, 0.0, 0.80));

  // Dark iron ratchet collar (c1) with subtle sequential click sheen and bright clicking brass pawls (c2).
  vec3 ironCol = mix(c1, c2, clamp(pawlFlash * 0.28, 0.0, 0.35));
  vec3 col = mix(woodCol, ironCol, clamp(isBand * (1.0 - isBar * 0.5) + isHub * 0.92, 0.0, 1.0));
  vec3 brassCol = mix(c2, c0, 0.12 * (1.0 - pawlFlash));
  col = mix(col, brassCol, clamp(isPawl * (0.88 + 0.12 * pawlFlash), 0.0, 1.0));

  vec3 haloCol = mix(c0, c2, 0.48 + 0.24 * clickPulse);
  return vec4(mix(haloCol, inked(col, bodyD), cov), a);
}`,
});

/**
 * Crisp notched pawl-clack ripple ring expanding across the iron capstan band and timber deck.
 * c0: primary light ring, c1: outer trailing deck echo, c2: hot brass click tick crest.
 */
export const pawlPulseRing = defineShape({
  name: 'pawl-pulse-ring',
  about: 'A thin notched ring of light expanding outward across the iron capstan band and deck on each pawl click.',
  thin: '',
  params: {
    pawls: 8,
    width: 0.055,
    pitch: 1,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  float halfW = clamp(p_width, 0.028, 0.12);
  float ringRad = 0.72;
  float ringD = abs(r - ringRad) - halfW;

  // Crisp cadence notches mirroring the brass pawls around the ring.
  float pawlN = max(5.0, floor(p_pawls + 0.5));
  float notchWave = 0.5 + 0.5 * cos(ang * pawlN);
  float d = ringD - 0.022 * notchWave;

  float cov = fillw(d, 0.38);
  float glowA = EDGE * 0.44 * p_bloom * halo(max(d, 0.0), 0.11);
  float a = max(cov, glowA);

  float crest = smoothstep(halfW + 0.01, 0.0, abs(r - ringRad));
  float outerSide = smoothstep(ringRad - halfW, ringRad + halfW, r);
  float notchGlint = pow(notchWave, 2.0) * clamp(p_pitch * 0.75, 0.4, 1.0);

  vec3 baseCol = mix(c0, c1, outerSide * 0.35);
  vec3 col = mix(baseCol, c2, clamp(crest * notchGlint * 0.52, 0.0, 0.56));
  vec3 haloCol = mix(c0, c2, 0.25);

  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});
