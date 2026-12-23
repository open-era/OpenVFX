// Pale fungal mat and its pulse rings: an organic pale mycelium patch with soft creases, pale cushions, glowing
// veins and a travelling light wave (fungalMat), plus expanding broken pulse rings of pale light (fungalPulse).
import { defineShape } from '../core/define.ts';

export const fungalMat = defineShape({
  name: 'fungal-mat',
  about:
    'A pale, lobed velvety fungal mat lying on the ground (c0 pale body, c1 deep creases, c2 luminous veins, rim and wave). ' +
    'U runs 0..1 over the mat cycle; p_pulses sets how many pulse waves cross it, p_lobes its edge scalloping and ' +
    'p_density its mottled richness. p_solid 1 draws crisp flat patches for flat themes.',
  params: {
    /** Scalloping of the mat edge and puffed lobe irregularity, 0.3..1.8. */
    lobes: 1,
    /** Mottled fold, cushion and vein richness, 0.35..1.75. */
    density: 1,
    /** Whole number of pulse cycles across the layer, 1..3. */
    pulses: 2,
    /** Per-play seed phase, 0..1. */
    phase: 0,
    /** 1 for flat themes with no translucent paint, 0 for soft velvety paint. */
    solid: 0,
  },
  glsl: `float matSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float matLobe(vec2 p, float rad, float seed, float wob) {
  vec2 d = normalize(p + vec2(1e-5, 2e-5));
  float a = vnoise(d * 1.9 + seed);
  float b = vnoise(d * 3.7 - seed * 1.7 + 4.1);
  return length(p) - rad * (1.0 + wob * (0.65 * (a - 0.5) + 0.35 * (b - 0.5)));
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  if (r > 0.97) return vec4(0.0);

  float lp = clamp(p_lobes, 0.3, 1.8);
  float dens = clamp((p_density - 0.35) / 1.4, 0.0, 1.0);
  float ph = fract(U * max(1.0, floor(p_pulses + 0.5)));
  float breath = 0.5 + 0.5 * cos(ph * TURN);
  float pseed = fract(p_phase);
  vec2 sOff = vec2(fract(pseed * 13.71 + 0.13), fract(pseed * 7.19 + 0.57));

  // Domain warp breaks radial symmetry into an asymmetric sprawling patch.
  vec2 warp = vec2(vnoise(uv * 2.3 + sOff * 9.0), vnoise(uv * 2.3 - sOff * 7.3 + 3.1)) - 0.5;
  vec2 wuv = uv + warp * (0.10 + 0.07 * lp);

  // Founding central colony with eight soft-merged satellite lobes for a sprawling carpet silhouette.
  float d = length(wuv) - (0.34 + 0.04 * dens);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 2.71 + 1.3, fract(pseed * 31.7) * 9.0 + 0.5));
    float h2 = hash21(vec2(fi * 4.13 + 0.7, fract(pseed * 19.3) * 7.0 + 0.25));
    float ang = (fi + (h1 - 0.5) * 0.62) * (TURN / 8.0) + pseed * TURN;
    vec2 c = vec2(cos(ang), sin(ang)) * (0.22 + 0.15 * h2);
    float rad = 0.14 + 0.09 * h1 + 0.03 * dens;
    d = matSmin(d, matLobe(wuv - c, rad, h2 * 11.3 + fi * 1.7, 0.25 + 0.18 * lp), 0.09 + 0.05 * lp);
  }

  // Scalloped fuzzy margin, kept inside the quad.
  float nEdge = vnoise(uv * 8.5 + sOff * 5.0) - 0.5;
  float nEdge2 = vnoise(uv * 17.0 - sOff * 3.0 + 2.3) - 0.5;
  d -= (nEdge * 0.052 + nEdge2 * 0.020) * lp;
  d = max(d, r - 0.93);
  if (d > 0.11) return vec4(0.0);

  float nBroad = fbm(wuv * 3.1 + sOff * 8.0);
  float nMed = vnoise(wuv * 7.3 - sOff * 6.0 + 1.7);
  float nFine = vnoise(uv * 15.0 + sOff * 12.0);
  float nVelvet = vnoise(uv * 27.0 - sOff * 9.0 + 4.2);
  float foldNoise = 0.56 * nBroad + 0.44 * nMed;
  float fw = mix(0.20, 0.04, S);
  float crease = 1.0 - smoothstep(0.47 - 0.5 * fw, 0.47 + 0.5 * fw, foldNoise);
  float mottle = (1.0 - smoothstep(0.28, 0.56, foldNoise));
  float pillow = clamp(0.46 * nMed + 0.36 * nFine + 0.18 * nVelvet, 0.0, 1.0);
  float cushion = smoothstep(0.55, 0.73, pillow);

  // Ridged mycelial veins and faint radial strands that brighten with each breath.
  float rid = 1.0 - abs(2.0 * vnoise(wuv * 5.0 + sOff * 11.0 + vec2(1.3, 4.1)) - 1.0);
  float rid2 = 1.0 - abs(2.0 * vnoise(wuv * 9.0 - sOff * 4.0 + vec2(3.7, 0.9)) - 1.0);
  float vein = max(smoothstep(mix(0.78, 0.84, S), 0.97, rid), 0.65 * smoothstep(0.86, 0.98, rid2));
  float ang = atan(uv.y, uv.x);
  float strand = pow(max(0.0, cos(ang * 8.0 + (vnoise(uv * 2.6 + sOff * 4.0) - 0.5) * 5.0)), 8.0);
  strand *= smoothstep(0.05, 0.30, r) * (1.0 - smoothstep(0.62, 0.86, r));
  float veins = clamp(max(vein, 0.55 * strand), 0.0, 1.0);

  // Expanding pulse wave flushing outward through the mat, fading in at the core and out at the rim.
  float rn = clamp(r / 0.86, 0.0, 1.15);
  float eWave = 1.0 - (1.0 - ph) * (1.0 - ph);
  float waveR = mix(0.06, 1.03, 0.40 * ph + 0.60 * eWave);
  float band = halo(abs(rn - waveR), 0.24 + 0.14 * ph) * smoothstep(0.0, 0.10, ph) * (1.0 - smoothstep(0.78, 1.0, ph));
  float flush = clamp(band * (0.65 + 0.35 * dens), 0.0, 1.0);

  float rim = smoothstep(-0.10, -0.015, d);

  // Pale body c0, deep creases c1, luminous veins, rim and wave c2; flat themes keep crisper, stronger accents.
  vec3 col = mix(c0, c1, clamp(0.24 + 0.62 * crease + 0.30 * mottle * (0.4 + 0.6 * dens) + 0.10 * (1.0 - nFine), 0.0, 0.95));
  col = mix(col, c0, clamp(0.55 * cushion * (0.35 + 0.65 * crease), 0.0, 0.8));
  col = mix(col, c2, clamp(veins * (0.36 + 0.64 * breath) * (0.75 + 0.25 * dens) * mix(1.0, 1.15, S), 0.0, 0.9));
  col = mix(col, mix(c2, c1, 0.35), clamp(rim * mix(0.55 + 0.45 * breath, 0.85, S), 0.0, 0.95));
  col = mix(col, c2, clamp(flush * mix(0.42 + 0.10 * dens, 0.68, S), 0.0, 0.82));
  col *= mix((0.80 + 0.20 * breath) * (0.90 + 0.20 * nFine), 1.0, S);

  float cov = fillw(d, 0.55);
  float fuzz = (1.0 - S) * EDGE * 0.42 * halo(max(d, 0.0), 0.07) * (0.55 + 0.45 * nFine) * (0.8 + 0.2 * breath);
  float a = mix(clamp(cov * 0.97 + fuzz, 0.0, 1.0), cov, S);
  if (a <= 0.004) return vec4(0.0);
  return vec4(inked(col, d), a);
}`,
});

