import { defineShape } from '../core/define.ts';

// Shared rock outline: all three ground shapes use the same chipped slab silhouette so the
// fissure and the moss stop exactly at the stone edge.
const SLAB = `
float mfSlabDist(vec2 uv) {
  vec2 p = uv * vec2(0.94, 1.05);
  float sx = abs(p.x);
  float sy = abs(p.y);
  float n1 = vnoise(uv * 3.1 + PLAY * 11.3);
  float n2 = vnoise(uv * 7.4 + PLAY * 5.9 + 3.0);
  float patchR = pow(pow(sx, 3.2) + pow(sy, 3.2), 1.0 / 3.2);
  float edge = 0.86 + 0.055 * (n1 - 0.5) + 0.03 * (n2 - 0.5);
  edge = edge - 0.055 * (1.0 - smoothstep(0.55, 0.95, min(sx, sy) + 0.1 * n2));
  return patchR - edge;
}
`;

// Shared fissure network: one jagged main crack crossing the slab with four forked side branches
// that open as the reach passes them. The moss and the fissure cut use the same layout.
const CRACK = `
float mfHash1(float k, float ph) {
  return hash21(vec2(mod(k, 32.0) + 1.37, fract(ph) * 23.1 + 4.9));
}
float mfMain(float x, float ph, float jag) {
  float s = x * 2.35 + ph * 11.0;
  float k = floor(s);
  float f = fract(s);
  float h0 = mfHash1(k, ph) - 0.5;
  float h1 = mfHash1(k + 1.0, ph) - 0.5;
  float kink = mix(h0, h1, f) * 0.34;
  float wave = (vnoise(vec2(x * 2.3 + ph * 17.0, 6.3)) - 0.5) * 0.2;
  float wrinkle = (vnoise(vec2(x * 7.5 + ph * 3.0, 12.1)) - 0.5) * 0.07;
  return 0.15 * x + (kink + wave + wrinkle) * jag;
}
float mfCrackDist(vec2 uv, float open, float jag, float forks, float arms, float ph) {
  float lim = clamp(open, 0.0, 1.0) * 1.12;
  float xc = clamp(uv.x, -lim, lim);
  float best = length(vec2(uv.x - xc, uv.y - mfMain(xc, ph, jag)));
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    if (fk < arms - 0.5) {
      float bx = ((fk + 0.5) / max(arms, 1.0) - 0.5) * 1.24 + (mfHash1(fk + 2.3, ph + 0.37) - 0.5) * 0.1;
      float side = mod(fk, 2.0) < 0.5 ? 1.0 : -1.0;
      float bend = (mfHash1(fk + 5.1, ph + 0.71) - 0.5) * 1.2;
      vec2 dir = normalize(vec2(bend, side * (0.62 + 0.5 * mfHash1(fk + 2.9, ph + 0.43))));
      vec2 perp = vec2(-dir.y, dir.x);
      float grow = clamp((lim - abs(bx)) / 0.26, 0.0, 1.0);
      float len = (0.3 + 0.28 * mfHash1(fk + 8.9, ph + 0.53)) * forks * grow;
      vec2 p0 = vec2(bx, mfMain(bx, ph, jag));
      vec2 q = uv - p0;
      float along = dot(q, dir);
      float across = dot(q, perp);
      float ca = clamp(along, 0.0, len);
      float zs = ca * 7.0 + fk * 3.1;
      float zk = floor(zs);
      float zf = fract(zs);
      float z0 = hash21(vec2(fk * 5.0 + mod(zk, 19.0), 2.3 + fract(ph) * 5.0)) - 0.5;
      float z1 = hash21(vec2(fk * 5.0 + mod(zk + 1.0, 19.0), 2.3 + fract(ph) * 5.0)) - 0.5;
      float zig = mix(z0, z1, zf) * 0.11 * jag * smoothstep(0.0, 0.12, along);
      float d = length(vec2(along - ca, across - zig));
      best = min(best, d + (len < 0.02 ? 4.0 : 0.0));
    }
  }
  return best;
}
`;

