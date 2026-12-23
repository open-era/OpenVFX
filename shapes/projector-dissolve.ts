// Screen shapes for the projected slide dissolve transition: the projection wall lit by two projectors, the two
// projected pictures (a low sun over hills and a crescent moon over peaks), the overlapping slide apertures and
// dust drifting through the projector light. uv is -1..1 across the screen; uv * vec2(ASPECT, 1.0) is round, with
// the screen 2 units high.
import { defineShape } from '../core/define.ts';

/**
 * Shared projection geometry: the slide's rounded rectangle (placed at `centre`, turned by `tilt`, nudged by
 * `jitter`), its screen coordinates and the noise dissolve mask that turns one picture into the other in patches.
 * The mask is exactly 0 at progress 0 and exactly 1 at progress 1 for every grain amount, so the ends stay clean.
 */
const SLIDE_GEOM = `
struct SlideFrame {
  vec2 r;
  vec2 halfSize;
  float dist;
  vec2 s;
  vec2 q;
};

SlideFrame slideFrame(vec2 uv, float gate, vec2 centre, float tilt, vec2 jitter) {
  SlideFrame f;
  vec2 q = uv * vec2(ASPECT, 1.0);
  float halfH = min(gate, (ASPECT - 0.20) / 1.42);
  vec2 ext = vec2(halfH * 1.42, halfH);
  vec2 d = q - centre - jitter;
  float cs = cos(tilt), sn = sin(tilt);
  f.r = vec2(d.x * cs + d.y * sn, -d.x * sn + d.y * cs);
  f.halfSize = ext;
  f.q = q;
  vec2 dd = abs(f.r) - (ext - vec2(0.05));
  f.dist = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - 0.05;
  f.s = f.r / ext;
  return f;
}

float dissolveMask(vec2 q, float prog, float grain, float seed) {
  float p = clamp(prog, 0.0, 1.0);
  float g = clamp(grain, 0.0, 1.0);
  float t = -0.25 + 1.5 * p;
  float w = 0.03 + 0.16 * g;
  float n = clamp(fbm(q * 3.7 + vec2(seed * 17.3, seed * 9.1)) * 0.78
                + 0.22 * vnoise(q * 15.0 + vec2(seed * 31.0, seed * 23.0)), 0.0, 1.0);
  float mottled = 1.0 - smoothstep(t - w, t + w, n);
  return mix(p, mottled, g);
}
`;

/**
 * The projection wall: a softly textured wash painted with the primary and secondary roles, lit by two projector
 * spills around the two slide frames (accent), dimmed toward the corners by the lens falloff.
 */
export const projectorWall = defineShape({
  name: 'projector-wall',
  about: 'The projection wall: a textured colour wash with the two projector light spills around the slide frames.',
  params: { gate: 0.72, lamp: 0.6, seed: 0.5, glowOld: 1, glowNew: 0, c1x: 0, c1y: 0, t1: 0, c2x: 0, c2y: 0, t2: 0, flick: 1, dim: 1 },
  glsl: `${SLIDE_GEOM}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float grain = vnoise(q * 21.0 + vec2(p_seed * 31.0, p_seed * 13.0)) - 0.5;
  vec3 wall = mix(c1 * 0.60, c0 * 0.52, 0.42 + 0.22 * sin(q.y * 1.5 + q.x * 0.7));
  wall *= 0.92 + 0.12 * grain;
  SlideFrame f1 = slideFrame(uv, p_gate, vec2(p_c1x, p_c1y), p_t1, vec2(0.0));
  SlideFrame f2 = slideFrame(uv, p_gate, vec2(p_c2x, p_c2y), p_t2, vec2(0.0));
  float spill = (halo(max(f1.dist, 0.0), 0.55) * p_glowOld + halo(max(f2.dist, 0.0), 0.55) * p_glowNew) * (0.35 + 0.65 * p_lamp);
  wall = mix(wall, mix(c2, c0, 0.35) * 0.9, clamp(0.55 * spill, 0.0, 1.0));
  wall += c0 * 0.16 * spill;
  wall *= 1.0 - 0.26 * p_lamp * smoothstep(0.35, 1.75, length(q * vec2(0.75, 1.0)));
  wall *= p_flick;
  return vec4(clamp(wall * p_dim, 0.0, 1.0), 1.0);
}`,
});

