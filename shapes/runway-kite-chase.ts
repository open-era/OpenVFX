// Two shapes for a night runway watched from above its near threshold.
//
// `runwayChase` draws a ground decal in true perspective from a small fixed camera in front of and above the strip:
//   mode 0: the tarmac, its dashed centreline, piano-key threshold bars and the two painted edge lines;
//   mode 1: the two rows of edge lamps in 3D, a chase wave running along the rows toward the kite's ground track, and
//           the pool of light thrown on the tarmac under the kite.
// Every lamp is placed in world space (right, away along the strip, height) and projected by the same pin-hole camera,
// so the rows converge on the horizon, lamps shrink with distance and the near row reads bigger than the far one.
// `kiteBody` draws the diamond kite flying above the strip: two-tone panels, a bowed cross spar and a hot rim.
import { defineShape } from '../core/define.ts';

export const runwayChase = defineShape({
  name: 'runway-chase',
  about:
    'A runway strip in 3D perspective with edge lamp rows. mode 0 the tarmac and its markings, mode 1 the edge lamps, ' +
    'the chase wave along both rows (head, plen, kx) and the pool of light tracking the kite on the tarmac (poolx, pooly, pool).',
  params: {
    /** 0 the tarmac and markings, 1 the edge lamps, chase and pool. */
    mode: 0,
    /** Half-width of the runway in world units at the camera distance. */
    w: 0.56,
    /** Away position of the first lamp in the row, in world units. */
    y0: 0.12,
    /** Spacing between two lamps along the strip, in world units. */
    ys: 0.62,
    /** Lamps in each edge row. */
    count: 11,
    /** Lamp radius multiplier at the near depth. */
    lamp: 0.088,
    /** Halo radius multiplier round a lit lamp. */
    glow: 1.1,
    /** Brightness a lamp keeps between chase passes, 0 to 1. */
    base: 0.16,
    /** Chase head along the rows, 0 at the near lamp to 1 at the far lamp. */
    head: 0.5,
    /** Length of the chase wave along the rows, as a share of the row. */
    plen: 0.2,
    /** Kite side bias, -1 left to 1 right; the nearer edge row lights brighter. */
    kx: 0,
    /** Pool-of-light centre x in quad uv. */
    poolx: 0,
    /** Pool-of-light centre y in quad uv. */
    pooly: -0.2,
    /** Pool-of-light strength, 0 to 1. */
    pool: 0.8,
    /** Spacing of the centreline dashes in world units. */
    dash: 0.92,
  },
  glsl: `
// Pin-hole camera above the near end of the strip, looking along +Y.
const float HY = 0.36;
const float CAM_D = 0.80;
const float CAM_H = 0.85;
const float F = 1.0;
// World (right, away, height) to the decal's uv, -1..1.
vec2 proj(float x, float y, float z) {
  float d = y + CAM_D;
  return vec2(x * F / d, HY + (z - CAM_H) * F / d);
}
vec4 shape(vec2 uv) {
  if (p_mode < 0.5) {
    // ---- The tarmac strip and its markings, mapped from the ground plane ----
    float v = HY - uv.y;
    if (v <= 0.006) return vec4(0.0);
    float d = CAM_H / v;
    float X = uv.x * d;
    float Y = d - CAM_D;
    float uvs = F / d;
    float ds = max(abs(X) - p_w, max(Y - 13.5, -0.115 - Y));
    float cover = fill(ds * uvs) * step(Y, 13.5);
    // Painted edge lines just inside the edge lamp rows.
    float edgeD = abs(abs(X) - 0.84 * p_w) - 0.030;
    float edgeCov = fillw(edgeD * uvs, 0.045);
    // Dashed centreline.
    float dashD = max(abs(X) - 0.032, abs(fract(Y / max(p_dash, 0.2) + 8.0) - 0.5) * p_dash - 0.21 * p_dash);
    float dashCov = fillw(dashD * uvs, 0.04);
    // Piano-key threshold bars across the far end.
    float piano = step(8.2, Y) * step(Y, 10.6) * step(0.5, fract(X / 0.24 + 0.5)) * step(abs(X), 0.72 * p_w);
    vec3 col = c0 * 0.8;
    col = mix(col, c2, 0.22 * smoothstep(0.72, 1.0, abs(X) / max(p_w, 0.02)));
    col = mix(col, c2, 0.9 * edgeCov);
    col = mix(col, c1, max(dashCov * 0.85, piano * 0.85));
    return vec4(inked(col, ds * uvs), cover);
  }

  // ---- Edge lamps in 3D, the chase wave along both rows, and the pool under the kite ----
  float n = max(floor(p_count + 0.5), 2.0);
  float rowEdge = 0.84 * p_w;
  float dGuess = CAM_H / max(HY - uv.y, 0.07);
  float baseK = floor((dGuess - CAM_D - p_y0) / max(p_ys, 0.02));
  float bodyA = 0.0;
  vec3 bodyCol = vec3(0.0);
  float haloMax = 0.0;
  for (int s = 0; s < 2; s++) {
    float sgn = s == 0 ? -1.0 : 1.0;
    float aff = clamp(0.62 + 0.38 * sgn * p_kx, 0.22, 1.0);
    for (int i = 0; i < 5; i++) {
      float k = baseK + float(i) - 2.0;
      if (k >= -0.5 && k < n - 0.5) {
        float kk = clamp(k, 0.0, n - 1.0);
        float dk = p_y0 + kk * p_ys + CAM_D;
        float t = kk / (n - 1.0);
        vec2 lp = vec2(sgn * rowEdge * F / dk, HY + (0.10 - CAM_H) * F / dk);
        float dz = (t - p_head) / max(p_plen, 0.02);
        float wave = exp(-dz * dz) * aff;
        float b = clamp(p_base + (1.0 - p_base) * wave, 0.0, 1.0);
        float r = p_lamp * pow(F / dk, 0.40) * (0.72 + 0.44 * b);
        r = max(r, max(0.5 * PIXEL, 0.006));
        float dl = length(uv - lp) - r;
        float cov = fillw(dl, 2.0 * r);
        // Unlit lamps keep a dim body in the lit colour so the rows still read; a lit lamp warms to the hot core.
        vec3 lc = c1 * 0.38;
        lc = mix(lc, c1, clamp(b * 1.4 - 0.15, 0.0, 1.0));
        lc = mix(lc, c2, smoothstep(0.5, 1.0, b));
        if (cov > bodyA) {
          bodyA = cov;
          bodyCol = lc;
        }
        float hr = r * (1.0 + 2.8 * p_glow);
        float hg = b * halo(max(dl, 0.0), min(hr, 0.36));
        haloMax = max(haloMax, hg);
      }
    }
  }

  // Pool of light on the tarmac directly below the kite.
  float poolA = 0.0;
  if (uv.y < HY - 0.006) {
    float vv = HY - uv.y;
    float d = CAM_H / vv;
    float Xw = uv.x * d;
    float Yw = d - CAM_D;
    float dp = CAM_H / max(HY - p_pooly, 0.06);
    float Px = p_poolx * dp;
    float Py = dp - CAM_D;
    float rad = 0.72;
    float q = length(vec2(Xw - Px, Yw - Py)) / rad;
    float ruv = rad * F / d;
    if (EDGE > 0.2) {
      poolA = p_pool * exp(-q * q * 1.5) * 0.95;
    } else {
      poolA = fill((q - 1.0) * ruv) * step(0.08, p_pool);
    }
  }

  float a = 0.0;
  vec3 col = c1;
  if (poolA > a) {
    a = poolA;
    col = mix(c1, c2, 0.48);
  }
  float ha = EDGE * 0.72 * clamp(haloMax, 0.0, 1.0);
  if (ha > a) {
    a = ha;
    col = mix(c1, c2, 0.35);
  }
  if (bodyA > 0.0) {
    if (bodyA >= a) {
      a = bodyA;
      col = bodyCol;
    } else {
      a = max(a, bodyA);
      col = mix(col, bodyCol, bodyA);
    }
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

export const kiteBody = defineShape({
  name: 'kite-body',
  about:
    'A diamond kite with a bowed cross spar and two-tone panels. billow bends the outline and spar, gleam sweeps a ' +
    'highlight across the panels, flutter waves the spar and hem.',
  params: {
    /** How much the cross spar and side hems bow, 0 to 1. */
    billow: 0.4,
    /** Sweep of the highlight across the panels, -1 to 1. */
    gleam: 0.5,
    /** Wave of the vertical spar and hem, 0 to 1. */
    flutter: 0.6,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float bow = 0.045 * p_billow * sin(uv.y * 4.0 + p_flutter * 2.0);
  float px = abs(uv.x + bow * (0.4 - 0.4 * abs(uv.y)));
  vec2 pp = vec2(px, uv.y);
  // Top vertex (0,0.66), right corner (0.46,0.04), bottom vertex (0,-0.6); mirrored in x. Kept well inside the
  // quad so the halo and the bow never reach the border at any rotation.
  vec2 nT = normalize(vec2(0.62, 0.46));
  vec2 nB = normalize(vec2(0.64, -0.46));
  float dT = dot(pp - vec2(0.0, 0.66), nT);
  float dB = dot(pp - vec2(0.0, -0.60), nB);
  float d = max(dT, dB);
  // Cross spar, bowed across the panels.
  float sparY = 0.04 + 0.1 * p_billow * cos(px * 3.2);
  float hsp = abs(uv.y - sparY) - 0.018;
  float vsp = abs(uv.x + 0.02 * p_flutter * sin(uv.y * 5.0)) - 0.015;
  float sparCov = max(fillw(hsp, 0.04), fillw(vsp, 0.032));
  // Two-tone panels, highlight sweep and gusset.
  float upper = step(sparY, uv.y);
  vec3 panel = mix(c1, c0, upper);
  float sweep = 0.86 + 0.22 * p_gleam * uv.x + 0.07 * sin(uv.y * 6.0 + p_flutter * 3.0);
  panel *= sweep;
  float gus = exp(-(px * px * 36.0 + (uv.y - 0.04) * (uv.y - 0.04) * 24.0));
  panel = mix(panel, c2, 0.22 * gus);
  float rim = smoothstep(-0.07, -0.01, d) * step(d, 0.0);
  vec3 col = mix(panel, c2, 0.55 * rim);
  col = mix(col, c2, sparCov);
  float cover = fill(d);
  float haloA = EDGE * 0.36 * halo(max(d, 0.0), 0.14);
  float a = max(cover, haloA);
  vec3 rgb = mix(c0, inked(col, d), cover);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
