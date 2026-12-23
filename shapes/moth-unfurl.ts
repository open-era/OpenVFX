import { defineShape } from '../core/define.ts';

// A pale moth's wings that start as a tight, creased crumpled bundle near the body and unfold into broad spread
// wings with a fan of veins, a pale band across each wing and an eyespot. c0 is the wing body, c1 the shaded rim,
// root and crease lines, c2 the veins, band, eyespot ring and tint toward the tips.
export const unfoldWings = defineShape({
  name: 'moth-unfurl-wings',
  about: 'A pair of moth wings unfolding from a narrow ragged crumpled bundle into broad spread wings.',
  params: {
    /** 0 is the crumpled tight bundle, 1 the broad open wings. */
    open: 0.1,
    /** How tightly and raggedly the wings crumple at the start, 0..1. */
    crumple: 0.9,
    /** Depth of the fold lines across the crumpled wings, 0..1. */
    crease: 0.85,
    /** Length of the streamers behind the hindwings. */
    tails: 0.16,
    /** Per-play number, so the creases and folds fall differently each time. */
    seed: 0,
  },
  glsl: `
float wingEll(vec2 p, vec2 c, vec2 r, float a) {
  vec2 q = rot2(a) * (p - c);
  float k0 = length(q / r);
  float k1 = length(q / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float wingMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float o = clamp(p_open, 0.0, 1.15);
  float oe = clamp(o, 0.0, 1.0);
  float crBase = clamp(p_crumple, 0.0, 1.0);
  float cr = crBase * (1.0 - 0.93 * oe);
  vec2 q = vec2(abs(uv.x), uv.y);
  // Crumpled: a narrow tall folded bundle of wings. Spread open: the full wing silhouette.
  float tight = mix(0.52, 0.30, crBase);
  float sx = mix(tight, 1.0, oe);
  float sy = mix(0.92, 1.0, oe);
  vec2 w = q / vec2(sx, sy);
  w.x += cr * (0.110 * sin(w.y * 10.0 + 1.3 + p_seed * 5.0) + 0.045 * sin(w.y * 19.0 + p_seed * 2.0));
  w.y += cr * 0.050 * sin(w.x * 17.0 + p_seed * 3.1);
  // Forewing, hindwing and an optional streamer behind the hindwing.
  float fore = wingEll(w, vec2(0.45, 0.29), vec2(0.47, 0.30), 0.26);
  float hind = wingEll(w, vec2(0.34, -0.27), vec2(0.33, 0.33), -0.18);
  float tl = max(p_tails, 0.002);
  float tail = wingEll(w, vec2(0.34 - 0.05 * tl, -0.45 - 0.55 * tl), vec2(0.08 + 0.05 * tl, 0.18 + 0.62 * tl), -0.24);
  float dw = wingMin(wingMin(fore, hind, 0.10), tail, 0.10);
  // Ragged folded outline while crumpled.
  float jag = cr * (0.075 * sin(17.0 * w.y + 5.0 * w.x + p_seed * 9.0) + 0.045 * sin(29.0 * w.x - 9.0 * w.y));
  dw += jag;
  float d = dw * mix(0.45, 1.0, oe);
  // Veins fan out from the wing root; a band crosses the wing; an eyespot sits on the forewing.
  vec2 v = w - vec2(0.02, 0.05);
  float rr = length(v);
  float ang = atan(v.y, v.x);
  float vein = (1.0 - smoothstep(0.0, 0.085, abs(sin(ang * 7.0 + 0.35)))) * smoothstep(0.07, 0.20, w.x) * (1.0 - smoothstep(0.66, 0.92, rr));
  float band = abs(w.x + 0.20 * w.y * w.y + 0.035 * sin(9.0 * w.y) - 0.65);
  float bandLine = (1.0 - smoothstep(0.0, 0.045, band)) * smoothstep(0.03, 0.12, -dw);
  vec2 ec = vec2(0.57, 0.35);
  float er = length((w - ec) * vec2(1.0, 1.12));
  float eyeRing = 1.0 - smoothstep(0.040, 0.065, abs(er - 0.082));
  float eyeDot = 1.0 - smoothstep(0.0, 0.035, er - 0.028);
  // c1 shades the rim and root, c0 fills the wing, c2 tints the tips and draws the markings.
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.16, -dw));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.10, w.x)) * 0.55);
  col = mix(col, c2, 0.38 * smoothstep(0.35, 0.95, w.x + 0.25 * w.y) * smoothstep(0.02, 0.18, -dw));
  col = mix(col, c2, clamp(max(vein * 0.6, max(bandLine * 0.7, eyeRing * 0.9)), 0.0, 1.0));
  // Creases: diagonal fold lines and alternating facets while crumpled.
  float cl = clamp(p_crease, 0.0, 1.0) * cr;
  float folds = sin(w.x * 15.0 + w.y * 8.0 + 0.8 * sin(w.y * 6.0 + p_seed * 4.0));
  float creaseLine = 1.0 - smoothstep(0.0, 0.20, abs(folds));
  col = mix(col, c1 * 0.45, clamp(creaseLine * cl * 0.9, 0.0, 1.0));
  col *= 1.0 - 0.22 * cl * smoothstep(-0.2, 0.6, folds);
  col = mix(col, c1 * 0.8, eyeDot * 0.85);
  float bloom = EDGE > 0.2 ? 0.42 * halo(max(d, 0.0), 0.12) : 0.0;
  return vec4(inked(col, d), max(fill(d), bloom));
}`,
});