/**
 * The first projected picture: a low sun over rolling hills and two flat cloud bars, in a slightly rounded slide
 * rectangle with the projector lens falloff. Its coverage falls as the dissolve mask rises.
 */
export const firstPicture = defineShape({
  name: 'projector-picture-sun',
  about: 'First projected slide: a low sun over rolling hills and cloud bars in a rounded projected frame.',
  params: { gate: 0.72, cx: 0, cy: 0, tilt: 0, jx: 0, jy: 0, prog: 0, grain: 0.5, seed: 0.5, lamp: 0.6, flick: 1, fill: 0.86, dim: 1 },
  glsl: `${SLIDE_GEOM}
vec4 shape(vec2 uv) {
  SlideFrame f = slideFrame(uv, p_gate, vec2(p_cx, p_cy), p_tilt, vec2(p_jx, p_jy));
  float inside = fill(f.dist);
  float m = dissolveMask(f.q, p_prog, p_grain, p_seed);
  if (inside < 0.002 || m > 0.998) return vec4(0.0);
  vec2 s = f.s;
  // Dusk sky: accent overhead warming through primary toward the horizon.
  vec3 col = mix(mix(c2 * 0.72, c0, 0.55), c2 * 0.72, smoothstep(-0.25, 1.0, s.y));
  col = mix(col, c0, 0.50 * (1.0 - smoothstep(-0.2, 0.15, s.y)) * smoothstep(-0.55, -0.15, s.y));
  // Two flat cloud bars in secondary across the upper sky.
  float cloud1 = max(abs(s.y - 0.56 - 0.05 * sin(s.x * 2.6)) - 0.075, abs(s.x + 0.22) - 0.58);
  col = mix(col, c1, 0.92 * fillw(cloud1, 0.25));
  float cloud2 = max(abs(s.y - 0.82 + 0.04 * sin(s.x * 3.4 + 1.0)) - 0.045, abs(s.x - 0.42) - 0.34);
  col = mix(col, c1, 0.82 * fillw(cloud2, 0.25));
  // Low sun on the left with a soft warm halo.
  vec2 sc = s - vec2(-0.32, 0.06);
  float sr = length(sc);
  col = mix(col, c0, 0.45 * halo(max(sr - 0.26, 0.0), 0.5));
  col = mix(col, mix(c0, c1, 0.12), fillw(sr - 0.26, 0.2));
  // Rolling hills: a far ridge in secondary and a near hill in dark primary.
  float far = -0.02 + 0.16 * sin(s.x * 2.2 + 0.6) - 0.07 * s.x * s.x;
  col = mix(col, c1, fillw(s.y - far, 0.16));
  float near = -0.32 + 0.13 * sin(s.x * 1.7 - 0.4) + 0.05 * s.x * s.x;
  vec3 hill = c0 * 0.52;
  hill = mix(hill, c1 * 0.70, 0.6 * fillw(abs(s.y - near - 0.11 - 0.04 * sin(s.x * 5.0)) - 0.028, 0.15));
  col = mix(col, hill, fillw(s.y - near, 0.16));
  // Projector lens falloff and hot spot, plus the lamp flicker.
  float fall = 1.0 - 0.42 * p_lamp * smoothstep(0.10, 1.35, length(s * vec2(0.8, 1.0)));
  float hot = 1.0 + 0.12 * p_lamp * halo(length(s * vec2(0.9, 1.0)), 0.95);
  vec3 rgb = clamp(col * fall * hot * p_flick, 0.0, 1.0);
  float cover = p_fill * (1.0 - m) / max(0.001, 1.0 - p_fill * m);
  return vec4(inked(rgb * p_dim, f.dist), inside * cover);
}`,
});