export const fungalPulse = defineShape({
  name: 'fungal-pulse',
  about:
    'Broken organic pulse rings expanding outward over the ground (c0 pale crest, c1 soft halo, c2 trailing echo). ' +
    'U runs 0..1 over one pulse cycle; p_width sets band thickness, p_lobes the angular wander, p_solid 1 draws crisp ' +
    'flat bands.',
  params: {
    /** Half-thickness of the pulse band in uv, 0.012..0.16. */
    width: 0.10,
    /** Angular wander and arc breaking of the rings, 0.3..1.8. */
    lobes: 1,
    /** Per-play seed phase, 0..1. */
    phase: 0,
    /** 1 for flat themes with crisp bands, 0 for soft luminous paint. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  if (r > 0.985) return vec4(0.0);
  float lp = clamp(p_lobes, 0.3, 1.8);
  float wBase = max(0.012, p_width);
  float pseed = fract(p_phase);
  vec2 dir = normalize(uv + vec2(1e-5, 2e-5));
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float ph = fract(U - fi * 0.20);
    float env = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.72, 1.0, ph));
    float live = step(0.001, env);
    float e = 1.0 - (1.0 - ph) * (1.0 - ph);
    float rr = mix(0.12, 0.78, 0.36 * ph + 0.64 * e);
    float wob = (vnoise(dir * 2.0 + vec2(pseed * 5.7, pseed * 3.1) + ph * 0.6) - 0.5) * 0.10
              + (vnoise(dir * 4.6 - vec2(pseed * 4.1, pseed * 6.3) + 2.7) - 0.5) * 0.04;
    wob *= lp * (0.5 + 0.5 * ph);
    float rw = r - rr - wob;
    float seg = vnoise(dir * 2.6 + vec2(pseed * 9.1, pseed * 2.3) + ph * 1.4 + fi * 3.7);
    float arc = smoothstep(0.15, 0.45, seg);
    float halfW = max(wBase * (1.25 - 0.45 * ph) * env * (i == 0 ? 1.0 : 0.45) * mix(0.35, 1.0, arc), 0.002);
    float bd = abs(rw) - halfW;
    float cov = fillw(bd, 0.3);
    float glow = (1.0 - S) * EDGE * 0.78 * env * halo(max(bd, 0.0), 0.07 + halfW * 2.0) * (0.55 + 0.45 * arc) * (i == 0 ? 1.0 : 0.42);
    float a = mix(clamp(max(cov, cov * 0.82 + glow), 0.0, 1.0), cov, S) * live;
    float edgeT = clamp(abs(rw) / max(halfW * 1.9, 1e-4), 0.0, 1.0);
    vec3 col = i == 0 ? mix(c0, c1, edgeT) : mix(c2, c1, smoothstep(0.0, 0.75, edgeT) * 0.6);
    if (bd > 0.0) col = mix(col, c1, i == 0 ? 0.85 : 0.7);
    float inkD = bd * max(1.0, 0.22 / max(halfW, 0.002));
    col = inked(col, inkD);
    acc = acc * (1.0 - a) + col * a;
    accA = accA + a * (1.0 - accA);
  }
  if (accA <= 0.004) return vec4(0.0);
  return vec4(acc / max(accA, 1e-4), clamp(accA, 0.0, 1.0));
}`,
});
