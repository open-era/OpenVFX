// Ferrofluid under a magnet, seen from a little above the side: a shallow dish, the black fluid in it with a crown of
// glossy spikes standing up from it, the bar magnet beneath, and the flux lines round the magnet. All coloured by the
// layer's own colours (c0, c1, c2); the fluid is the deep one, darkened inside the shader.
import { defineShape } from '../core/define.ts';

/** Shared GLSL: an ellipse distance and one spike's distance, side coordinate and height along it. */
const HELPERS = `
float ferroEll(vec2 p, vec2 r) {
  vec2 q = p / r;
  float k0 = length(q);
  float k1 = length(q / r);
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
`;

export const ferroCrown = defineShape({
  name: 'ferro-crown',
  about: 'A pool of black ferrofluid seen from the side with a crown of glossy spikes in two rows. rise (0..1) is how far the magnet lifts them, sharp how fine their tips are, shift where the magnet is across the dish.',
  params: { spikes: 14, rise: 0.7, sharp: 1.6, gloss: 1, shift: 0, tall: 0.95, wide: 0.56, flatten: 0.28, centre: -0.4, shimmer: 1 },
  glsl: `${HELPERS}
vec3 ferroSpike(vec2 uv, float xk, float yb, float h, float wb, float sharp) {
  float dx = uv.x - xk;
  float t = (uv.y - yb) / max(h, 1e-3);
  float w = wb * pow(clamp(1.0 - t, 0.0, 1.0), sharp);
  float d = max(abs(dx) - w, max(uv.y - (yb + h), (yb - 0.05) - uv.y));
  return vec3(d * 0.55, dx / max(w, 0.02 + PIXEL), t);
}

// One row of spikes: the nearest of three neighbours. Returns (distance, side, height along, 1 when set).
vec4 ferroRow(vec2 uv, float n, float yb, float amp, float rowSeed, float sharp) {
  float xr = p_wide;
  float sp = 2.0 * xr / n;
  float k0 = floor((uv.x + xr) / sp);
  vec4 best = vec4(1e3, 0.0, 0.0, 0.0);
  for (int j = -1; j <= 1; j++) {
    float k = k0 + float(j);
    float inRow = step(0.0, k) * step(k, n - 1.0);
    float xk = -xr + (k + 0.5) * sp;
    float rnd = hash21(vec2(k + rowSeed, floor(PLAY * 40.0)));
    float bell = 0.5 + 0.5 * cos(clamp((xk - p_shift * xr) / (xr * 1.3), -1.0, 1.0) * 1.5708);
    float shimmer = 1.0 + 0.06 * p_shimmer * sin(6.2831853 * U * 3.0 + k * 1.9 + rowSeed);
    float h = p_tall * amp * p_rise * (0.35 + 0.65 * bell) * (0.82 + 0.36 * rnd) * shimmer;
    float wb = max(sp * 0.5 * 1.15, 0.014 + PIXEL);
    vec3 s = ferroSpike(uv, xk, yb, h, wb, sharp);
    s.x += (1.0 - inRow) * 1e3;
    if (s.x < best.x) best = vec4(s, 1.0);
  }
  return best;
}

vec4 shape(vec2 uv) {
  float n = max(4.0, floor(p_spikes + 0.5));
  float nf = max(2.0, floor(n * 0.5 + 0.5));
  float nb = max(2.0, n - nf);
  vec2 pc = vec2(0.0, p_centre);
  float rx = 0.78;
  vec2 pr = vec2(rx, rx * p_flatten);
  float rise = clamp(p_rise, 0.0, 1.0);
  float sharp = p_sharp * (0.75 + 0.5 * rise);

  // The surface of the fluid, and the two rows of spikes: one standing at the back of it, one at the front.
  float dPool = ferroEll(uv - pc, pr);
  vec4 back = ferroRow(uv, nb, pc.y + pr.y * 0.45, 0.82, 11.0, sharp);
  vec4 front = ferroRow(uv, nf, pc.y - pr.y * 0.5, 1.0, 3.0, sharp);

  // Spikes are thin next to the quad: their edge softness and ink outline are measured on their own scale.
  float dSp = min(back.x, front.x);
  float dInk = min(dPool, dSp * 6.0);
  float cover = max(fill(dPool), fillw(dSp, 0.1));

  vec3 deep = c1 * 0.55;
  vec3 sheen = c0;
  // Fluid surface: dark, with a broad soft reflection at the back and a bright line along the near rim.
  vec2 q = (uv - pc) / pr;
  float broad = smoothstep(0.1, 0.95, -q.y * 0.5 + 0.35 - length(q - vec2(-0.25, 0.25)) * 0.35);
  float rimline = smoothstep(0.72, 0.98, length(q)) * smoothstep(-0.6, 0.2, -q.y);
  vec3 pool = mix(deep, sheen * 0.55, broad * 0.5 * p_gloss);
  pool = mix(pool, c2, rimline * 0.45 * p_gloss);

  // A spike: dark body, a bright streak down its lit side, and a bright tip.
  vec3 sp0 = deep;
  float tF = front.z;
  float latF = front.y;
  float hlF = clamp((1.0 - smoothstep(-1.0, -0.1, latF)) + 0.55 * smoothstep(0.6, 1.0, latF), 0.0, 1.0);
  vec3 spikeF = mix(sp0, sheen * 0.85, clamp(hlF * p_gloss + 0.12 * tF, 0.0, 1.0));
  spikeF = mix(spikeF, c2, smoothstep(0.78, 0.96, tF) * 0.85 * p_gloss);

  float tB = back.z;
  float latB = back.y;
  float hlB = clamp((1.0 - smoothstep(-1.0, -0.1, latB)) + 0.55 * smoothstep(0.6, 1.0, latB), 0.0, 1.0);
  vec3 spikeB = mix(sp0 * 0.8, sheen * 0.6, clamp(hlB * p_gloss * 0.8 + 0.1 * tB, 0.0, 1.0));
  spikeB = mix(spikeB, c2, smoothstep(0.8, 0.97, tB) * 0.6 * p_gloss);

  vec3 col = spikeB;
  if (dPool < 0.0) col = pool;
  if (front.x < 0.0) col = spikeF;
  return vec4(inked(col, dInk), cover);
}`,
});

