import { defineShape } from '../core/define.ts';

// The frozen cliff face: angular rock planes under a broken rime crust, with a slow sheen that
// sweeps across the ice once per loop. `salt` changes the ridge profile and facet layout per play;
// `frost` is the thickness of the rime crust and its hanging icicle teeth.
export const cragWall = defineShape({
  name: 'crag-wall',
  about: 'A jagged frozen cliff face: angular rock planes under a broken rime crust with a slow sheen sweep.',
  params: { salt: 0.5, frost: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float s = p_salt;
  // Jagged crag ridge: narrow spires, a deep saddle notch and stepped rock edges.
  float c = -0.2;
  c += 1.06 * max(0.0, 1.0 - abs(x + 0.22) / 0.36);
  c += 0.58 * max(0.0, 1.0 - abs(x - 0.02) / 0.22);
  c += 0.76 * max(0.0, 1.0 - abs(x - 0.42) / 0.28);
  c += 0.46 * max(0.0, 1.0 - abs(x - 0.70) / 0.22);
  c += 0.62 * max(0.0, 1.0 - abs(x + 0.62) / 0.26);
  c += 0.32 * max(0.0, 1.0 - abs(x + 0.86) / 0.16);
  c += 0.26 * max(0.0, 1.0 - abs(x - 0.90) / 0.14);
  c -= 0.22 * max(0.0, 1.0 - abs(x - 0.20) / 0.06);
  c -= 0.14 * max(0.0, 1.0 - abs(x + 0.44) / 0.05);
  c += 0.028 * sin(x * 23.0 + s * 9.0 + 1.3) + 0.02 * sin(x * 41.0 - s * 7.0);
  c += 0.045 * (hash21(vec2(floor(x * 11.0 + s * 4.0), 2.0)) - 0.5);
  float lx = -0.92 + 0.05 * (hash21(vec2(floor(y * 5.0 + s * 3.0), 7.0)) - 0.5) + 0.03 * sin(y * 12.0 + s * 5.0);
  float rx = 0.92 + 0.05 * (hash21(vec2(floor(y * 5.0 + s * 3.0), 8.0)) - 0.5) + 0.03 * sin(y * 11.0 - s * 4.0);
  float flank = min(x - lx, rx - x);
  float foot = y + 0.93 + 0.03 * sin(x * 9.0 + s * 8.0) + 0.02 * sin(x * 17.0 - s * 5.0);
  float d = max(max(y - c, -flank), -foot);
  // Angular rock planes on skewed cleavage cells, each facet with its own tilt and light.
  vec2 q = vec2(x * 2.2 + y * 1.1, y * 2.6 - x * 0.8) + vec2(s * 5.0, s * 3.0);
  vec2 cell = floor(q);
  vec2 cf = fract(q);
  float tone = hash21(cell + 2.0);
  float na = hash21(cell + 11.0) * 2.0 - 1.0;
  float nb = hash21(cell + 23.0) * 2.0 - 1.0;
  float lightF = clamp(0.5 + 0.45 * (-0.62 * na + 0.78 * nb) + 0.24 * (cf.y - 0.5) - 0.16 * (cf.x - 0.5), 0.0, 1.0);
  float lit = smoothstep(0.24, 0.86, lightF + 0.16 * tone);
  float seam = smoothstep(0.0, 0.055, min(min(cf.x, 1.0 - cf.x) * 1.1, min(cf.y, 1.0 - cf.y) * 1.3));
  vec3 rock = mix(c1, c0, lit);
  rock *= 0.58 + 0.42 * seam;
  rock *= 0.80 + 0.20 * smoothstep(-0.9, 0.5, y);
  // Rime crust along the ridge, flanks and foot, fringed with icicle teeth, and down one ice vein.
  float f = fract(x * 8.0 + s * 5.3);
  float tooth = 1.0 - abs(f * 2.0 - 1.0);
  float grain = hash21(vec2(floor(x * 8.0 + s * 5.3), 5.0));
  float skirt = p_frost * (0.075 + 0.30 * tooth * tooth * (0.45 + 0.55 * grain));
  float iceTop = (c - y) - skirt;
  float flankIce = (0.06 + 0.10 * p_frost * (0.55 + 0.45 * sin(y * 13.0 + s * 9.0))) - flank;
  float footIce = (0.06 + 0.10 * p_frost * (0.55 + 0.45 * sin(x * 11.0 - s * 6.0))) - foot;
  float veinX = x + 0.18 + 0.12 * sin(y * 3.6 + s * 4.0) + 0.05 * sin(y * 9.0);
  float vein = (0.028 + 0.03 * p_frost) - abs(veinX);
  float iceD = max(max(max(iceTop, flankIce), max(footIce, vein)), d);
  float iceM = fillw(iceD, 0.2);
  float crystals = hash21(floor(vec2(x * 26.0, y * 24.0)) + s * 11.0);
  vec3 frost = mix(c2, c0, 0.04 + 0.22 * crystals);
  float sw = (x - (U * 2.9 - 1.45)) / 0.26;
  float sheen = exp(-sw * sw);
  frost = mix(frost, c0, 0.55 * sheen);
  vec3 rgb = mix(rock, frost, iceM);
  return vec4(inked(rgb, d), fill(d));
}`,
});

// A sharp four-point crystal reflection for the hero glints that flash over the face.
export const iceStar = defineShape({
  name: 'ice-star',
  about: 'A sharp four-point crystal glint with a bright core, slim tapered rays and a soft scatter halo.',
  params: { waist: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) * vec2(1.14, 1.0);
  float arm = max(q.x, q.y) * p_waist + min(q.x, q.y) - 0.88 * p_waist;
  float cut = max(q.x * 0.94, q.y) - 0.94;
  float core = length(uv * vec2(1.25, 1.0)) - 0.19;
  float d = max(max(arm, core), cut);
  float r = length(uv);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.45, r));
  col = mix(col, c2, 0.5 * smoothstep(0.25, 0.75, r));
  float a = max(fillw(d, 0.18), EDGE * 0.5 * halo(r, 0.62));
  return vec4(col, a);
}`,
});
