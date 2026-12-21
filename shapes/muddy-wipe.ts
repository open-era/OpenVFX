import { defineShape } from '../core/define.ts';

const sweep = { cover: 0, clear: 0, clearing: 0, angle: 0, lumps: 0.65, clots: 5.5, curve: 0.05, margin: 1.8 };
const mudParams = { ...sweep, gloss: 0.55, grit: 0.55, dim: 1 };

// Shared moving mud front. The mud is positive (`inside > 0`) on its own side of the front: behind the advancing
// lumpy edge while covering, and ahead of the wiper blade while clearing. Shape distances are negated where fillw()
// wants negative inside the painted region.
const field = `
float alongSpan() {
  vec2 d = vec2(cos(p_angle), sin(p_angle));
  return max(abs(d.x) * ASPECT + abs(d.y), 0.001);
}
float alongCoord(vec2 q) {
  vec2 d = vec2(cos(p_angle), sin(p_angle));
  return dot(q, d) / alongSpan();
}
float acrossCoord(vec2 q) {
  vec2 perp = vec2(-sin(p_angle), cos(p_angle));
  return dot(q, perp) / alongSpan();
}
float bowAt(float across) {
  return p_curve * (across * across - 0.33);
}
float lumpProfile(float across) {
  float k = PLAY * 19.0;
  float big = vnoise(vec2(across * p_clots * 0.55 + k, 4.3 + k)) - 0.5;
  float mid = vnoise(vec2(across * p_clots * 1.35 - k, 9.1)) - 0.5;
  float fine = vnoise(vec2(across * p_clots * 3.6 + k, 2.7)) - 0.5;
  return 0.5 * p_lumps * (0.62 * big + 0.28 * mid + 0.10 * fine);
}
float mudInside(vec2 q) {
  float across = acrossCoord(q);
  float a = alongCoord(q) - bowAt(across);
  float lump = lumpProfile(across);
  float cutC = -p_margin + 2.0 * p_margin * clamp(p_cover, 0.0, 1.0);
  float cutK = -p_margin + 2.0 * p_margin * clamp(p_clear, 0.0, 1.0);
  float insideCover = cutC + lump - a;
  float insideClear = a - cutK - 0.06 - 0.18 * lump;
  return mix(insideCover, insideClear, step(0.5, p_clearing));
}
vec3 mudBody(vec2 q, float across, float along) {
  float flatTone = 1.0 - step(0.2, EDGE);
  vec2 base = q + vec2(PLAY * 13.7, PLAY * 7.9);
  float n1 = fbm(base * 0.85 + vec2(2.1, 0.6));
  float n2 = fbm(base * 2.5 + n1 * 1.5 + vec2(4.3, 1.7));
  float smear = vnoise(vec2(along * p_clots * 0.8 + PLAY * 5.0, across * p_clots * 2.8 + n1 * 1.7));
  float ripple = vnoise(vec2(along * p_clots * 2.6 - PLAY * 3.0, across * p_clots * 6.0 + n2 * 1.5));
  float grain = vnoise(base * 13.0 + n2 * 2.0);
  float dense = 0.34 * n1 + 0.26 * n2 + 0.24 * smear + 0.16 * ripple;
  float tone = flatTone > 0.5 ? floor(dense * 6.0 + 0.5) / 6.0 : dense;
  vec3 col = mix(c1, c0, smoothstep(0.26, 0.72, tone));
  float crest = smoothstep(0.56, 0.8, tone + 0.18 * (smear - 0.5) + 0.10 * (ripple - 0.5));
  col = mix(col, c2, crest * (0.4 + 0.5 * p_gloss));
  if (flatTone < 0.5) {
    float glint = smoothstep(0.8, 0.95, tone + 0.16 * grain);
    col = mix(col, c2, 0.75 * glint * p_gloss);
  }
  return col;
}
// Sparse lumpy clods stuck in the mud: x distance (negative inside), y highlight distance, z pick, w presence hash.
vec4 clodField(vec2 q) {
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec2 perp = vec2(-sin(p_angle), cos(p_angle));
  vec2 rq = vec2(dot(q, dir), dot(q, perp));
  float pitch = 0.33;
  vec2 shift = vec2(PLAY * 11.3, PLAY * 6.7);
  vec2 grid = rq / pitch + shift;
  vec2 cell = floor(grid);
  vec2 local = fract(grid) - 0.5;
  float pick = hash21(cell);
  float h2 = hash21(cell + vec2(3.7, 1.1));
  float h3 = hash21(cell + vec2(8.1, 2.3));
  vec2 c = local - (vec2(h2, h3) - 0.5) * 0.36;
  float rad = 0.09 + 0.065 * pick;
  float wob = 0.82 + 0.34 * vnoise(rq * 6.0 + vec2(h2, h3) * 11.0);
  float d = (length(vec2(c.x / 1.35, c.y)) - rad * wob) * pitch;
  vec2 lp = c - vec2(-0.22, 0.26) * rad;
  float hi = (length(vec2(lp.x / 1.35, lp.y)) - rad * 0.36) * pitch;
  return vec4(d, hi, pick, h2);
}
`;

