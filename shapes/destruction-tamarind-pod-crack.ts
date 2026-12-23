// Custom shapes for destruction.tamarind-pod-crack: plump curved 3-lobed tamarind shell halves,
// connected glossy inner pulp with delicate snapping strands, and a jagged hairline ridge fracture seam.
import { defineShape } from '../core/define.ts';

/**
 * One plump, curved, 3-lobed half of a brittle tamarind pod shell (upper when p_side > 0, lower when p_side < 0).
 * Uses a smooth rounded bean-capsule SDF modulated by 3 organic seed bulges so ends are always round and organic.
 * Colour roles: c0 outer ridged dry shell, c1 inner hollow lining & lobe grooves, c2 brittle fractured edge trim.
 */
export const tamarindHalf = defineShape({
  name: 'tamarind-half',
  about: 'One plump curved 3-lobed half of a tamarind pod shell with outer husk (c0), lobe grooves (c1) and fracture edge (c2).',
  params: { side: 1, curl: 0.35, open: 1, bloom: 0.7 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float s = max(p_open, 0.001);
  vec2 q = uv / s;
  float side = p_side >= 0.0 ? 1.0 : -1.0;

  // Gently arched organic bean-pod curve.
  float arch = p_curl * 0.36 * (1.0 - q.x * q.x * 1.1);
  float ly = q.y - arch;

  // Rounded 3-lobed tamarind pod SDF: smooth capsule with three plump seed bulges at x = -0.45, 0.0, +0.45.
  float lobeWave = 0.8 + 0.2 * cos(clamp(q.x, -0.78, 0.78) * 9.424778);
  float cx = clamp(q.x, -0.52, 0.52);
  float dPod = length(vec2((q.x - cx) * 1.15, ly)) - 0.34 * lobeWave;

  // Organic jagged fracture seam along the pod's middle ridge (ly = 0).
  float seamJit = 0.03 * sin(q.x * 18.0 + 0.7) + 0.016 * cos(q.x * 31.0);
  float dCut = side > 0.0 ? (seamJit - ly) : (ly - seamJit);
  float dHalf = max(dPod, dCut);

  float visible = step(1.1 * px, s);
  float solidCov = fillw(dHalf * s, 0.16) * visible;
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float bloomCov = EDGE * 0.26 * p_bloom * halo(max(dHalf * s, 0.0), 0.18) * edgeFade * visible;
  float cover = max(solidCov, bloomCov);

  // Subtle fibrous shell ridges and shadow creases between seed chambers.
  float pinch = clamp(1.0 - lobeWave, 0.0, 1.0) * 3.8;
  float ridgeGrain = 0.5 + 0.5 * sin(q.x * 24.0 + ly * 16.0);
  float seamEdge = 1.0 - smoothstep(0.0, 0.07, abs(ly - seamJit));
  float rimShadow = smoothstep(0.02, 0.28, side * ly);

  vec3 shellRgb = mix(c0, c1, clamp(pinch * 0.52 + (1.0 - rimShadow) * 0.28 + ridgeGrain * 0.12, 0.0, 0.85));
  shellRgb = mix(shellRgb, c2, clamp(seamEdge * 0.8, 0.0, 1.0));

  float inkD = dHalf * s * max(1.0, 0.1 / 0.14);
  vec3 inkedRgb = inked(shellRgb, inkD);
  vec3 finalRgb = mix(c0, inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * Connected glossy 3-lobed inner tamarind pulp with delicate short sticky fibres stretching briefly in the opening gap
 * (strictly bounded inside the pod's gap so strands never poke past the shell halves).
 * Colour roles: c0 rich inner pulp & seed chambers, c1 sticky pulp fibres, c2 wet glossy specular sheen.
 */
export const pulpCore = defineShape({
  name: 'pulp-core',
  about: 'Connected plump 3-lobed inner tamarind pulp (c0) with delicate sticky strands (c1) and wet glossy sheen (c2).',
  params: { stretch: 0.35, threads: 4, curl: 0.35, open: 1, bloom: 0.8 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float s = max(p_open, 0.001);
  vec2 q = uv / s;

  float arch = p_curl * 0.36 * (1.0 - q.x * q.x * 1.1);
  float ly = q.y - arch;

  // Connected plump 3-lobed tamarind pulp body (smooth rounded bean pulp with 3 glossy seed bulges).
  float lobeWave = 0.76 + 0.24 * cos(clamp(q.x, -0.68, 0.68) * 9.424778);
  float cx = clamp(q.x, -0.44, 0.44);
  float dPulp = length(vec2((q.x - cx) * 1.18, ly * 1.18)) - 0.25 * lobeWave;

  // Delicate curved sticky threads stretching briefly inside the opening gap (bounded strictly inside +/- strandH).
  float count = clamp(floor(p_threads + 0.5), 2.0, 7.0);
  float nx = (q.x / 0.52) * 0.5 + 0.5;
  float cellU = fract(clamp(nx, 0.0, 0.9999) * count);
  float bend = 0.04 * sin(ly * 7.5 + floor(clamp(nx, 0.0, 0.9999) * count) * 2.1);
  float strandX = (cellU - 0.5) * (1.04 / count) + bend;
  float strandH = min(0.42, max(0.05, p_stretch * 0.46));
  float waist = 0.014 + 0.022 * pow(abs(ly) / max(strandH, 0.05), 1.8);
  float dStrands = max(abs(strandX) - max(waist, 0.65 * PIXEL), max(abs(ly) - strandH, abs(q.x) - 0.52));

  float visible = step(1.1 * px, s);
  float pulpCov = fillw(dPulp * s, 0.16) * visible;
  float strandCov = fillw(dStrands * s, 0.09) * visible * step(0.1, p_stretch);
  float solidCov = max(pulpCov, strandCov);

  float dAll = min(dPulp, dStrands);
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float bloomCov = EDGE * 0.34 * p_bloom * halo(max(dPulp * s, 0.0), 0.2) * edgeFade * visible;
  float cover = max(solidCov, bloomCov);

  // Wet glossy specular highlight crest across the upper half of each plump pulp bulge.
  float gloss = smoothstep(0.01, 0.13, ly) * (1.0 - smoothstep(-0.11, -0.02, dPulp)) * pulpCov;
  float seedShadow = (1.0 - smoothstep(-0.14, 0.08, ly)) * pulpCov;
  vec3 pulpRgb = mix(c0, c1, seedShadow * 0.35);
  pulpRgb = mix(pulpRgb, c2, clamp(gloss * 0.88, 0.0, 1.0));
  float strandPick = clamp(strandCov * (1.0 - pulpCov * 0.9), 0.0, 1.0);
  vec3 solidRgb = mix(pulpRgb, mix(c1, c2, 0.42), strandPick);

  float inkD = dPulp * s * max(1.0, 0.1 / 0.14);
  vec3 inkedRgb = inked(solidRgb, inkD);
  vec3 finalRgb = mix(c0, inkedRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A crisp jagged hairline crack zipping along the arched ridge of the tamarind pod before it snaps open.
 * Colour roles: c0 accent crack beam, c1 hot core centre, c2 primary flare tips.
 */
export const fractureSeam = defineShape({
  name: 'fracture-seam',
  about: 'A jagged hairline crack running across the arched pod shell ridge before the split.',
  params: { progress: 1, width: 0.08, curl: 0.35, bloom: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float arch = p_curl * 0.36 * (1.0 - uv.x * uv.x * 1.1);
  float zig = 0.032 * sin(uv.x * 18.0 + 0.7) + 0.016 * cos(uv.x * 31.0);
  float seamY = arch + zig;

  float halfLen = 0.78 * clamp(p_progress, 0.0, 1.0);
  float w = max(p_width * 0.5, 0.85 * PIXEL);
  float endTaper = clamp(1.0 - pow(abs(uv.x) / max(halfLen, 0.01), 3.0), 0.0, 1.0);
  float dLine = max(abs(uv.y - seamY) - w * (0.25 + 0.75 * endTaper), abs(uv.x) - halfLen);

  float visible = step(0.8 * px, p_width * 0.5) * step(0.05, p_progress);
  float solidCov = fillw(dLine, max(p_width * 1.8, 0.1)) * visible;
  float edgeFade = 1.0 - smoothstep(0.84, 1.0, length(uv));
  float bloomCov = EDGE * 0.55 * p_bloom * halo(max(dLine, 0.0), p_width * 2.0 + 0.08) * edgeFade * visible;
  float cover = max(solidCov, bloomCov);

  float coreBand = clamp(1.0 - abs(uv.y - seamY) / max(w, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(abs(uv.x) / max(halfLen, 0.01), 0.0, 1.0) * 0.55);
  col = mix(col, c1, coreBand * 0.85);
  vec3 finalRgb = mix(c0, col, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
