import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

// Keyboard layout shared by the solid keycaps (built in 3D), the flat-host keyboard paintings and the light wash
// drawn over the keys. Effect units: x right, y away from the player, z height above the desk. Every shape draws its
// artwork in normalised quad coordinates (content runs to uv 0.68, fading to nothing by 0.88) so it scales with its
// quad and never touches the quad border.
export const KEY_COLS = 13;
export const KEY_ROWS = 5;
export const KEY_PITCH_X = 0.24;
export const KEY_PITCH_Y = 0.22;
export const KEY_HALF_X = 0.105;
export const KEY_HALF_Y = 0.095;
export const KEY_GAP = KEY_PITCH_X - 2 * KEY_HALF_X;
export const SPACE_ROW = 0;
export const SPACE_FROM = 3;
export const SPACE_TO = 9;
export const TRAY_HALF_X = 1.70;
export const TRAY_HALF_Y = 0.64;
export const TRAY_H = 0.10;
export const KEY_Z0 = 0.095;
export const KEY_H = 0.072;
/** Fraction of a quad's half-size the artwork occupies; the rest is the fade border. */
export const ART_FIT = 0.68;

/** A rounded rectangle outline in local right/up coordinates, counterclockwise. */
export function roundRectOutline(hw: number, hh: number, r: number, steps = 5): Vec2[] {
  const out: Vec2[] = [];
  const cx = hw - r, cy = hh - r;
  for (let k = 0; k < 4; k++) {
    const ox = k < 2 ? cx : -cx;
    const oy = k === 1 || k === 2 ? cy : -cy;
    const a0 = -Math.PI / 2 + k * Math.PI / 2;
    for (let i = 0; i < steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      out.push([ox + r * Math.cos(a), oy + r * Math.sin(a)]);
    }
  }
  return out;
}

export interface KeyRect { x: number; y: number; hw: number; hd: number }

/** Every keycap footprint on the desk, x right and y away. */
export function keyRects(): KeyRect[] {
  const out: KeyRect[] = [];
  for (let r = 0; r < KEY_ROWS; r++) {
    const y = (r - (KEY_ROWS - 1) / 2) * KEY_PITCH_Y;
    for (let c = 0; c < KEY_COLS; c++) {
      const inSpace = r === SPACE_ROW && c >= SPACE_FROM && c <= SPACE_TO;
      if (inSpace) {
        if (c === SPACE_FROM) {
          const span = (SPACE_TO - SPACE_FROM + 1) * KEY_PITCH_X - KEY_GAP;
          const x = ((SPACE_FROM + SPACE_TO) / 2 - (KEY_COLS - 1) / 2) * KEY_PITCH_X;
          out.push({ x, y, hw: span / 2, hd: KEY_HALF_Y });
        }
      } else {
        const x = (c - (KEY_COLS - 1) / 2) * KEY_PITCH_X;
        out.push({ x, y, hw: KEY_HALF_X, hd: KEY_HALF_Y });
      }
    }
  }
  return out;
}

/** Keyboard tray: rounded slab lying on the desk, local (right, away, height). */
export function makeTrayGeometry(): { positions: readonly number[]; indices: readonly number[] } {
  const ring = roundRectOutline(TRAY_HALF_X, TRAY_HALF_Y, 0.10, 6);
  const n = ring.length;
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [x, y] of ring) positions.push(x, y, 0);
  for (const [x, y] of ring) positions.push(x, y, TRAY_H);
  const top = positions.length / 3;
  positions.push(0, 0, TRAY_H);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    indices.push(i, j, j + n, i, j + n, i + n);
    indices.push(top, i + n, j + n);
  }
  return { positions, indices };
}

/** Tall keycaps: tapered caps standing on the tray, local (right, away, height). */
export function makeKeysGeometry(): { positions: readonly number[]; indices: readonly number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const z0 = KEY_Z0, z1 = KEY_Z0 + KEY_H, taper = 0.018;
  const add = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  for (const k of keyRects()) {
    const x0 = k.x - k.hw, x1 = k.x + k.hw, y0 = k.y - k.hd, y1 = k.y + k.hd;
    const t0 = x0 + taper, t1 = x1 - taper, u0 = y0 + taper, u1 = y1 - taper;
    const b0 = add(x0, y0, z0), b1 = add(x1, y0, z0), b2 = add(x1, y1, z0), b3 = add(x0, y1, z0);
    const a0 = add(t0, u0, z1), a1 = add(t1, u0, z1), a2 = add(t1, u1, z1), a3 = add(t0, u1, z1);
    indices.push(a0, a1, a2, a0, a2, a3);
    indices.push(b0, b1, a1, b0, a1, a0);
    indices.push(b1, b2, a2, b1, a2, a1);
    indices.push(b2, b3, a3, b2, a3, a2);
    indices.push(b3, b0, a0, b3, a0, a3);
  }
  return { positions, indices };
}

