import { defineShape } from '../core/define.ts';

// Glazed floor tiles with recessed grout under a milk spill. The grid is laid in ground units shared with the
// puddle shader, so the grout lines show faintly through the thin milk film as it dries back across them.
export const tileFloor = defineShape({
  name: 'milk-tile-floor',
  about: 'Glazed ceramic floor tiles with recessed grout seams on a small round patch that crumbles away at the end.',
  params: { reach: 2.58, tile: 1.15, gap: 0.042, shift: 0.37, grain: 1.3, erode: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  // A rounded-square patch of floor centred on the spill.
  vec2 qb = abs(w) - vec2(p_reach * 0.74);
  float dPatch = length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0) - p_reach * 0.20;
  float patchM = soft > 0.5 ? 1.0 - smoothstep(-0.16 * p_reach, 0.0, dPatch) : fillw(dPatch, 0.14);
  if (patchM <= 0.001) return vec4(0.0);
  // The floor crumbles inward from its rim at the very end, with a ragged crumb edge.
  float hole = 0.5 * vnoise(w * 4.6 + vec2(p_grain, 2.6)) + 0.5 * vnoise(w * 9.2 - vec2(1.7, p_grain));
  float radN = clamp(length(w) / max(p_reach * 0.94, 0.001), 0.0, 1.0);
  float val = 0.16 + 0.84 * (0.86 * (1.0 - radN * radN) + 0.14 * hole);
  float th = 0.14 + 0.90 * p_erode;
  float keep = soft > 0.5 ? smoothstep(th - 0.03, th + 0.015, val) : step(th, val);
  if (keep <= 0.001) return vec4(0.0);
  vec2 g = (w + vec2(p_shift, p_shift)) / p_tile;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 e = (0.5 - abs(f)) * p_tile;
  float edgeD = min(e.x, e.y);
  float groutM = fillw(edgeD - p_gap, 0.11);
  float tone = hash21(id + vec2(p_grain, 2.7));
  float tone2 = hash21(id.yx * 1.7 + vec2(3.1, p_grain));
  float mott = vnoise(w * 1.85 + vec2(p_grain, 0.0));
  float glaze = vnoise(w * 4.6 - vec2(2.3, p_grain));
  vec3 face = mix(c1, c0, 0.24 + 0.30 * tone + 0.16 * (mott - 0.5));
  face = mix(face, c2, 0.12 + 0.10 * glaze + 0.07 * tone2);
  float bevW = p_tile * 0.085;
  float lip = 1.0 - smoothstep(0.0, bevW, edgeD - p_gap);
  float lit = 0.5 + 0.60 * f.y + 0.40 * f.x;
  face = mix(face, c2, 0.40 * lip * smoothstep(0.42, 0.95, lit));
  face = mix(face, c1 * 0.66, 0.42 * lip * smoothstep(0.52, 0.02, lit));
  float line = stroke(edgeD - p_gap - 0.02, 0.018);
  face = mix(face, c1 * 0.7, 0.45 * line);
  float gg = vnoise(w * 10.5 + vec2(p_grain * 1.3, 0.7));
  vec3 groutC = mix(c1 * 0.44, c1 * 0.72, gg);
  groutC = mix(groutC, c2, 0.14 * gg);
  vec3 rgb = mix(face, groutC, groutM);
  return vec4(rgb, patchM * keep);
}`,
});

// One shader for the milk spill: the wet body, the gloss band sliding over it, and the cracked dry crust. All three
// modes share the same irregular shoreline, so the receding wet edge and the crust left behind line up.
export const milkPool = defineShape({
  name: 'milk-tile-pool',
  about: 'A milky puddle on tiles: creamy wet body that recedes from its rim, a gloss sheen sliding over the wet film, and a cracked chalky crust that crumbles away.',
  params: {
    mode: 0, edge: 0.74, lobes: 0.3, phase: 1.3, dry: 0, cracks: 3.4, sweep: -1.25, gloss: 1,
    pitch: 1.15, gap: 0.042, shift: 0.37, grain: 1.3, erode: 0,
  },
  glsl: `float poolEdge(vec2 q, float phase) {
  float ang = atan(q.y, q.x);
  float w1 = vnoise(q * 2.6 + vec2(phase, phase * 1.7)) - 0.5;
  float w2 = vnoise(q * 5.1 - vec2(phase * 0.8, phase)) - 0.5;
  float lobe = 0.050 * sin(3.0 * ang + phase * 6.0) + 0.034 * sin(5.0 * ang + 1.7 + phase * 4.0)
             + 0.022 * sin(8.0 * ang + 2.9 - phase * 5.0);
  return p_edge * (1.0 + p_lobes * (lobe + 0.40 * w1 + 0.16 * w2));
}

vec2 crackPair(vec2 q, float freq, float seed) {
  vec2 key = vec2(seed, seed * 1.37);
  vec2 wv = vec2(vnoise(q * 1.55 + key), vnoise(q * 1.55 + key + vec2(7.3, 4.2))) - 0.5;
  vec2 p = q * freq + 2.2 * wv;
  float a = vnoise(p);
  float b = vnoise(p * 2.07 + vec2(11.3, 5.7));
  float ka = clamp(1.0 - abs(2.0 * a - 1.0), 0.0, 1.0);
  float kb = clamp(1.0 - abs(2.0 * b - 1.0), 0.0, 1.0);
  float thin = max(pow(ka, 8.0), 0.50 * pow(kb, 16.0));
  float wide = max(pow(ka, 4.5), 0.45 * pow(kb, 8.0));
  return vec2(thin, wide);
}

vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 w = uv * SIZE;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float r = length(q);
  float edgeR = poolEdge(q, p_phase);
  float dEdge = r - edgeR;
  // The wet film pulls back toward the centre as the milk dries.
  float wetEdge = edgeR * (1.0 - 1.08 * p_dry)
    + p_dry * p_lobes * 0.07 * (vnoise(q * 4.4 + vec2(5.1, p_phase)) - 0.5);
  float dWet = r - wetEdge;
  // Grout lines of the floor showing faintly through thin milk.
  vec2 g = (w + vec2(p_shift, p_shift)) / p_pitch;
  vec2 gf = fract(g) - 0.5;
  vec2 ge = (0.5 - abs(gf)) * p_pitch;
  float grout = fillw(min(ge.x, ge.y) - p_gap, 0.12);
  float cloud = 0.55 * vnoise(q * 2.3 + vec2(p_grain, p_phase))
              + 0.30 * vnoise(q * 4.9 - vec2(p_phase, p_grain))
              + 0.15 * vnoise(q * 9.6 + vec2(p_grain * 1.3, 2.2));
  if (p_mode < 0.5) {
    float d = max(dEdge, dWet);
    float cover = fillw(d, 0.35);
    if (cover <= 0.001) return vec4(0.0);
    float rim = smoothstep(-0.13, -0.012, dEdge);
    vec3 milk = mix(c1, c0, 0.68 + 0.28 * cloud);
    milk = mix(milk, c2, 0.26 * rim + 0.08 * (1.0 - cloud));
    milk = mix(milk, mix(c1, c0, 0.35) * 0.84, grout * 0.60);
    float light = 0.5 + 0.26 * (q.y * 0.8 - q.x * 0.5);
    milk *= 0.93 + 0.14 * light;
    float speck = step(0.986, hash21(floor(q * 24.0) + vec2(p_grain, p_phase)));
    milk = mix(milk, c0, 0.35 * speck * (1.0 - rim));
    return vec4(inked(milk, d), cover);
  }
  if (p_mode < 1.5) {
    // Wet gloss: a wide reflection band and a thin companion sliding over the wet film, plus sparse glints.
    float d = max(dEdge, dWet);
    float cover = fillw(d, 0.30) * (1.0 - p_dry * 0.85);
    if (cover <= 0.001) return vec4(0.0);
    float inner = soft > 0.5 ? 1.0 - smoothstep(-0.09, -0.01, dWet) : (dWet < -0.04 ? 1.0 : 0.0);
    float bandPos = q.x * 0.70 + q.y * 0.46 + (fract(p_grain * 0.73) - 0.5) * 0.6;
    float bp = bandPos - p_sweep;
    float w1 = 0.105 * p_gloss;
    float w2 = 0.028 * p_gloss;
    float sheen = max(stroke(bp, w1), stroke(abs(bp - 0.18 * p_gloss), w2));
    float hot = 1.0 - smoothstep(0.0, max(w1, 0.001), abs(bp));
    float gn = vnoise(q * 7.2 + vec2(p_phase * 2.1, p_grain));
    float glint = (soft > 0.5 ? smoothstep(0.84, 0.96, gn) : step(0.93, gn)) * (1.0 - p_dry);
    float edgeFade = soft > 0.5 ? 0.35 + 0.65 * inner : inner;
    float mask = max(sheen, 0.75 * glint) * cover * edgeFade;
    if (mask <= 0.001) return vec4(0.0);
    vec3 rgb = mix(c1, c0, clamp(0.20 + 0.75 * hot + 0.25 * glint, 0.0, 1.0));
    return vec4(rgb, mask);
  }
  // Dried milk crust: a chalky film with a pale tide line and a network of fine cracks; it breaks into crumbs and goes.
  float dCrust = max(dEdge, -dWet);
  float crustIn = soft > 0.5 ? smoothstep(0.015, 0.14, p_dry) : (p_dry > 0.02 ? 1.0 : 0.0);
  vec2 c1p = crackPair(q, p_cracks * 1.35, p_grain);
  vec2 c2p = crackPair(q * 1.5 + 3.3, p_cracks * 2.60, p_grain + 4.7);
  float crack = max(c1p.x, 0.42 * c2p.x);
  float lip = max(c1p.y, 0.40 * c2p.y);
  float field = 0.55 * (0.55 * vnoise(q * 8.5 + vec2(p_grain, 3.7)) + 0.45 * vnoise(q * 17.0 - vec2(p_phase, p_grain)))
              + 0.45 * (1.0 - clamp(r / max(edgeR, 0.001), 0.0, 1.0));
  float th = -0.05 + 1.15 * p_erode;
  float keep = soft > 0.5 ? smoothstep(th - 0.02, th + 0.05, field) : step(th, field);
  float cover = fillw(dCrust, 0.35) * crustIn * keep;
  if (cover <= 0.001) return vec4(0.0);
  float rim = smoothstep(-0.11, -0.02, dEdge);
  float light = 0.5 + 0.28 * (q.y * 0.85 - q.x * 0.5);
  vec3 chalk = mix(c1, c0, 0.36 + 0.30 * cloud);
  chalk = mix(chalk, c2, 0.14 * lip * (0.45 + 0.55 * light) + 0.24 * rim + 0.07 * cloud);
  chalk = mix(chalk, c1 * 0.48, 0.94 * crack);
  float tide = stroke(dEdge + 0.055, 0.03);
  chalk = mix(chalk, c0, 0.55 * tide * (1.0 - 0.5 * p_erode));
  chalk *= 0.96 + 0.08 * light;
  return vec4(inked(chalk, dCrust), cover);
}`,
});

// Flat-host stand-in for the lifted crust flakes: small curled chips scattered round the drying front.
export const milkChips = defineShape({
  name: 'milk-tile-chips',
  about: 'Small curled chalky flakes lifting off the drying front: a flat stand-in for the tumbling crust shards.',
  params: { ring: 0.66, dry: 0, grow: 0, erode: 0, count: 6, seed: 1, chip: 0.085 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float cover = 0.0;
  vec3 col = c0;
  float shadow = 0.0;
  float ringR = p_ring * (1.0 - 0.5 * p_dry);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float h1 = hash21(vec2(fi * 3.17 + 0.7, p_seed));
      float h2 = hash21(vec2(fi * 5.31 + 2.3, p_seed + 4.1));
      float h3 = hash21(vec2(fi * 1.57 + 1.1, p_seed + 7.9));
      float ang = fi * 6.2831853 / max(p_count, 1.0) + h1 * 1.2 + p_seed;
      float rad = ringR * (0.74 + 0.42 * h2);
      vec2 c = vec2(cos(ang), sin(ang)) * rad;
      float grown = clamp(p_grow * (1.25 + 0.5 * h3) - 0.15 * h2, 0.0, 1.0);
      float gone = clamp(p_erode * 1.25 - 0.35 * h1 - 0.12, 0.0, 1.0);
      float sz = p_chip * (0.55 + 0.7 * h3) * grown * (1.0 - gone);
      if (sz > 0.012) {
        float turn = ang + 1.1 + h3 * 2.2;
        vec2 d = rot2(turn) * (uv - c - vec2(0.0, 0.035 * grown));
        vec2 e = d / sz;
        float curl = e.y + 0.55 * e.x * e.x;
        float bd = (length(vec2(e.x * 0.95, curl * 1.9)) - 1.0) * sz;
        float m = fillw(bd, 0.05);
        vec2 ds = rot2(turn) * (uv - c - vec2(0.02, -0.03 - 0.02 * grown));
        float sh = fillw((length(ds / (sz * 0.95)) - 1.0) * sz, 0.06);
        shadow = max(shadow, sh * grown * (1.0 - gone));
        if (m > cover * 0.5) {
          float shade = 0.5 + 0.5 * smoothstep(-1.0, 1.0, curl);
          vec3 cc = mix(c1, c0, 0.52 + 0.38 * shade);
          cc = mix(cc, c2, 0.42 * smoothstep(0.25, 0.95, e.x * 0.6 + shade));
          cc = mix(cc, c1 * 0.6, 0.5 * smoothstep(-0.9, -0.3, -curl));
          col = mix(col, cc, step(cover, m));
          cover = max(cover, m);
        }
      }
    }
  }
  vec3 rgb = mix(c1 * 0.55, col, step(0.02, cover));
  float sa = soft > 0.5 ? max(cover, shadow * 0.55) : max(cover, shadow);
  return vec4(rgb, sa);
}`,
});