export const mudFilm = defineShape({
  name: 'muddy-film',
  about: 'A thick mottled film of wet mud that spreads over the screen and is wiped clear again.',
  params: mudParams,
  glsl: `${field}
vec4 shape(vec2 uv) {
  if (p_clear >= 1.0) return vec4(c0, 0.0);
  if (p_cover <= 0.0 && p_clearing < 0.5) return vec4(c0, 0.0);
  vec2 q = uv * vec2(ASPECT, 1.0);
  float across = acrossCoord(q);
  float span = alongSpan();
  float d = -mudInside(q) * span;
  float a = fillw(d, 0.55);
  if (a <= 0.001) return vec4(c0, 0.0);
  float along = alongCoord(q) - bowAt(across);
  vec3 col = mudBody(q, across, along);
  vec4 clod = clodField(q);
  float present = step(clod.w, 0.18 + 0.42 * p_grit);
  float clodA = fillw(clod.x, 0.09) * present;
  if (clodA > 0.001) {
    vec3 cc = mix(c1, c0, 0.35 + 0.5 * clod.z);
    cc = mix(cc, c2, fillw(clod.y, 0.05) * (0.4 + 0.5 * p_gloss));
    col = mix(col, cc, clodA);
  }
  return vec4(col * p_dim, a);
}`,
});

export const mudRidge = defineShape({
  name: 'muddy-ridge',
  about: 'The wet lumpy bank of displaced mud riding the leading edge of the mud film.',
  params: mudParams,
  glsl: `${field}
vec4 shape(vec2 uv) {
  if (p_clear >= 1.0) return vec4(c0, 0.0);
  if (p_cover <= 0.0 && p_clearing < 0.5) return vec4(c0, 0.0);
  if (p_cover >= 1.0 && p_clearing < 0.5) return vec4(c0, 0.0);
  vec2 q = uv * vec2(ASPECT, 1.0);
  float across = acrossCoord(q);
  float span = alongSpan();
  float s = mudInside(q) * span;
  float along = alongCoord(q) - bowAt(across);
  float puff = vnoise(vec2(across * p_clots * 1.9 + PLAY * 19.0, along * 0.5 + 6.0));
  float w = (0.07 + 0.09 * p_gloss) * (0.55 + 0.95 * puff) * mix(0.9, 1.3, p_clearing);
  float bandD = max(-s, s - w);
  float mask = fillw(bandD, 0.22);
  if (mask <= 0.001) return vec4(c0, 0.0);
  float t = clamp(s / max(w, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.72, t));
  float lip = 1.0 - smoothstep(0.0, 0.2, t);
  col = mix(col, c2, lip * 0.75);
  float crest = 1.0 - smoothstep(0.0, 0.46, abs(t - 0.46));
  col = mix(col, c2, crest * (0.55 + 0.4 * p_gloss));
  return vec4(col, mask);
}`,
});

