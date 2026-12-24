import { bump, clamp01, defineEffect, ease, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { heapAllocBlock, heapMemoryGrid, heapScanBar } from '../../shapes/ui-heap-memory-blocks.ts';

type Params =
  | 'sweepSpeed'
  | 'cellSize'
  | 'fitTint'
  | 'gridCols'
  | 'blockSpan'
  | 'barWidth'
  | 'snapSparks'
  | 'cellMotes';

/** Seamless 2 s sustained period (exact integer frame count in 15 fps toon and 12 fps pixel). */
const PERIOD = 2;

/** Shared builder for normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const cellS = fx.p.cellSize * k;
  const cols = Math.round(fx.p.gridCols);
  const rows = 4;
  const span = Math.min(Math.round(fx.p.blockSpan), Math.max(2, cols - 2));
  const cycles = Math.round(fx.p.sweepSpeed);
  const fitTint = fx.p.fitTint;
  const barW = fx.p.barWidth;

  // Deterministic per-play target first-fit gap column & row (guaranteed flanked by cells so the gap reads crisply!).
  const maxGapCol = Math.max(1, cols - span - 1);
  const gapCol = 1 + fx.rand.int(maxGapCol);
  const gapRow = 1 + fx.rand.int(2);

  // Shared quad half-dimensions centred at origin [0, 0] so heapGrid, incomingBlock, and scanBar scale together cleanly!
  const quadW = Math.max(1.38, 1.72 * cellS * (0.78 + 0.03 * cols));
  const quadH = Math.max(1.15, 1.38 * cellS);

  // Shared normalized uv geometry matching heapMemoryGrid (grid centred at uv.y = -0.14):
  const gridUvCenterY = -0.14;
  const chassisHalfWUv = 0.86;
  const chassisHalfHUv = 0.54;
  const innerWUv = chassisHalfWUv - 0.072;
  const innerHUv = chassisHalfHUv - 0.075;
  const cellWUv = (2 * innerWUv) / cols;
  const cellHUv = (2 * innerHUv) / rows;

  const colToUvX = (c: number): number => -innerWUv + (c / cols) * (2 * innerWUv);
  const gapCenterUvX = colToUvX(gapCol + span * 0.5);
  const gapCenterUvY = gridUvCenterY - innerHUv + ((gapRow + 0.5) / rows) * (2 * innerHUv);
  const stagingUvY = gridUvCenterY + chassisHalfHUv + cellHUv * 0.92;

  // Corresponding world coordinates for ribbons and particle emitters.
  const innerW = innerWUv * quadW;
  const innerH = innerHUv * quadH;
  const chassisHalfH = chassisHalfHUv * quadH;
  const gridWorldY = gridUvCenterY * quadH;
  const gapWorldX = gapCenterUvX * quadW;
  const gapWorldY = gapCenterUvY * quadH;
  const cellWorldW = cellWUv * quadW;

  // Seamless periodic cycle u in 0..1 (integer `cycles` per 2 s period).
  const cycleU = (u: number): number => (u * cycles) % 1;

  /** Scan bar column position in 0..cols at period time u. */
  const scanColAt = (u: number): number => {
    if (calm) return gapCol + span * 0.5;
    const c = cycleU(u);
    const targetCol = gapCol + span * 0.5;
    if (c < 0.38) return lerp(0.2, targetCol, ease.inOut(c / 0.38));
    if (c < 0.86) return targetCol;
    const r = (c - 0.86) / 0.14;
    return lerp(targetCol, 0.2, ease.inOut(r));
  };

  /** Target gap highlight focus (0..1) while scan bar pauses over the gap. */
  const gapFocusAt = (u: number): number => {
    if (calm) return 0.55;
    const c = cycleU(u);
    if (c < 0.32 || c > 0.68) return 0;
    if (c < 0.44) return ease.out((c - 0.32) / 0.12);
    if (c < 0.56) return 1;
    return 1 - ease.in((c - 0.56) / 0.12);
  };

  /** Block drop progress (0 in staging rail above .. 1 snapped cleanly into the first-fit gap). */
  const dropAt = (u: number): number => {
    if (calm) return 1;
    const c = cycleU(u);
    if (c < 0.44) return 0;
    if (c < 0.62) return ease.outBack((c - 0.44) / 0.18);
    if (c < 0.88) return 1;
    return 1 - ease.in((c - 0.88) / 0.12);
  };

  /** Steady allocation tint fill on the covered cells (0 before snap, 1 while seated). */
  const fittedAt = (u: number): number => {
    if (calm) return 1;
    const c = cycleU(u);
    if (c < 0.58) return 0;
    if (c < 0.66) return ease.out((c - 0.58) / 0.08);
    if (c < 0.88) return 1;
    return 1 - ease.in((c - 0.88) / 0.12);
  };

  /** Snap flash pulse right when the block seats into the gap (c ≈ 0.62). */
  const snapFlashAt = (u: number): number => {
    if (calm) return 0.15;
    const c = cycleU(u);
    if (c < 0.58 || c > 0.78) return 0;
    return Math.exp(-(((c - 0.62) / 0.055) ** 2));
  };

  // Sequenced release closing: overlays (scanBar, incomingBlock, scanTrail) tuck away first while heapGrid holds,
  // then heapGrid closes cleanly with both p.close and quad size reaching 0 ahead of release end!
  const overlayClose = flat
    ? { size: keys([0, 1], [0.34, 1], [0.46, 0]), p: { close: keys([0, 1], [0.34, 0]) } }
    : { size: keys([0, 1], [0.42, 0.2], [0.54, 0]), alpha: keys([0, 1], [0.38, 0]), p: { close: keys([0, 1], [0.42, 0]) } };
  const gridClose = flat
    ? { size: keys([0, 1], [0.56, 1], [0.7, 0]), p: { close: keys([0, 1], [0.24, 1], [0.56, 0]) } }
    : { size: keys([0, 1], [0.64, 0.2], [0.76, 0]), alpha: keys([0, 1], [0.56, 0]), p: { close: keys([0, 1], [0.2, 1], [0.64, 0]) } };
  const ribbonClose = {
    size: keys([0, 1], [0.36, 0]),
    alpha: keys([0, 1], [0.4, 0]),
  };
  const spriteClose = flat
    ? { size: keys([0, 1], [0.32, 0]) }
    : { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.44, 0]) };

  // ---- 1. Framed heap memory cell grid with first-fit gap & steady fit tint ----
  fx.shape(heapMemoryGrid, {
    name: 'heapGrid',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.42,
    close: gridClose,
    p: {
      cols,
      span,
      gapCol,
      gapRow,
      scanCol: scanColAt,
      gapFocus: gapFocusAt,
      fitted: fittedAt,
      fitTint,
      close: 1,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Luminous bus-rail scan-wake ribbons along the top & bottom of the heap frame ----
  const railW = Math.max(0.045, 0.068 * cellS * Math.min(barW, 1.5));
  for (const side of [-1, 1] as const) {
    const ry = gridWorldY + side * (chassisHalfH + 0.015 * cellS);
    fx.ribbon({
      name: 'scanTrail',
      path: (s, u) => {
        const sx = colToUvX(scanColAt(u)) * quadW;
        const trailLen = Math.max(0.45, innerW * 0.85);
        const x0 = Math.max(-innerW, sx - trailLen);
        return [lerp(x0, sx, s), ry];
      },
      head: 1,
      tail: 0,
      width: (u) => railW * (0.8 + 0.45 * gapFocusAt(u) + 0.55 * snapFlashAt(u)),
      taper: (s) => 0.25 + 0.75 * s,
      color: own('scanTrail') ? ['primary', 'secondary'] : flat ? 'accent' : ['secondary', 'primary', 'accent'],
      alpha: flat ? 1 : 0.9,
      glow: 0.85,
      segments: 14,
      close: ribbonClose,
    });
  }

  // ---- 3. Incoming rectangular memory block sliding down into the first-fit gap ----
  const blockHalfWUv = cellWUv * span * 0.48;
  const blockHalfHUv = cellHUv * 0.46;
  fx.shape(heapAllocBlock, {
    name: 'incomingBlock',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'accent',
    color2: 'primary',
    color3: hot('incomingBlock'),
    glow: 0.65,
    close: overlayClose,
    p: {
      bx: (u) => {
        if (calm) return gapCenterUvX;
        const drop = dropAt(u);
        const rawX = lerp(colToUvX(scanColAt(u)), gapCenterUvX, clamp01(drop * 2.5 + 0.5));
        const minX = -innerWUv + blockHalfWUv;
        const maxX = innerWUv - blockHalfWUv;
        return Math.max(minX, Math.min(maxX, rawX));
      },
      by: (u) => lerp(stagingUvY, gapCenterUvY, dropAt(u)),
      bw: blockHalfWUv,
      bh: blockHalfHUv,
      span,
      snap: snapFlashAt,
      fitTint,
      close: 1,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Thin vertical First-Fit Scanning Bar traveling left to right & pausing on the gap ----
  fx.shape(heapScanBar, {
    name: 'scanBar',
    pos: [0, 0],
    size: [quadW, quadH],
    color: 'accent',
    color2: 'primary',
    color3: hot('scanBar'),
    glow: 0.68,
    close: overlayClose,
    p: {
      sx: (u) => colToUvX(scanColAt(u)),
      beamW: (u) => 0.02 * barW * (1 - 0.25 * fittedAt(u)),
      locked: (u) => Math.max(gapFocusAt(u) * 0.85, snapFlashAt(u)),
      close: 1,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Crisp snap-lock sparks popping outward from the newly claimed gap edges ----
  // Max life 0.5 s divides the 2 s period exactly so the stream closes seamlessly.
  if (fx.p.snapSparks >= 0.5) {
    fx.sprites({
      name: 'snapSparks',
      sprite: 'spark',
      rate: fx.p.snapSparks * fx.intensity,
      life: [0.25, 0.5],
      from: { shape: 'ring', r: Math.max(0.28, cellWorldW * span * 0.48), at: [gapWorldX, gapWorldY] },
      speed: calm ? [0.35, 0.75] : [0.85, 1.95],
      drag: 3.4,
      gravity: 3.2,
      size: flat ? [0.038, 0.058] : [0.052, 0.088],
      aspect: flat ? [1.2, 1.6] : [1.8, 2.8],
      rot: pixel ? 0 : 'velocity',
      sizeOver: fall(0.32),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: own('snapSparks') ? ['primary', 'secondary'] : [hot('snapSparks'), 'primary', 'secondary'],
      glow: 0.9,
      close: spriteClose,
    });
  }

  // ---- 6. Buoyant address-glint flares rising gently off the active heap grid ----
  // Max life 1.0 s divides the 2 s period exactly so the stream closes seamlessly.
  if (fx.p.cellMotes >= 0.5) {
    fx.sprites({
      name: 'cellMotes',
      sprite: 'flare',
      rate: fx.p.cellMotes * fx.intensity,
      life: [0.5, 1.0],
      from: { shape: 'box', w: innerW * 1.9, h: innerH * 1.85, at: [0, gridWorldY] },
      speed: calm ? [0.08, 0.2] : [0.16, 0.45],
      drag: 2.0,
      gravity: -1.35,
      size: [0.072, 0.132],
      sizeOver: bump(0.38),
      ...(flat ? {} : { alphaOver: bump(0.4) }),
      spin: calm || pixel ? 0 : [-2.0, 2.0],
      color: own('cellMotes') ? ['primary', 'secondary'] : [hot('cellMotes'), 'accent'],
      glow: 0.92,
      close: spriteClose,
    });
  }

  // ---- 7. Scanning allocation light ----
  fx.light({
    name: 'light',
    pos: [0, gridWorldY],
    color: 'primary',
    intensity: (u) => 0.65 + 0.35 * Math.sin(u * cycles * TAU + 0.4) + 0.45 * snapFlashAt(u),
    radius: Math.max(2.4, quadW * 1.6),
    close: { alpha: keys([0, 1], [0.58, 0]) },
  });

  // ---- Sounds & subtle feel ----
  fx.sound('charge', { loop: true, pitch: 0.9 + 0.12 * cycles, volume: 0.55 });
  for (let i = 0; i < cycles; i += 1) {
    const snapTime = ((i + 0.62) / cycles) * PERIOD;
    fx.sound('sparkle', { at: snapTime, pitch: 1.08 + 0.06 * i, volume: 0.55 });
  }
  fx.sound('pop', { when: 'stop', volume: 0.6 });
  if (!calm) {
    fx.feel({ when: 'stop', shake: 0.04 });
  }
}

export default defineEffect({
  id: 'ui.heap-memory-blocks',
  title: 'Heap Memory Blocks',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'A thin scanning bar sweeps across a heap grid, pauses at the first wide-enough gap, and snaps an incoming memory block into a steady tint; place it on an allocation or memory HUD.',
  find: {
    en: ['heap memory', 'memory blocks', 'first fit', 'allocator scan', 'grid allocation', 'memory hud', 'block snap', 'free list'],
    zh: ['堆内存块', '内存分配', '首次适配扫描', '内存网格', '块落位'],
  },
  events: ['ui.target', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.5,
  attack: 0.2,
  extent: 2.15,
  extentMax: 3.15,
  elemental: true,
  source: 'heap-memory-blocks/heap-grid-first-fit-sweep',
  params: {
    sweepSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Complete first-fit scan and block-placement cycles per 2 s period; rounded to a whole number.',
    },
    cellSize: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall scale of each heap cell, the grid chassis and the incoming block, in units.',
    },
    fitTint: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'Intensity and warmth of the steady allocation tint filling the newly claimed cells.',
    },
    gridCols: {
      default: 8,
      min: 5,
      max: 10,
      about: 'Number of horizontal memory cells across each row of the heap grid; rounded to a whole number.',
    },
    blockSpan: {
      default: 3,
      min: 2,
      max: 4,
      about: 'Width of the incoming memory block in heap cells; rounded to a whole number.',
    },
    barWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.8,
      about: 'Thickness and glow reach of the vertical first-fit scanning bar and rail calipers.',
    },
    snapSparks: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Crisp placement sparks popped off the grid when blocks snap into gaps per second; 0 for none.',
    },
    cellMotes: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Buoyant address-glint flares rising from active heap allocations per second; 0 for none.',
    },
  },
  variants: {
    amberAlloc: {
      about: 'Warm amber-gold mainframe memory bank with chunky 6-column cells, bright fit tint and lively sparks.',
      colors: ['#ffb84d', '#8c3b16', '#fff29c', '#ffffff'],
      params: { gridCols: 6, fitTint: 1.6, blockSpan: 2, snapSparks: 28 },
    },
    fastSweep: {
      about: 'High-cadence electric cyan-magenta allocator running two first-fit scans per cycle across a wide 10-column heap.',
      colors: ['#38e8ff', '#4b2be0', '#ff4fd8'],
      speed: 1.3,
      params: { sweepSpeed: 2, gridCols: 10, blockSpan: 3, barWidth: 1.45, snapSparks: 32 },
    },
    mintKernel: {
      about: 'Crisp emerald-mint kernel slab allocator seating wide 4-cell blocks with a slender precision scan bar.',
      colors: ['#4dff88', '#145c38', '#d2ff70'],
      params: { blockSpan: 4, barWidth: 0.65, fitTint: 1.35, cellMotes: 18 },
    },
    compactHeap: {
      about: 'A small, quiet 5-column embedded heap monitor with slender calipers and no flying sparks or rising motes.',
      params: { cellSize: 0.72, gridCols: 5, blockSpan: 2, barWidth: 0.6, snapSparks: 0, cellMotes: 0 },
      volume: 0.5,
    },
    heavySlab: {
      about: 'A large, deep-violet high-capacity memory chassis with thick glowing calipers and saturated steady tint.',
      colors: ['#a78bfa', '#3b1d7a', '#ffd166'],
      speed: 0.8,
      params: { cellSize: 1.35, barWidth: 1.65, fitTint: 1.7, blockSpan: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
