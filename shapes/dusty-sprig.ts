import { defineShape } from '../core/define.ts';

/**
 * Foliage layout shared by the leaf and settled-dust shapes. The same blades, positions and sizes are written into
 * both shaders and into `leafContains`, so powder always sits exactly on the leaves the dust lands on.
 */
interface LeafLayout {
  base: readonly [number, number];
  dir: readonly [number, number];
  len: number;
  wid: number;
  curl: number;
  tone: number;
}

const LEAVES: readonly LeafLayout[] = [
  { base: [-0.2527, -0.5197], dir: [-0.5519, 0.8339], len: 0.672, wid: 0.1722, curl: 0.0294, tone: 0 },
  { base: [-0.2885, -0.5938], dir: [-0.5526, 0.8334], len: 0.6048, wid: 0.1596, curl: -0.0252, tone: 0.12 },
  { base: [-0.146, -0.3275], dir: [-0.364, 0.9314], len: 0.7392, wid: 0.1806, curl: -0.0336, tone: 1 },
  { base: [-0.071, -0.2113], dir: [-0.2974, 0.9548], len: 0.7056, wid: 0.1722, curl: 0.0336, tone: 0.85 },
  { base: [0.0446, -0.0536], dir: [-0.1122, 0.9937], len: 0.672, wid: 0.1638, curl: -0.0294, tone: 0.95 },
  { base: [0.1728, 0.0981], dir: [0.1147, 0.9934], len: 0.6048, wid: 0.1512, curl: 0.0252, tone: 1 },
  { base: [0.356, 0.2844], dir: [0.7295, 0.6839], len: 0.5208, wid: 0.1302, curl: 0.0168, tone: 1 },
];

/** Whether a point in the sprig shape's own uv space lies on any leaf blade. Used to land falling dust on them. */
export function leafContains(ux: number, uy: number): boolean {
  for (const leaf of LEAVES) {
    const rx = ux - leaf.base[0];
    const ry = uy - leaf.base[1];
    const sn = (rx * leaf.dir[0] + ry * leaf.dir[1]) / leaf.len;
    if (sn >= 0 && sn <= 1) {
      const sc = Math.min(1, Math.max(0, sn));
      const hw = leaf.wid * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(sc, 0.68)), 0), 0.9);
      const lat = rx * -leaf.dir[1] + ry * leaf.dir[0] - leaf.curl * Math.sin(Math.PI * sc);
      if (Math.abs(lat) <= hw) return true;
    }
  }
  return false;
}

