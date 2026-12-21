import { defineShape } from '../core/index.ts';

// The burrow entrance on the ground: a dark tunnel mouth ringed by a pushed-up lip of soil, lumpy clods and
// radial creases. `open` shrinks the hole away as the grass closes over it.
export const burrowMouth = defineShape({
  name: 'burrow-mouth',
  about: 'A dark burrow tunnel mouth ringed by a lopsided pushed-up soil bank, clods and radial creases; open shrinks it shut.',
  params: { open: 1, salt: 0, lump: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float salt = p_salt;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float bank = cos(ang - 0.8);
  float lump = p_lump * (0.04 * (vnoise(vec2(uv.x * 4.1 + salt, uv.y * 4.1 - salt)) - 0.5)
    + 0.025 * (vnoise(vec2(uv.x * 8.3 - salt, uv.y * 8.3 + salt * 1.7)) - 0.5)
    + 0.03 * sin(ang * 5.0 + salt * 2.1));
  float rOut = 0.80 + 0.09 * bank + lump;
  float open = clamp(p_open, 0.0, 1.0);
  vec2 hq = uv - vec2(-0.07, -0.04);
  float rh = length(hq);
  float hang = atan(hq.y, hq.x);
  float rHole = 0.45 * open * (1.0 + 0.06 * (vnoise(vec2(hang * 2.3 + salt, 1.4)) - 0.5));
  float dOut = r - rOut;
  float dHole = rh - rHole;
  float dSoil = max(dOut, -dHole);
  float clod = vnoise(vec2(uv.x * 6.1 + salt, uv.y * 6.1 - salt));
  float fine = vnoise(vec2(uv.x * 14.5 - salt, uv.y * 14.5 + salt));
  float side = clamp(0.5 - 0.62 * uv.x - 0.38 * uv.y + 0.22 * bank, 0.0, 1.0);
  vec3 soil = mix(c1, c0, 0.36 + 0.4 * (clod - 0.5) + 0.22 * (fine - 0.5));
  soil = mix(soil, c2, 0.5 * smoothstep(0.52, 0.84, clod) * (0.35 + 0.65 * side));
  soil *= 0.80 + 0.32 * side + 0.14 * (clod - 0.5);
  float crease = 1.0 - smoothstep(0.0, 0.075, abs(fract(hang * 1.432 + salt * 0.17 + 0.5 * (clod - 0.5)) - 0.5));
  soil *= 1.0 - 0.30 * crease * smoothstep(0.02, 0.09, rh - rHole) * smoothstep(0.0, 0.14, rOut - r);
  soil = mix(soil, c2, 0.6 * (1.0 - smoothstep(0.0, 0.105 + 0.045 * bank, rh - rHole)));
  float depthT = clamp(1.0 - rh / max(rHole, 0.02), 0.0, 1.0);
  vec3 hole = mix(c0 * 0.42, c0 * 0.09, smoothstep(0.0, 0.85, depthT));
  hole *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.09, -dHole));
  float soilCov = fill(dSoil);
  float holeCov = fill(dHole) * smoothstep(0.015, 0.055, rHole);
  vec3 col = mix(hole, soil, clamp(soilCov, 0.0, 1.0));
  float dInk = mix(dOut, min(dOut, dHole), smoothstep(0.04, 0.08, rHole));
  col = inked(col, dInk);
  float cov = max(soilCov, holeCov);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float glow = EDGE * soft * 0.16 * halo(max(dOut, 0.0), 0.08);
  return vec4(col, clamp(max(cov, glow), 0.0, 1.0));
}`,
});

// The woven mat of grass blades that creeps inward from the rim of the mound until it covers the tunnel mouth.
export const grassCover = defineShape({
  name: 'grass-cover',
  about: 'A woven mat of folded grass blades spreading inward from the rim until it closes the burrow mouth.',
  params: { grow: 0, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float salt = p_salt;
  float g = clamp(p_grow, 0.0, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rOut = 0.94 + 0.03 * sin(ang * 6.0 + salt) + 0.03 * (vnoise(vec2(ang * 2.4 + salt, 2.6)) - 0.5);
  float tips = 0.055 * sin(ang * 11.0 + salt * 2.3) + 0.05 * (vnoise(vec2(ang * 3.4 - salt, 4.2)) - 0.5)
    + 0.026 * sin(ang * 23.0 - salt);
  float rIn = mix(1.12, -0.12, g) + tips * (0.2 + 0.8 * g);
  float dEdgeOut = r - rOut;
  float dIn = rIn - r;
  float d = max(dEdgeOut, dIn);
  float strand = 0.5 + 0.5 * sin(ang * 7.0 + r * 8.5 + salt * 1.7);
  float strand2 = 0.5 + 0.5 * sin(ang * 13.0 - r * 6.0 - salt * 2.2);
  float w = vnoise(vec2(uv.x * 7.0 + salt, uv.y * 7.0 - salt));
  float blade = clamp(0.55 * strand + 0.30 * strand2 + 0.35 * (w - 0.5), 0.0, 1.0);
  vec3 mat = mix(c1, c0, blade);
  mat = mix(mat, c2, 0.55 * smoothstep(0.6, 0.92, blade));
  float front = 1.0 - smoothstep(0.0, 0.10, r - rIn);
  mat = mix(mat, c2, 0.42 * front);
  mat *= 0.86 + 0.18 * smoothstep(0.0, 0.5, rOut - r);
  float cov = fill(d);
  vec3 col = inked(mat, dEdgeOut);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float glow = EDGE * soft * 0.16 * halo(max(dEdgeOut, 0.0), 0.07) * fillw(dIn, 0.05);
  return vec4(col, clamp(max(cov, glow), 0.0, 1.0));
}`,
});

