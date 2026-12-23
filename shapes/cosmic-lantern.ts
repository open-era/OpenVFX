// A row of hanging paper lanterns swaying on a string, drawn as three shapes (the lanterns, the light they pour out and
// their shadows on the lane) so a whole row costs three draw items however many lanterns hang. All three read the same
// numbers, so a lantern, its glow and its shadow always move together. Sizes are in units from the quad's centre.
import { defineShape } from '../core/define.ts';

// The numbers every shape of the row shares. The row's quad is centred at world height -p_cq: the string's ends are at
// height 0 and the middle sags by p_sag. Lantern i ties on the string at xOf(i) and swings by arcOf(i) radians toward +x.
const COMMON = `float xOf(float i) { return (i - (p_n - 1.0) * 0.5) * p_spacing; }
float yOf(float x) { return -p_sag * (1.0 - (x / p_xe) * (x / p_xe)) + p_cq; }
float arcOf(float i) {
  float ph = p_lag * fract(i * 0.382 + 0.1);
  float g = sin(3.14159265 * (U - ph * 0.6));
  float amp = p_arc * mix(0.3 + 0.7 * g * g, 1.0, p_calm);
  return amp * sin(6.2831853 * (p_cycles * U + ph));
}
float boxD(vec2 q, vec2 c, vec2 h) {
  vec2 a = abs(q - c) - h;
  return length(max(a, 0.0)) + min(max(a.x, a.y), 0.0);
}`;

const ROW = { k: 1, n: 5, spacing: 1.3, sag: 0.3, xe: 3.2, cq: 1.5, arc: 0.35, cycles: 2, lag: 0.7, calm: 0, hh: 1, cy: 0, rx: 0.4, ry: 0.5 };

/** The lanterns: cord, gold cap, ribbed paper body lit from inside, foot cap and tassel. c0 paper, c1 fittings, c2 inner light. */
export const lanternRow = defineShape({
  name: 'lantern-row',
  about: 'A row of paper lanterns swaying on a string. c0 paper, c1 caps, cord, tassel and ribs, c2 the light inside. Sizes are in units.',
  params: { ...ROW, ch: 0.08, tl: 0.5 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float inv = 1.0 / (p_rx * 1.3);
  float best = 1e3;
  vec3 col = c0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_n);
    float x = xOf(fi);
    vec2 q = w - vec2(x, yOf(x));
    float a = arcOf(fi);
    float ca = cos(a);
    float sa = sin(a);
    // Into the lantern's own frame: its tie point at height p_hh, hanging straight down.
    float kk = max(p_k, 0.001);
    vec2 wl = vec2((q.x * ca + q.y * sa) / kk, (-q.x * sa + q.y * ca) / kk + p_hh);
    vec2 b = wl - vec2(0.0, p_cy);
    float e = length(b / vec2(p_rx, p_ry));
    float dBody = (e - 1.0) * min(p_rx, p_ry);
    float ang = asin(clamp(b.x / p_rx, -0.999, 0.999));
    float rib = (1.0 - smoothstep(0.02, 0.1, abs(fract(ang / 0.5236 + 0.5) - 0.5)));
    // Paper warms toward the fittings' colour at the foot and along the ribs, and glows from inside.
    vec3 paper = mix(c0, c1, clamp(0.5 * (1.0 - smoothstep(-1.0, 0.3, b.y / p_ry)) + 0.4 * rib, 0.0, 1.0));
    vec3 lit = mix(paper, c2, fill((e - 0.5) * min(p_rx, p_ry) * inv));
    float topY = p_cy + p_ry * 0.9;
    float botY = p_cy - p_ry * 0.9;
    float dCapT = boxD(wl, vec2(0.0, topY + p_ch), vec2(p_rx * 0.44, p_ch));
    float dCapB = boxD(wl, vec2(0.0, botY - p_ch), vec2(p_rx * 0.44, p_ch));
    float dCord = boxD(wl, vec2(0.0, (topY + 2.0 * p_ch + p_hh) * 0.5), vec2(0.022, (p_hh - topY - 2.0 * p_ch) * 0.5));
    float fall = clamp((botY - 2.0 * p_ch - wl.y) / max(p_tl, 0.01), 0.0, 1.0);
    float dTas = boxD(wl, vec2(0.0, botY - 2.0 * p_ch - p_tl * 0.5), vec2(0.02 + 0.07 * fall * fall, p_tl * 0.5));
    float dKnot = length(wl - vec2(0.0, botY - 2.0 * p_ch - 0.03)) - 0.055;
    float dFit = min(min(dCapT, dCapB), min(dCord, min(dTas, dKnot)));
    float d = min(dBody, dFit) * kk;
    if (on > 0.5 && d < best) {
      best = d;
      col = mix(lit, c1, fill(dFit * inv));
    }
  }
  float dd = best * inv;
  float a = max(fill(dd), EDGE * 0.45 * halo(max(dd, 0.0), 0.08));
  return vec4(inked(col, dd), a);
}`,
});

/** The light the lanterns pour out: a pool round each lantern's body, c0 at the edge and c1 at the heart. */
export const lanternGlow = defineShape({
  name: 'lantern-glow',
  about: 'A pool of light round each lantern of the row. In flat styles a solid disc behind each.',
  params: { ...ROW, r: 1.5 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float soft = 0.0;
  float dMin = 1e3;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_n);
    float x = xOf(fi);
    float a = arcOf(fi);
    float reach = p_hh - p_cy;
    vec2 c = vec2(x + reach * sin(a), yOf(x) - reach * cos(a));
    float r = length(w - c);
    float g = clamp(1.0 - r / max(p_r, 0.001), 0.0, 1.0);
    soft = 1.0 - (1.0 - soft) * (1.0 - g * g * on);
    dMin = min(dMin, r - p_r * 0.55 + (1.0 - on) * 1e3);
  }
  float a = max(fill(dMin / SIZE.y), EDGE * soft);
  return vec4(mix(c0, c1, soft * EDGE), a);
}`,
});

/** The shadows on the lane: a dark pool under each lantern that slides as the lantern swings. Lies on the ground. */
export const lanternShadow = defineShape({
  name: 'lantern-shadow',
  about: 'Dark pools on the ground under the swinging lanterns, sliding with them.',
  params: { ...ROW, sr: 0.6 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float dMin = 1e3;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_n);
    float c = xOf(fi) + 1.4 * p_hh * sin(arcOf(fi));
    vec2 rad = vec2(max(p_sr, 0.001) * 1.05, max(p_sr, 0.001) * 0.6);
    float d = (length((w - vec2(c, 0.0)) / rad) - 1.0) * rad.y;
    dMin = min(dMin, d + (1.0 - on) * 1e3);
  }
  float dd = dMin / SIZE.y;
  float a = max(fill(dd), EDGE * 0.5 * halo(max(dd, 0.0), 0.35));
  return vec4(c0, a);
}`,
});