// The slim furry body of the moth: abdomen, thorax, head and two curved antennae. c0 the body, c1 the pale fur
// highlight, c2 the shaded underside.
export const unfoldBody = defineShape({
  name: 'moth-unfurl-body',
  about: 'The slim body of a moth with a rounded head and two curved antennae.',
  params: {},
  glsl: `
float bodyEll(vec2 p, vec2 c, vec2 r) {
  vec2 q = p - c;
  float k0 = length(q / r);
  float k1 = length(q / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float bodySeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x), uv.y);
  float thorax = bodyEll(p, vec2(0.0, 0.07), vec2(0.105, 0.17));
  float abdomen = bodyEll(p, vec2(0.0, -0.16), vec2(0.075, 0.22));
  float head = bodyEll(p, vec2(0.0, 0.285), vec2(0.085, 0.085));
  float dBody = min(min(thorax, abdomen), head);
  float a1 = bodySeg(p, vec2(0.035, 0.34), vec2(0.14, 0.47));
  float a2 = bodySeg(p, vec2(0.14, 0.47), vec2(0.25, 0.54));
  float dAnt = min(a1, a2) - 0.019;
  vec3 bodyCol = mix(c2, c0, smoothstep(0.0, 0.10, -dBody));
  bodyCol = mix(bodyCol, c1, (1.0 - smoothstep(0.0, 0.075, p.x)) * smoothstep(0.05, 0.18, p.y) * 0.7);
  vec3 antCol = mix(c0, c2, 0.25);
  float aBody = fill(dBody);
  float aAnt = fill(dAnt);
  vec3 col = inked(bodyCol, dBody);
  col = mix(col, antCol, aAnt);
  float bloom = EDGE > 0.2 ? 0.35 * halo(max(0.0, dBody), 0.10) : 0.0;
  return vec4(col, max(max(aBody, aAnt), bloom));
}`,
});

// A honeycomb of hexagons lying on the ground, revealed inside a circular reach, with a bright wave running out
// from the centre along the lines and small pins at the cell corners. c0 the lines, c1 the wave lit lines, c2 pins.
export const hexFloor = defineShape({
  name: 'moth-unfurl-hex',
  about: 'A circular patch of hexagon cells with corners pinned and a wave of light running outward.',
  params: { spacing: 0.37, reach: 0.86, wave: 0.4, line: 0.085, seed: 0 },
  glsl: `
vec4 shape(vec2 uv) {
  float s = max(p_spacing, 0.08);
  float r = length(uv);
  vec2 turned = rot2(p_seed * 1.5708) * uv;
  vec2 period = s * vec2(1.0, 1.7320508);
  vec2 a = mod(turned + 0.5 * period, period) - 0.5 * period;
  vec2 b = mod(turned, period) - 0.5 * period;
  vec2 q = dot(a, a) < dot(b, b) ? a : b;
  vec2 v = abs(q);
  float inrad = 0.5 * s;
  float hex = inrad - max(v.x, 0.5 * v.x + 0.8660254 * v.y);
  float live = 1.0 - smoothstep(p_reach - 0.10, p_reach + 0.01, r);
  float pulse = 1.0 - smoothstep(0.0, 0.20, abs(r - p_wave));
  float lw = max(p_line * s, 0.008) * (0.72 + 0.85 * pulse);
  float border = stroke(hex, lw);
  float cn = min(length(v - vec2(0.0, 0.57735 * s)), length(v - vec2(0.5 * s, 0.288675 * s)));
  float pin = fillw(cn - lw * 0.95, lw);
  vec3 col = mix(c0, c1, pulse * 0.9);
  col = mix(col, c2, pin);
  float inner = smoothstep(0.0, 0.36 * s, hex);
  float glowA = EDGE > 0.2 ? 0.20 * inner * (0.35 + 0.65 * pulse) : 0.0;
  float cover = max(max(border, pin), glowA) * live;
  return vec4(col, cover);
}`,
});

// A scatter of small angular flakes thrown outward and falling, the flat stand-in for the 3D shard batch shed
// from the crumpled wings. c0 the flake faces, c1 the bright facets.
export const mothCrumbs = defineShape({
  name: 'moth-unfurl-crumbs',
  about: 'A scatter of small angular crumpled flakes flying outward and shrinking away.',
  params: { spread: 0.35, age: 0, size: 0.12, seed: 0 },
  glsl: `
float crumbD(vec2 p, float a, float s) {
  vec2 q = rot2(a) * p;
  return (abs(q.x) + abs(q.y) * 1.35) * 0.72 - s;
}
vec4 shape(vec2 uv) {
  float best = 1e3;
  vec3 col = c0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi + 1.7, p_seed * 7.3 + 0.5));
    float h2 = hash21(vec2(fi * 2.3 + 4.1, p_seed * 3.1));
    float ang = h1 * 6.2831853;
    float rad = p_spread * (0.42 + 0.58 * h2);
    vec2 at = vec2(cos(ang), sin(ang) * 0.72 - 0.22 * p_age) * rad;
    float sz = p_size * (1.0 - 0.72 * p_age) * (0.65 + 0.6 * h1);
    float fd = crumbD(uv - at, ang + h2 * 3.0 + p_age * 2.4, sz);
    float pick = step(fd, best);
    best = mix(best, fd, pick);
    col = mix(col, mix(c0, c1, h2), pick);
  }
  float bloom = EDGE > 0.2 ? 0.35 * halo(max(best, 0.0), 0.10) : 0.0;
  return vec4(col, max(fillw(best, 0.16), bloom));
}`,
});
