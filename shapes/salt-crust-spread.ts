import { defineShape } from '../core/define.ts';

// Shared fissure network: jagged arms radiate from the origin, each with a forked branch that
// lengthens as the arm opens past it. Every salt layer uses the same layout so the crust and the
// crystals sit exactly on the cracks.
const CRACKS = `
float scArmAngle(float idx, float n, float phase) {
  float sec = 6.2831853 / n;
  float h = hash21(vec2(idx + 0.73, fract(phase) * 19.3 + 1.7));
  return -3.14159265 + (idx + 0.5 + (h - 0.5) * 0.46) * sec;
}
float scArmFull(float idx, float phase) {
  return 0.87 * (0.6 + 0.4 * hash21(vec2(idx + 2.17, fract(phase) * 29.3 + 3.3)));
}
float scZig(float idx, float along, float jag) {
  float seg = max(along, 0.0) * 4.8;
  float s0 = floor(seg);
  float sf = fract(seg);
  float z0 = hash21(vec2(idx * 17.0 + mod(s0, 24.0), 4.7)) - 0.5;
  float z1 = hash21(vec2(idx * 17.0 + mod(s0 + 1.0, 24.0), 4.7)) - 0.5;
  return mix(z0, z1, sf) * jag * 0.115 * smoothstep(0.0, 0.16, along);
}
float scCrackDist(vec2 uv, float n, float reach, float jag, float forks, float phase) {
  float sec = 6.2831853 / n;
  float ang = atan(uv.y, uv.x);
  float baseIdx = floor((ang + 3.14159265) / sec);
  float best = 9.0;
  float rd = clamp(reach, 0.0, 1.0);
  for (int k = 0; k < 3; k++) {
    float idx = mod(baseIdx + float(k) - 1.0 + n, n);
    float a0 = scArmAngle(idx, n, phase);
    float fullLen = scArmFull(idx, phase);
    float h2 = hash21(vec2(idx + 7.31, fract(phase) * 31.7 + 4.3));
    float len = fullLen * rd;
    vec2 dir = vec2(cos(a0), sin(a0));
    vec2 perp = vec2(-dir.y, dir.x);
    float along = dot(uv, dir);
    float across = dot(uv, perp);
    float ca = clamp(along, 0.0, len);
    float zig = scZig(idx, ca, jag);
    float dMain = length(vec2(along - ca, across - zig));
    best = min(best, dMain);
    float fStart = fullLen * (0.32 + 0.18 * h2);
    float fSpan = max(fullLen - fStart, 0.02);
    float fGrow = clamp((len - fStart) / (fSpan * 0.55), 0.0, 1.0);
    float fLen = fSpan * 0.58 * fGrow * clamp(forks, 0.0, 2.0);
    float side = hash21(vec2(idx + 3.77, fract(phase) * 13.1 + 8.3)) > 0.5 ? 1.0 : -1.0;
    float fAng = a0 + side * (0.44 + 0.22 * h2);
    vec2 fDir = vec2(cos(fAng), sin(fAng));
    vec2 fPerp = vec2(-fDir.y, fDir.x);
    vec2 pF = dir * fStart + perp * scZig(idx, fStart, jag);
    vec2 q = uv - pF;
    float alongF = dot(q, fDir);
    float acrossF = dot(q, fPerp);
    float cF = clamp(alongF, 0.0, fLen);
    float dFork = length(vec2(alongF - cF, acrossF - scZig(idx + 5.0, cF, jag)));
    best = min(best, dFork + (1.0 - step(0.015, fLen)) * 4.0);
  }
  return best;
}
`;

/** The rough stone slab the cracks and salt sit on. */
export const saltSlab = defineShape({
  name: 'salt-slab',
  about: 'A rough, rounded slab of weathered stone with a chipped bevel and mineral speckles.',
  params: { rim: 0.105, grain: 1, patch: 0.86 },
  glsl: `vec4 shape(vec2 uv) {
  float n1 = vnoise(uv * 3.4 + PLAY * 11.3);
  float n2 = vnoise(uv * 8.2 + PLAY * 5.9 + 3.0);
  float n3 = vnoise(uv * 17.0 + PLAY * 2.7 + 8.0);
  vec2 p = uv * vec2(0.98, 1.04);
  float sx = abs(p.x);
  float sy = abs(p.y);
  float patchR = pow(pow(sx, 3.4) + pow(sy, 3.4), 1.0 / 3.4);
  float edge = 0.88 + 0.05 * (n1 - 0.5) + 0.028 * (n2 - 0.5);
  float corner = 1.0 - smoothstep(0.58, 0.98, min(sx, sy) + 0.12 * n2);
  edge = edge - 0.075 * corner;
  float d = patchR - edge;
  float mott = vnoise(uv * 4.6 + PLAY * 7.1 + 2.0);
  vec3 col = mix(c1, c0, clamp(0.18 + 0.32 * mott + 0.22 * (n3 - 0.5) + 0.1 * (n2 - 0.5), 0.0, 1.0));
  vec2 gp = uv * (27.0 * p_grain);
  float cell = hash21(floor(gp) + PLAY * 17.0);
  vec2 gf = fract(gp) - 0.5;
  float speck = fillw(max(abs(gf.x), abs(gf.y)) - 0.11, 0.22) * step(0.84, cell);
  col = mix(col, c2, 0.55 * speck);
  float bevel = smoothstep(edge - p_rim, edge - p_rim * 0.25, patchR);
  col = mix(col, c1, 0.4 * bevel);
  float lip = smoothstep(edge - 0.03, edge - 0.008, patchR);
  col = mix(col, mix(c2, c0, 0.4), 0.6 * lip);
  return vec4(inked(col, d), fill(d));
}`,
});

