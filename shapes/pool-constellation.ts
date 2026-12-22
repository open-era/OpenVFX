// Shapes for a constellation rippling across a tiled pool floor: the wet tile grid, the linked star
// figure drawn over it, and the ripple crest sweeping out across both.
import { defineShape } from '../core/define.ts';

/**
 * The tiled pool floor: square glazed tiles with darker grout, lit and gently bent as the ripple passes.
 * c0 is the warm tile face, c1 the grout and cool tile variation, c2 the lit tiles and wave crest.
 */
export const poolTiles = defineShape({
  name: 'pool-tiles',
  about: 'Wet square pool tiles on the ground that brighten as a ripple wave crosses them.',
  params: { front: 0.05, breadth: 0.24, wave: 0.05, rings: 4, cells: 8, calm: 0 },
  glsl: `vec2 poolWarp(vec2 p, float front, float rings, float wave, float phase) {
  float r = length(p);
  float d = r - front;
  float behind = 1.0 - smoothstep(-0.10, 0.42, d);
  float env = behind * smoothstep(0.02, 0.18, front);
  float wob = sin(r * (rings * 6.2831853) - phase) * wave * env;
  return p + (p / max(r, 0.001)) * wob;
}
vec4 shape(vec2 uv) {
  float r0 = length(uv);
  float soft = step(0.2, EDGE);
  float disc = mix(step(r0, 0.90), 1.0 - smoothstep(0.855, 0.905, r0), soft);
  if (disc <= 0.001) return vec4(0.0);
  float phase = p_calm > 0.5 ? PLAY * 6.2831853 : T * 7.0 + PLAY * 6.2831853;
  vec2 p = poolWarp(uv, p_front, p_rings, p_wave, phase);
  // Keep tiles legible where one art pixel would swallow a whole tile.
  float cells = p_cells;
  float span = PIXEL * cells;
  cells = cells / (1.0 + 1.4 * span * span);
  float pitch = 1.84 / max(cells, 2.0);
  vec2 cell = floor(p / pitch + 0.5);
  vec2 local = abs(p - cell * pitch);
  float halfP = 0.5 * pitch;
  float gap = max(pitch * 0.075, PIXEL * 0.52);
  float faceD = max(local.x, local.y) - (halfP - gap);
  float face = fillw(faceD, 0.14 * pitch);
  float h = hash21(cell + vec2(3.7, 9.1));
  float h2 = hash21(cell * 1.31 + vec2(11.3, 4.9));
  float cr = length(cell * pitch);
  float crest = 1.0 - smoothstep(0.0, p_breadth * 1.35, abs(cr - p_front));
  float wake = 0.62 * (1.0 - smoothstep(0.0, p_breadth * 1.05, abs(cr - (p_front - 0.34))));
  float lit = clamp(max(crest, wake), 0.0, 1.0) * (1.0 - p_calm * 0.32);
  vec3 tile = mix(c1, c0, 0.18 + 0.42 * h);
  float accentTile = smoothstep(0.74, 0.88, h2);
  float hardAccent = max(step(0.80, h2), step(0.42, lit));
  float softAccent = clamp(0.45 * accentTile + 0.72 * lit, 0.0, 0.95);
  tile = mix(tile, c2, mix(hardAccent, softAccent, step(0.2, EDGE)));
  return vec4(tile, face * disc);
}`,
});

/**
 * The constellation lying over the tiles: stars linked in one figure, bent and brightened where the
 * ripple passes. c0 is the hot star core and wave flash, c1 the accent connecting lines, c2 the cool lines.
 */