// Monitors stand behind the keyboard: local x right, local y away (thickness), local z up.
export const PANEL_HALF_W = 0.80;
export const PANEL_HALF_H = 0.48;
export const PANEL_DEPTH = 0.09;
export const PANEL_POS: readonly number[] = [0, 1.22, 1.16];
export const STAND_DEPTH = 0.18;
export const STAND_POS: readonly number[] = [0, 1.235, 0];
export const SCREEN_POS: readonly number[] = [0, 1.16, -1.168];
export const SCREEN_HALF_W = 0.68;
export const SCREEN_HALF_H = 0.39;
/** Quad half-size that draws a piece `half` units across at the artwork scale above. */
export const quadHalf = (half: number): number => half / ART_FIT;

export function panelOutline(): Vec2[] {
  return roundRectOutline(PANEL_HALF_W, PANEL_HALF_H, 0.07, 5);
}

export function standOutline(): Vec2[] {
  // Pedestal: wide foot on the desk and a narrow neck reaching the panel.
  return [[-0.30, 0], [0.30, 0], [0.30, 0.05], [0.068, 0.05], [0.068, 0.72], [-0.068, 0.72], [-0.068, 0.05], [-0.30, 0.05]];
}

// Shared helpers and the 13 x 5 key look-up, in effect units (x right, y away). Matches the layout above.
// `ART` scales the artwork inside the quad; distances are divided by the quad height share before fillw/inked.
const KEY_GLSL = `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 keyCell(vec2 p) {
  float row = clamp(floor(p.y / 0.22 + 2.5), 0.0, 4.0);
  float col = clamp(floor(p.x / 0.24 + 6.5), 0.0, 12.0);
  float cy = (row - 2.0) * 0.22;
  float cx = (col - 6.0) * 0.24;
  float hw = 0.105;
  float hh = 0.095;
  if (row < 0.5 && col > 2.5 && col < 9.5) {
    cx = 0.0;
    hw = 0.825;
  }
  return vec4(cx, cy, hw, hh);
}
float edgeFade(vec2 uv) {
  return (1.0 - smoothstep(0.70, 0.88, abs(uv.x))) * (1.0 - smoothstep(0.70, 0.88, abs(uv.y)));
}`;

/** The keyboard tray drawn flat: used where a 2D host draws the tray's silhouette fallback. */
export const keyboardTray = defineShape({
  name: 'monitor-kb-tray',
  about: 'A dark rounded keyboard tray on the desk, its key well recessed and a bright bevel along the back rim.',
  params: {},
  glsl: `${KEY_GLSL}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(1.70, 0.64) / 0.68;
  float uh = 0.64 / 0.68;
  float d = sdRoundBox(w, vec2(1.70, 0.64), 0.10);
  float back = smoothstep(-0.64, 0.64, w.y);
  vec3 body = mix(c0, c1, 0.24 + 0.30 * back);
  float well = sdRoundBox(w, vec2(1.61, 0.56), 0.05);
  body = mix(body, c0 * 0.42, fillw(well / uh, 0.30) * 0.80);
  float rim = abs(d + 0.030) - 0.011;
  body = mix(body, c2, fillw(rim / uh, 0.12) * (0.28 + 0.45 * back));
  float lip = abs(w.y - 0.585) - 0.008;
  body = mix(body, c2, fillw(lip / uh, 0.08) * 0.55);
  float foot = abs(w.y + 0.605) - 0.014;
  body = mix(body, c0 * 0.45, fillw(foot / uh, 0.09) * 0.65);
  float a = fillw(d / uh, 0.55) * edgeFade(uv);
  return vec4(inked(body, d / uh), a);
}`,
});

