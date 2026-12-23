import { defineShape } from '../core/define.ts';

/**
 * The floured dough patch, seen from above, and the milky trails its sliding beads cut through the flour.
 * Pass 0 draws the dough (c0 body, c1 folds and rim shade, c2 flour dusting); pass 1 draws only the wet channels,
 * the displaced flour ridges and the beads' contact shadows, using the same lane paths and timing as the beads
 * themselves. `wear` (0 to 1) dissolves it in noisy patches.
 */
export const flourDough = defineShape({
  name: 'flour-dough',
  about: 'A rounded floured dough patch, or in its second pass the milky trails, displaced flour ridges and bead contact shadows its sliding milk beads cut through the flour.',
  params: {
    pass: 0, seed: 1, flour: 1, wear: 0, lanes: 4, bend: 1, phase: 0, run: 1, calm: 0, bead: 0.135, trailW: 1,
  },
  glsl: `const float PI = 3.14159265;

// How far lane i's bead has slid along its path at this layer time, 0 to 1. Mirrors progressAt() in the effect.
float laneProgress(float i) {
  if (p_calm > 0.5) return 0.86;
  float t0 = 0.04 + 0.14 * fract(i * 0.618 + 0.17);
  float slide = (0.40 + 0.08 * fract(i * 0.53 + 0.31)) / max(p_run, 0.05);
  float tau = clamp((U - t0) / slide, 0.0, 1.0);
  return 1.0 - pow(max(1.0 - tau, 0.0), 1.6);
}

vec4 shape(vec2 uv) {
  vec2 p = uv;
  float wn = 0.70 * vnoise(p * 5.2 + vec2(p_seed * 5.1, p_seed * 2.3)) + 0.30 * vnoise(p * 13.0 + p_seed * 3.0);
  float wearCut = (p_wear * 1.68 - 0.08 - wn) * 0.5;
  if (p_pass < 0.5) {
    // ---- the dough patch, dusted with flour
    float ang = atan(p.y, p.x);
    float r = length(p * vec2(1.0, 0.90));
    float wob = 0.048 * sin(ang * 2.0 + p_seed * 1.3) + 0.032 * sin(ang * 3.0 + p_seed * 1.7)
      + 0.022 * sin(ang * 5.0 - p_seed * 2.3) + 0.012 * sin(ang * 8.0 + p_seed);
    float dEdge = r - (0.75 + wob);
    float d = max(dEdge, wearCut);
    float m1 = fbm(p * 2.4 + vec2(p_seed * 1.3, p_seed * 2.1));
    float m2 = vnoise(p * 5.5 + p_seed);
    vec3 dough = mix(c0, c1, 0.24 + 0.54 * m1);
    // crisp rim ring: the rounded edge of the dough catches shade
    dough = mix(dough, c1, 0.55 * smoothstep(-0.075, 0.0, dEdge));
    // soft shade toward the rim and a lit upper-left shoulder
    dough = mix(dough, c1, 0.28 * smoothstep(0.02, 0.22, -dEdge) * (0.35 + 0.65 * m2));
    dough = mix(dough, c0, 0.30 * (1.0 - smoothstep(-0.45, 0.25, p.y)) * (0.40 + 0.60 * (1.0 - m1)));
    // a couple of soft folded creases across the dough
    float crease = sin(p.x * 3.4 + p.y * 1.6 + p_seed * 2.0) + 0.5 * sin(p.x * 6.3 - p.y * 2.1 + p_seed);
    dough = mix(dough, c1, 0.30 * smoothstep(0.50, 1.10, crease) * (1.0 - m2 * 0.5));
    // flour dusting: fine streaky patches in the accent colour with powdery clumps and speckles
    float fn = 0.42 * fbm(p * 6.5 + vec2(2.3 + p_seed, 1.7 - p_seed)) + 0.33 * (0.5 + 0.5 * sin(p.x * 11.0 + p.y * 5.3 + p_seed * 1.9))
      + 0.25 * vnoise(p * 16.0 + p_seed * 2.3);
    float fo = clamp(p_flour, 0.0, 2.0);
    float fm = smoothstep(0.66 - 0.28 * fo, 0.92 - 0.28 * fo, fn);
    float grain = hash21(floor(p * 52.0) + p_seed);
    fm = clamp(fm + 0.50 * fm * smoothstep(0.78, 0.95, grain), 0.0, 1.0);
    float inDough = fillw(dEdge + 0.05, 0.30);
    vec3 flourCol = mix(c2, c0, 0.06 + 0.16 * m2);
    vec3 col = mix(dough, flourCol, 0.80 * fm * inDough);
    // loose flour spilled on the worktop around the dough patch
    float spillN = fbm(p * 5.6 + vec2(p_seed * 2.1, -p_seed * 1.4));
    float spillBand = fillw(dEdge - 0.11, 0.30) * (1.0 - fillw(dEdge, 0.10));
    float spillMask = spillBand * smoothstep(0.46, 0.64, spillN) * smoothstep(0.0, 0.30, p_flour)
      * (1.0 - smoothstep(-0.02, 0.02, wearCut));
    col = mix(col, mix(c2, c0, 0.18), spillMask);
    // ink only the dough's own rim; the loose flour spilled outside it keeps its pale colour
    vec3 rgb = mix(inked(col, dEdge), col, smoothstep(0.0, 0.05, dEdge));
    return vec4(rgb, max(fill(d), spillMask));
  }
  // ---- pass 1: the wet channels, displaced flour ridges, wet edges and the beads' contact shadows
  vec3 col = c0;
  float a = 0.0;
  float N = max(p_lanes, 1.0);
  float br = p_bead / max(SIZE.x, 0.001);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float act = step(fi + 0.5, N);
    float u = N > 1.0 ? fi / (N - 1.0) - 0.5 : 0.0;
    float sx = u * 0.66 + 0.055 * sin(fi * 2.3 + p_phase);
    float sy = 0.42 - 0.14 * (0.5 + 0.5 * sin(fi * 1.7 + p_phase * 2.0));
    float ex = sx * 0.88 + 0.08 * sin(fi * 1.9 + p_phase + 1.1);
    float ey = -0.42 + 0.16 * (0.5 + 0.5 * sin(fi * 2.7 + p_phase + 0.5));
    float amp = p_bend * (0.080 + 0.05 * (0.5 + 0.5 * sin(fi * 3.1 + p_phase)));
    float freq = 1.8 + 0.8 * sin(fi * 1.3 + p_phase * 0.7);
    float ph = p_phase + fi * 1.4;
    float dy = ey - sy;
    float pr = laneProgress(fi);
    // milky puddle where the bead landed at the top of the lane
    float splatR = br * 1.12 * smoothstep(0.0, 0.05, pr);
    float splat = fillw(length((p - vec2(sx, sy - 0.01)) * vec2(1.0, 0.88)) - splatR, 0.12) * act;
    if (splat > 0.001) {
      vec3 pool = mix(c1 * 0.80, mix(c1, c0, 0.72), smoothstep(splatR, 0.0, length(p - vec2(sx, sy - 0.01))));
      col = mix(col, pool, splat);
      a = max(a, splat);
    }
    // the point on the lane at this fragment's y
    float t = (p.y - sy) / dy;
    float inT = smoothstep(-0.012, 0.020, t) * (1.0 - smoothstep(pr - 0.025, pr + 0.006, t)) * act;
    if (inT > 0.001) {
      float st = sin(PI * t);
      float ct = cos(PI * t);
      float sf = sin(freq * t + ph);
      float cf = cos(freq * t + ph);
      float lx = sx + (ex - sx) * t + amp * st * sf;
      float dxdt = (ex - sx) + amp * (PI * ct * sf + freq * st * cf);
      float slope = dxdt / dy;
      float lat = (p.x - lx) / sqrt(1.0 + slope * slope);
      float w = p_trailW * br * (0.58 + 0.22 * t) * smoothstep(0.0, 0.05, pr);
      float al = abs(lat);
      float damp = stroke(al - (w + 0.004), 0.007) * inT;
      float ridge = stroke(al - (w + 0.016), 0.009) * inT;
      float body = fillw(al - w, 0.055) * inT;
      float across = clamp(al / max(w, 0.0001), 0.0, 1.0);
      vec3 milk = mix(c1 * 0.72, mix(c1, c0, 0.72), (1.0 - smoothstep(0.22, 0.95, across)));
      milk = mix(milk, c1 * 0.56, 0.65 * smoothstep(0.72, 1.0, across));
      float gloss = fillw(abs(lat + w * 0.30) - w * 0.18, 0.05) * inT * smoothstep(0.06, 0.26, t);
      milk = mix(milk, c0, 0.66 * gloss);
      if (damp > 0.001) { col = mix(col, c1 * 0.70, damp); a = max(a, 0.88 * damp); }
      if (ridge > 0.001) { col = mix(col, c2, ridge); a = max(a, 0.88 * ridge); }
      if (body > 0.001) { col = mix(col, milk, body); a = max(a, body); }
    }
    // contact shadow on the dough under the bead at its current place
    if (pr > 0.001) {
      float bst = sin(PI * pr);
      float bx = sx + (ex - sx) * pr + amp * bst * sin(freq * pr + ph);
      float by = sy + dy * pr;
      vec2 sd = (p - vec2(bx + 0.011, by - 0.019)) * vec2(1.0, 1.30);
      float sdD = length(sd) - br * 1.18;
      float sh = fillw(sdD, 0.16) * smoothstep(0.0, 0.07, pr);
      sh *= act;
      if (sh > 0.001) { col = mix(col, c1 * 0.44, 0.72 * sh); a = max(a, 0.72 * sh); }
    }
  }
  if (wearCut > 0.0) a = 0.0;
  return vec4(col, a);
}`,
});

/** A glossy milk bead: c0 body, c1 shade and rim, c2 specular highlight. */
export const milkBead = defineShape({
  name: 'milk-bead',
  about: 'A round glossy milk bead: body in c0, shaded lower-right rim in c1, a small specular highlight in c2.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.80;
  float lit = dot(uv / max(r, 0.0001), vec2(-0.52, 0.62));
  vec3 col = mix(c1, c0, smoothstep(-1.05, -0.15, lit));
  col = mix(col, c1, 0.42 * smoothstep(0.64, 0.80, r));
  float hl = length(uv - vec2(-0.30, 0.32)) - 0.155;
  col = mix(col, c2, fillw(hl, 0.14));
  float bl = length(uv - vec2(0.26, -0.30)) - 0.080;
  col = mix(col, c0, 0.55 * fillw(bl, 0.12));
  return vec4(inked(col, d), fill(d));
}`,
});
