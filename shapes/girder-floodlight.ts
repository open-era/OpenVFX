// Shapes for shadow.girder-floodlight: the flickering pool and halo of a pier floodlight on the wet deck,
// the long lattice-girder shadow it throws across the pool, the lit drizzle haze in its beam, the ripple
// rings of falling drops, and the flat-host artwork of the lamp post, bracket arm, head and glowing lens.
import { defineShape } from '../core/define.ts';

/** Pool of floodlight on the wet pier deck, with a soft outer wash layer and a hot core near the lamp. */
export const floodHalo = defineShape({
  name: 'girder-flood-halo',
  about: 'Elliptical pool of floodlight on wet decking with a hot core toward the lamp and a storm-streaked rim. c0 rim, c1 body, c2 hot core.',
  params: { flat: 0, layer: 1, flick: 0.75, streaks: 0.5, spread: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float fl = clamp(p_flick, 0.0, 1.0);
  float flatK = clamp(p_flat, 0.0, 1.0);
  float wet = vnoise(uv * 3.4 + vec2(4.1, 9.7) * PLAY) - 0.5;
  vec2 q = uv + vec2(0.03 * (fl - 0.6) * p_spread, 0.0);
  float r = length(q * vec2(1.0, 1.03)) + wet * (0.03 + 0.05 * p_streaks);
  float edge = 0.93 + 0.035 * (fl - 0.6);
  if (p_layer < 0.5) {
    float d = max(r - 0.55, 0.0);
    float a = halo(d, 0.62) * (0.40 + 0.26 * fl);
    vec3 col = mix(c0, c1, halo(d, 0.5));
    col = mix(col, c2, halo(d, 0.3) * 0.45);
    return vec4(col, clamp(a, 0.0, 0.78));
  }
  vec2 cc = (uv - vec2(-0.24, 0.10)) / vec2(0.62, 0.56);
  float coreD = length(cc) + wet * 0.08;
  float mid = clamp(1.0 - r / edge, 0.0, 1.0);
  if (flatK > 0.5) {
    float d = (r - (edge - 0.13)) * 1.6;
    vec3 col = mix(c0, c1, smoothstep(0.06, 0.42, mid));
    col = mix(col, c2, fillw((coreD - 0.74) * 1.5, 0.4));
    col = mix(col, c2, fillw((coreD - 0.44) * 2.0, 0.4) * 0.8);
    return vec4(inked(col, d), fillw(d, 0.7));
  }
  float softEdge = 1.0 - smoothstep(edge - 0.30, edge, r);
  vec3 col = mix(c0 * 0.92, c1, smoothstep(0.0, 0.48, mid));
  col = mix(col, c2, smoothstep(0.12, 0.88, clamp(1.0 - coreD, 0.0, 1.0)) * 0.92);
  float rays = 0.5 + 0.5 * sin(atan(q.y, q.x) * 9.0 + PLAY * 6.2831853);
  col *= 0.90 + 0.12 * rays * p_streaks;
  col *= 0.80 + 0.32 * fl;
  float a = softEdge * (0.38 + 0.44 * smoothstep(0.05, 0.62, mid) + 0.16 * clamp(1.0 - coreD, 0.0, 1.0));
  a *= 0.72 + 0.36 * fl;
  return vec4(col, clamp(a, 0.0, 0.94));
}`,
});

/**
 * Cast shadow of a steel lattice girder across the lit deck: two chords, vertical stiffeners and diagonal
 * web bracing, widening and softening away from the lamp. c0 deep shadow, c1 penumbra fringe, c2 lit bounce.
 */
export const floodShadow = defineShape({
  name: 'girder-flood-shadow',
  about: 'Cast shadow of a lattice girder on the floor: two chords, stiffeners and diagonal bracing, widening with distance from the lamp. c0 shadow, c1 penumbra, c2 bounce.',
  params: { solid: 0, soft: 0.5, flick: 0.75, bays: 4, wave: 0, wavePhase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float flatK = clamp(p_solid, 0.0, 1.0);
  float fl = clamp(p_flick, 0.0, 1.0);
  float sf = clamp(p_soft, 0.0, 1.0);
  float bays = max(2.0, round(p_bays));
  vec2 sz = max(SIZE, vec2(0.06));
  vec2 p = uv * sz;
  float L = sz.x;
  // The lattice sits inside a shrunk length so penumbra and weld never touch the quad edge.
  float LE = L * 0.80;
  float X = p.x + LE;
  float t = clamp(X / (2.0 * LE), 0.0, 1.0);
  // gentle waver down the length as the lamp shakes
  float bend = p_wave * 0.08 * (0.25 + 0.75 * t) * sin(X * 2.4 + PLAY * 6.2831853 + p_wavePhase);
  p.y += bend * sz.y;
  float W = sz.y * mix(0.30, 0.64, t);
  float v = p.y / max(W, 0.01);
  // two flange chords
  float cHalf = max(0.19 * W, 0.022);
  float chord = abs(abs(p.y) - 0.74 * W) - cHalf;
  // vertical stiffeners at the bay boundaries
  float bayLen = 2.0 * LE / bays;
  float kIdx = floor(X / bayLen + 0.5);
  float bayIn = step(0.5, kIdx) * step(kIdx, bays - 0.5);
  float post = abs(X - kIdx * bayLen) - max(0.04 + 0.025 * t, 0.022);
  post = max(post, abs(v) * W - 0.88 * W);
  if (bayIn < 0.5) post = 1.0;
  // diagonal web bracing, zigzagging bay by bay
  float bi = floor(X / bayLen);
  float bx = fract(X / bayLen);
  float par = mod(bi, 2.0) < 0.5 ? 1.0 : -1.0;
  float vLine = (-0.70 + 1.40 * bx) * par;
  float slope = 1.40 * W / bayLen;
  float diag = (abs(v - vLine) * W) / sqrt(1.0 + slope * slope) - max(0.055 * W, 0.022);
  diag = max(diag, abs(v) * W - 0.84 * W);
  // nothing outside the girder's own length
  float ends = max(-X, X - 2.0 * LE);
  float d = max(min(chord, min(post, diag)), ends);
  float pen = (0.08 + 0.30 * sf) * W;
  float body = fillw(d, mix(0.10, 0.20, sf));
  float feather = halo(max(d, 0.0), pen) * EDGE * (1.0 - flatK) * (0.5 + 0.4 * fl);
  float strength = mix(0.62, 0.96, fl);
  float softA = clamp(max(body * strength, feather * 0.6), 0.0, 0.96);
  float a = mix(softA, body, flatK);
  float deepK = mix(0.26, 0.38, flatK);
  float deepIn = fillw(d + max(0.02, 0.05 * W), 0.12);
  vec3 deepCol = mix(c0 * deepK, c0 * mix(0.44, 0.56, flatK), deepIn * 0.4);
  vec3 rimCol = mix(c0 * 0.72, c1 * 0.7, 0.35);
  float tt = clamp(-d / max(pen + 0.06, 1e-3), 0.0, 1.0);
  vec3 col = mix(rimCol, deepCol, smoothstep(0.0, 0.9, tt));
  float bounce = fillw(abs(d + 0.02) - 0.008, 0.06) * (0.14 + 0.18 * fl) * (1.0 - flatK);
  col = mix(col, c2 * 0.85, clamp(bounce, 0.0, 0.5));
  col *= 0.82 + 0.22 * fl;
  return vec4(col, a);
}`,
});