/** The keycaps drawn flat: the same 13 x 5 grid the solid keycaps stand in. */
export const keyboardKeys = defineShape({
  name: 'monitor-kb-keys',
  about: 'A grid of rounded computer keycaps with a long spacebar, dished tops and a printed legend bar on each cap.',
  params: {},
  glsl: `${KEY_GLSL}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(1.56, 0.56) / 0.68;
  float uh = 0.56 / 0.68;
  vec4 k = keyCell(w);
  vec2 l = w - vec2(k.x, k.y);
  float dk = sdRoundBox(l, vec2(k.z, k.w), 0.030);
  float cover = fillw(dk / uh, 0.18) * edgeFade(uv);
  if (cover <= 0.002) return vec4(0.0);
  float h = hash21(vec2(k.x * 7.3 + 11.0, k.y * 5.1 + 3.0));
  float top = smoothstep(-k.w, k.w, l.y);
  vec3 body = mix(c0, c1, 0.28 + 0.32 * top + 0.14 * h);
  float dish = sdRoundBox(l - vec2(0.0, 0.006), vec2(k.z - 0.020, k.w - 0.018), 0.022);
  body = mix(body, mix(c0, c1, 0.55 + 0.28 * top), fillw(dish / uh, 0.14) * 0.55);
  float glyph = max(abs(l.x + 0.016) - 0.028, abs(l.y - 0.012) - 0.008);
  body = mix(body, c2, fillw(glyph / uh, 0.10) * (0.55 + 0.4 * h));
  float hi = max(abs(l.x) - (k.z - 0.014), abs(l.y - (k.w - 0.014)) - 0.006);
  body = mix(body, c2, fillw(hi / uh, 0.10) * 0.45);
  float skirt = max(abs(l.x) - k.z, abs(l.y + k.w) - 0.012);
  body = mix(body, c0 * 0.45, fillw(skirt / uh, 0.10) * 0.65);
  return vec4(body, cover);
}`,
});

/** Light from the screen spilled onto the desk around the keyboard. */
export const deskSpill = defineShape({
  name: 'monitor-desk-spill',
  about: 'A pool of cool screen light spread on the desk around a keyboard, brighter behind it and in a travelling band.',
  params: { flat: 0, flick: 1, reach: 1, sweepX: 0, bandW: 0.34, sweepAmt: 0.6 },
  glsl: `${KEY_GLSL}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(2.34, 1.58);
  float uh = 1.58;
  float flick = p_flick;
  float reach = max(p_reach, 0.3);
  float qx = w.x / (1.95 * reach);
  float qy = (w.y - 0.05) / (1.05 * reach);
  float pool = exp(-2.4 * (qx * qx + qy * qy));
  float bx = w.x / (1.15 * reach);
  float back = exp(-1.8 * bx * bx) * smoothstep(0.25, 0.80, w.y + 0.25 * reach);
  float sxp = (abs(w.x) - 1.78) / 0.34;
  float side = exp(-sxp * sxp) * (1.0 - smoothstep(0.1, 0.9, abs(w.y)));
  float sx = (w.x - p_sweepX) / max(p_bandW * 1.6, 0.2);
  float sweep = exp(-sx * sx) * p_sweepAmt * 0.4;
  float L = clamp((pool * 0.60 + back * 0.80 + side * 0.45 + sweep * pool) * flick, 0.0, 1.4);
  float tray = sdRoundBox(w, vec2(1.68, 0.62), 0.10);
  float win = (1.0 - smoothstep(0.85, 0.985, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.985, abs(uv.y)));
  if (p_flat > 0.5) {
    float rim = max(tray - 0.24, -tray);
    float barD = sdRoundBox(w - vec2(0.0, 0.86), vec2(1.15 * reach, 0.08), 0.08);
    float bands = max(fillw(rim / uh, 0.28), fillw(barD / uh, 0.4));
    float lf = clamp((0.42 + back * 0.7 + side * 0.6 + sweep * 0.8) * flick, 0.0, 1.4);
    vec3 col = mix(c0, c1, smoothstep(0.25, 1.0, lf));
    col = mix(col, c2, 0.80 * smoothstep(0.35, 1.0, sweep + back * 0.5 + side * 0.4));
    return vec4(col, bands * step(0.14, lf) * win);
  }
  float outside = smoothstep(-0.02, 0.10, tray);
  vec3 col = mix(c0, c1, clamp(0.10 + back * 0.65 + sweep * 0.55, 0.0, 1.0));
  col = mix(col, c2, 0.60 * smoothstep(0.18, 0.78, L + sweep * 0.4));
  return vec4(col, clamp(L * outside * win, 0.0, 0.92));
}`,
});

