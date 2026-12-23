import { defineShape } from '../core/define.ts';

// A soft pat of proofing dough: puffy rounded edge, floured top and a squeezed collar that swells when the basket presses.
export const doughPat = defineShape({
  name: 'dough-pat',
  about: 'A soft round pat of dough with a puffed edge, pale flour dusting and a collar that bulges when pressed.',
  params: { press: 0.5, bulge: 0.6, grain: 1, wobble: 0.5, turn: 0 },
  glsl: `
float patEdge(vec2 q, vec2 seed) {
  float ang = atan(q.y, q.x);
  float blob = (vnoise(q * 2.4 + seed) - 0.5) * 0.075
             + (vnoise(q * 5.6 + seed * 1.7) - 0.5) * 0.032
             + (vnoise(q * 13.0 - seed * 1.3) - 0.5) * 0.012;
  return 0.925 + p_wobble * (blob + 0.035 * cos(3.0 * ang + seed.x * 5.0 + PLAY * 6.2831853));
}
float patHeight(vec2 q, vec2 seed) {
  float edge = patEdge(q, seed);
  float r = length(q);
  float d = (r - edge) * 0.9;
  float dome = 1.0 - smoothstep(-0.58, 0.02, d);
  float lip = exp(-pow(abs((d + 0.055) / 0.085), 2.0));
  float collar = exp(-pow(abs((r - 0.80) / 0.085), 2.0));
  float lump = vnoise(q * 6.5 + seed * 2.3) - 0.5;
  float h = 0.22 * dome + 0.07 * lip + 0.04 * lump;
  float squeezed = p_bulge * p_press * dome;
  h += squeezed * (0.075 * collar + 0.10 * (1.0 - smoothstep(0.58, 0.86, r)));
  return h;
}
vec4 shape(vec2 uv) {
  vec2 seed = vec2(PLAY * 9.7 + 1.3, PLAY * 4.1 + 2.6);
  vec2 q = rot2(p_turn) * uv;
  float r = length(q);
  float edge = patEdge(q, seed);
  float d = (r - edge) * 0.9;
  float e = max(0.011, PIXEL * 0.85);
  float hx = patHeight(q + vec2(e, 0.0), seed) - patHeight(q - vec2(e, 0.0), seed);
  float hy = patHeight(q + vec2(0.0, e), seed) - patHeight(q - vec2(0.0, e), seed);
  vec3 n = normalize(vec3(-hx / (2.0 * e) * 1.05, -hy / (2.0 * e) * 1.05, 1.0));
  vec3 L = normalize(vec3(-0.42, 0.60, 0.68));
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float light = dot(n, L);
  float diff = clamp(0.22 + 0.78 * light, 0.0, 1.0);
  float grain = vnoise(q * 34.0 + seed * 3.1) - 0.5;
  float mottle = vnoise(q * 7.5 - seed * 1.9) - 0.5;
  vec3 col = mix(c1, c0, clamp(diff + 0.07 * mottle, 0.0, 1.0));
  col *= 0.92 + 0.16 * p_grain * grain + 0.06 * p_grain * mottle;
  // The dough compresses under the basket: a shaded press and a tight lit collar around the rim.
  float collar = exp(-pow(abs((r - 0.80) / 0.085), 2.0));
  col = mix(col, c1, clamp(0.34 * p_bulge * p_press * (1.0 - smoothstep(0.72, 0.90, r)) * (1.0 - 0.5 * collar), 0.0, 0.55));
  col = mix(col, c0, clamp(0.42 * p_bulge * p_press * collar * smoothstep(0.32, 0.82, diff), 0.0, 0.55));
  // Pale flour patches and flecks sit in the hollows and along the upper side.
  float dust = smoothstep(0.56, 0.82, vnoise(q * 6.6 + seed * 1.4 + 2.0));
  float dustW = 0.55 + 0.45 * vnoise(q * 13.0 + seed * 2.0);
  float fleck = smoothstep(0.84, 0.96, vnoise(q * 30.0 + seed * 5.3));
  float fl = dust * 0.62 * dustW + 0.45 * fleck;
  col = mix(col, c2, clamp(0.68 * fl * smoothstep(0.10, 0.52, diff), 0.0, 0.70));
  // Soft sheen on the puffed lip.
  float gloss = pow(max(dot(n, H), 0.0), 20.0) * (1.0 - smoothstep(0.92, 0.999, n.z));
  col = mix(col, c2, clamp(0.42 * gloss, 0.0, 0.5));
  return vec4(inked(col, d), fillw(d, 0.40));
}`,
});

