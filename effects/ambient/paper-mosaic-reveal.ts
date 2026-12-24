import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mosaicFloor } from '../../shapes/paper-mosaic.ts';

/** Seconds the whole play takes. */
const DURATION = 2.7;
// When the flip wave starts, how long the revealed mosaic holds, and how long its wipe-out takes, in seconds.
const T0 = 0.12;
const HOLD = 0.38;
const EXIT = 0.4;
// Which part of one sheet's own life is the flip; the rest is it lifting off and shrinking away.
const FLIP_PART = 0.62;
// The stones fill this share of the mosaic quad (its own span in the shader).
const SPAN = 0.9;
// Tiles the reveal and exit waves stay open across.
const SPREAD = 1.6;

type Params = 'area' | 'panels' | 'tileSize' | 'sweepTime' | 'flipTime' | 'angle' | 'flipArc' | 'curl' | 'gap' | 'glints' | 'dust';

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

interface Panel {
  cx: number;
  cy: number;
  delay: number;
  /** 0 flips about an edge running along the away axis; 1 about one running along the right axis. */
  axis: 0 | 1;
  /** Hinge position on the flip axis. */
  hinge: number;
  /** Direction from the hinge into the panel: +1 positive x (or y), -1 negative. */
  sign: number;
  /** Centre of the panel on the axis along the hinge. */
  fixed: number;
  /** Per-panel seed variation: lift, drift, flutter and resting height. */
  rise: number;
  drift: number;
  wobble: number;
  z: number;
}