/** Dark fissures with a bright, ragged crust of salt crystals lining both lips. */
export const saltCracks = defineShape({
  name: 'salt-cracks',
  about: 'Dark jagged fissures radiating from the centre, lined with bright ragged salt crystals.',
  params: { arms: 6, reach: 1, width: 0.034, jag: 1, forks: 1, phase: 0, lining: 1 },
  glsl: `${CRACKS}
vec4 shape(vec2 uv) {
  float n = max(3.0, floor(p_arms + 0.5));
  float rd = clamp(p_reach, 0.0, 1.0);
  float d = scCrackDist(uv, n, rd, p_jag, p_forks, p_phase);
  float fr = vnoise(uv * 22.0 + PLAY * 13.0) * 0.6 + vnoise(uv * 8.5 + PLAY * 4.0 + 2.0) * 0.4;
  float w = p_width * (0.7 + 0.3 * smoothstep(0.0, 0.18, rd));
  float seam = fillw(d - w, 0.06);
  float lipW = w + (0.012 + 0.055 * fr) * p_lining;
  float lip = fillw(d - lipW, 0.05);
  float cr = vnoise(uv * 36.0 + PLAY * 9.0 + 1.0);
  float k = clamp(0.35 + 0.65 * cr + 0.22 * smoothstep(lipW, w, d), 0.0, 1.0);
  vec3 col = mix(mix(c1, c2, k), c0 * 0.5, seam);
  float bright = fillw(d - (w + 0.011), 0.03) * (1.0 - seam);
  col = mix(col, c1, 0.55 * bright);
  float cov = max(seam, lip) * step(0.003, rd);
  return vec4(col, cov);
}`,
});

/** The crust of small salt crystals spreading outward from the fissures. */
export const saltCrust = defineShape({
  name: 'salt-crust',
  about: 'A granular crystalline crust spreading outward from the fissures, with scattered grains at its ragged front and a moving band of glints.',
  params: { arms: 6, reach: 1, front: 0.34, jag: 1, forks: 1, phase: 0, grain: 1, sweepPos: 0, glint: 0.5, twinkle: 0.5 },
  glsl: `${CRACKS}
vec4 shape(vec2 uv) {
  float n = max(3.0, floor(p_arms + 0.5));
  float d = scCrackDist(uv, n, clamp(p_reach, 0.0, 1.0), p_jag, p_forks, p_phase);
  float n1 = vnoise(uv * 4.6 + PLAY * 9.7);
  float n2 = vnoise(uv * 11.5 + PLAY * 4.1 + 2.0);
  float n3 = vnoise(uv * 27.0 + PLAY * 6.3 + 5.0);
  float lob = 0.4 + 1.05 * n1 * (0.55 + 0.45 * n2);
  float lim = p_front * lob - 0.012;
  float rimD = length(uv * vec2(0.97, 1.02)) - (0.86 + 0.04 * (vnoise(uv * 3.6 + PLAY * 11.3) - 0.5));
  float maskD = max(d - lim, rimD);
  float gs = 17.0 * p_grain;
  vec2 gp = rot2(0.34) * uv * gs;
  vec2 cell = floor(gp);
  vec2 f = fract(gp) - 0.5;
  float hC = hash21(cell + 3.7);
  float hD = hash21(cell + 11.3);
  vec2 jit = (vec2(hC, hash21(cell + 6.1)) - 0.5) * 0.42;
  vec2 q = rot2((hD - 0.5) * 1.9) * (f - jit);
  float cs = 0.3 + 0.16 * hC;
  float grainD = abs(q.x) + 0.78 * abs(q.y) - cs;
  float grain = fillw(grainD, 0.22);
  float gs2 = 33.0 * p_grain;
  vec2 gp2 = rot2(-0.61) * uv * gs2;
  vec2 cell2 = floor(gp2);
  float hE = hash21(cell2 + 2.3);
  vec2 q2 = fract(gp2) - 0.5;
  float fine = fillw(abs(q2.x) + 0.8 * abs(q2.y) - 0.36, 0.24);
  float fringe = clamp((d - (lim - 0.09)) / 0.09, 0.0, 1.0);
  float scatter = step(hE, 1.0 - 0.6 * fringe);
  float cov = fillw(maskD, 0.05) * scatter;
  float nearCrack = 1.0 - smoothstep(0.0, 0.13, d);
  float facet = clamp(0.5 + 0.5 * (q.x - q.y) / max(cs, 0.05), 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.34 + 0.36 * hC + 0.26 * facet + 0.12 * n3, 0.0, 1.0));
  col = mix(col, c1, 0.46 * (1.0 - grain) * (0.4 + 0.6 * facet));
  col = mix(col, c0, 0.55 * grain);
  col = mix(col, c2, 0.22 * facet * (1.0 - nearCrack));
  col = mix(col, c0, (0.25 + 0.25 * fine) * nearCrack);
  float band = exp(-pow(abs((dot(uv, vec2(0.82, 0.42)) - mix(-1.15, 1.15, p_sweepPos)) / 0.24), 2.0));
  float spark = band * p_glint * (0.3 + 0.7 * smoothstep(0.32, 0.72, hD + 0.3 * fine));
  float tw = pow(0.5 + 0.5 * sin(T * 11.0 + hC * 46.0 + hD * 23.0), 8.0) * p_twinkle * grain;
  col = mix(col, c0, clamp(spark * 0.85 + tw * 0.5, 0.0, 0.92));
  return vec4(col, cov);
}`,
});