// A flat stand-in for the 3D rings of tapering grass blades, used by hosts that do not draw solid meshes.
export const grassFan = defineShape({
  name: 'grass-fan',
  about: 'A flat stand-in for a ring of tapering grass blades that grow, lean inward as they fold and settle to nothing.',
  params: { blades: 10, fold: 0, sway: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_blades), 3.0, 14.0);
  float fold = clamp(p_fold, 0.0, 1.0);
  float seed = p_seed;
  float col = floor((uv.x * 0.5 + 0.5) * n);
  float d = 1.0;
  float shade = 0.0;
  for (int k = -3; k <= 3; k++) {
    float idx = clamp(col + float(k), 0.0, n - 1.0);
    float rnd = hash21(vec2(idx, seed * 0.37 + 1.0));
    float rnd2 = hash21(vec2(idx + 9.0, seed * 0.61 + 4.0));
    float side = (idx + 0.5) / n * 2.0 - 1.0;
    vec2 base = vec2(side * 0.84, -0.50 - 0.20 * sqrt(max(0.05, 1.0 - side * side)));
    float sway = p_sway * (rnd - 0.5) * 0.6;
    vec2 tipDir = vec2(-side * (0.22 + 0.70 * fold) + 0.12 * (rnd - 0.5) + sway, 1.0 - 0.40 * fold);
    float len = 0.95 + 0.45 * rnd2;
    vec2 dir = normalize(tipDir);
    vec2 q = uv - base;
    float along = dot(q, dir);
    float t = clamp(along / len, 0.0, 1.0);
    vec2 perp = vec2(-dir.y, dir.x);
    float lat = dot(q, perp) - 0.18 * fold * (rnd - 0.35) * sin(3.14159 * t);
    float halfW = (0.92 / n) * (1.0 - t * 0.92);
    float dd = max(abs(lat) - halfW, max(-along, along - len));
    if (dd < d) {
      d = dd;
      shade = 0.25 + 0.75 * t + 0.15 * (rnd2 - 0.5);
    }
  }
  vec3 c = mix(c1, c0, clamp(shade, 0.0, 1.0));
  c = mix(c, c2, 0.5 * smoothstep(0.72, 1.0, shade));
  return vec4(inked(c, d), fillw(d, 0.35 / n));
}`,
});
