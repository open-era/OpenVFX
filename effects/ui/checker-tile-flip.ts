import { bump, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { checkerTiles } from '../../shapes/ui-checker-tile-flip.ts';

/** Seconds per full back-and-forth flip cycle: 24 frames at 12 fps, 30 at 15 fps, so stepped themes loop cleanly. */
const DURATION = 2;
/** Seconds the tiles take to fold shut after stop(). */
const RELEASE = 0.4;
/** Share of the shape's quad filled by the grid, leaving margin for soft glow and ink outlines. */
const SPAN = 0.88;
const UP = Math.PI / 2;

type Params = 'grid' | 'boardSize' | 'gap' | 'trim' | 'waveAngle' | 'stagger' | 'flipSnap' | 'sparks' | 'glints';

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/** Shared builder for full and reduced motion (`calm` softens the 3D turn and removes white-hot flashes). */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const G = fx.p.boardSize;
  const cells = Math.max(2, Math.min(7, Math.round(fx.p.grid)));
  const quad = G / SPAN;
  const a = fx.p.waveAngle;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const r0 = fx.rand.next();
  const r1 = fx.rand.next();
  const r2 = fx.rand.next();
  const flip0 = r0 < 0.5 ? 0 : 1;
  const axis0 = r1 < 0.5 ? 0 : 1;

  const shared = {
    cells,
    fit: fx.p.gap,
    trim: fx.p.trim,
    dirx: dx,
    diry: dy,
    phase: (u: number) => u,
    stagger: fx.p.stagger,
    snap: fx.p.flipSnap,
    shrink: 1,
    calm: calm ? 1 : 0,
    flip0,
    axis0,
    jitter: r2,
  };

  // Tiles fold shut solidly well before the end of release so toon and pixel leave zero specks.
  const shut = calm && soft
    ? { alpha: keys([0, 1], [0.85, 0]), p: { shrink: (e: number) => 1 - ease.inOut(clamp01(e / 0.85)) } }
    : { size: keys([0, 1], [0.52, 1], [0.68, 0]), p: { shrink: (e: number) => 1 - ease.inOut(clamp01(e / 0.58)) } };

  // Main alternating square tiles (primary <-> secondary, turning edge in accent).
  // Place a rear thickness slice behind the front face (when solid) and lift the inset frame proud in Z.
  if (!calm) {
    fx.shape(checkerTiles, {
      name: 'tiles',
      facing: 'upright',
      pos: [0, 0, -0.06 * G],
      size: quad,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: 1,
      glow: 0,
      close: shut,
      p: { ...shared, mode: 0 },
    });
  }
  fx.shape(checkerTiles, {
    name: 'tiles',
    facing: 'upright',
    pos: [0, 0, calm ? -0.04 * G : 0],
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: calm && soft ? 0.72 : 1,
    glow: calm ? 0 : 0.18,
    close: shut,
    p: { ...shared, mode: 0 },
  });

  // Bold recessed inset trim frame on every tile (solid accent, flaring to core at the 90-degree turn).
  fx.shape(checkerTiles, {
    name: 'inlays',
    facing: 'upright',
    pos: [0, 0, 0.045 * G],
    size: quad,
    color: 'accent',
    color2: calm ? 'accent' : 'core',
    color3: 'primary',
    alpha: calm && soft ? 0.72 : 1,
    glow: 0,
    close: shut,
    p: { ...shared, mode: 1 },
  });

  // Line across the board where the flip wave sits at normalised progress `frac` (0..1) along `(vx, vy)`.
  const waveSegment = (frac: number, vx: number, vy: number): { a: [number, number]; b: [number, number] } => {
    const reach = G * (Math.abs(vx) + Math.abs(vy));
    const along = lerp(-reach * 0.75, reach * 0.75, frac);
    const cx = vx * along;
    const cy = vy * along;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = -24; i <= 24; i++) {
      const s = (i / 24) * 2 * G;
      if (Math.abs(cx - vy * s) <= G * 0.92 && Math.abs(cy + vx * s) <= G * 0.92) {
        lo = Math.min(lo, s);
        hi = Math.max(hi, s);
      }
    }
    if (lo > hi) {
      const px = Math.max(-G * 0.8, Math.min(G * 0.8, cx));
      const py = Math.max(-G * 0.8, Math.min(G * 0.8, cy));
      return { a: [px, py], b: [px, py] };
    }
    return { a: [cx - vy * lo, cy + vx * lo], b: [cx - vy * hi, cy + vx * hi] };
  };

  // Two flip waves per loop (forward in the first half, reverse in the second), each split into three lively bursts.
  const turnDur = fx.p.flipSnap;
  const maxDelay = Math.max(0.02, 0.86 - turnDur);
  const waveSpan = fx.p.stagger * maxDelay;
  const waveFracs = [0.18, 0.5, 0.82];
  const burstTimes = [
    ...waveFracs.map((frac) => ({ at: Math.min(0.76, 0.45 * turnDur + frac * waveSpan), frac, vx: dx, vy: dy })),
    ...waveFracs.map((frac) => ({ at: 1 + Math.min(0.62, 0.45 * turnDur + frac * waveSpan), frac, vx: -dx, vy: -dy })),
  ];

  const particleClose = { size: keys([0, 1], [0.3, 0]) };
  if (!calm) {
    for (const b of burstTimes) {
      const seg = waveSegment(b.frac, b.vx, b.vy);
      const maxLife = Math.min(0.42, Math.max(0.2, DURATION - b.at - 0.12));
      fx.sprites({
        name: 'glints',
        at: b.at,
        sprite: 'flare',
        count: (fx.p.glints * n) / burstTimes.length,
        emit: 0.08,
        life: [maxLife * 0.65, maxLife],
        from: { shape: 'line', from: seg.a, to: seg.b },
        depth: 0.25 * G,
        depthOffset: p => (p.r[3] - 0.5) * 0.45 * G,
        speed: [0.15, 0.55],
        dir: UP,
        spread: 1.5,
        size: [0.12, 0.22],
        sizeOver: bump(0.35),
        alphaOver: pix ? undefined : bump(0.4),
        color: ['core', 'accent'],
        glow: 0.9,
        close: particleClose,
      });
      fx.sprites({
        name: 'sparks',
        at: b.at,
        sprite: 'spark',
        count: (fx.p.sparks * n) / burstTimes.length,
        emit: 0.08,
        life: [maxLife * 0.72, maxLife],
        from: { shape: 'line', from: seg.a, to: seg.b },
        depth: 0.35 * G,
        depthOffset: p => (p.r[3] - 0.5) * 0.9 * G * p.u,
        dir: UP,
        spread: 1.5,
        speed: [0.55, 1.5],
        gravity: -3.5,
        drag: 1.1,
        size: [0.075, 0.125],
        aspect: [1.5, 2.5],
        sizeOver: keys([0, 0.6], [0.2, 1], [1, soft ? 0.3 : 0]),
        alphaOver: pix ? undefined : keys([0, 0], [0.15, 0.95], [1, 0]),
        color: ['accent', 'primary', 'core'],
        glow: 0.85,
        close: particleClose,
      });
    }
  }

  // Light pulses gently with each half-cycle flip wave.
  fx.light({
    name: 'light',
    pos: [0, 0],
    color: calm ? 'primary' : 'accent',
    radius: 2.3 * G,
    intensity: (u) => {
      const h = (u * 2) % 1;
      const peak = 0.5 * (turnDur + waveSpan);
      const pulse = Math.exp(-((h - peak) * (h - peak)) / 0.045);
      return (calm ? 0.25 : 0.35 + 0.65 * pulse);
    },
  });

  fx.sound('pop', { at: Math.min(0.6, 0.45 * turnDur + 0.2 * waveSpan), volume: 0.42, pitch: 1.06 });
  fx.sound('pop', { at: 1 + Math.min(0.6, 0.45 * turnDur + 0.2 * waveSpan), volume: 0.42, pitch: 0.94 });
  fx.sound('sweep', { at: 0.06, volume: 0.22 });
  fx.sound('sweep', { when: 'stop', volume: 0.35 });
}