/**
 * The second projected picture: a crescent moon over jagged peaks, stars and a rippling sea, in the same rounded
 * slide shape. Its coverage rises with the dissolve mask.
 */
export const secondPicture = defineShape({
  name: 'projector-picture-moon',
  about: 'Second projected slide: a crescent moon over snow-capped peaks, stars and sea in a rounded projected frame.',
  params: { gate: 0.72, cx: 0, cy: 0, tilt: 0, jx: 0, jy: 0, prog: 0, grain: 0.5, seed: 0.5, lamp: 0.6, flick: 1, fill: 0.86, dim: 1 },
  glsl: `${SLIDE_GEOM}
vec4 shape(vec2 uv) {
  SlideFrame f = slideFrame(uv, p_gate, vec2(p_cx, p_cy), p_tilt, vec2(p_jx, p_jy));
  float inside = fill(f.dist);
  float m = dissolveMask(f.q, p_prog, p_grain, p_seed);
  if (inside < 0.002 || m < 0.002) return vec4(0.0);
  vec2 s = f.s;
  // Night sky: dark accent overhead easing toward a secondary-tinged horizon.
  vec3 col = mix(mix(c2, c1, 0.24) * 0.42, c2 * 0.26, smoothstep(-0.25, 1.0, s.y));
  // Seeded stars across the upper sky.
  vec2 sg = (s + vec2(1.0)) * 7.0;
  vec2 cell = floor(sg);
  vec2 fc = fract(sg) - 0.5;
  float hs = hash21(cell + vec2(p_seed * 23.7, p_seed * 11.3));
  float star = fillw(length(fc - vec2(0.15, -0.1)) - 0.07 - 0.05 * hs, 0.12) * step(0.70, hs) * smoothstep(-0.1, 0.3, s.y);
  col = mix(col, c0, 0.95 * star);
  // Crescent moon high on the right, with a soft halo.
  vec2 mc = s - vec2(0.36, 0.38);
  float mr = length(mc);
  float moon = max(mr - 0.24, 0.19 - length(mc - vec2(0.09, 0.06)));
  col = mix(col, c0, 0.35 * halo(max(mr - 0.24, 0.0), 0.5));
  col = mix(col, c0, fillw(moon, 0.2));
  // Jagged peaks with snow caps.
  float tri1 = 1.0 - abs(fract(s.x * 1.25 + 0.35) - 0.5) * 2.0;
  float tri2 = 1.0 - abs(fract(s.x * 3.7 + 0.2) - 0.5) * 2.0;
  float ridge = -0.16 + 0.50 * tri1 + 0.11 * tri2;
  vec3 rock = mix(c1, c0, 0.78);
  float inM = fillw(s.y - ridge, 0.14);
  col = mix(col, rock * (0.68 + 0.32 * smoothstep(-0.85, -0.1, s.y)), inM);
  float cap = inM * (1.0 - fillw(s.y - ridge + 0.11, 0.12)) * smoothstep(0.45, 0.85, tri1);
  col = mix(col, c2, 0.85 * cap);
  // Water below, with ripple lines and a column of moonlight.
  float water = -0.44;
  vec3 sea = mix(c2 * 0.46, c1 * 0.62, 0.32);
  sea = mix(sea, c0, 0.55 * fillw(abs(s.y - water + 0.11 - 0.03 * sin(s.x * 9.0 + 0.5)) - 0.022, 0.15));
  sea = mix(sea, c1, 0.65 * fillw(abs(s.y - water + 0.27 + 0.03 * sin(s.x * 7.0)) - 0.022, 0.15));
  float glint = (1.0 - smoothstep(0.08, 0.55, abs(s.x - 0.34 - 0.05 * sin(s.y * 16.0))))
              * fillw(abs(s.y - water + 0.15 - 0.025 * sin(s.x * 18.0)) - 0.028, 0.15);
  sea = mix(sea, c0, 0.8 * glint);
  col = mix(col, sea, fillw(s.y - water, 0.14));
  float fall = 1.0 - 0.42 * p_lamp * smoothstep(0.10, 1.35, length(s * vec2(0.8, 1.0)));
  float hot = 1.0 + 0.12 * p_lamp * halo(length(s * vec2(0.9, 1.0)), 0.95);
  vec3 rgb = clamp(col * fall * hot * p_flick, 0.0, 1.0);
  return vec4(inked(rgb * p_dim, f.dist), inside * p_fill * m);
}`,
});

