// Pale flower on moss: a lumpy moss cushion with clumps, pale tufts and a pulse wave (mossCushion), a rosette of
// rounded petals around a glowing heart (bloomPetals), a diffused halo with diamond rays (bloomHalo), a bowed stalk
// with two leaves and a calyx (bloomStem), and scalloped ripple rings washing over the moss (mossRipple).
import { defineShape } from '../core/define.ts';

export const mossCushion = defineShape({
  name: 'moss-cushion',
  about:
    'A lumpy cushion of moss lying on the ground (c0 lit moss top, c1 deep creases, c2 pale tufts, rim and pulse wave). ' +
    'U runs 0..1 over the cycle; p_pulses sets how many pulse waves flush across it, p_lobes its lumpy edge and ' +
    'p_density its clump richness. p_solid 1 draws crisp flat patches for flat themes.',
  params: {
    /** Lumpiness of the cushion edge and satellite clumps, 0.3..1.8. */
    lobes: 1,
    /** Richness of clumps, creases and pale tufts, 0.35..1.75. */
    density: 1,
    /** Whole number of pulse waves over the layer, 1..3. */
    pulses: 2,
    /** Per-play seed phase, 0..1. */
    phase: 0,
    /** 1 for flat themes with no translucent paint, 0 for soft velvety paint. */
    solid: 0,
  },
  glsl: `float mossSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float mossBlob(vec2 p, float rad, float seed, float wob) {
  vec2 d = normalize(p + vec2(1e-5, 2e-5));
  float a = vnoise(d * 2.1 + seed);
  float b = vnoise(d * 4.3 - seed * 1.3 + 4.1);
  return length(p) - rad * (1.0 + wob * (0.62 * (a - 0.5) + 0.38 * (b - 0.5)));
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  if (r > 0.975) return vec4(0.0);
  float lp = clamp(p_lobes, 0.3, 1.8);
  float dens = clamp((p_density - 0.35) / 1.4, 0.0, 1.0);
  float n = max(1.0, floor(p_pulses + 0.5));
  float ph = fract(U * n);
  float breath = 0.5 + 0.5 * cos(ph * TURN);
  float pseed = fract(p_phase);
  vec2 sOff = vec2(fract(pseed * 11.3 + 0.13), fract(pseed * 5.71 + 0.57));

  // Domain warp turns the round pad into an uneven moss cushion.
  vec2 warp = vec2(vnoise(uv * 2.1 + sOff * 8.0), vnoise(uv * 2.1 - sOff * 6.7 + 3.1)) - 0.5;
  vec2 wuv = uv + warp * (0.11 + 0.07 * lp);

  // Central mound merged with eight soft satellite clumps for a lumpy silhouette that nearly fills the quad.
  float d = length(wuv) - (0.48 + 0.04 * dens);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 2.31 + 1.7, fract(pseed * 29.3) * 8.0 + 0.5));
    float h2 = hash21(vec2(fi * 3.97 + 0.9, fract(pseed * 17.1) * 6.0 + 0.25));
    float ang = (fi + (h1 - 0.5) * 0.7) * (TURN / 8.0) + pseed * TURN;
    vec2 c = vec2(cos(ang), sin(ang)) * (0.32 + 0.18 * h2);
    float rad = 0.15 + 0.12 * h1 + 0.03 * dens;
    d = mossSmin(d, mossBlob(wuv - c, rad, h2 * 9.7 + fi * 1.3, 0.26 + 0.2 * lp), 0.10 + 0.05 * lp);
  }
  // Fuzzy, tufted margin kept inside the quad.
  float nEdge = vnoise(uv * 9.5 + sOff * 5.0) - 0.5;
  float nEdge2 = vnoise(uv * 19.0 - sOff * 3.0 + 2.3) - 0.5;
  d -= (nEdge * 0.048 + nEdge2 * 0.018) * lp;
  d -= max(0.0, vnoise(uv * 24.0 + sOff * 13.0) - 0.62) * 0.09 * lp;
  d = max(d, r - 0.94);
  if (d > 0.12) return vec4(0.0);

  float nBroad = fbm(wuv * 3.4 + sOff * 7.0);
  float nMed = vnoise(wuv * 6.8 - sOff * 5.0 + 1.7);
  float nFine = vnoise(uv * 15.0 + sOff * 11.0);
  float nVelvet = vnoise(uv * 29.0 - sOff * 8.0 + 4.2);
  float foldNoise = 0.55 * nBroad + 0.45 * nMed;
  float fw = mix(0.22, 0.05, S);
  float crease = 1.0 - smoothstep(0.47 - 0.5 * fw, 0.47 + 0.5 * fw, foldNoise);
  float pillow = clamp(0.48 * nMed + 0.34 * nFine + 0.18 * nVelvet, 0.0, 1.0);
  float cushion = smoothstep(0.50, 0.72, pillow);
  float clump = smoothstep(0.54, 0.74, vnoise(wuv * 10.5 + sOff * 3.0 + vec2(2.3, 0.7)));
  float clumpN = vnoise(wuv * 13.0 + sOff * 4.0 + vec2(1.1, 3.3));
  float gap = 1.0 - smoothstep(0.42, 0.56, clumpN);
  // Pale tufts: short ridged fibres poking up out of the moss, brightened by each pulse.
  float rid = 1.0 - abs(2.0 * vnoise(wuv * 6.0 + sOff * 9.0 + vec2(1.3, 4.1)) - 1.0);
  float fleck = smoothstep(mix(0.80, 0.86, S), 0.97, rid) * smoothstep(0.48, 0.72, nFine) * (1.0 - smoothstep(0.60, 0.88, r));

  // Pulse wave flushing outward through the cushion.
  float rn = clamp(r / 0.88, 0.0, 1.15);
  float eWave = 1.0 - (1.0 - ph) * (1.0 - ph);
  float waveR = mix(0.05, 1.05, 0.38 * ph + 0.62 * eWave);
  float band = halo(abs(rn - waveR), 0.26 + 0.15 * ph) * smoothstep(0.0, 0.10, ph) * (1.0 - smoothstep(0.76, 1.0, ph));
  float flush = clamp(band * (0.62 + 0.38 * dens), 0.0, 1.0);
  float rim = smoothstep(-0.11, -0.012, d);

  float lit = clamp(0.26 + 0.44 * cushion + 0.26 * clump + 0.18 * (nMed - 0.5) - 0.38 * crease - 0.22 * gap, 0.0, 0.95);
  vec3 col = mix(c1, c0, lit);
  col *= mix(0.76, 1.0, clamp(0.30 + 0.70 * cushion - 0.40 * crease, 0.0, 1.0));
  col = mix(col, c1, clamp(0.50 * rim, 0.0, 0.8));
  col = mix(col, c2, clamp(fleck * (0.35 + 0.55 * breath) * (0.55 + 0.45 * dens), 0.0, 0.8));
  col = mix(col, c2, clamp(flush * (0.22 + 0.14 * dens) * mix(0.9, 1.4, S), 0.0, 0.42));

  float cov = fillw(d, 0.55);
  float fuzz = (1.0 - S) * EDGE * 0.40 * halo(max(d, 0.0), 0.07) * (0.55 + 0.45 * nFine) * (0.82 + 0.18 * breath);
  float a = mix(clamp(cov * 0.97 + fuzz, 0.0, 1.0), cov, S);
  if (a <= 0.004) return vec4(0.0);
  return vec4(inked(col, d), a);
}`,
});

