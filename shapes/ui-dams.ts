// The gate fan's shapes (ui.dams-and-canals): a row of lifting dam gates, the sheets of water that peel off under them
// and the white apron they merge into. One shape each, so each is its own part with its own colours. All three read the
// same few numbers and work out each gate's lift from U (the layer's time 0..1) the same way, so they stay together.
// uv is -1..1 across the quad; the gates span -G..G, the sill sits at YS and the apron's foam stands on YB.
import { defineShape } from '../core/define.ts';

/**
 * Shared GLSL. Gate i of n (frac 0..1 along the row) opens from `a` and closes from `c`, later the higher its frac by
 * `stag`, and the water it lets through reaches the bottom a tenth of the play later (`t` is the time the water left
 * the gate). Everything is over by 0.98 of the play, so the last drops have landed before it ends.
 */
const COMMON = `const float YS = 0.18;
const float YB = -0.93;
const float YEND = -0.68;
const float G = 0.76;
float lifted(float frac, float t) {
  float a = 0.04 + 0.22 * p_stag * frac;
  float c = 0.55 + 0.2 * p_stag * frac;
  return p_open * smoothstep(a, a + 0.18, t) * (1.0 - smoothstep(c, c + 0.13, t));
}
float sheet(float lift) {
  return smoothstep(0.0, 0.2, lift) * (0.6 + 0.4 * lift / max(p_open, 0.01));
}
float cel() { return 1.0 - smoothstep(0.1, 0.4, EDGE); }
`;

/** A box's signed distance: centre c, half sizes h. */
const BOX = `float box(vec2 p, vec2 c, vec2 h) {
  vec2 q = abs(p - c) - h;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
`;

/**
 * The dam: a sill, a deck along the top, piers, and a lift gate in every bay, each sliding up out of its opening in
 * turn. c0 is the concrete, c1 the gate leaves. `n` is the number of bays (3 to 7), `open` how far the gates lift (0 to
 * 1), `stag` how far apart in time they start (0 to 1).
 */
export const damGates = defineShape({
  name: 'dam-gates',
  about: 'A dam seen from downstream: concrete sill, deck and piers (c0) and one lift gate per bay (c1) that slides up and back in turn. n bays (3 to 7), open lift 0..1, stag stagger 0..1; animate nothing, it follows U.',
  params: { n: 5, open: 0.85, stag: 0.5 },
  glsl: `${COMMON}${BOX}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_n + 0.5), 3.0, 7.0);
  float pitch = 2.0 * G / n;
  float dc = box(uv, vec2(0.0, YS - 0.07), vec2(G + 0.12, 0.07));
  dc = min(dc, box(uv, vec2(0.0, 0.64), vec2(G + 0.12, 0.07)));
  float dl = 1.0;
  float rib = 0.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float act = step(fk, n + 0.1);
    float xk = -G + fk * pitch;
    float dp = box(uv, vec2(xk, 0.5 * (YS + 0.57)), vec2(pitch * 0.14, 0.5 * (0.57 - YS)));
    dc = min(dc, mix(1.0, dp, act));
    float act2 = step(fk + 0.5, n);
    float frac = fk / (n - 1.0);
    float rise = YS + 0.34 * lifted(frac, U);
    float xc = -G + (fk + 0.5) * pitch;
    float dg = max(box(uv, vec2(xc, rise + 0.2), vec2(pitch * 0.4, 0.2)), uv.y - 0.97);
    float inside = step(dg, 0.0);
    rib = max(rib, act2 * inside * smoothstep(0.35, 0.5, abs(fract((uv.y - rise) * 7.0) - 0.5)));
    dl = min(dl, mix(1.0, dg, act2));
  }
  float shade = 0.82 + 0.18 * smoothstep(-0.9, 0.9, uv.x);
  vec3 conc = mix(mix(c0, c1, 0.18) * shade, mix(c0, c1, 0.18), cel());
  vec3 leaf = mix(c1, c0, 0.4 * rib);
  float la = fill(dl);
  vec3 rgb = mix(inked(conc, dc), inked(leaf, dl), la);
  return vec4(rgb, max(fill(dc), la));
}`,
});

/**
 * The water coming off the gates: one sheet under each lifted gate, falling to the apron, leaning outward and widening as
 * it falls (`fan`, 0 straight down, 1 a full fan) until the sheets run into one. c0 is the clear water, c1 the white
 * streaks that fill it as it falls, c2 the lit lip where it leaves the gate. `width` scales how thick the sheets are.
 */
