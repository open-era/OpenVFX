import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { billboardFaceDepth, billboardShadow } from '../../shapes/tech-billboard-squares-fall-depth.ts';

type Param = 'width' | 'height' | 'columns' | 'rows' | 'count' | 'blockSize' | 'shed' | 'kick' | 'fall' | 'tumble' | 'glitch';

const DURATION = 1.95;
const START = 0.08;
const COLLAPSE = 0.46;
/** The sign is seen a little from the side and above, as the depth shape draws it. */
const FACE_YAW = 0.33;
const FACE_PITCH = 0.17;
const FACE_CAM = 9.0;
/** The shape's quad carries a margin around the sign so the turned cabinet stays inside it. */
const QUAD_MARGIN = 1.02;

/**
 * A point of the turned sign face: where it projects on the panel, how large it looks there, and how far in front
 * of the sign's flat plane it sits. The depth shape draws the same projection.
 */
function facePoint(x: number, y: number): [number, number, number, number] {
  const cy = Math.cos(FACE_YAW);
  const sy = Math.sin(FACE_YAW);
  const cp = Math.cos(FACE_PITCH);
  const sp = Math.sin(FACE_PITCH);
  const y1 = y * cp;
  const z1 = y * sp;
  const xc = x * cy + z1 * sy;
  const zc = -x * sy + z1 * cy;
  const k = FACE_CAM / (FACE_CAM - zc);
  return [xc * k, y1 * k, k, zc];
}