export const bloomPetals = defineShape({
  name: 'bloom-petals',
  about:
    'A rosette of rounded petals around a glowing heart (c0 pale petal tips, c1 deeper base and seams, c2 heart, ' +
    'veins and pulse flush). p_petals is the petal count, p_open narrows and shortens the petals when low, and ' +
    'p_pulse brightens the heart and flushes light outward.',
  params: {
    /** Number of petals around the heart, 4..9. */
    petals: 6,
    /** Petal opening 0..1: 0 for narrow, short petals, 1 for a wide open bloom. */
    open: 0.8,
    /** Pulse brightness 0..1. */
    pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float r = length(uv);
  if (r > 0.985) return vec4(0.0);
  float n = max(4.0, floor(p_petals + 0.5));
  float sector = TURN / n;
  float a = mod(atan(uv.y, uv.x + 0.00001) + 0.5 * sector, sector) - 0.5 * sector;
  vec2 q = vec2(cos(a), sin(a)) * r;
  float open = clamp(p_open, 0.0, 1.0);
  float pul = clamp(p_pulse, 0.0, 1.0);
  float sw = sin(0.5 * sector);
  float cw = max(cos(0.5 * sector), 0.2);
  float cx = mix(0.44, 0.47, open);
  float rx = mix(0.28, 0.40, open);
  float halfW = cx * (sw / cw) * mix(0.72, 0.98, open);
  vec2 e = (q - vec2(cx, 0.0)) / vec2(rx, halfW);
  float dPetal = (length(e) - 1.0) * min(rx, halfW);
  float heartR = 0.21;
  float dHeart = r - heartR;
  float d = min(dPetal, dHeart);

  // Deep shade at the base rising to the pale petal tips, flushed by accent light at the pulse.
  vec3 rgb = mix(c1, c0, smoothstep(0.16, 0.66, r));
  float flush = clamp(pul * (1.0 - smoothstep(0.10, 0.72, r)), 0.0, 1.0);
  rgb = mix(rgb, c2, 0.42 * flush);
  // Centre vein of each petal.
  float vein = (1.0 - smoothstep(0.0, 0.042 * (0.9 + 0.6 * r), abs(q.y)))
             * smoothstep(heartR - 0.03, heartR + 0.10, r) * (1.0 - smoothstep(0.68, 0.88, r));
  rgb = mix(rgb, c2, 0.55 * vein);
  // Shaded seam where neighbouring petals meet.
  float lat = abs(sin(a)) / max(sw, 0.08);
  float seam = smoothstep(0.72, 0.99, lat) * smoothstep(0.18, 0.38, r) * (1.0 - smoothstep(0.74, 0.92, r));
  rgb = mix(rgb, c1, 0.5 * seam);
  // Bright pale lip along each petal rim.
  float lip = smoothstep(-0.075, -0.015, dPetal) * (1.0 - smoothstep(-0.005, 0.02, dPetal));
  rgb = mix(rgb, c0, 0.42 * lip * (0.4 + 0.6 * pul));

  // Glowing heart with a pale highlight and a darker ring around it.
  float hm = fillw(dHeart, 0.26);
  float hr = clamp(r / heartR, 0.0, 1.0);
  vec3 hcol = mix(c2, c1, smoothstep(0.55, 1.0, hr) * 0.55);
  hcol = mix(hcol, c0, (0.52 + 0.34 * pul) * (1.0 - smoothstep(0.0, 0.56, hr)));
  rgb = mix(rgb, hcol, hm);
  float hRing = smoothstep(heartR - 0.005, heartR + 0.016, r) * (1.0 - smoothstep(heartR + 0.022, heartR + 0.05, r));
  rgb = mix(rgb, c1, 0.55 * hRing * (1.0 - hm));

  return vec4(inked(rgb, d), fillw(d, 0.55));
}`,
});

export const bloomHalo = defineShape({
  name: 'bloom-halo',
  about:
    'A diffused halo with one tapered ray of light along each petal (c0 halo tint, c1 bright ray core). p_pulse 0..1 ' +
    'brightens the rays and the soft glow; soft themes add a round glow, flat themes keep the crisp rays.',
  params: {
    /** Number of rays, aligned with the petals, 3..9. */
    rays: 6,
    /** Pulse brightness 0..1. */
    pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float r = length(uv);
  if (r > 0.985) return vec4(0.0);
  float pul = clamp(p_pulse, 0.0, 1.0);
  float n = max(3.0, floor(p_rays + 0.5));
  float sector = TURN / n;
  float a = mod(atan(uv.y, uv.x + 0.00001) + 0.5 * sector, sector) - 0.5 * sector;
  vec2 q = vec2(cos(a), sin(a)) * r;
  float w = 0.090 * (1.0 - smoothstep(0.60, 0.92, r));
  float rayD = max(abs(q.y) - w, r - 0.90);
  float ray = fillw(rayD, 0.09) * smoothstep(0.50, 0.64, r) * (1.0 - smoothstep(0.80, 0.94, r));
  float soft = EDGE > 0.2 ? (1.0 - smoothstep(0.0, 0.94, r)) * (0.18 + 0.55 * pul) : 0.0;
  float aOut = max(ray, soft);
  if (aOut <= 0.004) return vec4(0.0);
  return vec4(mix(c0, c1, clamp(0.15 + 0.45 * pul * ray, 0.0, 1.0)), aOut);
}`,
});

