import { defineShape } from '../core/define.ts';

/** A round golden cherub face with curled hair, small feathered wings and a halo ring above its brow. */
export const cherubVisage = defineShape({
  name: 'cherub-visage',
  about: 'A round cherub face with curled hair, feathered wing lobes and a halo ring that brightens with lit.',
  params: { lit: 0, halo: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);
  float lit = clamp(p_lit, 0.0, 1.0);

  // Three feathered wing lobes fan out behind each cheek.
  float wdx1 = ax - 0.575, wdy1 = y - 0.13;
  float fA = (length(vec2((wdx1 * 0.878 + wdy1 * 0.479) / 0.15, (-wdx1 * 0.479 + wdy1 * 0.878) / 0.055)) - 1.0) * 0.08;
  float wdx2 = ax - 0.62, wdy2 = y - 0.04;
  float fB = (length(vec2(wdx2 / 0.15, wdy2 / 0.055)) - 1.0) * 0.08;
  float wdx3 = ax - 0.56, wdy3 = y + 0.06;
  float fC = (length(vec2((wdx3 * 0.9 - wdy3 * 0.435) / 0.13, (wdx3 * 0.435 + wdy3 * 0.9) / 0.05)) - 1.0) * 0.07;
  float wing = min(fA, min(fB, fC));

  // Round head, side curls and a crown curl.
  float head = (length(vec2(x / 0.40, (y + 0.16) / 0.42)) - 1.0) * 0.41;
  float sideCurl = length(vec2(ax - 0.40, (y + 0.06) * 1.05)) - 0.135;
  float curl = length(vec2(x * 1.1, y - 0.16)) - 0.12;
  float body = min(min(head, wing), min(curl, sideCurl));

  float shade = clamp(0.52 - 0.42 * x + 0.24 * y, 0.0, 1.0);
  vec3 skin = mix(c0, c2, 0.06 + 0.24 * (1.0 - shade) + 0.18 * lit);
  vec3 coif = mix(c1, c0, 0.03 + 0.08 * shade);
  vec3 feather = mix(c2, c0, 0.08 + 0.12 * shade + 0.35 * lit);

  vec3 paint = skin;
  paint = mix(paint, feather, fillw(min(fA, fB), 0.1));
  paint = mix(paint, mix(c1, c0, 0.12 + 0.15 * shade), fillw(fC, 0.08));

  float hairline = -0.02 + 0.028 * cos(x * 13.0) + 0.018 * cos(x * 6.5 + 0.8);
  float hair = max(head, hairline - y);
  paint = mix(paint, coif, fillw(hair, 0.14));
  paint = mix(paint, coif, fillw(min(curl, sideCurl), 0.1));
  float swirl = abs(length(vec2(x * 1.1, y - 0.16)) - 0.055) - 0.013;
  paint = mix(paint, c0, fillw(swirl, 0.04) * 0.7);
  float sideSwirl = abs(length(vec2(ax - 0.40, (y + 0.06) * 1.05)) - 0.062) - 0.012;
  paint = mix(paint, c0, fillw(sideSwirl, 0.04) * 0.6);

  float cheek = length(vec2(ax - 0.23, (y + 0.31) * 1.3)) - 0.075;
  paint = mix(paint, c2, fillw(cheek, 0.11) * (0.24 + 0.3 * lit));

  vec3 line = mix(c1, c0, 0.05);
  float eye = (length(vec2((ax - 0.155) / 0.066, (y + 0.165) / 0.08)) - 1.0) * 0.07;
  float shine = length(vec2(ax - 0.18, y + 0.142)) - 0.021;
  float bx = (ax - 0.155) / 0.085;
  float brow = max(abs(y + 0.065 + 0.02 * bx * bx) - 0.022, abs(ax - 0.155) - 0.085);
  float nose = length(vec2(x * 1.5, y + 0.24)) - 0.032;
  float mr = length(vec2(x, y + 0.315)) - 0.135;
  float mouth = max(abs(mr) - 0.036, max(abs(x) - 0.1, y + 0.325));
  paint = mix(paint, line, fillw(min(min(eye, brow), min(nose, mouth)), 0.045) * 0.95);
  paint = mix(paint, c2, fillw(shine, 0.035));

  // Warm rim inside the silhouette, strongest on the lit face.
  paint = mix(paint, c2, fillw(abs(body + 0.04) - 0.022, 0.045) * (0.12 + 0.35 * lit));

  // Halo ring above the brow, swelling and brightening as the face rises.
  float hr = min(p_halo * (1.0 + 0.12 * lit), 0.268);
  float dh = abs(length(vec2(x, y - 0.58)) - hr) - (0.024 + 0.014 * lit);
  float hc = max(fillw(dh, 0.07), EDGE * 0.32 * halo(max(dh, 0.0), 0.065));
  vec3 haloPaint = mix(c0, c2, 0.28 + 0.45 * lit);
  paint = mix(paint, haloPaint, clamp(hc, 0.0, 1.0));

  return vec4(inked(paint, body), max(fillw(body, 0.2), hc));
}`,
});

/** A curved row of ground rings, each one pulsing in turn under its face in the sequence. */
export const rippleArc = defineShape({
  name: 'ripple-arc',
  about: 'Ground rings laid along a shallow arc, each swelling and thinning in a travelling sequence.',
  params: { halfX: 0.7, depth: 0.17, ring: 0.33, width: 0.03, count: 5, beats: 3, lag: 0.2, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float dmin = 1.0;
  float pulse = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < p_count - 0.5) {
      float xn = p_count > 1.5 ? (fi / (p_count - 1.0)) * 2.0 - 1.0 : 0.0;
      vec2 c = vec2(xn * p_halfX, p_depth * (xn * xn - 0.5));
      float jit = (hash21(vec2(fi, 3.0)) - 0.5) * 0.36 * p_salt;
      float lit = clamp(0.5 + 0.5 * sin(6.2831853 * (p_beats * U - p_lag * fi - jit)), 0.0, 1.0);
      float r = p_ring * lit * (1.0 - 0.12 * abs(xn));
      float th = p_width * lit * (0.45 + 0.55 * lit);
      float d = abs(length(uv - c) - r) - th;
      if (d < dmin) { dmin = d; pulse = lit; }
    }
  }
  float cov = fillw(dmin, 0.05);
  vec3 body = mix(c1, c2, 0.68);
  vec3 paint = mix(body, c0, 0.18 + 0.4 * pulse);
  return vec4(paint, cov);
}`,
});