/** A rough broken slab of weathered stone with strata, chipped bevel and mineral flecks. */
export const fissureSlab = defineShape({
  name: 'fissure-slab',
  about: 'A rough broken slab of stone with layered strata, chipped bevel and mineral flecks.',
  params: { rim: 0.1, grain: 1, strata: 1 },
  glsl: `${SLAB}
vec4 shape(vec2 uv) {
  float d = mfSlabDist(uv);
  vec2 p = uv * vec2(0.94, 1.05);
  float n1 = vnoise(uv * 3.1 + PLAY * 11.3);
  float n2 = vnoise(uv * 7.4 + PLAY * 5.9 + 3.0);
  float n3 = vnoise(uv * 16.0 + PLAY * 2.7 + 8.0);
  float strata = vnoise(vec2((p.x * 1.7 - p.y * 2.4) * (2.2 * p_strata) + PLAY * 9.0, p.y * 5.5 + PLAY * 3.0));
  float shade = 0.18 + 0.45 * strata + 0.25 * (n1 - 0.5) + 0.15 * (n2 - 0.5);
  vec3 col = mix(c0, c1, clamp(shade, 0.0, 1.0));
  vec2 gp = uv * (30.0 * p_grain);
  vec2 cell = floor(gp);
  vec2 gf = fract(gp) - 0.5;
  float hc = hash21(cell + PLAY * 17.0);
  float speck = fillw(max(abs(gf.x), abs(gf.y)) - 0.1, 0.22) * step(0.86, hc);
  col = mix(col, c2, 0.7 * speck);
  float pit = fillw(length(gf) - 0.09, 0.2) * step(hc, 0.08);
  col = mix(col, c0 * 0.62, 0.6 * pit);
  float patchR = length(uv * vec2(0.94, 1.05));
  float edge = 0.86 + 0.055 * (n1 - 0.5) + 0.03 * (n2 - 0.5);
  float bevel = smoothstep(edge - p_rim, edge - p_rim * 0.22, patchR);
  col = mix(col, c2, 0.38 * bevel);
  float under = smoothstep(edge - p_rim * 1.6, edge - p_rim, patchR) * (1.0 - bevel);
  col = mix(col, c0, 0.4 * under);
  col *= 0.88 + 0.22 * (n3 - 0.5);
  col *= 0.86;
  return vec4(inked(col, d), fill(d));
}`,
});

/** A deep jagged rock fissure crossing the slab with chipped lips and a dark crevice. */
export const fissureCut = defineShape({
  name: 'fissure-cut',
  about: 'A deep jagged fissure opening from the centre across the stone with chipped lips and a darkened crevice.',
  params: { open: 1, width: 0.055, jag: 1, forks: 1, arms: 6, ph: 0, lip: 1 },
  glsl: `${SLAB}${CRACK}
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  float d = mfCrackDist(uv, open, p_jag, p_forks, p_arms, p_ph);
  float fr = vnoise(uv * 19.0 + PLAY * 13.0) * 0.6 + vnoise(uv * 7.5 + PLAY * 4.0 + 2.0) * 0.4;
  float w = p_width * (0.62 + 0.38 * smoothstep(0.0, 0.22, open)) * (0.72 + 0.55 * fr);
  float seam = fillw(d - w, 0.055);
  float lipW = w + (0.014 + 0.055 * fr) * p_lip;
  float lip = fillw(d - lipW, 0.05);
  float shelf = fillw(d - (lipW + 0.03), 0.055);
  vec3 lipCol = mix(c0, c1, 0.35 + 0.45 * fr);
  float depth = smoothstep(0.0, max(w, 0.001), d);
  vec3 deep = mix(c0 * 0.16, c0 * 0.5, depth);
  deep = mix(deep, c2 * 0.5, 0.16 * smoothstep(0.45, 1.0, depth));
  vec3 col = mix(lipCol, c1, 0.35 * shelf);
  col = mix(col, deep, seam);
  float ridge = fillw(d - (w + 0.011), 0.028) * (1.0 - seam);
  col = mix(col, c2, 0.6 * ridge);
  float cov = max(seam, max(lip, shelf * 0.85)) * step(0.004, open);
  cov *= fillw(mfSlabDist(uv), 0.05);
  return vec4(col, cov);
}`,
});