export const mudSplats = defineShape({
  name: 'muddy-splats',
  about: 'Clods of mud and droplets flung ahead of the advancing mud edge.',
  params: mudParams,
  glsl: `${field}
vec4 shape(vec2 uv) {
  float prog = p_clearing > 0.5 ? p_clear : p_cover;
  float swell = 4.0 * prog * (1.0 - prog);
  if (p_clear >= 1.0 || p_cover <= 0.0 || swell <= 0.01) return vec4(c0, 0.0);
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 perp = vec2(-sin(p_angle), cos(p_angle));
  float span = alongSpan();
  float s = mudInside(q) * span;
  float acrossU = dot(q, perp);
  float b = -s;
  float band = smoothstep(0.06, 0.3, b) * (1.0 - smoothstep(0.55, 0.95, b));
  if (band <= 0.001) return vec4(c0, 0.0);
  vec2 sq = vec2(b * p_clots * 0.8, acrossU * p_clots * 1.7) + vec2(PLAY * 37.0, PLAY * 19.0);
  float n = 0.64 * vnoise(sq) + 0.36 * vnoise(sq * 2.15 + vec2(4.1, 7.3));
  float thr = 0.72 - 0.21 * p_grit;
  float d = (thr - n) * 0.4;
  float mask = fillw(d, 0.22) * band * smoothstep(0.0, 0.25, swell);
  if (mask <= 0.001) return vec4(c0, 0.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.12, n - thr));
  col = mix(col, c1, smoothstep(0.08, 0.22, n - thr) * (0.35 + 0.4 * p_grit));
  return vec4(col, mask);
}`,
});

export const wiperBlade = defineShape({
  name: 'muddy-wiper',
  about: 'A squeegee blade with a bright rubber lip and a row of bolts that pushes the mud off the screen.',
  params: { clear: 0, clearing: 0, angle: 0, curve: 0.05, margin: 1.8, blade: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_clear <= 0.0 || p_clear >= 1.0 || p_clearing < 0.5) return vec4(c0, 0.0);
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 dir = vec2(cos(p_angle), sin(p_angle));
  vec2 perp = vec2(-sin(p_angle), cos(p_angle));
  float span = max(abs(dir.x) * ASPECT + abs(dir.y), 0.001);
  float acrossN = dot(q, perp) / span;
  float cut = -p_margin + 2.0 * p_margin * clamp(p_clear, 0.0, 1.0);
  float center = cut + p_curve * (acrossN * acrossN - 0.33);
  float bl = (dot(q, dir) / span - center) * span;
  float acrossU = dot(q, perp);
  float hw = 0.035 + 0.115 * p_blade;
  float edge = abs(bl) - hw;
  float mask = fillw(edge, 0.45);
  if (mask <= 0.001) return vec4(c0, 0.0);
  float t = clamp((bl + hw) / (2.0 * hw), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.5, t));
  float lip = fillw(abs(bl - hw * 0.66) - hw * 0.2, 0.08);
  col = mix(col, c1, lip);
  float band = fillw(abs(bl + hw * 0.2) - hw * 0.06, 0.05);
  col = mix(col, c2, band);
  float pitch = max(0.42, 0.3 + 0.5 * p_blade);
  vec2 g = vec2(acrossU / pitch + PLAY * 9.0, 0.5);
  vec2 l = fract(g) - 0.5;
  float bolt = (length(l) - 0.11) * pitch;
  float boltRow = fillw(abs(bl + hw * 0.46) - hw * 0.19, 0.05);
  col = mix(col, c1, fillw(bolt, 0.04) * boltRow);
  return vec4(inked(col, edge), mask);
}`,
});