/** Same integer hash the face shader uses, so the falling blocks leave the same cells the face loses. */
function cellHash(col: number, row: number, salt: number): number {
  let h = (Math.imul(col, 374761393) ^ Math.imul(row, 668265263) ^ Math.imul(salt, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function make(fx: Fx<Param>, calm: boolean): void {
  const width = fx.p.width;
  const height = fx.p.height;
  const cols = Math.max(2, Math.round(fx.p.columns));
  const rows = Math.max(2, Math.round(fx.p.rows));
  const count = Math.max(1, Math.round(fx.p.count));
  const blockSize = fx.p.blockSize;
  const shed = fx.p.shed;
  const kick = fx.p.kick * (calm ? 0.42 : 1);
  const fall = fx.p.fall * (calm ? 0.5 : 1);
  const tumble = fx.p.tumble * (calm ? 0.18 : 1);
  const glitch = fx.p.glitch * (calm ? 0.3 : 1);
  const k = Math.sqrt(fx.intensity);

  const legs = 0.68 * height;
  const inset = 0.11 * height + 0.01;
  const gx = width - inset;
  const gy = height - inset;
  const cellH = (2 * gy) / rows;
  const cells = cols * rows;
  const fill = Math.min(1, count / cells);
  const seed = fx.rand.int(9000);
  const collapseAt = START + shed * 0.82;
  const shapeEnd = collapseAt + COLLAPSE;
  const quadW = width / 0.86;
  const quadH = (height + legs * 0.5) / 0.86;
  const soft = fx.look.edge > 0.2;
  // The sign stays centred around its original origin; its two feet sit at -stand where the contact shadow lies flat.
  const stand = height + legs;
  const lift = 0.03 * height;
  const centreY = lift;
  // The turned face recedes to the right, so its weight sits a little left of centre; nudge it back.
  const side = 0.076 * width;

  fx.shape(billboardFaceDepth, {
    name: 'billboard', at: 0, dur: DURATION,
    pos: [side, -legs * 0.5 + lift], size: [quadW * QUAD_MARGIN, quadH * QUAD_MARGIN],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.08 : 0.02,
    alpha: (u) => (u * DURATION < shapeEnd ? 1 : 0),
    p: {
      w: width, h: height, legs, cols, rows, block: blockSize,
      fill, shed, start: START, collapseAt, collapseDur: COLLAPSE, seed, glitch,
      thick: 0.95 * height, yaw: FACE_YAW, pitch: FACE_PITCH,
    },
  });

  // The sign's soft contact shadow lying flat beneath its posts, shrinking away as it collapses.
  const settled = (t: number): number => 1 - clamp01((t - collapseAt) / COLLAPSE);
  fx.shape(billboardShadow, {
    name: 'billboard', facing: 'floor', at: 0, dur: DURATION,
    pos: [0, -stand, 0],
    size: [
      (u) => width * 1.18 * settled(u * DURATION),
      (u) => width * 0.5 * settled(u * DURATION),
    ],
    color: 'secondary', color2: 'primary', glow: 0,
    p: { soft: 0.5, dense: 0.7 },
  });

  const selected: { col: number; row: number; tone: number }[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (cellHash(col, row, seed + 1) < fill) {
        selected.push({ col, row, tone: cellHash(col, row, seed + 4) });
      }
    }
  }
  if (selected.length === 0) {
    for (let row = 0; row < rows && selected.length < count; row += 1) {
      for (let col = 0; col < cols && selected.length < count; col += 1) {
        selected.push({ col, row, tone: cellHash(col, row, seed + 4) });
      }
    }
  }

  const cellW = (2 * gx) / cols;
  const bottomY = 0.04 - stand;
  const endT = DURATION - 0.11;
  const shrink = keys([0, 1], [0.66, 1], [0.86, 0.78], [1, 0]);
  for (let i = 0; i < selected.length; i += 1) {
    const cell = selected[i];
    if (cell) {
      const wave = 1 - (cell.row + 0.5) / rows;
      const hTime = cellHash(cell.col, cell.row, seed + 2);
      const dT = 0.06 + 0.72 * clamp01(0.72 * wave + 0.28 * hTime);
      const cx = -gx + (cell.col + 0.5) * cellW;
      const cy = -gy + (cell.row + 0.5) * cellH;
      // Where the turned face shows this cell, and how large it looks there.
      const [px, py, seen, pz] = facePoint(cx, cy);
      const at = START + shed * dT;
      const emit = 0.028;
      const extra = i < Math.max(0, count - selected.length) ? 1 : 0;
      const latest = at + emit;
      const dist = Math.max(0.3, centreY + py - bottomY);
      const v0 = kick * 0.55 + 0.06;
      const fallTime = (-v0 + Math.sqrt(v0 * v0 + 2 * fall * dist)) / fall;
      const lifeHi = Math.max(0.26, Math.min(0.86, fallTime, endT - latest));
      const lifeLo = Math.max(0.18, lifeHi * 0.8);
      const color: readonly Role[] = cell.tone < 0.38 ? ['primary', 'primary', 'secondary']
        : cell.tone < 0.62 ? ['accent', 'accent', 'secondary']
          : ['primary', 'accent', 'secondary'];
      const rCell = Math.min(cellW, cellH) * 0.2;
      fx.sprites({
        name: 'squares', at, emit, sprite: 'square',
        count: (1 + extra) * k * (calm ? 0.72 : 1),
        from: { shape: 'box', w: cellW * 0.3 * seen, h: cellH * 0.3 * seen, at: [side + px, centreY + py] },
        flight: { from3d: { shape: 'sphere', at: [side + px, centreY + py, pz + 0.07], r: rCell }, tilt: 0.1, dragZ: 0.45, flowZ: 0.04 },
        dir: -Math.PI / 2, spread: 1.6,
        speed: [0.04, kick],
        gravity: fall, drag: 0.12,
        life: [lifeLo, lifeHi],
        size: [blockSize * 0.95 * seen, blockSize * 1.18 * seen],
        aspect: [0.94, 1.06],
        rot: [-0.4, 0.4],
        spin: [-tumble, tumble],
        sizeOver: shrink,
        color,
        glow: soft ? 0.24 : 0.06,
        each(p) {
          // Depth shading: a block in front of the sign catches a little more light than one falling behind.
          const shade = (0.78 + 0.22 * p.r[2]) * (1 + 0.22 * Math.max(-0.5, Math.min(0.5, p.z)));
          p.rgb[0] *= shade;
          p.rgb[1] *= shade;
          p.rgb[2] *= shade;
        },
      });
    }
  }

  const bitCount = Math.max(3, Math.round(count * 0.5));
  const bitEmit = Math.max(0.06, shed * 0.85);
  const bitLifeHi = Math.max(0.22, Math.min(0.54, endT - (START + bitEmit)));
  const bitLifeLo = Math.max(0.16, bitLifeHi * 0.62);
  const faceR = Math.min(gx, gy) * 1.06;
  fx.sprites({
    name: 'bits', at: START, emit: bitEmit, sprite: 'square',
    count: bitCount * k * (calm ? 0.55 : 1),
    from: { shape: 'box', w: 2 * gx * 0.94, h: 2 * gy * 0.94, at: [side, centreY] },
    flight: { from3d: { shape: 'sphere', at: [side, centreY, 0.12], r: faceR }, tilt: 0.12, dragZ: 0.4, flowZ: 0.06 },
    dir: -Math.PI / 2, spread: 2.4,
    speed: [0.06, kick * 1.2],
    gravity: fall * 0.92, drag: 0.1,
    life: [bitLifeLo, bitLifeHi],
    size: [blockSize * 0.56, blockSize * 0.84],
    aspect: [0.9, 1.1],
    rot: [-0.5, 0.5],
    spin: [-tumble * 1.6, tumble * 1.6],
    sizeOver: shrink,
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.18 : 0.05,
  });

  fx.sound('zap', { at: START, volume: 0.42, pitch: 1.32 });
  fx.sound('tick', { at: collapseAt, volume: 0.34, pitch: 0.86 });
  fx.sound('pop', { at: collapseAt + 0.16, volume: 0.22, pitch: 1.2 });
  if (!calm) fx.feel({ at: collapseAt, shake: 0.1, hitstop: 16 });
}

export default defineEffect({
  id: 'tech.billboard-squares-fall',
  title: 'Billboard squares falling',
  category: 'tech',
  use: 'Play over a digital billboard or shop sign as its face glitches and square pixel blocks detach and drop away.',
  find: {
    en: ['glitch squares falling off billboard', 'falling billboard pixels', 'digital sign blocks dropping', 'billboard glitch squares', 'sign shedding square pixels', 'corrupted billboard falling blocks'],
    zh: ['广告牌故障方块掉落', '招牌像素方块下落', '电子广告牌崩溃', '数字方块从招牌掉落', '屏幕方块脱落'],
  },
  events: ['ui.error'],
  timing: 'once', duration: DURATION,
  extent: 2.45, extentMax: 3.4, center: [0, -0.72],
  kind: 'debris', objects: ['billboard'],
  params: {
    width: { default: 1.7, min: 1.25, max: 2.15, about: 'Half-width of the billboard panel in effect units.' },
    height: { default: 0.82, min: 0.62, max: 1.02, about: 'Half-height of the billboard panel in effect units.' },
    columns: { default: 8, min: 4, max: 10, about: 'Pixel columns across the sign face.' },
    rows: { default: 4, min: 3, max: 5, about: 'Pixel rows down the sign face.' },
    count: { default: 22, min: 8, max: 42, about: 'Number of square blocks that detach from the sign and drop.' },
    blockSize: { default: 0.145, min: 0.09, max: 0.21, about: 'Half-size of each detached square block in units.' },
    shed: { default: 1.4, min: 0.55, max: 1.5, about: 'Seconds over which blocks break off from top to bottom.' },
    kick: { default: 0.55, min: 0.15, max: 1.2, about: 'Sideways launch speed of a detached block.' },
    fall: { default: 7.6, min: 4.2, max: 11, about: 'Downward acceleration of the falling blocks.' },
    tumble: { default: 5.5, min: 0, max: 11, about: 'Spin speed of the falling blocks in radians per second; 0 keeps them upright.' },
    glitch: { default: 0.8, min: 0.25, max: 1.4, about: 'How strongly the face flickers and its cells jump before letting go.' },
  },
  variants: {
    hologram: {
      about: 'A bright cyan and magenta hologram sheds nearly every pixel in a fast, flickering cascade.',
      colors: ['#69f7ff', '#3949ff', '#ff5fd2'],
      speed: 1.1,
      params: { count: 40, blockSize: 0.19, shed: 0.72, kick: 0.95, fall: 9.5, tumble: 9, glitch: 1.35 },
    },
    burntOut: {
      about: 'A failing amber sign drops a few heavy dark blocks slowly under stronger pull.',
      colors: ['#ffb347', '#7d2a19', '#ffe3a1'],
      speed: 0.88,
      params: { count: 12, blockSize: 0.2, shed: 1.38, kick: 0.22, fall: 11, tumble: 2.2, glitch: 0.35 },
    },
    tickerTower: {
      about: 'A tall narrow four-by-five sign sheds big square tiles in a slow heavy tumble.',
      speed: 0.95,
      params: { width: 1.28, height: 1.0, columns: 4, rows: 5, count: 18, blockSize: 0.2, shed: 1.28, kick: 0.35, fall: 5.4, tumble: 3.5, glitch: 0.55 },
    },
    pixelRain: {
      about: 'A dense arcade yellow and blue board lets fine pixels pour off in a fast downpour.',
      colors: ['#ffe64a', '#f0692f', '#4ad6ff'],
      speed: 1.15,
      params: { columns: 10, rows: 5, count: 42, blockSize: 0.125, shed: 0.62, kick: 0.85, fall: 10.5, tumble: 8.5, glitch: 1.0 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
