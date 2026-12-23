import { defineShape } from '../core/define.ts';

// All four scene shapes draw in the same full-frame square quad (-1..1 uv). One uv unit is one scene half-width;
// the horizon runs along uv.y = hz (-1/3), the sky above it and the dark ground below it.

/** Violet dusk sky: deep overhead, glowing magenta-violet near the horizon, underlit cloud bars drifting across. */
export const sunsetSky = defineShape({
  name: 'sunset-sky',
  about: 'Violet dusk sky fading to a glowing horizon beneath pale drifting cloud bars.',
  params: { hz: -0.3333, sunX: 0.155, sunY: -0.106, sunR: 0.297, drift: 0, glow: 0.85, clouds: 0.72, seed: 0.3 },
  glsl: `vec3 cloudBar(vec3 col, vec2 p, vec2 c, vec2 r, float lit) {
  vec2 q = (p - c) / r;
  float rho = length(q);
  float d = (rho - 1.0) * min(r.x, r.y);
  float cov = fillw(d, min(r.x, r.y) * 2.4);
  vec3 body = mix(c0 * 0.36, c2 * 0.72, smoothstep(-0.7, 0.8, q.y + 0.3 * q.x));
  body = mix(body, c1, smoothstep(0.15, 0.95, q.y) * lit);
  return mix(col, body, cov * clamp(p_clouds * 1.35, 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float t = clamp((p.y - p_hz) / 0.92, 0.0, 1.0);
  vec3 col = mix(c0, mix(c2, c0, 0.56) * 0.80, smoothstep(0.06, 0.92, t));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.46, t)) * 0.84);
  float sr = max(length(p - vec2(p_sunX, p_sunY)) - p_sunR, 0.0);
  float g = clamp(p_glow, 0.0, 1.4) * (halo(sr, 0.92) * 0.8 + halo(sr, 0.36) * 0.55);
  col = mix(col, c1, clamp(g, 0.0, 1.0) * (1.0 - smoothstep(0.12, 0.92, t)));
  col = mix(col, mix(c1, c2, 0.35), (1.0 - smoothstep(0.0, 0.065, abs(p.y - p_hz))) * 0.8);
  float sh = p_seed * 6.2831853;
  float dr = p_drift;
  col = cloudBar(col, p, vec2(-0.52 + dr * 0.80, -0.10 + 0.015 * sin(sh)), vec2(0.42, 0.028), 0.70);
  col = cloudBar(col, p, vec2(0.44 + dr * 1.05, -0.04 + 0.020 * sin(sh + 1.7)), vec2(0.46, 0.032), 0.85);
  col = cloudBar(col, p, vec2(-0.08 + dr * 0.65, 0.13 + 0.015 * sin(sh + 3.1)), vec2(0.36, 0.022), 0.45);
  col = cloudBar(col, p, vec2(0.62 + dr * 0.92, 0.27 + 0.020 * sin(sh + 4.4)), vec2(0.28, 0.018), 0.40);
  col = cloudBar(col, p, vec2(-0.66 + dr * 0.72, 0.34 + 0.018 * sin(sh + 5.2)), vec2(0.25, 0.016), 0.35);
  col = cloudBar(col, p, vec2(0.16 + dr * 0.88, -0.22 + 0.012 * sin(sh + 2.2)), vec2(0.52, 0.013), 1.0);
  float edge = fillw(max(abs(p.x), abs(p.y)) - 0.93, 0.08);
  return vec4(col, fillw(p_hz - p.y, 0.6) * edge);
}`,
});

