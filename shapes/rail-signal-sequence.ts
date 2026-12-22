// Shapes for a row of railway colour-light signals: a track, the signal posts and heads, the three lenses that switch
// aspect in sequence, the hot glint of the lit lamp, and the quick ring that flashes when a signal changes aspect.
// c0, c1 and c2 are the layer's three roles, so every part takes a game's recolour and styles.
import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

type ExtrudeSpec = { kind: 'extrude'; outline: Vec2[]; depth: number };

/** Solid CCW mast + rounded signal housing centered vertically at z = 0, shifted horizontally by offsetX so every post shrinks around the shared row center. */
export function buildSignalPostExtrude(height: number, head: number, offsetX = 0): ExtrudeSpec {
  const base = 0.13;
  const hw = 0.555 * head;
  const hh = 0.925 * head;
  const mastW = 0.11 * head;
  const top = height + hh;
  const midZ = 0.5 * (base + top);
  const headBot = height - hh - midZ;
  const headTop = top - midZ;
  const mastBot = base - midZ;
  const cr = 0.11 * head;
  // Trace CCW from bottom-left of mast, up right side of mast, around head, down left side of mast.
  const outline: Vec2[] = [
    [offsetX - mastW, mastBot],
    [offsetX + mastW, mastBot],
    [offsetX + mastW, headBot],
    [offsetX + hw - cr, headBot],
    [offsetX + hw, headBot + cr],
    [offsetX + hw, headTop - cr],
    [offsetX + hw - cr, headTop],
    [offsetX - hw + cr, headTop],
    [offsetX - hw, headTop - cr],
    [offsetX - hw, headBot + cr],
    [offsetX - hw + cr, headBot],
    [offsetX - mastW, headBot],
  ];
  return { kind: 'extrude', outline, depth: 0.44 * head };
}

/** Signed distance to a rounded box. */
const BOX = `float rsBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}`;

/** Periodic edge crossing: 0 before phase boundary b, 1 after it, over a transition of half width w. */
const EDGE = `float rsEdge(float p, float b, float w) {
  float d = fract(p - b + 0.5) - 0.5;
  return smoothstep(-w, w, d);
}`;

