import { defineShape } from '../core/define.ts';

/** The crescent moon body: a lit crescent with a bright outer rim and a few maria spots. */
export const moonWinkCrescent = defineShape({
  name: 'moon-wink-crescent',
  about: 'A crescent moon with maria spots and a bright rim. c0 the lit body, c1 the inner shade, c2 the rim.',
  params: { radius: 0.8, cutX: -0.36, cutY: 0.18, cutR: 0.6, maria: 0.8, rim: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_radius;
  float dOuter = length(uv) - R;
  float dCut = p_cutR - length(uv - vec2(p_cutX, p_cutY));
  float d = max(dOuter, dCut);
  float away = smoothstep(0.0, 0.30, -dCut);
  vec3 col = mix(c1, c0, away);
  vec2 m1 = uv - vec2(0.34, 0.30);
  vec2 m2 = uv - vec2(0.10, -0.32);
  vec2 m3 = uv - vec2(0.46, -0.40);
  float spots = max(max(1.0 - smoothstep(0.05, 0.12, length(m1)), 0.75 * (1.0 - smoothstep(0.04, 0.10, length(m2)))),
                    0.65 * (1.0 - smoothstep(0.03, 0.08, length(m3))));
  col = mix(col, c1, clamp(spots * p_maria, 0.0, 1.0) * 0.55);
  float edge = 1.0 - smoothstep(0.0, 0.07, -dOuter);
  col = mix(col, c2, edge * p_rim);
  float horn = smoothstep(0.45, 0.9, uv.y) * smoothstep(0.15, 0.65, -uv.x);
  col = mix(col, c2, horn * 0.3 * p_rim);
  return vec4(inked(col, d), fillw(d, 0.55));
}`,
});

/** One big expressive eye: opens as an almond, glances toward the cat and winks shut into a lashed arc. */
export const moonWinkEye = defineShape({
  name: 'moon-wink-eye',
  about: 'An expressive almond eye that opens, glances and winks shut into a curved lash line. c0 the white, c1 the iris, c2 the ring and highlights.',
  params: { open: 1, gaze: 0.2, lash: 0.44, brow: 0.32 },
  glsl: `vec4 shape(vec2 uv) {
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  float x = clamp(uv.x / 0.86, -1.0, 1.0);
  float bow = max(0.0, 1.0 - x * x);
  float cy = 0.18 * bow;
  float op = clamp(p_open, 0.0, 1.0);
  float top = cy + 0.42 * op * bow;
  float bot = cy - 0.30 * op * bow;
  float sl = -2.0 * uv.x / (0.86 * 0.86);
  float st = (0.18 + 0.42 * op) * sl;
  float sb = (0.18 - 0.30 * op) * sl;
  float dT = (uv.y - top) / sqrt(1.0 + st * st);
  float dB = (bot - uv.y) / sqrt(1.0 + sb * sb);
  float dA = max(max(dT, dB), abs(uv.x) - 0.86);
  vec3 lashCol = mix(c1, c2, 0.28) * 0.28;
  vec3 col = lashCol;
  float a = 0.0;

  // The white of the eye, slightly shaded into the corners.
  float wa = fillw(dA, 0.42);
  vec3 white = mix(c0, c1, 0.10 * smoothstep(0.5, 1.0, abs(uv.x) / 0.86));
  col = mix(col, white, wa);
  a = max(a, wa);

  // Iris, fibres, dark rim, bright ring, pupil and two glints.
  vec2 ic = vec2(clamp(p_gaze, -0.42, 0.42), 0.205);
  float dr = length(uv - ic);
  float ri = 0.275;
  float irisA = fillw(max(dr - ri, dA), 0.24);
  float ang = atan(uv.y - ic.y, uv.x - ic.x);
  float fib = 0.5 + 0.5 * sin(ang * 9.0 + p_gaze * 7.0);
  vec3 irisCol = mix(c1 * 0.55, c1 * 1.12, 0.45 + 0.35 * fib);
  irisCol = mix(irisCol, c1 * 0.38, smoothstep(0.65, 1.0, dr / ri));
  col = mix(col, irisCol, irisA);
  float ringA = fillw(max(abs(dr - ri * 0.94) - 0.022, dA), 0.12);
  col = mix(col, c2, ringA);
  float pupA = fillw(max(dr - 0.125, dA), 0.18);
  col = mix(col, mix(c1, c2, 0.3) * 0.18, pupA);
  float glA = fillw(max(length(uv - ic - vec2(-0.075, 0.09)) - 0.055, dA), 0.12);
  col = mix(col, c0, glA);
  float gl2 = fillw(max(length(uv - ic - vec2(0.065, -0.065)) - 0.030, dA), 0.08);
  col = mix(col, c2, gl2 * 0.8);

  // A dark rim around the open almond so the eye reads on the pale moon itself.
  float openVis = mix(smoothstep(0.05, 0.24, op), step(0.12, op), cel);
  float rimA = stroke(dA, max(0.045, 0.8 * PIXEL)) * openVis;
  col = mix(col, lashCol, rimA);
  a = max(a, rimA);

  // Thick upper lash line.
  float lashLine = stroke(uv.y - top, max(0.075, 1.0 * PIXEL)) * fillw(abs(uv.x) - 0.88, 0.2);
  col = mix(col, lashCol, lashLine);
  a = max(a, lashLine);

  // The closed lid line: a gentle arch with lashes when the wink shuts the eye.
  float lidVis = mix((1.0 - smoothstep(0.04, 0.28, op)), step(op, 0.16), cel);
  float lid = stroke(uv.y - cy, max(0.070, 0.9 * PIXEL)) * lidVis * fillw(abs(uv.x) - 0.86, 0.2);
  float browY = 0.70 + 0.15 * clamp(p_brow, 0.0, 1.0) * bow;
  float brow = stroke(uv.y - browY, max(0.040, 0.65 * PIXEL)) * fillw(abs(uv.x) - 0.80, 0.2);
  float lashes = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float fx = 0.36 + fi * 0.125;
    float bs = max(0.0, 1.0 - (fx / 0.86) * (fx / 0.86));
    vec2 root = vec2(fx, (0.18 + 0.42 * op) * bs);
    vec2 dir = normalize(vec2(0.52 + 0.10 * fi, 0.86));
    float len = p_lash * (0.72 + 0.14 * fi) * (0.45 + 0.55 * bs);
    vec2 pa = uv - root;
    float hh = clamp(dot(pa, dir) / max(len, 0.001), 0.0, 1.0);
    float dl = length(pa - dir * hh * len) - mix(0.048, 0.018, hh);
    lashes = max(lashes, fillw(dl, 0.14));
  }
  float lines = max(max(lid, brow), lashes);
  col = mix(col, lashCol, lines);
  a = max(a, lines);
  return vec4(inked(col, dA), clamp(a, 0.0, 1.0));
}`,
});

/** A seated cat looking up, with perking ears, a swishing tail and eyes that close happily. */
export const moonWinkCat = defineShape({
  name: 'moon-wink-cat',
  about: 'A seated cat seen from the front, head tilted up, with perking ears, a curling tail and happy closed eyes. c0 the fur, c1 the shade, c2 the eyes, nose and whiskers.',
  params: { tilt: -0.2, perk: 0.6, sway: 0.5, blink: 0 },
  glsl: `float catOval(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
float catSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
float catTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a;
  vec2 e1 = c - b;
  vec2 e2 = a - c;
  float d0 = dot(p - a, normalize(vec2(-e0.y, e0.x)));
  float d1 = dot(p - b, normalize(vec2(-e1.y, e1.x)));
  float d2 = dot(p - c, normalize(vec2(-e2.y, e2.x)));
  return min(min(d0, d1), d2);
}
vec4 shape(vec2 puv) {
  vec2 uv = puv * 1.36;
  float cel = 1.0 - smoothstep(0.1, 0.4, EDGE);
  // Seated body, haunch and paws.
  float dBody = min(catOval(uv, vec2(0.02, -0.38), vec2(0.30, 0.38)),
                    catOval(uv, vec2(0.03, -0.68), vec2(0.36, 0.21)));
  float dPaw = min(catOval(uv, vec2(-0.16, -0.78), vec2(0.125, 0.072)),
                   catOval(uv, vec2(0.17, -0.79), vec2(0.125, 0.072)));
  // Tail: a quadratic curve sampled in eight segments.
  float sw = clamp(p_sway, 0.0, 1.15);
  vec2 p0 = vec2(0.22, -0.66);
  vec2 p1 = vec2(0.76 + 0.12 * sw, -0.80 + 0.12 * sw);
  vec2 p2 = vec2(0.62 + 0.26 * sw, -0.30 + 0.58 * sw);
  float dTail = 1e4;
  vec2 prev = p0;
  for (int i = 0; i < 8; i++) {
    float t = float(i + 1) / 8.0;
    float it = 1.0 - t;
    vec2 pos = it * it * p0 + 2.0 * it * t * p1 + t * t * p2;
    dTail = min(dTail, catSeg(uv, prev, pos) - mix(0.088, 0.042, t));
    prev = pos;
  }
  // Head in its own tilted frame.
  vec2 h = rot2(p_tilt) * (uv - vec2(-0.09, 0.33));
  vec2 hs = vec2(abs(h.x), h.y);
  float dHead = catOval(hs, vec2(0.0), vec2(0.38, 0.32));
  dHead = min(dHead, catOval(hs, vec2(0.24, -0.10), vec2(0.15, 0.115)));
  // Mirrored ears, their tips lifting with perk.
  float pr = clamp(p_perk, 0.0, 1.0);
  vec2 tip = vec2(0.35 + 0.10 * (1.0 - pr), 0.54 + 0.30 * pr);
  float dEar = -catTri(hs, vec2(0.05, 0.20), vec2(0.40, 0.07), tip);
  vec2 tipIn = mix(vec2(0.27, 0.26), tip, 0.58);
  float dEarIn = -catTri(hs, vec2(0.14, 0.25), vec2(0.34, 0.15), tipIn);
  float dCat = min(min(dBody, dPaw), min(min(dTail, dHead), dEar));

  // Fur shaded from the moonlit upper left.
  float lit = clamp(0.5 + 0.5 * dot(normalize(uv + vec2(1e-3, 1e-3)), normalize(vec2(-0.55, 0.84))), 0.0, 1.0);
  vec3 fur = mix(c1, c0, 0.25 + 0.75 * lit);
  float rim = (1.0 - smoothstep(0.0, 0.06, -dCat)) * smoothstep(0.45, 0.95, lit);
  fur = mix(fur, c2, rim * 0.42);
  float cover = fillw(dCat, 0.55);
  vec3 col = inked(fur, dCat);

  // Inner ears.
  float earInA = fillw(dEarIn, 0.2) * step(-0.01, dEar);
  col = mix(col, mix(c1, c0, 0.35), earInA * 0.55);
  // Lighter muzzle around the nose.
  float muzzleA = 0.4 * fillw(catOval(h, vec2(0.0, -0.085), vec2(0.15, 0.11)), 0.15);
  col = mix(col, mix(c0, c1, 0.15), muzzleA);

  // Eyes: open shiny ovals, or happy closed arcs after the wink.
  float closed = mix(smoothstep(0.35, 0.65, p_blink), step(0.5, p_blink), cel);
  float dEyeOpen = 1e4;
  float dEyeArc = 1e4;
  float dGlint = 1e4;
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    vec2 ec = vec2(side * 0.165, 0.06);
    dEyeOpen = min(dEyeOpen, catOval(h, ec, vec2(0.082, 0.108)));
    vec2 ev = h - ec;
    float bx = clamp(ev.x / 0.10, -1.0, 1.0);
    float bow = max(0.0, 1.0 - bx * bx);
    float arc = abs(h.y - (ec.y + 0.035 + 0.065 * bow)) - (0.020 + 0.016 * bow);
    arc = max(arc, abs(ev.x) - 0.10);
    dEyeArc = min(dEyeArc, arc);
    dGlint = min(dGlint, length(ev - vec2(-0.025, 0.038)) - 0.030);
  }
  float openA = fillw(dEyeOpen, 0.18) * (1.0 - closed);
  float closedA = fillw(dEyeArc, 0.12) * closed;
  col = mix(col, mix(c1, c2, 0.2) * 0.18, openA);
  col = mix(col, c2, fillw(dGlint, 0.12) * openA * 0.95);
  col = mix(col, c2, closedA * 0.9);
  cover = max(cover, max(openA, closedA));

  // Nose and a small smile.
  float noseA = fillw(catOval(h, vec2(0.0, -0.055), vec2(0.048, 0.032)), 0.15);
  col = mix(col, c2, noseA);
  cover = max(cover, noseA);
  float mw = max(0.011, 0.5 * PIXEL);
  float dMouth = min(catSeg(h, vec2(0.0, -0.085), vec2(-0.065, -0.130)),
                     catSeg(h, vec2(0.0, -0.085), vec2(0.065, -0.130)));
  float mouthA = fillw(dMouth - mw, 0.10) * 0.9;
  col = mix(col, mix(c1, c2, 0.25) * 0.25, mouthA);
  cover = max(cover, mouthA);

  // Whiskers in head coordinates, kept as clean bright lines.
  float dWh = min(catSeg(hs, vec2(0.26, -0.03), vec2(0.56, 0.02)),
                  catSeg(hs, vec2(0.26, -0.08), vec2(0.55, -0.12)));
  float ww = max(0.014, 0.58 * PIXEL);
  float whA = fillw(dWh - ww, 0.10);
  col = mix(col, c2, whA);
  cover = max(cover, whA);
  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

/** A four-point twinkle star for the wink glint and its flight to the cat. */
export const moonWinkSpark = defineShape({
  name: 'moon-wink-spark',
  about: 'A four-point twinkle star with a hot centre. c0 the points, c1 the body, c2 the hot centre.',
  params: { size: 0.92, width: 0.17 },
  glsl: `float starDiamond(vec2 p, float rx, float ry) {
  return (abs(p.x) / rx + abs(p.y) / ry - 1.0) * min(rx, ry);
}
vec4 shape(vec2 uv) {
  float r = p_size;
  float w = p_width;
  float d = min(starDiamond(uv, r, w), starDiamond(uv, w, r));
  float core = max(0.0, 1.0 - length(uv) / (w * 2.8));
  vec3 col = mix(c1, c0, smoothstep(0.0, r, length(uv)));
  col = mix(col, c2, core);
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});

/** A small rounded heart that pops up from the cat after the wink. */
export const moonWinkHeart = defineShape({
  name: 'moon-wink-heart',
  about: 'A rounded heart with a soft highlight. c0 the body, c1 the shade, c2 the shine.',
  params: { radius: 0.72 },
  glsl: `float heartTri(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a;
  vec2 e1 = c - b;
  vec2 e2 = a - c;
  float d0 = dot(p - a, normalize(vec2(-e0.y, e0.x)));
  float d1 = dot(p - b, normalize(vec2(-e1.y, e1.x)));
  float d2 = dot(p - c, normalize(vec2(-e2.y, e2.x)));
  return min(min(d0, d1), d2);
}
float heartS(vec2 uv) {
  vec2 q = uv / p_radius;
  float lobes = min(length(q - vec2(-0.30, 0.18)) - 0.36, length(q - vec2(0.30, 0.18)) - 0.36);
  float base = -heartTri(q, vec2(-0.62, 0.04), vec2(0.0, -0.66), vec2(0.62, 0.04));
  return min(lobes, base) * p_radius;
}
vec4 shape(vec2 uv) {
  float d = heartS(uv);
  float hi = 1.0 - smoothstep(0.0, 0.32, length(uv - vec2(-0.22, 0.18)));
  vec3 col = mix(c1, c0, clamp(0.55 + 0.45 * smoothstep(-0.4, 0.4, -uv.y), 0.0, 1.0));
  col = mix(col, c2, hi * 0.6);
  return vec4(inked(col, d), fillw(d, 0.5));
}`,
});