/**
 * The two overlapping slide apertures: a rounded frame line around each projected picture, a small top notch and a
 * corner registration mark, crossfading from the outgoing projector's frame to the incoming one.
 */
export const slideGate = defineShape({
  name: 'projector-gate',
  about: 'The rounded slide apertures, top notches and corner registration marks of both overlapping projections.',
  params: { gate: 0.72, c1x: 0, c1y: 0, t1: 0, j1x: 0, j1y: 0, c2x: 0, c2y: 0, t2: 0, j2x: 0, j2y: 0, prog: 0, dim: 1 },
  glsl: `${SLIDE_GEOM}
vec4 shape(vec2 uv) {
  SlideFrame a = slideFrame(uv, p_gate, vec2(p_c1x, p_c1y), p_t1, vec2(p_j1x, p_j1y));
  SlideFrame b = slideFrame(uv, p_gate, vec2(p_c2x, p_c2y), p_t2, vec2(p_j2x, p_j2y));
  float p = clamp(p_prog, 0.0, 1.0);
  float wa = 1.0 - p;
  float wb = p;
  float lineA = stroke(a.dist + 0.012, 0.015);
  float lineB = stroke(b.dist + 0.012, 0.015);
  float notchA = fillw(max(abs(a.s.x) - 0.10, abs(a.s.y - 1.08) - 0.05), 0.2);
  float notchB = fillw(max(abs(b.s.x) - 0.10, abs(b.s.y - 1.08) - 0.05), 0.2);
  float markA = stroke(length(a.r - (a.halfSize - vec2(0.17, 0.17))) - 0.065, 0.013);
  float markB = stroke(length(b.r - (b.halfSize - vec2(0.17, 0.17))) - 0.065, 0.013);
  float ca = max(lineA, max(notchA, markA)) * wa;
  float cb = max(lineB, max(notchB, markB)) * wb;
  float cov = clamp(ca + cb, 0.0, 1.0);
  vec3 col = (c1 * ca + c0 * cb) / max(ca + cb, 0.0001);
  return vec4(clamp(col * p_dim, 0.0, 1.0), cov);
}`,
});

/**
 * Fine motes drifting slowly through the projector light across the projected picture area.
 */
export const beamDust = defineShape({
  name: 'projector-dust',
  about: 'Fine dust motes drifting through the projector light across the projected picture area.',
  params: { gate: 0.72, seed: 0.5, lamp: 0.6, dim: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float h = min(p_gate, (ASPECT - 0.20) / 1.42);
  vec2 area = vec2(h * 1.42, h) * 0.94;
  float cov = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    vec2 base = vec2(hash21(vec2(fi + 1.3, p_seed * 17.0)), hash21(vec2(fi + 7.7, p_seed * 29.0))) * 2.0 - 1.0;
    vec2 drift = vec2(sin(T * (0.55 + 0.17 * fi) + fi * 2.1 + p_seed * 6.0),
                      cos(T * (0.46 + 0.13 * fi) + fi * 1.7 + p_seed * 4.0)) * 0.07;
    vec2 pos = base * area * 0.92 + drift * area;
    float rad = mix(0.018, 0.032, hash21(vec2(fi + 3.1, p_seed * 5.3))) * (0.7 + 0.5 * p_lamp);
    float d = length(q - pos) - rad;
    cov = max(cov, fillw(d, 0.05) * (0.55 + 0.35 * p_lamp));
  }
  return vec4(mix(c0, c1, 0.35) * p_dim, cov);
}`,
});