/** Ripple rings of falling drizzle dotted across the lit pool on the wet deck. */
export const floodDrips = defineShape({
  name: 'girder-flood-drips',
  about: 'Small expanding ripple rings where drizzle strikes the wet lit deck. c0 ring, c1 bright crest, c2 inner sheen.',
  params: { solid: 0, flick: 0.75, count: 5, rate: 3, time: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float flatK = clamp(p_solid, 0.0, 1.0);
  float fl = clamp(p_flick, 0.0, 1.0);
  float rate = max(1.0, round(p_rate));
  float d = 1.0;
  float fade = 1.0;
  for (int i = 0; i < 6; i++) {
    float n = float(i);
    if (n < p_count) {
      float ha = hash21(vec2(n * 1.7 + 3.1, PLAY * 7.3));
      float hb = hash21(vec2(n * 2.3 + 5.9, PLAY * 3.7 + 1.0));
      vec2 c = vec2((ha - 0.5) * 1.34, (hb - 0.5) * 1.02);
      float ph = hash21(vec2(n * 4.1 + 1.3, PLAY * 9.1));
      float f = fract(p_time * rate + ph);
      float rad = 0.05 + 0.22 * f;
      float w = max(0.0, 0.032 * (1.0 - f * 1.18));
      float dd = abs(length(uv - c) - rad) - w;
      if (dd < d) { d = dd; fade = pow(max(1.0 - f, 0.0), 1.4); }
    }
  }
  float ell = length(uv);
  float inside = mix(1.0 - smoothstep(0.80, 0.97, ell), step(ell, 0.9), flatK);
  float cover = fillw(max(d, 0.0) + 0.011, 0.26);
  float softA = clamp(cover * inside * (0.25 + 0.62 * fade) * (0.72 + 0.30 * fl), 0.0, 0.92);
  float a = mix(softA, cover * inside, flatK);
  vec3 col = mix(c2 * 0.8, c0, 0.45 + 0.35 * fade);
  col = mix(col, c1, fillw(d + 0.008, 0.18) * 0.6);
  col *= 0.78 + 0.3 * fl;
  return vec4(col, a);
}`,
});

/** Lit drizzle haze hanging in the floodlight beam: the ordinary-shape fallback of the volume layer. */
export const floodMist = defineShape({
  name: 'girder-flood-mist',
  about: 'A pale diagonal shaft of lit drizzle haze widening from the floodlight head toward the pool. c0 hot near the lamp, c1 body, c2 cool outer haze.',
  params: { flat: 0, pulse: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float flatK = clamp(p_flat, 0.0, 1.0);
  float fl = clamp(p_pulse, 0.0, 1.0);
  vec2 apex = vec2(-0.62, 0.14);
  float t = clamp((apex.y - uv.y) / 1.06, 0.0, 1.0);
  float cx = apex.x + 0.66 * t;
  float halfW = 0.05 + 0.78 * pow(t, 0.85);
  float dx = abs(uv.x - cx);
  float dCone = max(dx - halfW, max(uv.y - 0.18, -uv.y - 0.9));
  float strip = clamp(1.0 - dx / max(halfW, 0.02), 0.0, 1.0);
  vec3 col = mix(c0 * 0.8, c1, smoothstep(0.05, 0.6, strip));
  col = mix(col, c2, smoothstep(0.45, 0.95, strip) * smoothstep(-0.2, 0.28, uv.y) * 0.8);
  col *= 0.80 + 0.28 * fl;
  if (flatK > 0.5) {
    // Flat themes draw thin comic light rays fanning from the lamp head down to the pool edge.
    vec2 a = vec2(-0.62, 0.14);
    vec2 b = vec2(0.04, -0.92);
    vec2 ab = b - a;
    float len = length(ab);
    vec2 ax = ab / len;
    vec2 pp = vec2(-ax.y, ax.x);
    vec2 r = uv - a;
    float al = dot(r, ax);
    float lat = dot(r, pp);
    float tn = clamp(al / len, 0.0, 1.0);
    float band = 1e3;
    for (int i = 0; i < 3; i++) {
      float fi = float(i) - 1.0;
      float off = fi * 0.28 * (0.22 + 0.78 * tn);
      float w = 0.020 + 0.040 * tn;
      float dd = abs(lat - off) - w;
      dd = max(dd, max(-al - 0.02, al - len * 0.96));
      band = min(band, dd);
    }
    vec3 flatCol = mix(c1, c2, smoothstep(0.15, 0.9, tn) * 0.55);
    return vec4(inked(flatCol, band), fillw(band, 0.3));
  }
  float topFade = smoothstep(0.18, 0.02, uv.y);
  float bottomFade = smoothstep(-0.92, -0.78, uv.y);
  float a = pow(strip, 1.5) * topFade * bottomFade * (0.26 + 0.14 * fl);
  return vec4(col, clamp(a, 0.0, 0.48));
}`,
});

