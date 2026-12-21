import { defineShape } from '../core/index.ts';

// A boot print pressed into the duff, pointing along +x. The cut input sweeps along +x and removes the part of the
// print already buried, so the print disappears under the needle drift with no fading ghost in the flat themes.
export const litterPrint = defineShape({
  name: 'pine-needle-print',
  about: 'A deep boot print in forest litter with tread bars, toe pads and a raised rim, cut away along +x.',
  params: { side: 1, depth: 1, cut: -1.5, phase: 0.2 },
  glsl: `float npSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float npEll(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float s = p_side < 0.0 ? -1.0 : 1.0;
  vec2 q = vec2(uv.x, uv.y * s);
  float dep = clamp(p_depth, 0.3, 1.8);
  // Heel, pinched arch, broad forefoot ball and tapered toe blended into one sole.
  float heel = npEll(q, vec2(-0.56, 0.0), vec2(0.25, 0.29));
  float waist = npEll(q, vec2(-0.22, 0.02), vec2(0.28, 0.145));
  float ball = npEll(q, vec2(0.13, -0.02), vec2(0.36, 0.44));
  float toe = npEll(q, vec2(0.38, -0.04), vec2(0.20, 0.33));
  float sole = npSmin(npSmin(heel, waist, 0.10), npSmin(ball, toe, 0.12), 0.09);
  // A deep hollow scooped out of the inner side of the foot makes the arch read at a glance.
  float hollow = npEll(q, vec2(-0.12, 0.62), vec2(0.42, 0.40));
  sole = max(sole, -hollow);
  // Four toe pads fanned ahead of the ball, with a clear gap from the sole.
  float pads = npEll(q, vec2(0.66, 0.27), vec2(0.11, 0.10));
  pads = min(pads, npEll(q, vec2(0.79, 0.08), vec2(0.10, 0.088)));
  pads = min(pads, npEll(q, vec2(0.79, -0.10), vec2(0.088, 0.082)));
  pads = min(pads, npEll(q, vec2(0.65, -0.28), vec2(0.078, 0.076)));
  float d = min(sole, pads);
  // Bold cross bars of the tread, deeper and bolder as the print is driven in.
  float wave = abs(fract((q.x + 0.12 + p_phase) * 3.4) - 0.5) * 2.0;
  float ridge = smoothstep(0.34, 0.56, wave);
  float grit = vnoise(uv * 11.0 + PLAY * 23.0);
  float contrast = clamp(0.4 + 0.45 * dep, 0.3, 1.0);
  vec3 pressed = mix(c0, c2, ridge * contrast);
  pressed = mix(pressed, c0, 0.26 * (grit - 0.5));
  // A low rim of duff pushed out around the impression.
  vec3 rim = mix(c0, c1, 0.7 + 0.3 * smoothstep(-0.25, 0.25, uv.y * s));
  vec3 rgb = mix(pressed, rim, smoothstep(-0.03, 0.02, d));
  float edge = max(d - 0.06, p_cut - uv.x);
  edge = max(edge, max(abs(uv.x), abs(uv.y)) - 0.98);
  return vec4(inked(rgb, edge), fillw(edge, 0.3));
}`,
});

// Closely packed pine needle strokes in three crossing families, clipped to a ragged oval drift. The effect moves its
// quad along +x so the drift rolls across the prints, and the pattern scrolls slower than the quad.
export const needleDrift = defineShape({
  name: 'pine-needle-drift',
  about: 'A ragged rolling mat of crossed pine needles in three colour tones, with a scrolling pattern.',
  params: { span: 0.86, height: 0.86, gauge: 1, roll: 1.15 },
  glsl: `vec3 npNeedles(vec2 q, float ang, float spacing, float salt, float gauge) {
  vec2 r = rot2(ang) * q;
  vec2 g = r / spacing;
  float row = floor(g.y);
  float fy = fract(g.y) - 0.5;
  float period = 2.4;
  float ox = hash21(vec2(row + salt, salt * 1.7)) * period;
  float u = g.x + ox;
  float cell = floor(u / period);
  float lx = (fract(u / period) - 0.5) * period;
  float h1 = hash21(vec2(row * 1.37 + cell, salt + 1.1));
  float h2 = hash21(vec2(row + cell * 1.91, salt + 4.3));
  float h3 = hash21(vec2(row * 0.73 + cell * 1.3, salt + 7.9));
  float cy = (h2 - 0.5) * 0.5;
  float halfLen = mix(0.55, 1.05, h1);
  float rad = mix(0.085, 0.15, h3) * gauge;
  // Keep every needle at least about one art pixel thick in pixel themes.
  rad = max(rad, 0.6 * PIXEL / max(spacing, 0.05));
  float dx = max(abs(lx - (h1 - 0.5) * 0.4) - halfLen, 0.0);
  float d = length(vec2(dx, fy - cy)) - rad;
  return vec3(d * spacing, h3, h2);
}
vec4 shape(vec2 uv) {
  float gauge = clamp(p_gauge, 0.4, 2.4);
  vec2 puv = rot2(0.045 * sin(T * 2.1 + PLAY * 8.0)) * vec2(uv.x + p_roll * T, uv.y);
  float salt = PLAY * 3.0;
  vec3 n1 = npNeedles(puv, 0.42, 0.24, 0.7 + salt, gauge);
  vec3 n2 = npNeedles(puv, -0.78, 0.26, 2.3 + salt, gauge);
  vec3 n3 = npNeedles(puv, 1.37, 0.28, 4.1 + salt, gauge);
  float d = n1.x;
  float tone = n1.y;
  float shade = n1.z;
  if (n2.x < d) { d = n2.x; tone = n2.y; shade = n2.z; }
  if (n3.x < d) { d = n3.x; tone = n3.y; shade = n3.z; }
  vec3 base = tone < 0.36 ? c0 : (tone < 0.68 ? c1 : c2);
  vec3 rgb = base * mix(0.84, 1.0, shade);
  // Ragged oval drift edge.
  float rough = (vnoise(uv * 4.0 + PLAY * 19.0) - 0.5) * 0.16 + (vnoise(uv * 9.0 + PLAY * 7.0) - 0.5) * 0.06;
  float ell = (length(vec2(uv.x / p_span, uv.y / p_height)) - 1.0) * min(p_span, p_height);
  float band = ell + rough;
  float edge = max(d, band);
  return vec4(rgb, fillw(edge, 0.12));
}`,
});