/** Ballast bed, sleepers and a steel rail along the row. The posts stand on the rail at y = 0.13. */
export const railTrack = defineShape({
  name: 'rail-track',
  about: 'A railway track along the row: ballast bed c0, sleepers darkened c0, steel rail c1 and its bright top c2.',
  params: { n: 5, spacing: 1.9, cy: 0, hw: 4, hh: 2 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float row = 0.5 * (p_n - 1.0) * p_spacing;
  float halfLen = row + 0.55;
  // ballast bed
  float dBallast = rsBox(P - vec2(0.0, -0.17), vec2(halfLen, 0.125), 0.05);
  // sleepers every 0.62 units across the row
  float pitch = 0.62;
  float cx = floor(P.x / pitch + 0.5) * pitch;
  float onRow = step(abs(cx), row + 0.30);
  float dTie = rsBox(vec2(P.x - cx, P.y + 0.095), vec2(0.135, 0.175), 0.035);
  dTie = mix(0.9, dTie, onRow);
  // the rail
  float dRail = rsBox(P - vec2(0.0, 0.075), vec2(halfLen, 0.055), 0.022);
  float up = clamp((P.y + 0.295) / 0.25, 0.0, 1.0);
  vec3 ballast = c0 * (0.70 + 0.12 * up);
  ballast = mix(ballast, c1, 0.08);
  vec3 tie = mix(c0, c1, 0.50);
  tie = mix(tie, c2, 0.45 * smoothstep(-0.02, 0.03, P.y));
  vec3 rail = mix(c1, c0, 0.28 * (1.0 - smoothstep(0.03, 0.085, P.y)));
  rail = mix(rail, c2, 0.90 * smoothstep(0.062, 0.088, P.y));
  float aB = fillw(dBallast, 0.14);
  float aT = fillw(dTie, 0.14);
  float aR = fillw(dRail, 0.12);
  vec3 rgb = ballast;
  float a = aB;
  rgb = mix(rgb, tie, aT);
  a = max(a, aT);
  rgb = mix(rgb, rail, aR);
  a = max(a, aR);
  float d = min(dBallast, min(dTie, dRail));
  return vec4(inked(rgb, d), a);
}`,
});

/** The signal posts: mast, footing, collar, backboard, head housing, bezels, dark sockets and lens hoods. */
export const railPosts = defineShape({
  name: 'rail-posts',
  about:
    'A row of railway signal posts: backboard c1, housing c0, mast and footing c1, shaded sides, bezels, dark sockets and hoods in c2.',
  params: { n: 5, spacing: 1.9, cy: 0, height: 2.4, head: 1, hw: 4, hh: 2 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float px = PIXEL * p_hh;
  float row = 0.5 * (p_n - 1.0) * p_spacing;
  float pitch = max(p_spacing, 0.001);
  float i = clamp(floor((P.x + row) / pitch + 0.5), 0.0, p_n - 1.0);
  vec2 l = vec2(P.x - (-row + i * pitch), P.y);
  float head = p_head;
  float hw = 0.50 * head;
  float hh = 0.85 * head;
  float hcy = p_height;
  float base = 0.13;
  // backboard and housing
  float dBack = rsBox(vec2(l.x, l.y - hcy), vec2(hw + 0.075 * head, hh + 0.075 * head), 0.13 * head);
  float dHouse = rsBox(vec2(l.x, l.y - hcy), vec2(hw, hh), 0.10 * head);
  // mast, footing and collar
  float mw = 0.12 * head;
  float mTop = hcy - hh * 0.55;
  float dMast = rsBox(vec2(l.x, l.y - 0.5 * (base + mTop)), vec2(mw, 0.5 * (mTop - base)), 0.025 * head);
  float dFoot = rsBox(vec2(l.x, l.y - (base + 0.055)), vec2(0.24 * head, 0.065), 0.03 * head);
  float dCollar = rsBox(vec2(l.x, l.y - (hcy - hh - 0.01)), vec2(0.24 * head, 0.055 * head), 0.025 * head);
  // shading from the upper left
  float sBack = clamp(0.5 + 0.5 * l.x / max(hw + 0.075 * head, 0.001), 0.0, 1.0);
  float sHouse = clamp(0.5 + 0.5 * l.x / max(hw, 0.001), 0.0, 1.0);
  float sMast = clamp(0.5 + 0.5 * l.x / max(mw, 0.001), 0.0, 1.0);
  vec3 backCol = mix(c1, c2, 0.12 + 0.34 * sBack);
  vec3 houseCol = mix(c0, c2, 0.06 + 0.26 * sHouse + 0.08 * clamp((l.y - hcy) / hh, 0.0, 1.0));
  vec3 mastCol = mix(c1, c2, 0.16 + 0.50 * sMast);
  vec3 footCol = mix(c1, c2, 0.15 + 0.5 * clamp(0.5 + 0.5 * l.x / max(0.26 * head, 0.001), 0.0, 1.0));
  float a = fillw(dBack, 0.25);
  vec3 rgb = backCol;
  float mHouse = fillw(dHouse, 0.25);
  rgb = mix(rgb, houseCol, mHouse);
  float mMast = fillw(dMast, 0.22);
  rgb = mix(rgb, mastCol, mMast);
  float mFoot = max(fillw(dFoot, 0.22), fillw(dCollar, 0.22));
  rgb = mix(rgb, footCol, mFoot);
  a = max(a, max(mMast, mFoot));
  // three lenses' bezels, sockets and hoods; the lenses themselves are drawn on the lamps layer
  float gap = 0.44 * head;
  float R = 0.15 * head;
  float Rs = R + max(0.02 * head, 0.35 * px);
  float Rb = max(Rs + 0.012 * head, min(Rs + max(0.042 * head, 0.75 * px), 0.5 * gap - 0.004));
  float Rh = min(Rb + 0.03 * head, 0.5 * gap + 0.008);
  for (int k = 0; k < 3; k++) {
    float off = gap * (float(k) - 1.0);
    vec2 d = vec2(l.x, l.y - hcy - off);
    float r = length(d);
    float mBez = fillw(r - Rb, 0.20);
    float bShade = clamp(0.5 + 0.5 * d.x / max(Rb, 0.001), 0.0, 1.0);
    rgb = mix(rgb, mix(c1, c2, 0.30 + 0.35 * bShade), mBez);
    float mSock = fillw(r - Rs, 0.20);
    rgb = mix(rgb, mix(c2, c1, 0.06), mSock);
    float mHood = fillw(max(r - Rh, -(d.y - 0.01 * head)), 0.20);
    rgb = mix(rgb, mix(c2, c0, 0.28), mHood);
  }
  float dBody = min(dBack, min(dMast, min(dFoot, dCollar)));
  return vec4(inked(rgb, dBody), a);
}`,
});