/** Both versions share one builder; `calm` is the reduced-motion one: a steadier flip with less flutter and drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const G = fx.p.area;
  const panels = Math.max(2, Math.min(3, Math.round(fx.p.panels)));
  const ps = (2 * G) / panels;
  const half = ps / 2;
  const sheetLen = ps * 1.01;
  const sheetW = ps * 1.015;
  const sweep = fx.p.sweepTime;
  const flipTime = fx.p.flipTime;
  const angle = fx.p.angle;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  // The stone grid stays even so the rosette centre sits between four stones.
  const cells = 2 * Math.max(2, Math.min(6, Math.round(G / fx.p.tileSize)));
  const quad = G / SPAN;
  const flipRad = (fx.p.flipArc * Math.PI) / 180;
  const curl = fx.p.curl;
  const pix = fx.look.theme.pixel > 0;

  const tEnd = T0 + sweep + flipTime;
  const tExit = tEnd + HOLD;
  const front = (u: number): number => clamp01((u * DURATION - T0) / sweep);
  const exit = (u: number): number => clamp01((u * DURATION - tExit) / EXIT);

  // One sheet per grid panel, each with a small seeded difference so two plays are never the same picture.
  const axis = Math.abs(dx) >= Math.abs(dy) ? 0 : 1;
  const raw: Panel[] = [];
  let sMin = Infinity;
  let sMax = -Infinity;
  for (let i = 0; i < panels; i++) {
    for (let j = 0; j < panels; j++) {
      const cx = -G + (i + 0.5) * ps;
      const cy = -G + (j + 0.5) * ps;
      const s = cx * dx + cy * dy;
      if (s < sMin) sMin = s;
      if (s > sMax) sMax = s;
    }
  }
  const spanS = Math.max(1e-4, sMax - sMin);
  for (let i = 0; i < panels; i++) {
    for (let j = 0; j < panels; j++) {
      const cx = -G + (i + 0.5) * ps;
      const cy = -G + (j + 0.5) * ps;
      const f = clamp01((cx * dx + cy * dy - sMin) / spanS);
      const jitter = fx.rand.range(-0.024, 0.024);
      const delay = Math.max(0.02, T0 + f * sweep + (calm ? jitter * 0.4 : jitter));
      // The sheet lifts off the trailing edge (behind the wave) and swings back over the ground it already uncovered.
      const flipSign = axis === 0 ? (dx >= 0 ? 1 : -1) : (dy >= 0 ? 1 : -1);
      const hinge = (axis === 0 ? cx : cy) - flipSign * half;
      raw.push({
        cx, cy, delay, axis, hinge, sign: flipSign, fixed: axis === 0 ? cy : cx,
        rise: calm ? 1 : fx.rand.range(0.82, 1.22),
        drift: calm ? 1 : fx.rand.range(0.78, 1.22),
        wobble: fx.rand.range(0, Math.PI * 2),
        z: 0.02 + 0.004 * ((i * panels + j) % 4),
      });
    }
  }

  // Each sheet lies flat over its cell from the start, then its own clock v (0..1 over flipTime) plays after `delay`.
  // Sheet width and radial length shrink away over the last part of that clock.
  const localU = (panel: Panel, u: number): number => clamp01((u * (panel.delay + flipTime) - panel.delay) / flipTime);
  const shrink = (v: number): number => 1 - ease.inCubic(clamp01((v - FLIP_PART) / (1 - FLIP_PART)));
  const sheetPath = (panel: Panel, s: number, v: number): [number, number, number] => {
    const fp = clamp01(v / FLIP_PART);
    const esc = clamp01((v - FLIP_PART) / (1 - FLIP_PART));
    const escEase = ease.inOut(esc);
    const scale = 1 - ease.inCubic(esc);
    // A sheet bends back a little toward its free edge, like paper catching the air.
    const theta = (flipRad * ease.inOut(fp) + (calm ? 0.05 : 0.16) * escEase) * (1 - curl * 0.22 * s);
    const r = s * sheetLen * scale;
    const radial = r * Math.cos(theta) - sheetLen * 0.34 * panel.drift * (calm ? 0.35 : 1) * escEase;
    const height = panel.z + r * Math.sin(theta) + sheetLen * (0.28 + 0.3 * panel.rise) * (calm ? 0.35 : 1) * escEase;
    const flutter = sheetLen * 0.045 * Math.sin(Math.PI * esc) * Math.sin(panel.wobble + esc * 5) * (calm ? 0.2 : 1);
    if (panel.axis === 0) return [panel.hinge + panel.sign * radial, panel.fixed + flutter, height];
    return [panel.fixed + flutter, panel.hinge + panel.sign * radial, height];
  };

  // ---- 1. The mosaic floor that is uncovered, with a sheen band riding the reveal front.
  fx.shape(mosaicFloor, {
    name: 'mosaic', space: 'ground', dur: DURATION, size: quad,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
    alpha: keys([0, 1], [0.9, 1], [1, 0]),
    p: { cells, gap: fx.p.gap, dirx: dx, diry: dy, spread: SPREAD, band: 1, front, exit },
  });

  // ---- 2. The paper cover: one hinged sheet per panel, unfolding in the wave across the floor.
  const paperColor = ['core', 'primary'] as const;
  for (const panel of raw) {
    fx.ribbon({
      name: 'paper', space: 'ground', dur: panel.delay + flipTime,
      segments: 8, glow: 0, alpha: 1,
      taper: () => 1,
      width: (u) => sheetW * shrink(localU(panel, u)),
      color: paperColor,
      path: (s, u) => sheetPath(panel, s, localU(panel, u)),
    });
  }

  // ---- 3. Glints and dust lifted off each sheet as it starts to flip.
  const perPanel = panels * panels;
  for (const panel of raw) {
    fx.sprites({
      name: 'glints', at: panel.delay + 0.1 * flipTime, sprite: 'flare',
      count: (fx.p.glints * n) / perPanel, emit: calm ? 0.18 : 0.12, life: [0.24, 0.42],
      from: { shape: 'box', w: ps * 0.82, h: ps * 0.82, at: [panel.cx, panel.cy] },
      flight: { from3d: { shape: 'sphere', at: [panel.cx, 0.16, -panel.cy], r: ps * 0.42 }, tilt: 0.35, dragZ: 1.6 },
      dir: Math.PI / 2, spread: calm ? 0.7 : 1.2,
      speed: [0.6, 1.5], gravity: 1.4, drag: 2.2,
      size: [0.07, 0.14], sizeOver: bump(0.3), alphaOver: pix ? undefined : bump(0.35),
      color: ['core', 'accent'], glow: 1,
    });
    fx.sprites({
      name: 'dust', at: panel.delay + 0.06 * flipTime, sprite: 'mote',
      count: (fx.p.dust * n) / perPanel, emit: calm ? 0.2 : 0.15, life: [0.5, 0.85],
      from: { shape: 'box', w: ps * 0.86, h: ps * 0.86, at: [panel.cx, panel.cy] },
      flight: { from3d: { shape: 'sphere', at: [panel.cx, 0.12, -panel.cy], r: ps * 0.45 }, tilt: 0.25, dragZ: 1.2, flowZ: 0.08 },
      dir: Math.PI / 2, spread: calm ? 0.9 : 1.5,
      speed: [0.22, 0.62], gravity: -0.35, drag: 1.6,
      size: [0.06, 0.13], sizeOver: keys([0, 0.3], [0.4, 1], [1, 0.4]),
      alphaOver: pix ? undefined : keys([0, 0], [0.2, 0.65], [1, 0]),
      color: ['secondary', 'primary'], glow: 0.35,
    });
  }

  // ---- 4. A soft light from the floor as the mosaic opens, and the paper and shimmer sounds.
  fx.light({
    name: 'mosaic', space: 'ground', dur: tExit, pos: [0, 0], color: calm ? 'primary' : 'accent', radius: 2.3 * G,
    intensity: (u) => (calm ? 0.25 : 0.55) * bump(0.5)(clamp01((u * DURATION - T0) / Math.max(0.05, tExit - T0))),
  });
  fx.sound('whoosh', { at: T0, volume: calm ? 0.22 : 0.34 });
  fx.sound('sparkle', { at: T0 + 0.55 * sweep, volume: calm ? 0.22 : 0.3 });
}

export default defineEffect({
  id: 'ambient.paper-mosaic-reveal',
  title: 'Paper flip mosaic',
  category: 'ambient',
  kind: 'peel',
  objects: [],
  source: 'mosaics/plaza-wipe',
  use: 'Play it on a floor or tiled wall when a paper cover flips away sheet by sheet to uncover a mosaic beneath.',
  find: {
    en: ['paper flips to reveal mosaic', 'paper cover flips away', 'uncover a mosaic', 'paper sheets flip off tiles', 'mosaic reveal under paper', 'tile cover flutter'],
    zh: ['纸片翻开露出马赛克', '翻纸揭示拼花', '纸页掀起砖面', '马赛克显露', '纸片翻飞露出地砖'],
  },
  events: ['ui.confirm', 'spell.cast', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  extentMax: 3.7,
  params: {
    area: { default: 1.8, min: 1.25, max: 2.6, about: 'Half the width of the paper cover and the mosaic it hides, in units.' },
    panels: { default: 2, min: 2, max: 3, about: 'Paper sheets along each side of the cover, rounded: 2 gives four large sheets, 3 gives nine smaller ones.' },
    tileSize: { default: 0.45, min: 0.3, max: 0.75, about: 'Width of one mosaic stone, in units: smaller makes a finer tiled pattern.' },
    sweepTime: { default: 0.8, min: 0.45, max: 0.95, about: 'Seconds the flip wave takes to cross the cover from the first sheet to the last.' },
    flipTime: { default: 0.62, min: 0.4, max: 0.8, about: 'Seconds one sheet takes to lift, flip over and flutter away.' },
    angle: { default: 0.785, min: -3.14, max: 3.14, about: 'Direction the flip wave travels across the cover, in radians: 0 left to right, 0.785 corner to corner, 1.57 upward.' },
    flipArc: { default: 100, min: 76, max: 122, about: 'How far one sheet swings on its hinge before it tears away, in degrees: shallow is a quick flick, deep flips right over.' },
    curl: { default: 0.4, min: 0, max: 1, about: 'How much the free edge of a sheet trails behind the hinge as it bends; 0 for a stiff flat sheet.' },
    gap: { default: 0.11, min: 0.04, max: 0.28, about: 'Grout joint between the mosaic stones, as a share of a stone.' },
    glints: { default: 28, min: 0, max: 60, about: 'Sparkles thrown up from the sheets; 0 for none.' },
    dust: { default: 24, min: 0, max: 60, about: 'Motes of dust lifted off the sheets; 0 for none.' },
  },
  variants: {
    parchment: {
      about: 'A warm terracotta and cream mosaic under slow, bending parchment sheets that stay open longer.',
      colors: ['#d98b4a', '#6b3f2a', '#e9b95c', '#fff1cf'],
      params: { tileSize: 0.6, sweepTime: 0.95, flipTime: 0.8, curl: 0.75, flipArc: 112, gap: 0.16 },
    },
    nineSheets: {
      about: 'Nine smaller sheets flipping quickly in a lively wave with lots of glints and dust.',
      params: { panels: 3, sweepTime: 0.6, flipTime: 0.45, glints: 44, dust: 34, curl: 0.3 },
    },
    stainedGlass: {
      about: 'A bold blue and gold mosaic with larger stones and a wide flip, for a jewel-like floor.',
      colors: ['#2f7fe0', '#1a2a6c', '#ffd54a', '#eaffff'],
      params: { area: 2.1, tileSize: 0.65, gap: 0.06, sweepTime: 0.9, flipArc: 118, glints: 36 },
    },
    bare: {
      about: 'Only the paper sheets flipping away to show the mosaic: no glints and no dust.',
      params: { glints: 0, dust: 0 },
    },
    swift: {
      about: 'A small, quick flick of stiff sheets for a small mat or a hurried reveal.',
      params: { area: 1.4, tileSize: 0.36, sweepTime: 0.45, flipTime: 0.4, curl: 0.05, flipArc: 92, glints: 16, dust: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