export default defineEffect({
  id: 'ui.checker-tile-flip',
  title: 'Alternating tile flip',
  category: 'ui',
  use: 'A checkerboard of alternating square tiles flips colour back and forth in a wave; place it on a puzzle board, rhythm floor, stage tile panel or game-state marker.',
  find: {
    en: [
      'alternating square tiles flipping color',
      'checker tile flip',
      'checkerboard flip',
      'alternating tiles',
      'flipping square tiles',
      'color flipping tiles',
      'two-tone tile grid',
      'chessboard flip',
    ],
    zh: ['交替方砖翻色', '棋盘方格翻转', '方砖变色', '黑白格翻转', '交替瓷砖'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.8,
  extentMax: 3.8,
  kind: 'wave',
  objects: [],
  params: {
    grid: { default: 4, min: 2, max: 7, about: 'Tiles along each side of the square grid, rounded to a whole number.' },
    boardSize: { default: 2, min: 1.2, max: 2.8, about: 'Half the width of the tile grid, in units.' },
    gap: { default: 0.12, min: 0.05, max: 0.32, about: 'Space between neighbouring tiles, as a share of one tile.' },
    trim: { default: 0.26, min: 0.12, max: 0.42, about: 'Thickness of the accent inset border inside each tile, as a share of the tile.' },
    waveAngle: { default: 0.785, min: -3.14, max: 3.14, about: 'Direction the flip wave travels across the grid, in radians: 0 left to right, 0.785 corner to corner, 1.57 upward.' },
    stagger: { default: 0.72, min: 0, max: 1, about: 'How far apart tiles start flipping across the wave: 0 flips every tile at once, 1 sends a rolling ripple.' },
    flipSnap: { default: 0.42, min: 0.18, max: 0.65, about: 'Share of each half-cycle a tile spends turning: low is a brisk clack, high is a slow continuous roll.' },
    sparks: { default: 16, min: 0, max: 32, about: 'Sparks lifted from the turning tiles across the cycle; 0 for none.' },
    glints: { default: 14, min: 0, max: 28, about: 'Edge glints flashing along the flipping tiles; 0 for none.' },
  },
  variants: {
    arcade: {
      about: 'A punchy neon arcade grid: vivid magenta and cyan tiles snapping almost in unison with bright gold glints.',
      colors: ['#ff2d95', '#00d2ff', '#ffe14d', '#ffffff'],
      params: { grid: 4, stagger: 0.08, flipSnap: 0.22, trim: 0.2, sparks: 24, glints: 20 },
    },
    chess: {
      about: 'A classic ivory-and-slate chessboard of fine tiles flipping in a stately diagonal wave with gold trim and no sparks.',
      colors: ['#f2ede2', '#2d3142', '#e6b84c', '#ffffff'],
      params: { grid: 6, gap: 0.06, trim: 0.14, stagger: 0.9, flipSnap: 0.55 },
      parts: { sparks: { off: true } },
    },
    mosaic: {
      about: 'A dense terracotta-and-teal mosaic of wide-gapped tiles with thick amber frames sweeping left to right.',
      colors: ['#e0643b', '#1b6b78', '#ffd166', '#fff6dc'],
      params: { grid: 7, gap: 0.22, trim: 0.36, waveAngle: 0, stagger: 0.7 },
    },
    mini: {
      about: 'A compact two-by-two square marker flipping upward for a small puzzle switch or corner tile.',
      scale: 0.8,
      params: { boardSize: 1.3, grid: 2, waveAngle: 1.57, trim: 0.22, glints: 6, sparks: 6 },
    },
    bare: {
      about: 'Only the alternating square tiles turning over: no inset trim, no glints, no sparks and no light.',
      parts: { inlays: { off: true }, glints: { off: true }, sparks: { off: true }, light: { off: true } },
    },
    greyCards: {
      about: 'A grid of grey cards flips in a staggered wave from corner to corner.',
      colors: ['#b4b4b4', '#777777', '#cdcdcd', '#e4e4e4'],
      speed: 0.8,
      glow: 0,
      params: { grid: 4, boardSize: 2.3, gap: 0.11, trim: 0.12, waveAngle: -0.38, stagger: 1, flipSnap: 0.26 },
      parts: {
        tiles: { stretch: [0.72, 1] },
        inlays: { stretch: [0.72, 1] },
        glints: { off: true },
        sparks: { off: true },
        light: { off: true },
      },
    },
    panels: {
      about: 'A grid of wide dark interface panels turns inside out in a smooth rolling wave, swapping slate fronts for pale inner faces with a cool blue edge.',
      colors: ['#263445', '#e6edf5', '#4da8ff', '#ffffff'],
      speed: 0.8,
      glow: 0.85,
      params: { grid: 3, boardSize: 2.25, gap: 0.06, trim: 0.14, waveAngle: 0, stagger: 0.9, flipSnap: 0.58, sparks: 6, glints: 8 },
      parts: {
        tiles: { stretch: [1.16, 0.84] },
        inlays: { stretch: [1.16, 0.84], colors: ['#3d6f9e', '#9cc9ff', '#263445', '#ffffff'] },
      },
    },
    alternatingTargets: {
      about: 'Four square targets light up in diagonal pairs, switching back and forth on each beat.',
      colors: ['#c4ff30', '#101c2a', '#43647b', '#ecffac'],
      speed: 1.4,
      glow: 1.15,
      params: { grid: 2, boardSize: 2.3, gap: 0.32, trim: 0.24, stagger: 0, flipSnap: 0.18 },
      parts: { glints: { off: true }, sparks: { off: true }, light: { off: true } },
    },
    streaks: {
      about: 'Bright multi-colored tiles rotating in a brisk three-by-three wave that leaves long glowing color streaks across the grid.',
      colors: ['#ff3b5c', '#00c2ff', '#ffd426', '#ffffff'],
      speed: 1.35,
      density: 2,
      glow: 1.3,
      params: {
        grid: 3,
        boardSize: 1.58,
        gap: 0.1,
        trim: 0.22,
        waveAngle: 0,
        stagger: 0.72,
        flipSnap: 0.54,
        sparks: 32,
        glints: 16,
      },
      parts: {
        sparks: {
          size: 1.85,
          stretch: [0.72, 1.48],
          brightness: 1.15,
          colors: ['#00e5ff', '#ff3b5c', '#ffd426', '#ffffff'],
        },
      },
    },
    blueGlow: {
      about: 'A glowing blue checkerboard seen as light under dark floorboards: deep navy and cobalt tiles turn slowly with bright cyan seams and a strong blue halo.',
      colors: ['#1565ff', '#0a2a70', '#35d6ff', '#c9f6ff'],
      speed: 0.75,
      glow: 1.8,
      params: { grid: 5, boardSize: 2.4, gap: 0.11, trim: 0.2, waveAngle: 0.785, stagger: 0.85, flipSnap: 0.52, sparks: 6, glints: 18 },
      parts: {
        inlays: { colors: ['#35d6ff', '#9ff3ff', '#1565ff', '#c9f6ff'], glow: 1.5 },
        glints: { colors: ['#7ff4ff', '#e8ffff'], size: 1.2 },
      },
    },
    reactionWaves: {
      about: 'Red and blue checker tiles roll over in slow successive fronts sweeping left to right, like alternating red and blue reaction waves crossing the board.',
      colors: ['#ff3030', '#0080ff', '#ffd2c4', '#ffffff'],
      speed: 0.85,
      glow: 0.95,
      params: { grid: 5, boardSize: 2.2, gap: 0.07, trim: 0.16, waveAngle: 0, stagger: 1, flipSnap: 0.62, sparks: 10, glints: 16 },
      parts: {
        sparks: { colors: ['#ff5a4a', '#4da6ff', '#ffffff', '#ff3030'] },
        glints: { colors: ['#ffd6c8', '#cfe6ff'] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
