import { defineShape } from '../core/define.ts';

// Top view of the round wooden hatch the camouflage hides: vertical planks, a dark seam around the
// lid, a riveted iron band and worn grain. Used as the flat-host drawing of the solid trapdoor lid.
export const hatchLid = defineShape({
  name: 'bark-camo-hatch-lid',
  about: 'Top view of a round wooden hatch: five planks, dark seams, a riveted iron band and a dark rim gap.',
  params: { planks: 5, seam: 0.05, band: 0.8, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float d = r - 0.92;
  // Planks run across the lid; each board has its own tone and a dark caulked seam.
  float bx = (uv.x * 0.5 + 0.5) * p_planks;
  float bi = floor(bx);
  float wob = (vnoise(vec2(bi * 7.3 + p_phase, uv.y * 1.7 + bi)) - 0.5) * 0.09;
  float edge = abs(fract(bx + wob) - 0.5) * 2.0;
  float seam = smoothstep(1.0 - p_seam * 2.8, 1.0, edge);
  float grain = fbm(vec2(uv.x * 8.5 + bi * 3.1 + p_phase, uv.y * 2.4 + bi * 0.7));
  float rings = vnoise(vec2(uv.x * 24.0 + bi * 5.0, uv.y * 3.2 + p_phase));
  float tone = hash21(vec2(bi + p_phase, 3.0));
  vec3 wood = mix(c0 * 0.78, c0, 0.5 + 0.5 * grain);
  wood = mix(wood, c1, 0.14 + 0.26 * tone);
  wood *= 0.84 + 0.2 * grain + 0.06 * rings;
  wood *= 1.0 - 0.34 * smoothstep(0.55, 0.82, edge);
  wood = mix(wood, c1 * 0.42, seam * 0.85);

  // Wide iron band with a row of rivets, and a shadow it casts on the planks inside it.
  float band = smoothstep(p_band - 0.02, p_band + 0.01, r) * (1.0 - smoothstep(0.86, 0.895, r));
  float rivet = step(0.66, hash21(vec2(floor(ang * 6.2 + 3.2), 5.0 + p_phase)));
  float ironN = vnoise(vec2(ang * 7.5, r * 26.0 + p_phase));
  vec3 iron = mix(c1 * 0.5, c2, 0.36 + 0.5 * ironN + 0.18 * rivet);
  iron *= 0.72 + 0.3 * vnoise(vec2(uv.x * 19.0, uv.y * 19.0));
  vec3 col = mix(wood, iron, band);
  col *= 1.0 - 0.36 * smoothstep(p_band - 0.16, p_band - 0.03, r) * (1.0 - band);

  // Dark gap around the hatch rim, then the lid edge itself.
  col = mix(col, c1 * 0.34, smoothstep(0.92, 0.935, r));
  float cover = fillw(r - 0.955, 0.5);
  return vec4(inked(col, d * 2.2), cover);
}`,
});

// Top view of the iron pull on the hatch: a thick ring loop on a small boss, with a bright glint
// on its near side. Used as the flat-host drawing of the solid pull knob.
export const hatchPull = defineShape({
  name: 'bark-camo-hatch-pull',
  about: 'Top view of an iron ring pull with a dark loop, a pivot boss and a bright glint.',
  params: { ring: 0.6, w: 0.15, boss: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ringD = abs(r - p_ring) - p_w;
  float bossD = r - p_boss;
  float d = min(ringD, bossD);
  float around = atan(uv.y, uv.x);
  float metal = 0.5 + 0.5 * sin(around - 0.9 + 2.4 * (r - p_ring));
  vec3 col = mix(c1 * 0.5, c0, 0.3 + 0.62 * smoothstep(-0.1, 0.15, uv.y));
  col = mix(col, c2, 0.72 * smoothstep(0.3, 0.95, metal) * smoothstep(0.0, p_boss, r));
  col = mix(col, c1 * 0.38, smoothstep(p_boss * 0.62, p_boss * 0.15, r) * 0.75);
  col *= 0.86 + 0.22 * vnoise(uv * 9.0 + r * 4.0);
  return vec4(inked(col, d * 2.4), fillw(d, 0.36));
}`,
});