/** The screen's glow washed across the keycaps: flicker, screen content and a sweeping band of light. */
export const keyWash = defineShape({
  name: 'monitor-key-wash',
  about: 'Cool screen light flickering across the keycaps, brightening rows near the screen and a band sweeping over them.',
  params: { flat: 0, flick: 1, sweepX: 0, bandW: 0.34, reach: 1, sweepAmt: 0.6, scroll: 0 },
  glsl: `${KEY_GLSL}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(1.70, 0.64) / 0.68;
  float uh = 0.64 / 0.68;
  float win = edgeFade(uv);
  vec4 k = keyCell(w);
  vec2 l = w - vec2(k.x, k.y);
  float dk = sdRoundBox(l, vec2(k.z, k.w), 0.030);
  float inside = fillw(dk / uh, 0.18);
  float trayD = sdRoundBox(w, vec2(1.70, 0.64), 0.10);
  float bodyMask = fillw(trayD / uh, 0.5);
  float reach = max(p_reach, 0.3);
  float gy = smoothstep(-0.72, 0.66, w.y);
  float gx = 1.0 - smoothstep(0.30, 1.05 * reach, abs(w.x) / 1.55);
  float base = (0.34 + 0.66 * gy) * (0.42 + 0.58 * gx);
  float q = floor(fract(p_scroll + k.x * 0.37 + 0.5) * 5.0);
  float content = 0.16 + 0.84 * hash21(vec2(k.x * 1.7 + 9.0, q));
  float bw = max(p_bandW, 0.08);
  float bx = (w.x - p_sweepX) / bw;
  float band = exp(-1.4 * bx * bx) * p_sweepAmt * 1.15;
  float hotX = w.x / (0.75 * reach);
  float hot = exp(-1.6 * hotX * hotX) * smoothstep(0.05, 0.62, w.y);
  float kh = hash21(vec2(k.x * 7.3 + 11.0, k.y * 5.1 + 3.0));
  float L = (base * 0.62 + content * base * 0.62 + band * 0.95 + hot * 0.35) * (0.74 + 0.26 * kh) * p_flick;
  L = clamp(L, 0.0, 1.4);
  float gap = bodyMask * (1.0 - inside);
  if (p_flat > 0.5) {
    float lit = smoothstep(0.24, 0.86, L);
    vec3 col = mix(c0, c1, lit);
    float tint = clamp(0.55 * step(0.66, kh) + 0.70 * smoothstep(0.55, 1.1, L) * step(0.2, band + 0.2 * hot), 0.0, 0.85);
    col = mix(col, c2, tint);
    float a = max(inside * step(0.24, L), gap * step(0.62, L));
    return vec4(col, a * win);
  }
  vec3 col = mix(c0, c1, clamp(L * 0.9, 0.0, 1.0));
  float tint = clamp(0.30 * step(0.65, kh) + 0.55 * smoothstep(0.22, 0.85, band + 0.3 * hot), 0.0, 0.85);
  col = mix(col, c2, tint);
  float a = clamp(L * (inside * 1.2 + gap * 0.5), 0.0, 0.95) * bodyMask;
  return vec4(col, a * win);
}`,
});

