// Shapes for the painted-tile tulip: a framed wall tile, a raking band of lamp light on its glaze, and a tulip whose
// petals open one by one as that lamp passes them. Colours are the layer's own (c0, c1, c2); nothing is written in.
import { defineShape } from '../core/define.ts';

/** A rounded wall tile: a band round the edge, a thin line inside it and a diamond in each corner. */
export const tileFrame = defineShape({
  name: 'tile-frame',
  about: 'A square glazed tile seen face on: c0 the border band and faint glaze, c1 the inner line and corner diamonds.',
  params: { half: 0.92, corner: 0.16, width: 0.07, field: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(p_half - p_corner);
  float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_corner;
  float dFrame = abs(dBox + p_width * 0.5) - p_width * 0.5;
  float dInner = abs(dBox + p_width * 2.3) - max(p_width * 0.2, PIXEL * 0.6);
  vec2 k = abs(abs(uv) - vec2(p_half - p_width * 4.6));
  float dDia = (k.x + k.y) - p_width * 1.5;
  float aFrame = fill(dFrame);
  float aLine = max(fill(dInner), fill(dDia));
  float aField = p_field * fill(dBox + p_width) * (0.55 + 0.45 * smoothstep(0.0, 1.0, length(uv)));
  float bloom = EDGE * 0.3 * halo(max(min(dFrame, dInner), 0.0), 0.07) * step(dBox, 0.02);
  float a = max(max(max(aFrame, aLine), aField), bloom);
  vec3 col = inked(c0, dFrame);
  col = mix(col, c1, clamp(aLine / max(a, 0.0001), 0.0, 1.0) * step(aFrame, aLine));
  return vec4(col, a);
}`,
});

/** A band of lamp light sliding across the tile along a slanted line, clipped to the tile. */
export const glazeSheen = defineShape({
  name: 'glaze-sheen',
  about: 'A raking lamp stripe across a tile: a wide band and a thin one beside it, clipped to the tile. c0 is the light.',
  params: { half: 0.92, corner: 0.16, angle: 0.45, pos: -1.5, width: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(p_half - p_corner);
  float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_corner;
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  float s = dot(uv, dir) - p_pos;
  float w = max(p_width * 0.5, PIXEL);
  float dMain = abs(s) - w;
  float dThin = abs(s + p_width * 1.45) - max(w * 0.28, PIXEL * 0.8);
  float d = max(min(dMain, dThin), dBox + 0.03);
  float soft = EDGE * 0.4 * halo(max(abs(s) - w, 0.0), p_width * 1.4) * step(dBox + 0.03, 0.0);
  float a = max(fill(d), soft);
  return vec4(c0, a * mix(1.0, 0.7, EDGE));
}`,
});

/**
 * A tulip drawn as a painted outline over a glaze. The lamp position (lamp) opens each petal as the light reaches it and
 * flashes it where the glaze pools at its edge. body takes the fill out of the petals, leaving the outline.
 * c0 outline, stem and leaves, c1 petals, c2 the lamp's flash.
 */
export const tulipGlaze = defineShape({
  name: 'tulip-glaze',
  about: 'A tulip of up to seven petals that open as a lamp position passes them, with an outline, stem and leaves.',
  params: { petals: 5, spread: 0.85, line: 0.05, lamp: -1.5, angle: 0.45, gloss: 1, body: 1, length: 0.95, wide: 0.26 },
  glsl: `float vesica(vec2 q, float L, float w) {
  float R = (L * L * 0.25 + w * w) / (2.0 * w);
  float c = R - w;
  return max(length(q - vec2(c, L * 0.5)) - R, length(q + vec2(c, -L * 0.5)) - R);
}
vec4 shape(vec2 uv) {
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec2 base = vec2(0.0, -0.4);
  float line = max(p_line, PIXEL * 1.2);
  float th = 0.3;
  float sw = mix(0.02, 0.28, EDGE);
  vec3 acc = vec3(0.0);
  float accA = 0.0;

  // Stem and two leaves, painted in the outline colour.
  vec2 pa = uv - base;
  vec2 ba = vec2(0.0, -0.58);
  float seg = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float dStem = length(pa - ba * seg) - line * 0.75;
  float lo = smoothstep(-1.3, -0.3, p_lamp);
  float aLeaf = 0.0;
  for (int k = 0; k < 2; k++) {
    float sg = k == 0 ? -1.0 : 1.0;
    float la = sg * (0.55 + 0.55 * lo);
    vec2 lv = uv - vec2(0.0, -0.72);
    vec2 lq = vec2(cos(la) * lv.x + sin(la) * lv.y, -sin(la) * lv.x + cos(la) * lv.y);
    float dLeaf = vesica(lq, 0.5 * mix(0.7, 1.0, lo), 0.1);
    float band = clamp(fill(dLeaf) - fill(dLeaf + line), 0.0, 1.0);
    aLeaf = max(aLeaf, band + fill(dLeaf + line) * p_body);
  }
  float aStem = fill(dStem);
  float aGreen = max(aStem, aLeaf);
  acc = inked(c0, dStem);
  accA = aGreen;

  for (int j = 0; j < 7; j++) {
    float fj = float(j);
    float h = floor(fj * 0.5);
    float i = mod(fj, 2.0) < 0.5 ? h : p_petals - 1.0 - h;
    float t = p_petals > 1.5 ? i / (p_petals - 1.0) * 2.0 - 1.0 : 0.0;
    float fan = t * p_spread;
    vec2 anchor = base + 0.6 * p_length * vec2(-sin(fan), cos(fan));
    float sA = dot(anchor, dir);
    float o = smoothstep(sA - 0.75, sA - 0.15, p_lamp);
    float ang = t * (0.14 + (p_spread - 0.14) * o);
    float L = p_length * mix(0.82, 1.0, o);
    float W = p_wide * mix(0.78, 1.0, o);
    vec2 v = uv - base;
    vec2 q = vec2(cos(ang) * v.x + sin(ang) * v.y, -sin(ang) * v.x + cos(ang) * v.y);
    float d = vesica(q, L, W);
    float dIn = d + line;
    float cov = fill(d);
    float inCov = fill(dIn);
    float band = clamp(cov - inCov, 0.0, 1.0);
    float a = (band + inCov * p_body) * step(fj + 0.5, p_petals);
    // The lamp: a stripe of light that travels across, strongest where the glaze pools along the petal's edge.
    float hl = exp(-pow(abs((dot(uv, dir) - p_lamp) / 0.2), 2.0));
    float depth = max(-dIn, 0.0);
    float pool = exp(-depth / 0.07) * (1.0 - 0.5 * smoothstep(0.3, 1.0, q.y / L));
    float lit = p_gloss * hl * o * (0.42 + 0.7 * pool);
    vec3 body = mix(c1, c2, smoothstep(th - sw, th + sw, lit));
    vec3 pc = mix(c0, body, clamp(inCov / max(cov, 0.0001), 0.0, 1.0));
    float outA = a + accA * (1.0 - a);
    acc = (pc * a + acc * accA * (1.0 - a)) / max(outA, 0.0001);
    accA = outA;
  }
  return vec4(acc, accA);
}`,
});
