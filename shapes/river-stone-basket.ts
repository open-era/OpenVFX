// Custom shapes for earth.river-stone-basket-fill: a woven wicker basket whose belly swells as it fills,
// its braided rim, and a mound of wet rounded river stones heaped inside and above the rim.
import { defineShape } from '../core/define.ts';

/**
 * Woven wicker basket body in front view: a tapered bowl whose belly pushes out with `bulge`, covered in a
 * basket weave of horizontal weavers over vertical stakes with shaded creases and accent weaver rows.
 * c0: lit wicker strand, c1: shaded strand and crease, c2: accent woven band.
 */
export const wovenBasket = defineShape({
  name: 'river-basket-body',
  about: 'Woven wicker basket bowl whose belly swells, with alternating woven weaver bands and shaded creases.',
  params: { bulge: 0, weave: 1 },
  glsl: `
float basketRimY(float x) {
  float w = 0.80 + 0.03 * p_bulge;
  float t = clamp(x / w, -1.0, 1.0);
  return 0.40 - 0.075 * sqrt(max(0.0, 1.0 - t * t));
}
float basketWallW(float y) {
  float s = clamp((y + 0.62) / 1.02, 0.0, 1.0);
  float empty = 0.50 + 0.28 * pow(s, 0.78);
  float sn = max(sin(3.14159265 * s), 0.0);
  float belly = 0.30 * p_bulge * pow(sn, 0.92);
  return empty + belly;
}
float basketWeaveH(float x, float y) {
  float W = max(basketWallW(y), 0.001);
  float s = clamp((y + 0.62) / 1.02, 0.0, 1.0);
  float u = clamp(x / W, -1.0, 1.0);
  float cu = (asin(u) / 3.14159265 + 0.5) * 9.0 + 0.5;
  float cv = s * 5.0;
  float ci = floor(cu);
  float cj = floor(cv);
  float fx = fract(cu) - 0.5;
  float fy = fract(cv) - 0.5;
  float hH = sqrt(max(0.0, 1.0 - (fy / 0.46) * (fy / 0.46)));
  float hV = sqrt(max(0.0, 1.0 - (fx / 0.42) * (fx / 0.42)));
  float over = mod(ci + cj, 2.0) < 0.5 ? hH : hV;
  float under = mod(ci + cj, 2.0) < 0.5 ? hV : hH;
  return max(over, 0.50 * under);
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float W = basketWallW(y);
  float rb = 0.055;
  vec2 q = vec2(abs(x) - W + rb, (-0.62 - y) + rb);
  float dBody = min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - rb;
  float d = max(dBody, y - (basketRimY(x) + 0.03));

  float s = clamp((y + 0.62) / 1.02, 0.0, 1.0);
  float u = clamp(x / max(W, 0.001), -1.0, 1.0);
  float cu = (asin(u) / 3.14159265 + 0.5) * 9.0 + 0.5;
  float cv = s * 5.0;
  float ci = floor(cu);
  float cj = floor(cv);
  float horiz = mod(ci + cj, 2.0) < 0.5 ? 1.0 : 0.0;

  float e = 0.014;
  float hC = basketWeaveH(x, y);
  float hx = (basketWeaveH(x + e, y) - basketWeaveH(x - e, y)) / (2.0 * e);
  float hy = (basketWeaveH(x, y + e) - basketWeaveH(x, y - e)) / (2.0 * e);
  float relief = 0.018 * p_weave;
  vec3 N = normalize(vec3(-hx * relief + u * 0.34, -hy * relief, 1.0));
  vec3 L = normalize(vec3(-0.45, 0.58, 0.68));
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float diff = clamp(0.24 + 0.80 * dot(N, L), 0.0, 1.0);

  float accent = step(0.5, mod(cj, 2.0));
  vec3 stake = mix(c1, c0, 0.35);
  vec3 weaver = mix(c0, c2, accent);
  vec3 base = mix(stake, weaver, horiz);
  vec3 col = mix(c1 * 0.74, base, clamp(diff * 1.06, 0.0, 1.0));
  float crease = 1.0 - smoothstep(0.02, 0.55, hC);
  col = mix(col, c1 * 0.68, clamp(crease * (0.25 + 0.4 * p_weave), 0.0, 0.72));
  float spec = pow(max(dot(N, H), 0.0), 18.0);
  col = mix(col, mix(c0, c2, accent), clamp(spec * 0.38 * p_weave, 0.0, 0.45));
  col *= 0.74 + 0.26 * sqrt(max(1.0 - u * u, 0.0));
  col *= 0.80 + 0.20 * smoothstep(0.0, 0.55, s);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * Braided rope rim of the basket, riding the same curved lip as the woven body: twisted strands catching a bright
 * wet catch-light on the lit side.
 * c0: braided rim strand, c1: shaded groove, c2: bright wet highlight.
 */
export const wovenRim = defineShape({
  name: 'river-basket-rim',
  about: 'Braided rope basket rim with a diagonal twist pattern and bright wet catch-light.',
  params: { bulge: 0, weave: 1, wet: 0.85 },
  glsl: `
float rimCurveY(float x) {
  float w = 0.80 + 0.03 * p_bulge;
  float t = clamp(x / w, -1.0, 1.0);
  return 0.40 - 0.075 * sqrt(max(0.0, 1.0 - t * t));
}
float braidH(float x, float y) {
  float t = (y - rimCurveY(x)) / 0.072;
  float b = sqrt(max(0.0, 1.0 - t * t));
  float ph = x / 0.094 + t * 0.85;
  float twist = 0.5 + 0.5 * cos(6.2831853 * ph);
  return b * (0.42 + 0.58 * twist);
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float w = 0.80 + 0.03 * p_bulge + 0.032;
  float halfT = 0.068;
  float rr = 0.045;
  float yb = rimCurveY(clamp(x, -w, w));
  vec2 q = vec2(abs(x) - w + rr, abs(y - yb) - halfT + rr);
  float d = min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - rr;

  float e = 0.012;
  float hC = braidH(x, y);
  float hx = (braidH(x + e, y) - braidH(x - e, y)) / (2.0 * e);
  float hy = (braidH(x, y + e) - braidH(x, y - e)) / (2.0 * e);
  float relief = 0.022 * p_weave;
  vec3 N = normalize(vec3(-hx * relief, -hy * relief, 1.0));
  vec3 L = normalize(vec3(-0.45, 0.58, 0.68));
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float diff = clamp(0.26 + 0.78 * dot(N, L), 0.0, 1.0);
  float groove = 1.0 - smoothstep(0.0, 0.55, hC);
  vec3 col = mix(c1, c0, clamp(diff * 1.05, 0.0, 1.0));
  col = mix(col, c1 * 0.68, clamp(groove * 0.60, 0.0, 0.70));
  float spec = pow(max(dot(N, H), 0.0), 20.0) * (0.20 + 0.35 * p_wet);
  col = mix(col, c2, clamp(spec, 0.0, 0.55));
  float topLit = smoothstep(0.35, 0.95, diff) * smoothstep(0.0, 0.6, hC) * (0.25 + 0.35 * p_wet);
  col = mix(col, c2, clamp(topLit, 0.0, 0.28));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * Heap of wet rounded river stones heaped inside the basket and rising over the rim. Rows of staggered smooth
 * pebbles with per-stone shading, dark crevices and wet top catch-lights; the mound grows in height and width
 * with `fill` and `height`.
 * c0: lit wet river stone, c1: shaded stone and crevice, c2: wet glint highlight.
 */
export const stoneMound = defineShape({
  name: 'river-stone-mound',
  about: 'Mound of staggered wet rounded river stones heaped in rows with per-stone shading and glints.',
  params: { fill: 0.5, height: 0.85, wet: 0.85 },
  glsl: `
float heapRimY(float x) {
  float w = 0.80;
  float t = clamp(x / w, -1.0, 1.0);
  return 0.40 - 0.075 * sqrt(max(0.0, 1.0 - t * t));
}
float heapWallW(float y) {
  float s = clamp((y + 0.62) / 1.02, 0.0, 1.0);
  return 0.50 + 0.28 * pow(s, 0.78);
}
float heapTopY(float x) {
  float wm = 0.80;
  float t = clamp(x / wm, -1.0, 1.0);
  float dome = pow(max(1.0 - t * t, 0.0), 0.60);
  float h = (0.13 + 0.42 * p_height) * p_fill * dome;
  float lump = ((vnoise(vec2(x * 5.2 + PLAY * 6.0, PLAY * 4.0 + 2.0)) - 0.5) * 0.085
              + (vnoise(vec2(x * 11.0 + PLAY * 2.0, PLAY * 7.0 + 1.0)) - 0.5) * 0.04) * p_fill;
  return heapRimY(x) + h + lump;
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float top = heapTopY(x);
  float dSide = abs(x) - 0.795;
  float dWall = abs(x) - heapWallW(y) * 0.955;
  float dBound = min(dSide, dWall + step(0.40, y));
  float dBot = -0.62 - y;
  float d = max(max(y - top, dBound), dBot);
  d = max(d, 0.02 - p_fill * 4.0);

  float rowH = 0.165;
  float cellW = 0.245;
  float row = floor((y + 0.62) / rowH);
  float ly = fract((y + 0.62) / rowH);
  float xoff = mod(row, 2.0) * 0.5 + (hash21(vec2(row + 1.0, 3.7 + PLAY * 11.0)) - 0.5) * 0.25;
  float cx = (x + 2.0) / cellW + xoff;
  float colr = floor(cx);
  float lx = fract(cx);
  float ux = (lx - 0.5) * cellW;
  float uy = (ly - 0.5) * rowH;
  float h1 = hash21(vec2(colr * 1.31 + 7.0, row * 2.17 + PLAY * 9.0));
  float h2 = hash21(vec2(colr * 2.03 + 3.0, row * 1.43 + PLAY * 4.0));
  float h3 = hash21(vec2(colr * 0.73 + 11.0, row * 1.91 + PLAY * 13.0));
  float tilt = (h1 - 0.5) * 0.6;
  vec2 qq = rot2(tilt) * vec2(ux - (h3 - 0.5) * 0.03 * cellW, uy - (h2 - 0.5) * 0.03 * rowH);
  float rx = (0.34 + 0.105 * h1) * cellW;
  float ry = (0.34 + 0.105 * h2) * rowH;
  vec2 nd = vec2(qq.x / rx, qq.y / ry);
  float rr = length(nd);
  float rc = min(rr, 1.0);
  float nz = sqrt(max(0.0, 1.0 - rc * rc));
  vec2 nxy = rot2(-tilt) * (nd * 0.86);
  vec3 N = normalize(vec3(nxy.x, nxy.y, max(nz, 0.18)));
  vec3 L = normalize(vec3(-0.45, 0.58, 0.68));
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float diff = clamp(0.22 + 0.80 * dot(N, L), 0.0, 1.0);
  float gap = smoothstep(0.74, 1.0, rr);
  vec3 col = mix(c1, c0, diff);
  col *= 0.84 + 0.3 * h3;
  col = mix(col, c1 * 0.58, clamp(gap * 0.92, 0.0, 0.9));
  // Some stones are wetter than others, breaking up the highlight rows.
  float wetStone = step(0.28, h1) * (0.55 + 0.45 * h3);
  float sheen = smoothstep(0.42, 0.95, dot(N, L)) * (1.0 - smoothstep(0.35, 0.92, rr));
  col = mix(col, c2, clamp(sheen * wetStone * (0.22 + 0.40 * p_wet), 0.0, 0.68));
  float spec = pow(max(dot(N, H), 0.0), 20.0) * wetStone * (0.22 + 0.58 * p_wet) * (1.0 - gap);
  col = mix(col, c2, clamp(spec, 0.0, 0.8));
  col *= 0.74 + 0.26 * smoothstep(-0.55, 0.30, y);
  return vec4(inked(col, d), fill(d));
}`,
});