/** The lit screen face of the monitor: flickering rows of content with a sidebar. */
export const screenFace = defineShape({
  name: 'monitor-screen-face',
  about: 'The lit face of a monitor: flickering rows of content and a sidebar column that scroll and change.',
  params: { flat: 0, flick: 1, scroll: 0, gain: 1 },
  glsl: `${KEY_GLSL}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(0.68, 0.39) / 0.68;
  float uh = 0.39 / 0.68;
  float win = edgeFade(uv);
  float d = sdRoundBox(w, vec2(0.68, 0.39), 0.055);
  float mask = fillw(d / uh, 0.5) * win;
  if (mask <= 0.002) return vec4(0.0);
  float gain = clamp(p_gain, 0.2, 1.4);
  float flick = p_flick;
  float ry = (w.y + 0.325) / 0.115;
  float strip = floor(ry);
  float cellSeed = hash21(vec2(strip * 1.7 + 3.0, floor(fract(p_scroll + strip * 0.17) * 4.0) * 2.3 + 1.0));
  float barLen = 0.25 + 0.95 * cellSeed;
  float rowIn = smoothstep(0.18, 0.30, fract(ry)) * (1.0 - smoothstep(0.70, 0.82, fract(ry)));
  float xr = (w.x + 0.60) / 1.20;
  float bar = step(0.0, xr) * step(xr, barLen) * rowIn;
  float side = step(w.x, -0.50) * step(-0.60, w.x) * step(0.22, fract(p_scroll * 2.0 + strip * 0.23));
  float cur = floor(fract(p_scroll * 3.0 + 0.5) * 3.0);
  float bright = mix(0.45, 1.0, step(0.5, hash21(vec2(strip + cur * 5.0, 7.0))));
  float cx = w.x * 0.8, cy = w.y - 0.12;
  float core = exp(-1.3 * (cx * cx + cy * cy) / 0.3844);
  float level = clamp((0.34 + 0.50 * bar + 0.30 * side + 0.35 * core) * bright * flick * gain, 0.0, 1.5);
  if (p_flat > 0.5) {
    vec3 col = mix(c0, c1, clamp(0.20 + 0.80 * step(0.5, bar) + 0.35 * side, 0.0, 1.0));
    col = mix(col, c2, clamp(0.85 * step(0.35, cellSeed) * bar + 0.6 * side, 0.0, 0.9));
    float dimF = clamp(0.35 + 0.65 * flick * gain, 0.0, 1.0);
    col = mix(col * 0.6, col, dimF);
    return vec4(col, mask);
  }
  vec3 col = mix(c0, c1, clamp(level * 0.8, 0.0, 1.0));
  col = mix(col, c2, clamp(0.65 * step(0.45, cellSeed) * bar + 0.35 * side, 0.0, 0.85));
  float a = mask * clamp(0.25 + 0.75 * level, 0.0, 1.0);
  return vec4(col, a);
}`,
});

/** The monitor housing drawn flat for 2D hosts, with a recessed screen well and a power dot. */
export const monitorBezel = defineShape({
  name: 'monitor-bezel',
  about: 'The dark bezel of a monitor with a raised rim, a recessed screen well and a small power dot.',
  params: {},
  glsl: `${KEY_GLSL}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(0.80, 0.48) / 0.68;
  float uh = 0.48 / 0.68;
  float d = sdRoundBox(w, vec2(0.80, 0.48), 0.07);
  float t = smoothstep(-0.48, 0.48, w.y);
  vec3 body = mix(c0, c1, 0.18 + 0.30 * t);
  float rim = abs(d + 0.028) - 0.010;
  body = mix(body, c2, fillw(rim / uh, 0.14) * (0.25 + 0.50 * t));
  float well = sdRoundBox(w, vec2(0.70, 0.40), 0.045);
  body = mix(body, c0 * 0.40, fillw(well / uh, 0.25) * 0.85);
  vec2 q = w - vec2(0.0, -0.445);
  body = mix(body, c2, fillw((length(q) - 0.012) / uh, 0.06) * 0.85);
  float a = fillw(d / uh, 0.55) * edgeFade(uv);
  return vec4(inked(body, d / uh), a);
}`,
});

/** The monitor pedestal drawn flat for 2D hosts. */
export const monitorStand = defineShape({
  name: 'monitor-stand',
  about: 'A flat pedestal stand for a monitor: a wide foot on the desk and a narrow neck going up.',
  params: {},
  glsl: `${KEY_GLSL}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(0.32, 0.36) / 0.68;
  float uh = 0.36 / 0.68;
  float foot = sdRoundBox(w - vec2(0.0, -0.335), vec2(0.28, 0.025), 0.015);
  float neck = sdRoundBox(w - vec2(0.0, 0.025), vec2(0.068, 0.335), 0.02);
  float d = min(foot, neck);
  float t = smoothstep(-0.36, 0.36, w.y);
  vec3 body = mix(c0, c1, 0.20 + 0.34 * t);
  float rim = abs(d + 0.018) - 0.008;
  body = mix(body, c2, fillw(rim / uh, 0.14) * (0.28 + 0.45 * t));
  float a = fillw(d / uh, 0.4) * edgeFade(uv);
  return vec4(inked(body, d / uh), a);
}`,
});