// Concentric coiled rings with diagonal basket stitching, pressed into the dough as a shaded embossed relief.
export const basketCoils = defineShape({
  name: 'basket-coils',
  about: 'Concentric coiled rings with diagonal woven stitching, pressed and shaded into a surface.',
  params: { rings: 5, press: 0.8, front: 1.1, weave: 0.8, wobble: 0.5, turn: 0 },
  glsl: `
float coilR(float r, vec2 dir) {
  return max(r - p_wobble * 0.055 * (vnoise(dir * 1.7 + vec2(PLAY * 7.0, PLAY * 3.0)) - 0.5
       + 0.55 * (vnoise(dir * 4.1 - vec2(PLAY * 4.0, PLAY * 8.0)) - 0.5)), 0.0);
}
vec2 coilField(vec2 q) {
  float r = length(q);
  vec2 dir = q / max(r, 0.0001);
  float rw = coilR(r, dir);
  float ang = atan(q.y, q.x);
  float N = max(2.0, floor(p_rings + 0.5));
  float spacing = 0.62 / N;
  float k = min(floor(rw / spacing), N - 1.0);
  float rk = (k + 0.5) * spacing;
  float halfW = 0.5 * spacing;
  float x = (rw - rk) / halfW;
  float b = sqrt(max(1.0 - x * x, 0.0));
  float M = max(3.0, floor(6.2831853 * rk / 0.104 + 0.5));
  float sgn = 1.0 - 2.0 * mod(k, 2.0);
  float a = ang / 6.2831853 * M + x * 0.30 * sgn + k * 0.31;
  float seam = abs(fract(a) - 0.5) * 2.0;
  float cut = 1.0 - p_weave * 0.58 * seam * seam * seam;
  return vec2(b * cut, b * seam * seam);
}
vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  float r = length(q);
  float pm = smoothstep(p_front - 0.06, p_front + 0.06, r);
  float depth = p_press * pm;
  float e = max(0.011, PIXEL * 0.85);
  float hx = coilField(q + vec2(e, 0.0)).x - coilField(q - vec2(e, 0.0)).x;
  float hy = coilField(q + vec2(0.0, e)).x - coilField(q - vec2(0.0, e)).x;
  float gs = 0.30 * depth;
  vec3 n = normalize(vec3(-hx / (2.0 * e) * gs, -hy / (2.0 * e) * gs, 1.0));
  vec3 L = normalize(vec3(-0.42, 0.60, 0.68));
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float light = dot(n, L);
  float diff = clamp(0.22 + 0.78 * light, 0.0, 1.0);
  float grain = vnoise(q * 32.0 + vec2(PLAY * 11.0, PLAY * 5.0)) - 0.5;
  float mottle = vnoise(q * 8.0 - vec2(PLAY * 6.0, PLAY * 9.0)) - 0.5;
  vec3 col = mix(c1, c0, clamp(diff + 0.06 * mottle, 0.0, 1.0));
  col *= 0.92 + 0.15 * grain + 0.05 * mottle;
  // Dark stitch seams and the shaded grooves between coils stay readable in any light.
  vec2 cf = coilField(q);
  col = mix(col, c1, clamp(0.34 * cf.y * p_weave + 0.18 * cf.y, 0.0, 0.55));
  float groove = 1.0 - smoothstep(0.0, 0.9, cf.x);
  col = mix(col, c1, clamp(0.22 * groove * p_press * pm, 0.0, 0.45));
  // Bright ridge highlights on the coils.
  float gloss = pow(max(dot(n, H), 0.0), 18.0) * (1.0 - smoothstep(0.92, 0.999, n.z));
  col = mix(col, c2, clamp(0.58 * gloss + 0.14 * smoothstep(0.80, 1.0, diff) * (1.0 - groove), 0.0, 0.75));
  float d = r - 0.635;
  return vec4(inked(col, d), fillw(d, 0.40));
}`,
});