/** A velvety lobed moss carpet creeping out of the fissure with a bright young growth rim. */
export const fissureMoss = defineShape({
  name: 'fissure-moss',
  about: 'A velvety lobed carpet of moss creeping outward from the fissure with a bright young growth rim and tiny spore capsules.',
  params: { open: 1, front: 0.4, jag: 1, forks: 1, arms: 6, ph: 0, grain: 1, lobe: 1, edgeGlow: 0.85 },
  glsl: `${SLAB}${CRACK}
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  float d = mfCrackDist(uv, open, p_jag, p_forks, p_arms, p_ph);
  float n1 = vnoise(uv * 4.2 + PLAY * 9.7);
  float n2 = vnoise(uv * 10.5 + PLAY * 4.1 + 2.0);
  float n3 = vnoise(uv * 24.0 + PLAY * 6.3 + 5.0);
  float lob = 0.34 + 1.08 * n1 * (0.52 + 0.48 * n2) * (0.72 + 0.56 * p_lobe);
  float lim = p_front * lob;
  float maskD = max(d - lim, mfSlabDist(uv) + 0.02);
  float cov = fillw(maskD, 0.05) * step(0.004, p_front) * step(0.004, open);
  float cush = vnoise(uv * 5.6 + PLAY * 7.0);
  float tuft = vnoise(uv * 15.0 + PLAY * 3.0);
  float fine = vnoise(uv * 36.0 * p_grain + PLAY * 13.0);
  float tone = clamp(0.4 + 0.5 * cush + 0.3 * (tuft - 0.5) + 0.16 * (n3 - 0.5), 0.0, 1.0);
  vec3 col = mix(c0 * 0.58, c0, tone);
  vec2 gp = uv * (22.0 * p_grain) + PLAY * 5.0;
  vec2 cell = floor(gp);
  vec2 cf = fract(gp) - 0.5;
  float hc = hash21(cell + 1.7);
  vec2 jit = (vec2(hash21(cell + 3.1), hash21(cell + 7.3)) - 0.5) * 0.25;
  float dotM = fillw(length(cf + jit) - (0.15 + 0.1 * hc), 0.2) * step(0.52, hc);
  float mott = smoothstep(0.5, 0.74, cush) * smoothstep(0.32, 0.68, tuft);
  col = mix(col, c1, 0.55 * mott);
  col = mix(col, c1, 0.65 * dotM);
  col = mix(col, c0 * 0.42, 0.4 * smoothstep(0.5, 0.18, cush));
  float edgeBand = clamp(1.0 - (lim - d) / 0.085, 0.0, 1.0) * step(d, lim);
  float edgeWob = 0.55 + 0.45 * tuft;
  col = mix(col, c2, p_edgeGlow * edgeBand * edgeWob);
  float lipBand = (1.0 - smoothstep(0.05, 0.16, d)) * (0.35 + 0.65 * smoothstep(0.45, 0.85, tuft));
  col = mix(col, c2, 0.32 * lipBand * p_edgeGlow);
  col *= 0.82 + 0.28 * fine;
  float dew = fillw(length(cf - vec2(0.22, 0.16)) - 0.055, 0.09) * step(0.9, hash21(cell + 13.0)) * step(0.1, p_edgeGlow);
  col = mix(col, c2, 0.85 * dew);
  return vec4(col, cov);
}`,
});
