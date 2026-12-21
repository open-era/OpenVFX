// Shapes for the fairy-woven window frost: the framed glass pane, the interlaced glowing frost rosette with its
// growing front and twinkling glints, the little winged fairy, and a faceted crystal fallback for the 3D shard mesh.
// Colours arrive as roles: c0, c1, c2 are the layer's three colours.
import { defineShape } from '../core/index.ts';

/** A framed window pane: beveled wooden frame and cross mullion, tinted glass with a soft diagonal sheen. */
export const frostGlass = defineShape({
  name: 'frost-glass',
  about: 'A framed window pane of tinted glass with a cross mullion, a beveled frame and a soft diagonal sheen.',
  params: { frame: 0.17, bar: 0.055 },
  glsl: `float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return max(d.x, d.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec2 h = SIZE - vec2(0.09);
  float outer = sdBox2(q, h);
  float inner = sdBox2(q, h - vec2(p_frame));
  float vbar = max(abs(q.x) - p_bar, inner);
  float hbar = max(abs(q.y) - p_bar * 0.86, inner);
  float wood = min(max(outer, -inner), min(vbar, hbar));
  float pane = max(inner, -min(vbar, hbar));
  vec2 g = q / max(SIZE, vec2(0.001));
  // Diagonal glass sheen: a broad soft band and a narrow bright streak.
  float band = g.x * 0.82 + g.y * 0.57;
  float sb = (band + 0.16) / 0.22;
  float sc = (band - 0.14) / 0.07;
  float sheen = exp(-sb * sb);
  float sheen2 = exp(-sc * sc);
  // Dark tinted glass so the bright frost reads over it in every theme.
  vec3 glassCol = mix(c0, c1, 0.22);
  glassCol = mix(glassCol, c2, 0.20 + 0.16 * sheen);
  glassCol *= 0.44 + 0.26 * sheen;
  glassCol = mix(glassCol, c2, 0.36 * sheen2);
  // Wood frame: bevel lit from the upper left and a bright lip along the outer rim.
  float lit = clamp(0.52 - 0.30 * g.x - 0.30 * g.y, 0.0, 1.0);
  vec3 woodCol = mix(c0 * 0.8, c1, 0.15 + 0.5 * lit);
  float rim = 1.0 - smoothstep(0.0, 0.035, abs(outer + 0.045));
  woodCol = mix(woodCol, c2, 0.58 * rim * lit);
  float wCov = fillw(wood, 0.30);
  float gCov = fillw(pane, 0.85);
  vec3 col = mix(glassCol, woodCol, wCov);
  float a = max(wCov, gCov * (EDGE > 0.2 ? 0.45 : 1.0));
  col = inked(col, outer / (max(SIZE.y, 0.001) * 1.3));
  return vec4(col, a);
}`,
});

/** The woven frost rosette: interlaced spiral strands with frost needles, a growing front and twinkling glints.
 * `pass` 0 draws the body, 1 the glowing growth front, 2 the glints. */
