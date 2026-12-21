import { defineShape } from '../core/define.ts';

/**
 * A pale patch of loose grain lying flat on the ground: an irregular lobed outline, a feathered rim, and a mottled
 * bed dotted with small elongated kernels that catch the light. Everything is in effect units from the middle of the
 * quad, so the patch's nominal radius, feather, kernel size and coverage are the numbers the effect's parameters set.
 * c0 is the bed, c1 the pale kernels and rim, c2 the deeper grain shade.
 */
export const grainPatch = defineShape({
  name: 'grain-patch',
  about: 'A soft-edged, lumpy patch of grains: radius and feather in units, lumps the raggedness, grain the kernel cell size, coverage how thickly kernels fill it, mound the paleness heaped at its middle.',
  params: { radius: 1.7, feather: 0.5, lumps: 0.5, grain: 0.14, coverage: 0.72, mound: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float R = max(p_radius, 0.03);
  float soft = step(0.2, EDGE);
  // The outline wanders with angle alone, so the distance from the centre stays smooth and the lobes scale with R.
  float sd = fract(PLAY * 5.713) * 43.0 + p_phase;
  vec2 seed = vec2(sd * 0.31, sd * 0.67);
  float ang = atan(w.y, w.x);
  vec2 dir = vec2(cos(ang), sin(ang));
  float n1 = vnoise(dir * 1.5 + seed * 0.13);
  float n2 = vnoise(dir * 3.2 - seed * 0.21 + 5.3);
  float n3 = vnoise(dir * 6.4 + seed * 0.09 + 1.7);
  float lump = 0.64 * (n1 - 0.5) + 0.27 * (n2 - 0.5) + 0.09 * (n3 - 0.5);
  float edgeR = R * clamp(0.86 + 1.75 * p_lumps * lump, 0.55, 1.13);
  float r = length(w);
  float d = r - edgeR;
  float duv = d / max(SIZE.y, 0.001);
  // Feathered rim: the whole edge fades over fw either side in a soft theme; a flat theme keeps a solid hard rim
  // (and its ink outline) so no see-through paint lingers there.
  float fw = R * (0.04 + 0.3 * p_feather);
  float fade = 1.0 - smoothstep(-fw, fw, d);
  float body = fillw(duv, 0.35);
  float a = mix(body, body * fade, soft);
  float haloR = fw * 1.6 + 0.04;
  a = max(a, soft * 0.42 * halo(max(d, 0.0), haloR));

  // The mottled bed under the kernels and how far the patch rises toward its middle.
  float scale = max(R, 0.4);
  float mot = 0.62 * vnoise(w * 1.9 / scale + seed * 0.17) + 0.38 * vnoise(w * 4.3 / scale - seed * 0.23 + 2.1);
  float ctr = clamp(1.0 - r / max(edgeR, 0.03), 0.0, 1.0);
  float heap = p_mound * smoothstep(0.0, 0.85, ctr);
  vec3 bed = mix(c0, c1, 0.10 + 0.20 * mot);
  bed = mix(bed, c2, 0.10 + 0.12 * mot);

  // Kernels: one jittered, turned grain in every cell that the coverage keeps. The grid sways slowly round a tiny
  // circle so it loops seamlessly; each kernel twinkles a whole number of times per loop.
  float gs = max(p_grain, 0.02);
  vec2 gc = w / gs + 0.12 * vec2(cos(6.2831853 * U), sin(6.2831853 * U));
  vec2 cell = floor(gc);
  vec2 f = fract(gc) - 0.5;
  float h1 = hash21(cell + seed);
  float h2 = hash21(cell * 1.31 + seed + vec2(17.3, 4.1));
  float h3 = hash21(cell * 0.73 + seed + vec2(9.7, 23.1));
  float h4 = hash21(cell * 2.17 + seed + vec2(31.5, 7.9));
  float h5 = hash21(cell * 0.57 + seed + vec2(13.9, 41.3));
  float h6 = hash21(cell * 1.91 + seed + vec2(27.7, 19.5));
  float h7 = hash21(cell * 1.13 + seed + vec2(7.3, 29.9));
  float present = step(1.0 - p_coverage, h1);
  vec2 c = f - (vec2(h2, h3) - 0.5) * 0.44;
  c = rot2((h4 - 0.5) * 3.1) * c;
  float kr = length(c * vec2(1.0, 0.72)) - (0.22 + 0.12 * h5);
  float kern = 1.0 - smoothstep(-0.05, 0.05, kr);
  kern = mix(kern, step(kr, 0.0), step(0.0001, PIXEL));
  float ring = smoothstep(0.0, 0.10, kr) * (1.0 - smoothstep(0.08, 0.30, kr));
  float cyc = 1.0 + floor(h6 * 2.0);
  float twk = 0.5 + 0.5 * sin(6.2831853 * (U * cyc + h1));
  // Roughly half the kernels are pale (c1 accent), the rest deep grain shade (c2 secondary), so the bed reads
  // as mixed light and dark grains rather than one flat tone.
  vec3 paleK = mix(c1, c0, 0.16 * h5);
  vec3 deepK = mix(c2, c0, 0.14 * h5);
  vec3 kernCol = mix(paleK, deepK, step(0.55, h7)) * (0.82 + 0.24 * twk);
  vec3 col = mix(bed, kernCol, present * kern);
  col *= 1.0 - 0.20 * present * ring * (1.0 - kern);
  col = mix(col, mix(c1, c0, 0.45), heap * 0.5);
  col *= 0.88 + 0.22 * smoothstep(0.05, 0.85, ctr);
  // Outside the rim in a soft theme the halo keeps the pale smooth colour, never the kernel pattern.
  vec3 pale = mix(c1, c0, 0.35);
  float inside = smoothstep(-fw * 0.5, fw * 0.5, -d);
  col = mix(mix(col, pale, 0.65), col, mix(1.0, inside, soft));
  return vec4(inked(col, duv), a);
}`,
});