export const bloomStem = defineShape({
  name: 'bloom-stem',
  about:
    'A bowed stalk with two alternating lance leaves and a small calyx cup at the top (c0 lit stalk, c1 deep shade, ' +
    'c2 leaf and calyx accent). p_bend bows the stem, p_leaves lengthens the leaves and p_length shortens the ' +
    'stalk from the top when closing.',
  params: {
    /** Bow of the stalk, -0.4..0.4. */
    bend: 0.08,
    /** Length and breadth of the two leaves, 0.4..1.5. */
    leaves: 1,
    /** Visible length of the stalk, 0..1. */
    length: 1,
  },
  glsl: `float stemBlade(vec2 q, vec2 v, float width) {
  float t = clamp(dot(q, v) / dot(v, v), 0.0, 1.0);
  return length(q - t * v) - width * 4.0 * t * (1.0 - t);
}

vec4 shape(vec2 uv) {
  vec2 q = uv;
  float t = clamp((q.y + 0.80) / 1.60, 0.0, 1.0);
  float x = p_bend * 4.0 * t * (1.0 - t);
  float stem = abs(q.x - x) - mix(0.095, 0.055, t);
  float lv = clamp(p_leaves, 0.4, 1.5);
  float y1 = -0.176;
  float t1 = (y1 + 0.80) / 1.60;
  float x1 = p_bend * 4.0 * t1 * (1.0 - t1);
  float y2 = 0.016;
  float t2 = (y2 + 0.80) / 1.60;
  float x2 = p_bend * 4.0 * t2 * (1.0 - t2);
  vec2 l1 = q - vec2(x1, y1);
  vec2 l2 = q - vec2(x2, y2);
  float leaf = min(stemBlade(l1, vec2(-0.42, 0.27) * lv, 0.120 * lv),
                   stemBlade(l2, vec2(0.38, 0.24) * lv, 0.105 * lv));
  vec2 cal = (q - vec2(p_bend * 0.36 * 0.9 * 0.1, 0.64)) / vec2(0.16, 0.12);
  float cup = (length(cal) - 1.0) * 0.12;
  float d = min(min(stem, leaf), cup);
  d = max(d, abs(q.y) - 0.80);
  d = max(d, q.y - (-0.82 + 1.62 * p_length));
  d = max(d, abs(q.x) - 0.80);
  if (d > 0.12) return vec4(0.0);
  vec3 rgb = mix(c1, c0, 0.30 + 0.45 * t);
  if (leaf < stem && leaf < cup) rgb = mix(c0, c1, 0.30 + 0.35 * smoothstep(-0.1, 0.15, q.y));
  if (cup < stem && cup < leaf) rgb = mix(c0, c2, 0.45);
  return vec4(inked(rgb, d), fillw(d, 0.30));
}`,
});