export const poolConstellation = defineShape({
  name: 'pool-constellation',
  about: 'A linked constellation figure of stars and thin lines rippling across the floor.',
  params: { front: 0.05, breadth: 0.24, wave: 0.05, rings: 4, stars: 7, thick: 1, calm: 0 },
  glsl: `vec2 poolWarp(vec2 p, float front, float rings, float wave, float phase) {
  float r = length(p);
  float d = r - front;
  float behind = 1.0 - smoothstep(-0.10, 0.42, d);
  float env = behind * smoothstep(0.02, 0.18, front);
  float wob = sin(r * (rings * 6.2831853) - phase) * wave * env;
  return p + (p / max(r, 0.001)) * wob;
}
vec2 starAt(float i, float n, float phase) {
  float ang = i * 2.39996323 + PLAY * 6.2831853 + 0.28 * sin(i * 1.9 + PLAY * 9.0);
  float rad = 0.15 + 0.64 * sqrt((i + 0.5) / max(n, 1.0));
  vec2 pos = vec2(cos(ang), sin(ang)) * rad;
  pos *= 1.0 + 0.045 * sin(i * 1.7 - phase * 0.9 + PLAY * 4.0);
  return pos;
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float r0 = length(uv);
  float soft = step(0.2, EDGE);
  float disc = mix(step(r0, 0.90), 1.0 - smoothstep(0.855, 0.905, r0), soft);
  if (disc <= 0.001) return vec4(0.0);
  float phase = p_calm > 0.5 ? PLAY * 6.2831853 : T * 7.0 + PLAY * 6.2831853;
  vec2 p = poolWarp(uv, p_front, p_rings, p_wave * 1.12, phase + 0.8);
  float n = max(2.0, floor(p_stars + 0.5));
  float lineD = 9.0;
  vec2 nv = vec2(9.0);
  for (int k = 0; k < 8; k++) {
    float i = float(k);
    vec2 a = starAt(i, n, phase);
    vec2 d = p - a;
    if (i < n) {
      if (dot(d, d) < dot(nv, nv)) nv = d;
      float j = min(i + 1.0, n - 1.0);
      vec2 b = starAt(j, n, phase);
      float sd = sdSeg(p, a, b);
      if (i + 1.5 <= n) lineD = min(lineD, sd);
    }
  }
  float nodeD = length(nv);
  float reveal = mix(1.0 - smoothstep(p_front - 0.04, p_front + 0.20, r0), 1.0, step(0.5, p_calm));
  float touch = 1.0 - smoothstep(0.0, p_breadth * 1.7, abs(r0 - p_front));
  float lineW = 0.020 * p_thick;
  float lineBase = stroke(lineD, lineW);
  float lineGlow = halo(lineD, lineW * 3.4) * soft * 0.62;
  float hotCore = mix(0.25, clamp(1.0 - smoothstep(lineW * 0.55, lineW * 1.0, lineD), 0.0, 1.0), soft);
  float arm = 0.075 + 0.022 * touch;
  float thick = max(p_thick, 0.2);
  float ax = abs(nv.x);
  float ay = abs(nv.y);
  float crossD = min(max(ax * (0.028 * thick / arm), ay), max(ax, ay * (0.028 * thick / arm))) - 0.013 * thick;
  float crossA = fillw(crossD, 0.04);
  float coreA = fillw(nodeD - 0.032 * thick, 0.04);
  float starA = max(coreA, crossA);
  float starGlow = halo(nodeD, 0.11 * thick) * soft * 0.85;
  float pulse = 0.86 + 0.38 * touch;
  float lineA = max(lineBase, lineGlow);
  float a = max(lineA, max(starA * pulse, starGlow * pulse)) * mix(0.26, 1.0, reveal) * disc;
  vec3 lineRgb = mix(c1, c0, clamp(hotCore + 0.6 * touch, 0.0, 1.0));
  vec3 rgb = mix(lineRgb, c1, clamp(starGlow + lineGlow * 0.5, 0.0, 1.0));
  rgb = mix(rgb, c0, clamp(starA, 0.0, 1.0));
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * The passing ripple crest itself: a bright band and a softer trailing ring bending around the pool.
 * c0 is the crest light, c1 the trailing water glow, c2 the hot edge of the crest.
 */
export const poolCrest = defineShape({
  name: 'pool-crest',
  about: 'A glowing ripple crest and trailing echo ring sweeping across the pool floor.',
  params: { front: 0.05, breadth: 0.24, wave: 0.05, rings: 4, thick: 1, echo: 0.5, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r0 = length(uv);
  float soft = step(0.2, EDGE);
  float disc = mix(step(r0, 0.90), 1.0 - smoothstep(0.855, 0.905, r0), soft);
  if (disc <= 0.001) return vec4(0.0);
  float breadth = max(p_breadth, 0.06);
  float ang = atan(uv.y, uv.x);
  float spin = p_calm > 0.5 ? 0.0 : T * 3.0;
  float wob = p_wave * 0.9 * sin(ang * max(2.0, p_rings) + PLAY * 6.2831853 + spin);
  float d = r0 - p_front + wob;
  float band = 1.0 - smoothstep(0.0, breadth, abs(d));
  float ridge = stroke(abs(d), 0.022 * p_thick);
  float shine = halo(abs(d), breadth) * soft * 0.5;
  float wake = p_echo * (1.0 - smoothstep(0.0, breadth * 0.9, abs(d + 0.30)));
  float wakeRidge = stroke(abs(d + 0.30), 0.014 * p_thick) * p_echo;
  float crisp = max(ridge, wakeRidge * 0.9);
  float softA = max(max(ridge, wakeRidge), max(0.45 * band, 0.55 * shine + 0.4 * wake));
  float a = mix(crisp, softA, soft) * disc;
  vec3 rgb = mix(c1, c0, clamp(0.45 * band + 0.40 * wake, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(wakeRidge, 0.0, 1.0) * 0.65);
  rgb = mix(rgb, c0, clamp(ridge, 0.0, 1.0) * 0.9);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