/** The three lenses of every signal: the lit aspect bright, the other two dim, and a soft halo in soft themes. */
export const railLamps = defineShape({
  name: 'rail-lamps',
  about:
    'Three stacked signal lenses per post that switch aspect in sequence: stop c0 top, caution c1 middle, clear c2 bottom, with a soft halo on the lit one.',
  params: { n: 5, spacing: 1.9, cy: 0, height: 2.4, head: 1, step: 0.045, caution: 0.2, offset: 0, glow: 1, hw: 4, hh: 2 },
  glsl: `${EDGE}
vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float soft = smoothstep(0.15, 0.25, EDGE);
  float row = 0.5 * (p_n - 1.0) * p_spacing;
  float pitch = max(p_spacing, 0.001);
  float i = clamp(floor((P.x + row) / pitch + 0.5), 0.0, p_n - 1.0);
  vec2 l = vec2(P.x - (-row + i * pitch), P.y - p_height);
  float ph = fract(U + p_offset - i * p_step);
  float cEnd = 0.5 * (1.0 - p_caution);
  float aEnd = cEnd + p_caution;
  float tw = 0.014;
  float k0 = rsEdge(ph, 0.0, tw);
  float k1 = rsEdge(ph, cEnd, tw);
  float k2 = rsEdge(ph, aEnd, tw);
  float green = k0 * (1.0 - k1);
  float amber = k1 * (1.0 - k2);
  float red = k2 * (1.0 - k0);
  float gap = 0.44 * p_head;
  float R = 0.15 * p_head;
  vec3 lensRgb = vec3(0.0);
  float lensA = 0.0;
  // stop (top), caution (middle), clear (bottom)
  for (int k = 0; k < 3; k++) {
    float off = gap * (1.0 - float(k));
    vec2 d = vec2(l.x, l.y - off);
    float r = length(d);
    float lit = k == 0 ? red : (k == 1 ? amber : green);
    vec3 base = k == 0 ? c0 : (k == 1 ? c1 : c2);
    float hi = smoothstep(R * 0.55, 0.0, length(vec2(d.x + R * 0.28, d.y - R * 0.32)));
    vec3 lc = base * mix(0.30, 1.10, lit) * (0.88 + 0.22 * hi * (0.35 + 0.65 * lit));
    float cov = fillw(r - R, 0.10);
    lensRgb = mix(lensRgb, lc, cov);
    lensA = max(lensA, cov);
  }
  // soft halo in the colour of the lit aspect
  vec3 act = c2 * green + c1 * amber + c0 * red;
  float ay = gap * (red - green);
  float ra = length(vec2(l.x, l.y - ay));
  float haloR = max(0.34 * p_head * (0.55 + 0.45 * p_glow), 0.02);
  float haloA = soft * halo(max(ra - R, 0.0), haloR) * 0.5 * clamp(p_glow, 0.4, 1.7);
  vec3 rgb = mix(act, lensRgb, lensA);
  float a = max(lensA, min(1.0, haloA));
  return vec4(rgb, a);
}`,
});

/** The hot centre and soft star glint of the lit lens. */
export const railGlow = defineShape({
  name: 'rail-glow',
  about: 'The bright hot centre c0 (rimmed c1) and soft star glint over the lit lamp of every signal.',
  params: { n: 5, spacing: 1.9, cy: 0, height: 2.4, head: 1, step: 0.045, caution: 0.2, offset: 0, glow: 1, hw: 4, hh: 2 },
  glsl: `${EDGE}
vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float px = PIXEL * p_hh;
  float soft = smoothstep(0.15, 0.25, EDGE);
  float row = 0.5 * (p_n - 1.0) * p_spacing;
  float pitch = max(p_spacing, 0.001);
  float i = clamp(floor((P.x + row) / pitch + 0.5), 0.0, p_n - 1.0);
  vec2 l = vec2(P.x - (-row + i * pitch), P.y - p_height);
  float ph = fract(U + p_offset - i * p_step);
  float cEnd = 0.5 * (1.0 - p_caution);
  float aEnd = cEnd + p_caution;
  float tw = 0.014;
  float k0 = rsEdge(ph, 0.0, tw);
  float k1 = rsEdge(ph, cEnd, tw);
  float k2 = rsEdge(ph, aEnd, tw);
  float green = k0 * (1.0 - k1);
  float amber = k1 * (1.0 - k2);
  float red = k2 * (1.0 - k0);
  float gap = 0.44 * p_head;
  float ay = gap * (red - green);
  vec2 d = vec2(l.x, l.y - ay);
  float r = length(d);
  float gk = clamp(p_glow, 0.4, 1.7);
  float hotR = min(max(0.055 * p_head * (0.5 + 0.55 * gk), 0.75 * px), 0.15 * p_head);
  float core = fillw(r - hotR, 0.09);
  vec3 coreCol = mix(c0, c1, 0.25 + 0.35 * clamp(r / max(hotR, 0.001), 0.0, 1.0));
  float bloom = soft * halo(max(r - hotR, 0.0), max(hotR * (1.8 + 1.0 * gk), 0.01)) * 0.28 * gk;
  vec2 g = vec2(abs(d.x), abs(d.y));
  float armL = 0.24 * p_head * (0.45 + 0.55 * gk);
  float armW = max(0.024 * p_head, 0.7 * px);
  float dStar = min(max(g.x - armL, g.y - armW), max(g.y - armL, g.x - armW));
  float star = soft * fillw(dStar, 0.08) * 0.85;
  float total = max(core, max(bloom, star));
  vec3 col = mix(c0, coreCol, clamp(core / max(total, 1e-4), 0.0, 1.0));
  col = mix(col, mix(c0, c1, 0.35), clamp(star / max(total, 1e-4), 0.0, 1.0) * 0.8);
  return vec4(col, clamp(total, 0.0, 1.0));
}`,
});