export const ferroDish = defineShape({
  name: 'ferro-dish',
  about: 'A shallow round dish seen from the side: a rim on top and a wall below it, depth tall. Sits behind a ferro-crown that shares its centre and flatten.',
  params: { depth: 0.2, flatten: 0.28, centre: -0.4 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float rx = 0.9;
  vec2 pr = vec2(rx, rx * p_flatten);
  vec2 pc = vec2(0.0, p_centre);
  float dTop = ferroEll(uv - pc, pr);
  float dBot = ferroEll(uv - (pc - vec2(0.0, p_depth)), pr);
  float dWall = max(abs(uv.x) - rx, max(uv.y - pc.y, (pc.y - p_depth) - uv.y));
  float d = min(dTop, min(dBot, dWall));
  vec3 rim = mix(c0, c2, 0.25);
  vec3 wall = mix(c0 * 0.45, c1 * 0.85, 0.6);
  // The wall is lit from the left; the top shows a pale lip.
  float lit = (1.0 - smoothstep(-0.8, 0.1, uv.x / rx));
  wall = mix(wall, c0, lit * 0.55);
  vec3 col = dTop < 0.0 ? rim : wall;
  float lip = smoothstep(-0.03, 0.0, dTop) * step(dTop, 0.0);
  col = mix(col, c2, lip * 0.6);
  return vec4(inked(col, d), fill(d));
}`,
});

export const ferroMagnet = defineShape({
  name: 'ferro-magnet',
  about: 'A bar magnet seen from the side: c0 is one pole, c1 the other, c2 the bright edge and the line between them.',
  params: { radius: 0.18, gap: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = vec2(0.94, 0.7);
  vec2 q = abs(uv) - (b - p_radius * 1.6);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_radius * 1.6;
  vec3 col = uv.x < 0.0 ? c0 : c1;
  col = mix(col, c2, 0.55 * smoothstep(0.25, 0.7, uv.y) * (1.0 - smoothstep(0.7, 0.95, uv.y)));
  col = mix(col, col * 0.45, (1.0 - smoothstep(-0.85, -0.2, uv.y)) * 0.6);
  col = mix(col, c2, 1.0 - smoothstep(0.0, p_gap, abs(uv.x)));
  return vec4(inked(col, d), fill(d));
}`,
});

export const ferroField = defineShape({
  name: 'ferro-field',
  about: 'Nested oval flux lines round the magnet that drift outward once a period. amp is the field strength, lines how many.',
  params: { lines: 5, amp: 0.7, width: 0.012, high: 1, drift: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_high);
  float r = length(q);
  float x = r * p_lines - U * p_drift + 0.5;
  float g = abs(fract(x) - 0.5);
  float dl = g / max(p_lines, 1.0) * 0.8;
  float inner = smoothstep(0.18, 0.3, r);
  float outer = 1.0 - smoothstep(0.55, 1.0, r);
  float a = stroke(dl, p_width) * inner * outer * clamp(p_amp, 0.0, 1.0);
  float soft = EDGE * 0.3 * halo(dl, 0.06) * inner * outer * clamp(p_amp, 0.0, 1.0);
  return vec4(mix(c0, c1, smoothstep(0.2, 0.9, r)), max(a, soft));
}`,
});