/**
 * Flat-host artwork of the pier floodlight fixture, in one shape with a `part` switch: 0 the post,
 * 1 the bracket arm, 2 the lamp head hood, 3 the glowing lens. c0 lit metal, c1 shaded metal, c2 highlight/lens.
 */
export const floodFixture = defineShape({
  name: 'girder-flood-fixture',
  about: 'Upright pier floodlight fixture drawn for flat hosts: post, bracket arm, lamp head hood and a flickering glowing lens. c0 lit metal, c1 shaded metal, c2 lens glow.',
  params: { part: 0, flick: 0.75, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float part = p_part;
  float fl = clamp(p_flick, 0.0, 1.0);
  float flatK = clamp(p_flat, 0.0, 1.0);
  float lit = 0.72 + 0.28 * fl;
  if (part < 0.5) {
    float y = uv.y;
    float hw = mix(0.62, 0.42, smoothstep(-1.0, -0.55, y));
    float shaft = max(abs(uv.x) - hw, max(y - 1.0, -1.0 - y));
    float base = max(abs(uv.x) - 0.98, max(y + 1.0, -0.72 - y));
    float collar = max(abs(uv.x) - 0.58, abs(y - 0.72) - 0.09);
    float d = min(min(shaft, base), collar);
    float lightSide = clamp(0.5 + 0.5 * uv.x, 0.0, 1.0);
    vec3 col = mix(c1 * 0.72, c0, lightSide * lit);
    col = mix(col, c2 * 0.7, fillw(collar, 0.3) * 0.35);
    col = mix(col, c1 * 0.55, fillw(base, 0.3) * 0.4);
    return vec4(inked(col, d), fill(d));
  }
  if (part < 1.5) {
    vec2 q = rot2(-0.36) * uv;
    float bar = max(abs(q.y) - (0.26 - 0.05 * q.x), abs(q.x) - 0.94);
    float block = max(abs(uv.x + 0.74) - 0.24, max(uv.y - 0.28, -uv.y - 0.94));
    float d = min(bar, block);
    vec3 col = mix(c1 * 0.75, c0, clamp(0.55 - 0.35 * uv.y + 0.2 * uv.x, 0.0, 1.0) * lit);
    return vec4(inked(col, d), fill(d));
  }
  if (part < 2.5) {
    float y = uv.y;
    float hw = mix(0.52, 0.88, smoothstep(-0.92, 0.12, y));
    float body = max(abs(uv.x) - hw, max(y - 0.62, -0.96 - y));
    float rim = max(abs(uv.x) - 0.96, abs(y - 0.36) - 0.085);
    float d = min(body, rim);
    float side = clamp(0.5 + 0.5 * uv.x, 0.0, 1.0);
    vec3 col = mix(c1 * 0.68, c0, side * lit);
    col = mix(col, c1 * 0.42, fillw(body + 0.10, 0.4) * 0.5);
    col = mix(col, c2 * 0.9, fillw(rim, 0.2) * 0.3);
    return vec4(inked(col, d), fill(d));
  }
  float r = length(uv * vec2(1.0, 1.05));
  float disc = r - 0.56;
  float glowR = 1.0 - smoothstep(0.35, 1.0, r);
  vec3 col = mix(c2, c0, smoothstep(0.15, 0.55, r));
  col *= 0.72 + 0.5 * fl;
  if (flatK > 0.5) return vec4(inked(col, disc), fillw(disc, 0.45));
  float a = fillw(disc, 0.45) + glowR * EDGE * 0.55 * fl;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