export const wovenFrost = defineShape({
  name: 'woven-frost',
  about: 'Interlaced glowing frost strands and crystal needles woven in a wide rosette, with a growing front, twinkling glints and a radial thaw.',
  params: {
    span: 1.68, squash: 0.56, count: 8, twist: 2.0, grow: 1, melt: 0, head: 1,
    width: 0.045, rough: 0.45, pass: 0, seed: 0.3, glowHead: 0.75, twinkle: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec2 rad = vec2(max(p_span, 0.08), max(p_span * p_squash, 0.05));
  vec2 p = q / rad;
  float rn = length(p);
  float ang = atan(p.y, p.x);
  float front = clamp(p_grow * (1.0 - p_melt), 0.0, 1.0);
  float edge = 0.03 + 0.022 * p_rough;
  float reveal = (1.0 - smoothstep(front - edge, front + edge, rn)) * smoothstep(0.0, 0.03, front);
  float n = max(p_count, 2.0);
  float an = n * 0.5;
  float artPx = PIXEL > 0.0 ? PIXEL * SIZE.y / max(rad.y, 0.001) : 0.0;
  float wob = p_rough * 0.5 * sin(rn * 8.0 - ang * 3.0 + p_seed * 6.0);
  float ph1 = ang * an + (rn * p_twist + wob) * 6.2831853 + p_seed * 6.2831853;
  float ph2 = ang * an - (rn * p_twist - wob) * 6.2831853 - p_seed * 6.2831853;
  float w = max(p_width, 0.52 * artPx);
  float d1 = rn * abs(sin(ph1)) / max(an, 1.0);
  float d2 = rn * abs(sin(ph2)) / max(an, 1.0);
  // Ragged crystalline edges along the strands, so they read as frozen threads rather than smooth lines.
  float w1 = w + (vnoise(vec2(ph1 * 2.0, rn * 14.0) + p_seed * 7.0) - 0.5) * 0.03;
  float w2 = w + (vnoise(vec2(ph2 * 2.0, rn * 14.0) + p_seed * 11.0) - 0.5) * 0.03;
  float f1 = fillw(d1 - max(w1, 0.01), 0.16);
  float f2 = fillw(d2 - max(w2, 0.01), 0.16);

  if (p_pass > 0.5 && p_pass < 1.5) {
    // Growing front: a bright ring at the front radius and a hot wake burning over the fresh strands.
    float headW = max(0.035 + 0.055 * p_glowHead, 0.9 * artPx);
    float band = abs(rn - front);
    float gate = smoothstep(0.0, 0.035, front) * (1.0 - smoothstep(0.9, 1.0, front));
    float ring = (1.0 - smoothstep(0.0, headW, band)) * gate;
    float wake = (1.0 - smoothstep(0.0, headW * 1.9, max(front - rn, 0.0))) * step(rn, front) * max(f1, f2) * gate;
    float hot = 1.0 - smoothstep(0.0, headW * 0.5, band);
    float a = clamp(ring * (0.3 + 0.55 * p_glowHead) + wake * 0.5 + hot * p_glowHead * 0.8, 0.0, 1.0) * p_head;
    vec3 col = mix(c1, c0, clamp(ring + hot, 0.0, 1.0));
    col = mix(col, c2, wake * 0.4);
    return vec4(col, a);
  }

  if (p_pass > 1.5) {
    // Twinkling four-point glints on the lattice inside the grown frost.
    float slots = max(n, 3.0);
    float stepA = 6.2831853 / slots;
    float ai = floor(ang / stepA + 0.5);
    float aa = ai * stepA;
    float rings = 3.0;
    float ri = floor(rn * rings) + 1.0;
    float rr = ri / (rings + 1.0);
    float h1 = hash21(vec2(ai, ri) + p_seed * 5.0);
    float h2 = hash21(vec2(ai + 11.0, ri * 1.7 + 3.0) + p_seed * 9.0);
    vec2 ctr = vec2(cos(aa), sin(aa)) * rr;
    vec2 dd = p - ctr;
    float on = step(0.45, h2);
    float tw = 0.55 + 0.45 * sin(T * (4.0 + 5.0 * h1) + h2 * 40.0);
    float growK = mix(1.0, tw, p_twinkle);
    float radS = max((0.032 + 0.04 * h1) * (0.4 + 0.6 * growK), 0.8 * artPx);
    float sr = max(radS, 0.004);
    float star = (sqrt(abs(dd.x)) + sqrt(abs(dd.y)) - sqrt(sr)) * 2.0 * sqrt(sr);
    float cov = max(fillw(star, 0.10), fillw(length(dd) - sr * 0.34, 0.06));
    float vis = on * reveal * smoothstep(0.0, 0.08, front) * (0.35 + 0.65 * growK);
    return vec4(mix(c1, c0, mix(0.6, 1.0, growK)), cov * vis);
  }

  // Body: crystal needles under two families of spiral strands that pass over and under each other.
  float needle = fillw(rn * abs(sin(ang * an + p_seed * 3.1 + wob * 1.5)) / max(an, 1.0) - max(w * 0.6, 0.65 * artPx), 0.10);
  float cell = mod(floor(ph1 / 3.1415927) + floor(ph2 / 3.1415927), 2.0);
  float over1 = 1.0 - cell;
  float topCov = mix(f2, f1, over1);
  float underCov = mix(f1, f2, over1);
  float dTop = mix(d2, d1, over1);
  float shadow = 1.0 - 0.45 * (1.0 - smoothstep(w * 0.8, w * 2.8, dTop));
  vec3 topCol = mix(c0, c2, cell);
  vec3 underCol = mix(c1, c2, 0.25) * shadow;
  vec3 col = mix(c2, c0, 0.15);
  float a = needle * reveal * 0.9;
  col = mix(col, underCol, smoothstep(0.0, 0.45, underCov));
  a = max(a, underCov * reveal);
  col = mix(col, topCol, smoothstep(0.0, 0.45, topCov));
  a = max(a, topCov * reveal);
  float nod = fillw(max(d1, d2) - w * 1.25, 0.06) * reveal;
  col = mix(col, c2, smoothstep(0.0, 0.5, nod));
  a = max(a, nod);
  if (EDGE > 0.2) {
    float haze = 0.09 * (0.3 + 0.7 * vnoise(p * 5.0 + p_seed * 13.0)) * reveal;
    col = mix(col, mix(c0, c1, 0.5), haze * (1.0 - a));
    a = max(a, haze);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** The little glowing fairy: a hot star core, four veil wings fluttering around a hinge, and a soft halo. */
export const fairyFigure = defineShape({
  name: 'fairy-figure',
  about: 'A tiny glowing fairy: a bright star core with two pairs of fluttering veil wings and a soft halo.',
  params: { flap: 0.6, halo: 0.8 },
  glsl: `float petalSD(vec2 p, float ang, float len, float wid) {
  float c = cos(ang), s = sin(ang);
  vec2 r = vec2(p.x * c + p.y * s, -p.x * s + p.y * c);
  r.x -= len;
  vec2 q = vec2(r.x / max(len, 0.001), r.y / max(wid, 0.001));
  return (length(q) - 1.0) * min(len, wid);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x), uv.y);
  vec2 w = p - vec2(0.04, 0.0);
  float upAng = mix(0.08, 1.02, p_flap);
  float loAng = mix(-0.06, -0.78, p_flap);
  float dUp = petalSD(w, upAng, 0.38, 0.17);
  float dLo = petalSD(w, loAng, 0.29, 0.13);
  vec3 wingCol = mix(c0, c1, smoothstep(0.0, 0.62, w.x));
  float vein = min(abs(w.y - w.x * 0.32 + 0.05 * sin(w.x * 11.0 + p_flap * 6.0)), abs(w.y + w.x * 0.42 + 0.04));
  wingCol = mix(wingCol, c2, 0.38 * (1.0 - smoothstep(0.0, 0.06, vein)));
  float wCov = fillw(min(dUp, dLo), 0.32);
  vec2 core = uv - vec2(0.0, -0.05);
  float cr = length(core);
  float coreCov = fillw(cr - 0.21, 0.30);
  float sr = 0.46;
  float star = (sqrt(abs(core.x)) + sqrt(abs(core.y)) - sqrt(sr)) * 2.0 * sqrt(sr);
  float starCov = fillw(star, 0.22);
  float haloA = (EDGE > 0.2) ? 0.62 * p_halo * halo(cr, 0.78) : 0.0;
  vec3 col = wingCol;
  float a = wCov * 0.95;
  col = mix(col, c2, smoothstep(0.0, 0.4, starCov) * 0.9);
  a = max(a, starCov * 0.95);
  col = mix(col, c2, smoothstep(0.0, 0.4, coreCov));
  a = max(a, coreCov);
  col = mix(col, c2, clamp(haloA * (1.0 - a), 0.0, 1.0));
  a = clamp(a + haloA * (1.0 - a), 0.0, 1.0);
  return vec4(col, a);
}`,
});

/** A faceted ice crystal splinter: a tall diamond with a bright ridge and lit tip; fallback of the 3D shard mesh. */
export const iceCrystal = defineShape({
  name: 'ice-crystal',
  about: 'A faceted ice crystal splinter with a bright ridge and lit tip.',
  params: { aspect: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float d = max(abs(q.x) * 2.05 + abs(q.y) * 0.72 - 0.78, abs(q.y) - 0.9);
  vec3 col = mix(c1, c0, smoothstep(-0.4, 0.5, q.x * 0.8 + q.y * 0.5));
  float ridge = 1.0 - smoothstep(0.0, 0.16, abs(q.x * 2.05 + q.y * 0.38));
  col = mix(col, c2, 0.6 * ridge);
  col = mix(col, c2, 0.45 * smoothstep(0.25, 0.8, q.y));
  return vec4(inked(col, d * 0.85), fillw(d, 0.28));
}`,
});