export const damCurtains = defineShape({
  name: 'dam-curtains',
  about: 'Sheets of water falling from every lifted gate of damGates (same n, open, stag), fanning out as they fall (fan 0..1) and turning white. c0 water, c1 streaks, c2 lip. streak crowds the streaks, flow speeds them, width thickens the sheets.',
  params: { n: 5, open: 0.85, stag: 0.5, fan: 0.5, streak: 1, flow: 1, width: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_n + 0.5), 3.0, 7.0);
  float pitch = 2.0 * G / n;
  float f = clamp((YS - uv.y) / (YS - YEND), 0.0, 1.0);
  float dmin = 1.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float act = step(fi + 0.5, n);
    float frac = fi / (n - 1.0);
    float xc0 = -G + (fi + 0.5) * pitch;
    float l = lifted(frac, U - 0.1 * f);
    float top = YS + 0.34 * lifted(frac, U) + 0.02;
    float hw = pitch * 0.36 * sheet(l) * (1.0 + pow(f, 1.1) * (0.4 + 0.3 * p_fan)) * p_width;
    float xc = xc0 * (1.0 + 0.12 * p_fan * pow(f, 1.3));
    float d = max(max(abs(uv.x - xc) - hw, uv.y - top), YEND - 0.1 - uv.y);
    dmin = min(dmin, mix(1.0, d, act));
  }
  float s = vnoise(vec2(uv.x * 30.0 * p_streak + 7.0 * PLAY, uv.y * 1.6 + T * 3.2 * p_flow));
  float st = smoothstep(0.5, 0.78, s);
  float white = clamp(mix(0.08, 0.6, f) + 0.7 * st + 0.5 * smoothstep(0.7, 1.0, f), 0.0, 1.0);
  white = mix(white, step(0.5, white), cel());
  float lip = (1.0 - smoothstep(0.0, 0.1, f)) * 0.55;
  vec3 rgb = mix(mix(c0, c1, white), c2, lip * (1.0 - white * 0.5));
  float soft = mix(1.0, mix(0.82, 1.0, white), EDGE);
  return vec4(inked(rgb, dmin), fill(dmin) * soft);
}`,
});

/**
 * The apron: the white foam all the sheets run into, one band across the foot of the dam, standing higher where more
 * water lands and boiling. c0 is the churned water in its hollows, c1 the white foam, c2 the bright bubbles. `foam`
 * is how high it stands (0.5 to 1.6), `flow` how fast it boils.
 */
export const damApron = defineShape({
  name: 'dam-apron',
  about: 'The foam apron under damGates and damCurtains (same n, open, stag, fan): one white band that stands higher where more water lands. c1 foam, c0 hollows, c2 bubbles. foam sets its height, flow its boil.',
  params: { n: 5, open: 0.85, stag: 0.5, fan: 0.5, foam: 1, flow: 1, width: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float n = clamp(floor(p_n + 0.5), 3.0, 7.0);
  float pitch = 2.0 * G / n;
  float dens = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float act = step(fi + 0.5, n);
    float frac = fi / (n - 1.0);
    float xc0 = -G + (fi + 0.5) * pitch;
    float wf = sheet(lifted(frac, U - 0.1));
    float hw = pitch * 0.36 * wf * (1.4 + 0.3 * p_fan) * p_width;
    float xc = xc0 * (1.0 + 0.12 * p_fan);
    float r = max(abs(uv.x - xc) - hw, 0.0);
    dens = max(dens, act * wf * (1.0 - smoothstep(0.0, pitch * 0.7, r)));
  }
  dens *= 1.0 - smoothstep(0.7, 0.93, abs(uv.x));
  float slosh = (fbm(vec2(uv.x * 7.0 + T * 0.9 * p_flow, T * 2.0)) - 0.5) * 0.12 * dens;
  float topY = YB + p_foam * 0.34 * sqrt(dens) + slosh;
  float d = max(uv.y - topY, YB - uv.y);
  float t = vnoise(vec2(uv.x * 16.0, uv.y * 12.0) + vec2(T * 0.5, -T * 1.5 * p_flow));
  float hollow = (1.0 - smoothstep(0.28, 0.45, t)) * (1.0 - smoothstep(YB, topY, uv.y) * 0.5);
  float spot = smoothstep(0.72, 0.85, t);
  hollow = mix(hollow, step(0.5, hollow), cel());
  spot = mix(spot, step(0.5, spot), cel());
  vec3 rgb = mix(mix(c1, c0, 0.6 * hollow), c2, 0.5 * spot);
  return vec4(inked(rgb, d), fill(d));
}`,
});