/** The sinking violet sun: a bold disc slit by horizontal bars, ringed by two thin halos, clipped by the horizon. */
export const violetSun = defineShape({
  name: 'violet-sun',
  about: 'A large setting sun slit by horizontal bars and ringed by a thin halo.',
  params: { hz: -0.3333, sunX: 0.155, sunY: -0.106, sunR: 0.297, bands: 4, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 sp = p - vec2(p_sunX, p_sunY);
  float rr = length(sp);
  float d = rr - p_sunR;
  for (int i = 0; i < 5; i++) {
    float f = float(i);
    float use = step(f + 0.5, p_bands);
    float yy = p_sunY - p_sunR * (0.06 + 0.22 * f + 0.02 * sin(p_phase + f * 1.3));
    float ww = p_sunR * (0.022 + 0.020 * f);
    d = mix(d, max(d, ww - abs(p.y - yy)), use);
  }
  d = max(d, p_hz - p.y + 0.004);
  float disc = fillw(d, p_sunR * 1.2);
  float rr2 = rr / max(p_sunR, 1e-4);
  vec3 face = mix(c1, c0, smoothstep(0.12, 0.92, rr2));
  face = mix(face, c2, smoothstep(0.34, 0.99, rr2) * 0.55);
  float r1 = max(stroke(rr - p_sunR * 1.34, p_sunR * 0.045), stroke(rr - p_sunR * 1.74, p_sunR * 0.032));
  r1 *= fillw(p_hz - p.y + 0.004, 0.5);
  vec3 ringCol = mix(c2, c0, 0.25);
  vec3 col = mix(face, ringCol, clamp(r1 * (1.0 - disc), 0.0, 1.0));
  return vec4(inked(col, d * 1.9), max(disc, r1));
}`,
});

/** Dark soil band below the horizon with the sun's reflected path rippling across it. */
export const duskGround = defineShape({
  name: 'dusk-ground',
  about: 'Dark foreground floor below the horizon, streaked with the reflected path of the sun.',
  params: { hz: -0.3333, sunX: 0.155, ripple: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float depth = p_hz - p.y;
  float cover = fillw(-depth, 0.55);
  float d = clamp(depth / 0.67, 0.0, 1.0);
  vec3 col = mix(c1, c0 * 0.55, smoothstep(0.06, 0.72, d));
  float halfW = 0.075 + 0.32 * d;
  float sx = abs(p.x - p_sunX - 0.04 * sin(depth * 26.0 + p_ripple * 1.7));
  float path = smoothstep(halfW, halfW * 0.22, sx) * smoothstep(0.0, 0.03, depth);
  float rib = 0.52 + 0.48 * sin(depth * (38.0 - 14.0 * d) - p_ripple);
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.085, depth)) * 0.9);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.030, depth)) * 0.92);
  col = mix(col, c1, path * rib * 0.9);
  col = mix(col, c2, path * clamp(rib - 0.35, 0.0, 1.0) * 0.75);
  float grain = vnoise(vec2(p.x * 9.0 + p_ripple * 0.15, depth * 38.0));
  col = mix(col, c0 * 0.72, (0.55 - grain) * 0.45 * smoothstep(0.12, 0.7, d));
  float edge = fillw(max(abs(p.x), abs(p.y)) - 0.93, 0.08);
  return vec4(col, cover * edge);
}`,
});