/** Expanding rings and a four-point glint at the lamp that just changed aspect. */
export const railPulse = defineShape({
  name: 'rail-pulse',
  about:
    'A quick bright ring c1 with a thin accent echo c2 and a four-point star that flashes around the lamp when a signal changes aspect; pulse 0 hides it.',
  params: { n: 5, spacing: 1.9, cy: 0, height: 2.4, head: 1, step: 0.045, caution: 0.2, offset: 0, pulse: 1, hw: 4, hh: 2 },
  glsl: `${EDGE}
vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float px = PIXEL * p_hh;
  float soft = smoothstep(0.15, 0.25, EDGE);
  float row = 0.5 * (p_n - 1.0) * p_spacing;
  float pitch = max(p_spacing, 0.001);
  float i = clamp(floor((P.x + row) / pitch + 0.5), 0.0, p_n - 1.0);
  vec2 l = vec2(P.x - (-row + i * pitch), P.y - p_height);
  float ph = fract(U + p_offset - i * p_step);
  float cEnd = 0.5 * (1.0 - p_caution);
  float aEnd = cEnd + p_caution;
  float tw = 0.014;
  float k0 = rsEdge(ph, 0.0, tw);
  float k1 = rsEdge(ph, cEnd, tw);
  float k2 = rsEdge(ph, aEnd, tw);
  float green = k0 * (1.0 - k1);
  float amber = k1 * (1.0 - k2);
  float red = k2 * (1.0 - k0);
  float since = min(ph, min(mod(ph - cEnd, 1.0), mod(ph - aEnd, 1.0)));
  float pl = 0.085;
  float pu = clamp(since / pl, 0.0, 1.0);
  float live = step(0.001, p_pulse) * step(since, pl);
  float gap = 0.44 * p_head;
  float ay = gap * (red - green);
  vec2 d = vec2(l.x, l.y - ay);
  float r = length(d);
  float rmax = 0.40 * p_head * (0.5 + 0.6 * p_pulse);
  float r0 = 0.19 * p_head;
  float grow = 1.0 - (1.0 - pu) * (1.0 - pu);
  float rr = mix(r0, rmax, grow);
  float cut = 0.78;
  float env = mix(step(pu, cut), (1.0 - pu) * smoothstep(0.0, 0.10, pu), soft);
  float w = max(0.030 * p_head * (1.0 - 0.45 * pu), 0.8 * px);
  float ring = stroke(r - rr, w) * env;
  float ring2 = stroke(r - rr * 1.16, w * 0.55) * env;
  // four-point glint early in the pulse
  float su = clamp(pu / 0.5, 0.0, 1.0);
  float starEnv = mix(step(su, 0.8) * step(0.03, pu), (1.0 - su) * smoothstep(0.0, 0.08, pu), soft);
  float armL = 0.30 * p_head * (0.35 + 0.65 * p_pulse) * (1.0 - 0.55 * su);
  float armW = max(0.026 * p_head, 0.7 * px);
  vec2 g = vec2(abs(d.x), abs(d.y));
  float dStar = min(max(g.x - armL, g.y - armW), max(g.y - armL, g.x - armW));
  float star = fillw(dStar, 0.10) * starEnv;
  float a = live * max(ring, max(ring2, star));
  float sum = max(ring + ring2 + star, 1e-4);
  vec3 col = mix(c0, c1, 0.55);
  col = mix(col, c2, clamp(ring2 / sum, 0.0, 1.0) * 0.8);
  col = mix(col, c1, clamp(star / sum, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