// The braided twist of rope pressed in a ring around the coils, marking the basket's rim in the dough.
export const basketRim = defineShape({
  name: 'basket-rim',
  about: 'A twisted rope rim with diagonal strands pressed around the basket rings.',
  params: { press: 0.8, front: 1.1, weave: 0.8, wobble: 0.5, turn: 0 },
  glsl: `
vec2 rimField(vec2 q) {
  float r = length(q);
  vec2 dir = q / max(r, 0.0001);
  float rw = r - p_wobble * 0.055 * (vnoise(dir * 1.7 + vec2(PLAY * 7.0, PLAY * 3.0)) - 0.5
       + 0.55 * (vnoise(dir * 4.1 - vec2(PLAY * 4.0, PLAY * 8.0)) - 0.5));
  float ang = atan(q.y, q.x);
  float u = (rw - 0.655) / 0.072;
  float b = sqrt(max(1.0 - u * u, 0.0));
  float M = floor(6.2831853 * 0.655 / 0.092 + 0.5);
  float a = ang / 6.2831853 * M + u * 0.88 + 0.17;
  float seam = abs(fract(a) - 0.5) * 2.0;
  float cut = 1.0 - p_weave * 0.60 * seam * seam * seam;
  return vec2(b * cut, b * seam * seam);
}
vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  float r = length(q);
  float pm = smoothstep(p_front - 0.06, p_front + 0.06, r);
  float depth = p_press * pm;
  float e = max(0.011, PIXEL * 0.85);
  float hx = rimField(q + vec2(e, 0.0)).x - rimField(q - vec2(e, 0.0)).x;
  float hy = rimField(q + vec2(0.0, e)).x - rimField(q - vec2(0.0, e)).x;
  float gs = 0.30 * depth;
  vec3 n = normalize(vec3(-hx / (2.0 * e) * gs, -hy / (2.0 * e) * gs, 1.0));
  vec3 L = normalize(vec3(-0.42, 0.60, 0.68));
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float light = dot(n, L);
  float diff = clamp(0.22 + 0.78 * light, 0.0, 1.0);
  float grain = vnoise(q * 30.0 + vec2(PLAY * 13.0, PLAY * 3.0)) - 0.5;
  vec3 col = mix(c1, c0, clamp(diff, 0.0, 1.0));
  col *= 0.92 + 0.15 * grain;
  vec2 rf = rimField(q);
  col = mix(col, c1, clamp(0.46 * rf.y * p_weave + 0.16 * rf.y, 0.0, 0.60));
  float gloss = pow(max(dot(n, H), 0.0), 16.0) * (1.0 - smoothstep(0.92, 0.999, n.z));
  col = mix(col, c2, clamp(0.55 * gloss + 0.56 * smoothstep(0.52, 0.92, diff), 0.0, 0.86));
  // The rim sits in the same pressed front as the coils; wobble is applied to the band radius.
  float rw = r - p_wobble * 0.055 * (vnoise((q / max(r, 0.0001)) * 1.7 + vec2(PLAY * 7.0, PLAY * 3.0)) - 0.5
       + 0.55 * (vnoise((q / max(r, 0.0001)) * 4.1 - vec2(PLAY * 4.0, PLAY * 8.0)) - 0.5));
  float d = abs(rw - 0.655) - 0.072;
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});