/** One Venus flytrap in silhouette: rooted strap leaves, curling stalk and an open two-lobed jaw fringed with fangs. */
export const flytrap = defineShape({
  name: 'flytrap',
  about: 'A flytrap drawn in silhouette: rooted strap leaves, a bending stalk and an open jaw fringed with fangs.',
  params: { ox: 0, oy: -0.3333, h: 0.66, bend: 0, gape: 0.62, fangs: 6, tooth: 0.165, rim: 0.9, branch: 0, flip: 0 },
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float bone(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float fang(vec2 p, vec2 a, vec2 b, float w) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - w * (1.0 - h);
}
float jawSide(vec2 r, vec2 dir, vec2 nIn, float L, float W, float tooth, float fangs) {
  float d = bone(r, dir * (0.10 * L), dir * (0.48 * L), W * 0.66, W);
  d = smin(d, bone(r, dir * (0.48 * L), dir * (0.96 * L), W, W * 0.34), 0.05 * L);
  for (int k = 0; k < 8; k++) {
    float f = (float(k) + 0.5) / max(fangs, 1.0);
    float use = step(float(k) + 0.5, fangs);
    float s = L * (0.17 + 0.70 * f);
    float wid = W * pow(max(sin(3.14159 * clamp(s / L, 0.0, 1.0)), 0.0), 0.62);
    vec2 base = dir * s + nIn * wid * 0.80;
    vec2 tip = base + nIn * tooth * (1.10 - 0.45 * f) + dir * (0.04 * L);
    d = min(d, mix(100.0, fang(r, base, tip, tooth * 0.14), use));
  }
  return d;
}
float trapHead(vec2 q, vec2 hinge, float tilt, float gape, float L, float W, float tooth, float fangs) {
  vec2 r = rot2(-tilt) * (q - hinge);
  vec2 dl = vec2(-sin(gape), cos(gape));
  vec2 dr = vec2(sin(gape), cos(gape));
  float d = jawSide(r, dl, vec2(dl.y, -dl.x), L, W, tooth, fangs);
  d = min(d, jawSide(r, dr, vec2(-dr.y, dr.x), L, W, tooth, fangs));
  d = smin(d, length(r) - W * 0.48, 0.04);
  return d;
}
vec4 shape(vec2 uv) {
  vec2 q = (uv - vec2(p_ox, p_oy)) / p_h;
  if (p_flip > 0.5) q.x = -q.x;
  float b = p_bend;
  vec2 P0 = vec2(0.0, 0.02);
  vec2 P1 = vec2(0.03 + 0.18 * b, 0.26);
  vec2 P2 = vec2(0.04 + 0.52 * b, 0.54);
  vec2 P3 = vec2(0.07 + 0.86 * b, 0.74);
  float d = bone(q, P0, P1, 0.072, 0.056);
  d = smin(d, bone(q, P1, P2, 0.056, 0.042), 0.03);
  d = smin(d, bone(q, P2, P3, 0.042, 0.034), 0.03);
  float leaf = bone(q, vec2(0.0, 0.03), vec2(-0.21, 0.07), 0.036, 0.018);
  leaf = smin(leaf, bone(q, vec2(0.0, 0.03), vec2(0.23, 0.08), 0.036, 0.018), 0.05);
  leaf = smin(leaf, bone(q, vec2(0.0, 0.025), vec2(-0.11, 0.15), 0.028, 0.014), 0.05);
  leaf = smin(leaf, bone(q, vec2(0.0, 0.025), vec2(0.12, 0.16), 0.028, 0.014), 0.05);
  d = smin(d, leaf, 0.04);
  float tilt = atan(P3.x - P2.x, P3.y - P2.y) * 0.8 + 0.04;
  d = min(d, trapHead(q, P3 + vec2(0.0, 0.025), tilt, p_gape, 0.42, 0.165, p_tooth, p_fangs));
  if (p_branch > 0.5) {
    vec2 S0 = vec2(0.02, 0.02);
    vec2 S1 = vec2(0.22 - 0.10 * b, 0.22);
    vec2 S2 = vec2(0.42 - 0.14 * b, 0.40);
    float sb = bone(q, S0, S1, 0.044, 0.032);
    sb = smin(sb, bone(q, S1, S2, 0.032, 0.025), 0.03);
    d = min(d, sb);
    float stick = atan(S2.x - S1.x, S2.y - S1.y) * 0.7 + 0.12;
    d = min(d, trapHead(q, S2 + vec2(0.0, 0.02), stick, p_gape * 0.95, 0.26, 0.105, p_tooth * 0.78, max(p_fangs - 1.0, 3.0)));
  }
  float cov = fillw(d, 0.10);
  float rim = smoothstep(-0.095, -0.040, d) * p_rim;
  vec3 col = mix(c0, c1, 0.16 * smoothstep(-0.22, 0.0, d));
  col = mix(col, c2, clamp(rim, 0.0, 1.0) * 0.9);
  return vec4(inked(col, d * 1.6), cov);
}`,
});

/** A ring of dark reed blades rising from the floor (fallback for the 3D reed spikes). */
export const reedPatch = defineShape({
  name: 'reed-patch',
  about: 'A ring of dark reed blades rising from the floor, backlit by the violet dusk.',
  params: { cx: 0, cy: -0.55, rx: 0.14, ry: 0.14, h: 0.22, fan: 0.05, sway: 0, turn: 0, count: 8 },
  glsl: `float bone(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float d = 1e3;
  float n = max(p_count, 1.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float use = step(fi + 0.5, n);
    float a = p_turn + 6.2831853 * (fi + 0.25) / n;
    vec2 base = vec2(p_cx + cos(a) * p_rx, p_cy + sin(a) * p_ry);
    float lean = sin(a * 1.7 + p_turn) * p_fan;
    vec2 tip = base + vec2(lean + p_sway * (0.6 + 0.2 * fi), p_h * (0.78 + 0.16 * sin(fi * 2.1)));
    d = min(d, mix(100.0, bone(p, base, tip, 0.020, 0.004), use));
    vec2 tip2 = base + vec2(lean * 1.6 - p_fan * 0.5, p_h * 0.58);
    d = min(d, mix(100.0, bone(p, base, tip2, 0.016, 0.003), use));
  }
  float cov = fillw(d, 0.10);
  float rim = smoothstep(-0.032, -0.008, d) * 0.85;
  vec3 col = mix(c0, c1, 0.15 * smoothstep(-0.05, 0.0, d));
  col = mix(col, c2, clamp(rim, 0.0, 1.0));
  return vec4(inked(col, d * 1.4), cov);
}`,
});