// The bark-and-leaf camouflage mat lying over the hatch, with a ragged mat outline, bark plates,
// lichen and leaf patches, and the peel front that sweeps left to right revealing what is beneath.
export const barkCamo = defineShape({
  name: 'bark-camo-mat',
  about: 'A thick ragged camouflage mat of bark plates, lichen and leaf litter, peeling back from the left edge.',
  params: { reveal: 0, coverage: 0.62, curl: 0.62, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float phase = p_phase;

  // Ragged bark mat outline: a little larger than the hatch it hides, with leaf points around the rim.
  float angN = vnoise(vec2(ang * 2.1 + phase, 2.7));
  float tooth = vnoise(vec2(ang * 5.3 - phase * 1.7, 6.1));
  float edgeR = 0.9 + 0.08 * (angN - 0.5) + 0.04 * (tooth - 0.5) + 0.025 * sin(ang * 11.0 + phase * 3.0);
  float dEdge = r - edgeR;

  // The peel front crosses the hatch from left to right, torn and frayed like splitting bark.
  float fn = vnoise(vec2(uv.y * 4.6 + phase * 2.3, 1.7)) - 0.5;
  float fn2 = vnoise(vec2(uv.y * 12.5 - phase, 4.1)) - 0.5;
  float fray = sin(uv.y * 22.0 + phase * 5.0) * 0.014;
  float front = -1.22 + 2.46 * p_reveal + 0.15 * fn + 0.05 * fn2 + fray;
  float dPeel = uv.x - front;
  float dCov = max(dEdge, -dPeel);

  // Bark plates: long raised ridges with dark cracks between them.
  float plate = fbm(vec2(uv.x * 6.6 + phase, uv.y * 2.1 + phase * 0.6));
  float grain = vnoise(vec2(uv.x * 15.0 + phase * 3.0, uv.y * 4.8));
  float ridge = smoothstep(0.28, 0.7, plate * 0.84 + grain * 0.16);
  float crack = 1.0 - smoothstep(0.0, 0.11, abs(grain - 0.47));
  float split = 1.0 - smoothstep(0.0, 0.075, abs(vnoise(vec2(uv.x * 8.4 + phase, uv.y * 1.55)) - 0.5));
  vec3 col = mix(c0 * 0.74, c1 * 1.02, ridge);
  col *= 0.82 + 0.18 * grain;
  col *= 1.0 - 0.4 * crack - 0.32 * split;

  // Camouflage lichen and moss patches, thicker as the coverage grows.
  float mottle = vnoise(uv * 2.3 + phase * 1.9) * 0.62 + vnoise(uv * 4.9 - phase) * 0.38;
  float mossPatch = smoothstep(0.62 - 0.28 * p_coverage, 0.76 - 0.28 * p_coverage, mottle);
  vec3 moss = mix(c2, c1, 0.3 + 0.45 * grain);
  col = mix(col, moss, mossPatch * 0.62);

  // Little pressed leaves scattered through the camouflage.
  vec2 st = uv * 3.6 + vec2(phase * 1.3, 0.7);
  for (int i = 0; i < 2; i++) {
    vec2 cell = floor(st);
    float h = hash21(cell + float(i) * 13.7 + phase);
    vec2 q = rot2(6.28 * h) * (fract(st) - 0.5);
    float leaf = max(abs(q.y + 0.05 * sin(q.x * 9.0)), abs(q.x) * 0.78 + abs(q.y) - 0.26) - 0.06;
    float on = step(h, p_coverage * 0.66);
    vec3 leafCol = mix(c2, c1, 0.3 + 0.5 * hash21(cell + float(i) + 4.1));
    col = mix(col, leafCol, fillw(leaf * 1.6, 0.16) * on * 0.85);
    st = st * 1.63 + vec2(3.3, 5.1);
  }

  // The lifted lip of the peel front: pale inner bark curling up, with a dark tuck just behind it.
  float lipW = 0.07 + 0.085 * p_curl;
  float lip = step(0.0, dPeel) * (1.0 - smoothstep(lipW * 0.65, lipW, dPeel));
  vec3 pale = mix(c2, c1, 0.4) * (0.86 + 0.28 * ridge);
  col = mix(col, pale, lip * 0.88);
  float tuck = smoothstep(0.0, lipW * 0.55, dPeel - lipW) * (1.0 - smoothstep(lipW * 1.35, lipW * 2.4, dPeel));
  col *= 1.0 - 0.42 * tuck;

  // Dark thickness along the outer side of the mat.
  col *= 1.0 - 0.36 * smoothstep(-0.09, 0.0, dEdge);

  return vec4(inked(col, dCov * 1.8), fillw(dCov, 0.3));
}`,
});