export const mossRipple = defineShape({
  name: 'moss-ripple',
  about:
    'Scalloped ripple rings spreading outward over the ground (c0 pale crest, c1 soft halo, c2 trailing echo). U ' +
    'runs 0..1 over one pulse; p_width sets band thickness, p_lobes the angular wander, p_scallop the number of ' +
    'petal-like scallops and p_solid 1 draws crisp flat bands.',
  params: {
    /** Half-thickness of the ripple band in uv, 0.012..0.16. */
    width: 0.10,
    /** Angular wander and arc breaking, 0.3..1.8. */
    lobes: 1,
    /** Number of petal-like scallops around each ring, 3..9. */
    scallop: 6,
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
  float ang = atan(uv.y, uv.x + 0.00001);
  float sc = max(3.0, floor(p_scallop + 0.5));
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float ph = fract(U - fi * 0.22);
    float env = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.70, 1.0, ph));
    float live = step(0.001, env);
    float e = 1.0 - (1.0 - ph) * (1.0 - ph);
    float rr = mix(0.12, 0.70, 0.36 * ph + 0.64 * e);
    float wob = (vnoise(dir * 2.2 + vec2(pseed * 5.3, pseed * 2.9) + ph * 0.6) - 0.5) * 0.09
              + (vnoise(dir * 5.1 - vec2(pseed * 4.3, pseed * 6.1) + 1.9) - 0.5) * 0.035;
    wob *= lp * (0.45 + 0.55 * ph);
    float scallop = 0.022 * cos(ang * sc + pseed * 6.2831853 + fi * 1.7) * e * lp;
    float rw = r - rr - wob - scallop;
    float seg = vnoise(dir * 3.6 + vec2(pseed * 8.7, pseed * 2.1) + ph * 1.3 + fi * 3.1);
    float arc = smoothstep(0.36, 0.66, seg);
    float halfW = max(wBase * (1.25 - 0.45 * ph) * env * (i == 0 ? 1.0 : 0.46) * mix(0.4, 1.0, arc), 0.002);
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