/** Small angular salt crystals sprouting in clusters along the fissure lips. */
export const saltCrystals = defineShape({
  name: 'salt-crystals',
  about: 'Angular hopper salt crystals in clusters along both sides of each fissure, growing as the crack passes them.',
  params: { arms: 6, reach: 1, jag: 1, phase: 0, density: 1, size: 1 },
  glsl: `${CRACKS}
vec4 shape(vec2 uv) {
  float n = max(3.0, floor(p_arms + 0.5));
  float sec = 6.2831853 / n;
  float ang = atan(uv.y, uv.x);
  float baseIdx = floor((ang + 3.14159265) / sec);
  float sp = 0.21 / max(p_density, 0.3);
  float best = 9.0;
  vec2 bq = vec2(0.0);
  float tone = 0.0;
  for (int k = 0; k < 3; k++) {
    float idx = mod(baseIdx + float(k) - 1.0 + n, n);
    float a0 = scArmAngle(idx, n, p_phase);
    float fullLen = scArmFull(idx, p_phase);
    float len = fullLen * clamp(p_reach, 0.0, 1.0);
    vec2 dir = vec2(cos(a0), sin(a0));
    vec2 perp = vec2(-dir.y, dir.x);
    float along = dot(uv, dir);
    float across = dot(uv, perp);
    float cid0 = floor(along / sp);
    for (int m = 0; m < 2; m++) {
      float cid = cid0 + float(m);
      float j1 = hash21(vec2(idx * 9.0 + mod(cid, 37.0), 5.3));
      float j2 = hash21(vec2(idx * 7.0 + mod(cid, 37.0), fract(p_phase) * 7.3 + 2.1));
      float j3 = hash21(vec2(idx * 7.0 + mod(cid, 37.0), fract(p_phase) * 7.3 + 6.7));
      float j4 = hash21(vec2(idx * 7.0 + mod(cid, 37.0), fract(p_phase) * 7.3 + 9.1));
      float ac = (cid + 0.5) * sp + (j1 - 0.5) * sp * 0.4;
      float side = j2 > 0.5 ? 1.0 : -1.0;
      float off = 0.026 + 0.078 * j3;
      float zig = scZig(idx, clamp(ac, 0.0, len), p_jag);
      float cx = along - ac;
      float cy = across - (zig + side * off);
      float grow = clamp((len - ac) / 0.1, 0.0, 1.0);
      grow = grow * grow * (3.0 - 2.0 * grow);
      float cs = sp * (0.16 + 0.2 * j4) * 1.55 * p_size * grow;
      vec2 q = rot2((j3 - 0.5) * 2.6) * vec2(cx, cy);
      float dd = abs(q.x) * 0.95 + abs(q.y) * 1.3 - max(cs, 0.0001);
      dd = dd + (1.0 - step(0.004, cs)) * 4.0;
      dd = dd + step(along, 0.03) * 4.0 + step(len, along) * 4.0;
      if (dd < best) {
        best = dd;
        bq = vec2(q.x, q.y) / max(cs, 0.0001);
        tone = j4;
      }
    }
  }
  float cov = fillw(best, 0.12);
  float f = bq.x * 0.55 - bq.y * 0.85;
  vec3 col = mix(c2, c0, smoothstep(-0.5, 0.05, f));
  col = mix(col, c1, smoothstep(0.1, 0.5, f));
  col = mix(col, c2, 0.25 * step(0.55, tone));
  return vec4(col, cov);
}`,
});