/** A leafy sprig: a curved twig carrying seven veined leaves, two shaded behind five lit blades. */
export const leafSprig = defineShape({
  name: 'leaf-sprig',
  about: 'A curved twig carrying seven veined leaves, two shaded behind five lit blades.',
  params: { part: -1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 LB[7]; vec2 LD[7]; float LL[7]; float LW[7]; float LC[7]; float LT[7];
  LB[0] = vec2(-0.2527, -0.5197); LD[0] = vec2(-0.5519, 0.8339); LL[0] = 0.672; LW[0] = 0.1722; LC[0] = 0.0294; LT[0] = 0.0;
  LB[1] = vec2(-0.2885, -0.5938); LD[1] = vec2(-0.5526, 0.8334); LL[1] = 0.6048; LW[1] = 0.1596; LC[1] = -0.0252; LT[1] = 0.12;
  LB[2] = vec2(-0.146, -0.3275); LD[2] = vec2(-0.364, 0.9314); LL[2] = 0.7392; LW[2] = 0.1806; LC[2] = -0.0336; LT[2] = 1.0;
  LB[3] = vec2(-0.071, -0.2113); LD[3] = vec2(-0.2974, 0.9548); LL[3] = 0.7056; LW[3] = 0.1722; LC[3] = 0.0336; LT[3] = 0.85;
  LB[4] = vec2(0.0446, -0.0536); LD[4] = vec2(-0.1122, 0.9937); LL[4] = 0.672; LW[4] = 0.1638; LC[4] = -0.0294; LT[4] = 0.95;
  LB[5] = vec2(0.1728, 0.0981); LD[5] = vec2(0.1147, 0.9934); LL[5] = 0.6048; LW[5] = 0.1512; LC[5] = 0.0252; LT[5] = 1.0;
  LB[6] = vec2(0.356, 0.2844); LD[6] = vec2(0.7295, 0.6839); LL[6] = 0.5208; LW[6] = 0.1302; LC[6] = 0.0168; LT[6] = 1.0;
  vec2 ST[8]; float SR[8];
  ST[0] = vec2(-0.4, -0.8748); SR[0] = 0.0319;
  ST[1] = vec2(-0.3311, -0.6907); SR[1] = 0.0289;
  ST[2] = vec2(-0.2491, -0.5127); SR[2] = 0.0259;
  ST[3] = vec2(-0.1542, -0.341); SR[3] = 0.0229;
  ST[4] = vec2(-0.0462, -0.1754); SR[4] = 0.0199;
  ST[5] = vec2(0.0749, -0.0159); SR[5] = 0.0169;
  ST[6] = vec2(0.2089, 0.1373); SR[6] = 0.0139;
  ST[7] = vec2(0.356, 0.2844); SR[7] = 0.0109;
  float dStem = 1.0;
  vec3 colour = vec3(0.0);
  if (p_part < 0.5) {
    for (int j = 0; j < 7; j++) {
      vec2 pa = uv - ST[j];
      vec2 ba = ST[j + 1] - ST[j];
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
      float d = length(pa - ba * h) - mix(SR[j], SR[j + 1], h);
      dStem = min(dStem, d);
    }
    vec3 stemCol = mix(c1, c0, 0.18 + 0.22 * smoothstep(-0.85, 0.55, uv.y));
    colour = inked(stemCol, dStem);
  }
  float dAll = dStem;
  if (p_part < -0.5 || p_part > 0.5) {
    for (int i = 0; i < 7; i++) {
      float g = i <= 1 ? 1.0 : i <= 3 ? 2.0 : i <= 5 ? 3.0 : 4.0;
      float keep = p_part < -0.5 ? 1.0 : step(abs(g - p_part), 0.5);
      vec2 D = LD[i];
      vec2 Pn = vec2(-D.y, D.x);
      vec2 dx = uv - LB[i];
      float sn = dot(dx, D) / LL[i];
      float sc = clamp(sn, 0.0, 1.0);
      float hw = LW[i] * pow(max(sin(3.1415927 * pow(sc, 0.68)), 0.0), 0.9);
      float lat = dot(dx, Pn) - LC[i] * sin(3.1415927 * sc);
      float d = max(abs(lat) - hw, max(-sn, sn - 1.0) * LL[i]);
      float cov = fillw(d, 0.12) * keep;
      float tone = LT[i];
      float sgn = Pn.y >= 0.0 ? 1.0 : -1.0;
      float up = clamp(lat * sgn / max(hw, 0.02), -1.0, 1.0);
      float lit = smoothstep(-0.75, 0.65, up);
      float tipLit = smoothstep(0.15, 1.0, sc);
      vec3 front = mix(c1, c0, clamp(0.12 + 0.68 * lit + 0.22 * tipLit, 0.0, 1.0));
      vec3 back = mix(c1, c2, clamp(0.10 + 0.74 * lit + 0.10 * tipLit, 0.0, 1.0));
      vec3 leaf = mix(front, back, 1.0 - tone);
      float ribW = 0.011 * (1.0 - 0.55 * sc);
      float dRib = max(abs(lat) - ribW, max(0.02 - sn, sn - 0.97) * LL[i]);
      float ribMask = 1.0 - smoothstep(-0.003, 0.003, dRib);
      float phases = sc * LL[i] * 10.5 - abs(lat) * 6.2;
      float veinD = (abs(fract(phases) - 0.5) - 0.05) / 12.2;
      float veinMask = (1.0 - smoothstep(-0.002, 0.002, veinD)) * smoothstep(0.10, 0.22, sc) * (1.0 - smoothstep(0.86, 0.95, sc));
      float edge = hw - abs(lat);
      float rim = (1.0 - smoothstep(0.0, 0.04, edge)) * smoothstep(0.35, 0.9, up) * smoothstep(0.04, 0.12, hw);
      leaf = mix(leaf, c2, clamp(0.55 * veinMask + 0.85 * ribMask + 0.42 * rim, 0.0, 1.0));
      leaf = inked(leaf, d);
      colour = mix(colour, leaf, cov);
      dAll = min(dAll, mix(1.0, d, keep));
    }
  }
  return vec4(colour, fillw(dAll, 0.12));
}`,
});

/** Powder collected on the upper faces of the same leaves: a ragged pale dusting and jittered grains. */
export const leafDust = defineShape({
  name: 'leaf-dust',
  about: 'Pale powder grains and a ragged dusting gathered on the lit upper faces of the same leaf blades.',
  params: { coverage: 0, grain: 1, part: -1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 LB[7]; vec2 LD[7]; float LL[7]; float LW[7]; float LC[7];
  LB[0] = vec2(-0.2527, -0.5197); LD[0] = vec2(-0.5519, 0.8339); LL[0] = 0.672; LW[0] = 0.1722; LC[0] = 0.0294;
  LB[1] = vec2(-0.2885, -0.5938); LD[1] = vec2(-0.5526, 0.8334); LL[1] = 0.6048; LW[1] = 0.1596; LC[1] = -0.0252;
  LB[2] = vec2(-0.146, -0.3275); LD[2] = vec2(-0.364, 0.9314); LL[2] = 0.7392; LW[2] = 0.1806; LC[2] = -0.0336;
  LB[3] = vec2(-0.071, -0.2113); LD[3] = vec2(-0.2974, 0.9548); LL[3] = 0.7056; LW[3] = 0.1722; LC[3] = 0.0336;
  LB[4] = vec2(0.0446, -0.0536); LD[4] = vec2(-0.1122, 0.9937); LL[4] = 0.672; LW[4] = 0.1638; LC[4] = -0.0294;
  LB[5] = vec2(0.1728, 0.0981); LD[5] = vec2(0.1147, 0.9934); LL[5] = 0.6048; LW[5] = 0.1512; LC[5] = 0.0252;
  LB[6] = vec2(0.356, 0.2844); LD[6] = vec2(0.7295, 0.6839); LL[6] = 0.5208; LW[6] = 0.1302; LC[6] = 0.0168;
  float top = -1.0;
  float best = 1.0;
  for (int i = 0; i < 7; i++) {
    vec2 D = LD[i];
    vec2 dx = uv - LB[i];
    float sn = dot(dx, D) / LL[i];
    float sc = clamp(sn, 0.0, 1.0);
    float hw = LW[i] * pow(max(sin(3.1415927 * pow(sc, 0.68)), 0.0), 0.9);
    float lat = dot(dx, vec2(-D.y, D.x)) - LC[i] * sin(3.1415927 * sc);
    float dl = max(abs(lat) - hw, max(-sn, sn - 1.0) * LL[i]);
    if (dl < best) { best = dl; top = float(i); }
  }
  if (p_part > 0.5) {
    float g = top <= 1.5 ? 1.0 : top <= 3.5 ? 2.0 : top <= 5.5 ? 3.0 : 4.0;
    if (abs(g - p_part) > 0.5) return vec4(0.0);
  }
  float soft = smoothstep(0.15, 0.30, EDGE);
  vec3 colour = vec3(0.0);
  vec3 bandCol = vec3(0.0);
  float mask = 0.0;
  float band = 0.0;
  for (int i = 0; i < 7; i++) {
    if (abs(float(i) - top) < 0.5) {
      vec2 D = LD[i];
      vec2 Pn = vec2(-D.y, D.x);
      vec2 dx = uv - LB[i];
      float sn = dot(dx, D) / LL[i];
      float sc = clamp(sn, 0.0, 1.0);
      float hw = LW[i] * pow(max(sin(3.1415927 * pow(sc, 0.68)), 0.0), 0.9);
      float lat = dot(dx, Pn) - LC[i] * sin(3.1415927 * sc);
      float dl = max(abs(lat) - hw, max(-sn, sn - 1.0) * LL[i]);
      float sgn = Pn.y >= 0.0 ? 1.0 : -1.0;
      float up = clamp(lat * sgn / max(hw, 0.02), -1.0, 1.0);
      float surf = smoothstep(-0.55, 0.9, up);
      float cs = 0.062 * p_grain;
      vec2 g = vec2(sn * LL[i], lat) / cs + vec2(17.3 + float(i) * 31.7, 5.1 + float(i) * 13.3);
      vec2 cell = floor(g);
      vec2 f = fract(g);
      float h1 = hash21(cell + 3.7);
      float h2 = hash21(cell + 11.2);
      float h3 = hash21(cell + 23.9);
      vec2 centre = 0.22 + 0.56 * vec2(hash21(cell + 5.1), hash21(cell + 27.4));
      float r = length(f - centre);
      float arrival = h1 * 0.68 + (1.0 - surf) * 0.32;
      float grow = smoothstep(0.0, 0.26, p_coverage - arrival);
      float sr = (0.28 + 0.26 * h2) * cs * grow;
      sr = max(sr, 0.55 * PIXEL * grow);
      float ds = max(r * cs - sr, dl);
      float cov = fillw(ds, 0.03) * step(0.0001, grow);
      vec3 powder = mix(c0, c1, clamp(0.18 + 0.62 * h3 + 0.28 * (1.0 - surf), 0.0, 1.0));
      if (h3 > 0.68) powder = mix(powder, c2, 0.62);
      powder = mix(powder, c1, 0.30 * (1.0 - surf));
      colour = powder;
      mask = cov;
      float n1 = vnoise(vec2(sn * LL[i] * 34.0, lat * 30.0) + vec2(float(i) * 7.3, 2.1));
      float n2 = vnoise(vec2(sn * LL[i] * 12.0, lat * 11.0) + vec2(float(i) * 3.7, 5.9));
      float field = surf * 0.78 + 0.22 * (0.6 * n2 + 0.4 * n1);
      float threshold = 0.92 - clamp(p_coverage, 0.0, 1.5) * 0.58;
      band = fillw((threshold - field) * 0.05, 0.05) * fill(dl + 0.003);
      bandCol = mix(c1, c0, clamp(0.45 + 0.45 * n1, 0.0, 1.0));
      bandCol = mix(bandCol, c2, 0.22 * smoothstep(0.55, 0.9, n2));
    }
  }
  float bandAlpha = band * mix(0.62, 1.0, 1.0 - soft);
  float total = max(mask, bandAlpha);
  if (total <= 0.0001) return vec4(0.0);
  colour = mix(bandCol, colour, mask / max(total, 0.0001));
  return vec4(colour, total);
}`,
});
