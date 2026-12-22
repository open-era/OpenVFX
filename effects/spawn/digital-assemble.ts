import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { dataBlocks, dataColumn, dataGrid } from '../../shapes/digital.ts';

type Param = 'height' | 'blockSize' | 'width' | 'gridLines' | 'flyIn' | 'blocks' | 'glow' | 'sparks';

const UP = Math.PI / 2;
const DURATION = 1.2;
// Scan line climbs from floor to top over the first 0.6 s.
const SCAN_END = 0.6;
// Inner shape span inside [-1, 1] uv, keeping glow and ink cleanly inside quad borders.
const SPAN = 0.84;

function make(fx: Fx<Param>, calm: boolean): void {
  const H = fx.p.height;
  const W = fx.p.width;
  const blockSize = fx.p.blockSize;
  const gridLines = Math.round(fx.p.gridLines);
  const flyIn = fx.p.flyIn;
  const glowAmt = fx.p.glow;
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const shapeGlow = flat ? 0 : 0.76;
  const partGlow = flat ? 0 : 0.92;

  // Compute grid cell counts so snapped voxel blocks stay square in world units at any height/width/blockSize.
  const cellUnit = 0.22 * blockSize;
  const blockCols = Math.max(2, Math.min(10, Math.round(W / cellUnit)));
  const blockRows = Math.max(3, Math.min(16, Math.round(H / cellUnit)));
  const cageRows = Math.max(2, Math.min(12, Math.round(gridLines * (H / Math.max(W, 0.4)))));

  const halfW = W * 0.5;
  const halfH = H * 0.5;
  const lineW = (0.038 + 0.014 * Math.max(0, chunk - 1)) * Math.sqrt(W);

  // ---- 1. Floor wireframe grid box outlining the spawn footprint on the ground.
  // Slightly foreshortened depth so it reads cleanly as a floor pad in both flat and side-view cameras.
  const floorDur = 0.98;
  const floorW = (W * 0.68) / SPAN;
  const floorD = (W * 0.42) / SPAN;
  const floorWidth = (u: number): number => {
    if (u < 0.08) return lineW * (0.4 + 0.6 * ease.out(u / 0.08));
    if (u < 0.72) return lineW;
    return lineW * (1 - ease.in(Math.min(1, (u - 0.72) / 0.24)));
  };
  const floorReveal = (u: number): number => (u < 0.14 ? ease.outCubic(u / 0.14) : 1);

  fx.shape(dataGrid, {
    name: 'floorGrid', space: 'ground', dur: floorDur, size: [floorW, floorD],
    color: 'secondary', color2: 'core', color3: 'primary', glow: shapeGlow,
    p: {
      cols: gridLines,
      rows: gridLines,
      width: floorWidth,
      reveal: floorReveal,
      hot: keys([0, 0.9], [0.22, 0.25], [0.58, 0.68], [1, 0]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 2. Vertical wireframe cage revealed upward as the scan line climbs from 0 to H over 0.6 s.
  const cageDur = 0.96;
  const cageScanEnd = SCAN_END / cageDur;
  const cageReveal = (u: number): number => {
    if (u >= cageScanEnd) return 1;
    return calm ? ease.smooth(u / cageScanEnd) : u / cageScanEnd;
  };
  const cageWidth = (u: number): number => {
    if (u < 0.7) return lineW * 0.85;
    return lineW * 0.85 * (1 - ease.in(Math.min(1, (u - 0.7) / 0.25)));
  };

  fx.shape(dataGrid, {
    name: 'wireframe', dur: cageDur, pos: [0, halfH], size: [halfW / SPAN, halfH / SPAN],
    color: 'secondary', color2: 'core', color3: 'primary', glow: shapeGlow,
    p: {
      cols: gridLines,
      rows: cageRows,
      width: cageWidth,
      reveal: cageReveal,
      hot: keys([0, 0.95], [cageScanEnd, 1], [cageScanEnd + 0.14, 0.15], [1, 0]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 3. Digital square blocks: snapped voxel grid behind the scan line + incoming blocks flying in from around.
  const blocksDur = 0.88;
  const blocksScanEnd = (SCAN_END - 0.02) / blocksDur;
  const blockScan = (u: number): number => {
    if (u >= blocksScanEnd) return 1;
    return calm ? ease.smooth(u / blocksScanEnd) : u / blocksScanEnd;
  };
  const blockMelt = (u: number): number => {
    if (u <= blocksScanEnd) return 0;
    return ease.smooth(Math.min(1, (u - blocksScanEnd) / 0.18));
  };
  const blockWidth = (u: number): number => {
    if (u < 0.74) return 1;
    return 1 - ease.in(Math.min(1, (u - 0.74) / 0.22));
  };

  fx.shape(dataBlocks, {
    name: 'blocks', at: 0.02, dur: blocksDur, pos: [0, halfH], size: [halfW / SPAN, halfH / SPAN],
    color: 'primary', color2: 'core', color3: 'secondary', glow: flat ? 0 : 0.86,
    p: {
      cols: blockCols,
      rows: blockRows,
      scan: blockScan,
      melt: blockMelt,
      width: blockWidth,
      bloom: soft ? 1 : 0,
    },
  });

  // Incoming small square blocks flying in from the left and right flanks, accelerating inward to snap into place
  // behind the rising scan line. Lateral arcs keep blocks streaming from around the character, never underground or above top.
  if (flyIn > 0.01) {
    const tierCount = ((calm ? 0.5 : 1) * fx.p.blocks * n) / 6;
    const flyScale = 1 / Math.pow(chunk, 0.35);
    const bMin = Math.max(0.055, 0.072 * blockSize * flyScale);
    const bMax = Math.max(0.085, 0.115 * blockSize * flyScale);
    const flyRadius = halfW + 0.78 * flyIn;
    const snapPull = (u: number): number => (calm ? ease.smooth(u) : ease.in(u));
    const snapSize = flat
      ? keys([0, 0.55], [0.16, 1], [0.86, 0.92], [1, 0])
      : keys([0, 0.35], [0.18, 1], [0.86, 0.92], [1, 0]);
    const tiers = [
      { at: 0.02, y: H * 0.22, color: 'accent' as const },
      { at: 0.18, y: H * 0.5, color: ['core', 'primary'] as const },
      { at: 0.34, y: H * 0.78, color: 'accent' as const },
    ];
    for (const tier of tiers) {
      for (const side of [0, Math.PI]) {
        fx.sprites({
          name: 'blocks', sprite: 'square', at: tier.at, emit: 0.2, life: [0.22, 0.32],
          count: Math.max(2, tierCount),
          from: { shape: 'arc', r: flyRadius, a0: side - 0.52, a1: side + 0.52, at: [0, tier.y] },
          speed: 0,
          pull: { to: [0, tier.y], over: snapPull },
          size: [bMin, bMax], sizeOver: snapSize,
          alphaOver: flat ? undefined : fade(0.14, 0.16),
          color: tier.color, glow: partGlow,
        });
      }
    }
  }

  // ---- 4. Smooth luminous glow column that the snapped blocks melt into, thinning and fading cleanly by 1.10 s.
  if (glowAmt > 0.01) {
    const colStart = 0.58;
    const colDur = 0.52;
    const maxColW = Math.min(0.76, 0.54 + 0.14 * glowAmt);
    const colWidth = (u: number): number => {
      if (u < 0.18) return maxColW * ease.outCubic(u / 0.18);
      if (u < 0.32) return maxColW;
      return maxColW * (1 - ease.in(Math.min(1, (u - 0.32) / 0.62)));
    };
    const colQuadW = (halfW * (0.95 + 0.22 * glowAmt)) / SPAN;

    fx.shape(dataColumn, {
      name: 'glow', at: colStart, dur: colDur, pos: [0, halfH], size: [colQuadW, halfH / SPAN],
      color: 'primary', color2: 'core', color3: 'secondary', glow: flat ? 0 : 0.78,
      alpha: flat ? 1 : keys([0, 0.6], [0.2, 1], [0.55, 0.82], [0.95, 0]),
      p: {
        width: colWidth,
        top: 1,
        soft: soft ? 1 : 0,
        bloom: soft ? Math.min(1.15, glowAmt) : 0,
      },
    });
  }

  // ---- 5. Rising horizontal scan line climbing from y = 0 to y = H over 0.6 s, flashing at the top, then thinning out.
  const scanDur = 0.74;
  const climbEnd = SCAN_END / scanDur;
  const scanHalf = halfW * 1.18;
  const scanW = 0.11 * Math.min(1.25, 0.88 + 0.18 * chunk);

  fx.ribbon({
    name: 'scan', dur: scanDur, segments: 12,
    path: (s, u) => {
      const climb = Math.min(1, u / climbEnd);
      const y = H * (calm ? ease.smooth(climb) : climb);
      const flare = u > climbEnd ? 1 + (calm ? 0.12 : 0.38) * Math.sin(Math.min(1, (u - climbEnd) / (1 - climbEnd)) * Math.PI) : 1;
      return [(s * 2 - 1) * scanHalf * flare, y];
    },
    width: (u) => {
      if (u < 0.06) return scanW * (0.4 + 0.6 * ease.out(u / 0.06));
      if (u < climbEnd) return scanW;
      const t = Math.min(1, (u - climbEnd) / (1 - climbEnd));
      if (t < 0.3) return scanW * (1 + (calm ? 0.35 : 1.2) * ease.out(t / 0.3));
      return scanW * (calm ? 1.35 : 2.2) * (1 - ease.in((t - 0.3) / 0.7));
    },
    taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.5,
    color: ['accent', 'core', 'accent'],
    alpha: 1,
    glow: flat ? 0 : 1,
  });

  // ---- 6. Top scan-line flash drawn on top of the column right at y = H when assembly completes (0.58 s).
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: 0.57, dur: 0.24, pos: [0, H], size: [W * 1.15, 0.5 * Math.sqrt(H)],
      color: 'accent', color2: 'core', glow: 1,
      alpha: calm ? keys([0, 0], [0.35, 0.52], [1, 0]) : keys([0, 0], [0.18, 0.88], [1, 0]),
      p: { radius: 0.9, power: 1.8 },
    });
  }
  fx.sprites({
    name: 'flash', sprite: 'flare', at: 0.58, count: calm ? 1 : 3, emit: calm ? 0 : 0.04, life: [0.16, 0.22],
    from: { shape: 'line', from: [-halfW * 0.75, H], to: [halfW * 0.75, H] }, speed: 0,
    size: [0.2 * Math.sqrt(W), 0.34 * Math.sqrt(W)],
    sizeOver: keys([0, 0.3], [0.25, 1], [1, 0]),
    rot: 0,
    alphaOver: flat ? undefined : fade(0.15, 0.45),
    color: 'accent', glow: partGlow,
  });

  // ---- 7. Crisp digital sparks lifting off the rising scan line and top flash under real buoyant gravity.
  if (fx.p.sparks >= 1) {
    const sparkScale = 1 / Math.pow(chunk, 0.35);
    const sparkSize = flat
      ? keys([0, 0.5], [0.15, 1], [0.75, 0.75], [1, 0])
      : keys([0, 0.35], [0.16, 1], [0.75, 0.7], [1, 0]);

    // Telemetry sparks lifted as the scan line climbs.
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.06, emit: 0.52, life: [0.22, 0.34],
      count: (calm ? 0.5 : 1) * fx.p.sparks * 0.65 * n,
      from: { shape: 'box', w: W * 1.05, h: H * 0.85, at: [0, halfH] },
      dir: UP, spread: 0.45, speed: [0.25, 0.65], gravity: -2.4, drag: 1.4,
      size: [0.05 * sparkScale, 0.08 * sparkScale], aspect: [1.5, 2.4],
      sizeOver: sparkSize, alphaOver: flat ? undefined : fade(0.12, 0.35),
      color: 'accent', glow: partGlow,
    });

    // Crisp burst of upward digital sparks at the top scan flash.
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.59, emit: 0.06, life: [0.22, 0.38],
      count: Math.max(2, (calm ? 0.45 : 1) * fx.p.sparks * 0.5 * n),
      from: { shape: 'line', from: [-halfW, H], to: [halfW, H] },
      dir: UP, spread: 1.4, speed: calm ? [0.2, 0.5] : [0.4, 1.05], gravity: -2.2, drag: 2.2,
      size: [0.052 * sparkScale, 0.085 * sparkScale], aspect: [1.6, 2.6],
      sizeOver: sparkSize, alphaOver: flat ? undefined : fade(0.1, 0.38),
      color: 'accent', glow: partGlow,
    });
  }

  // ---- Dynamic light following the digital assembly & top flash.
  fx.light({
    name: 'light', dur: 1.1, pos: [0, halfH], color: 'primary', radius: 2.6 * W + 1.4,
    intensity: keys([0, 0], [0.12, 0.85 * n], [0.5, 1.3 * n], [0.56, 1.95 * n], [0.74, 1.0 * n], [1, 0]),
  });

  // ---- Camera feel & digital sound sequence.
  if (!calm) {
    fx.feel({ at: 0.59, shake: 0.14, zoom: 0.02 });
  }
  fx.sound('rise', { at: 0, pitch: 1.25, volume: 0.5 });
  fx.sound('zap', { at: 0.58, pitch: 1.35, volume: 0.48 });
  fx.sound('sparkle', { at: 0.62, pitch: 1.2, volume: 0.45 });
}

export default defineEffect({
  id: 'spawn.digital-assemble',
  title: 'Digital assemble',
  category: 'spawn',
  kind: 'debris',
  objects: [],
  use: 'A character or object is rebuilt from digital data: a floor wireframe and rising scan line snap square blocks into place from the bottom up, then melt into a fading glow. Play it at their feet.',
  find: {
    en: ['digital assemble', 'digital spawn', 'wireframe rebuild', 'hologram spawn', 'voxel spawn', 'data materialize', 'cyber teleport', 'scan rebuild'],
    zh: ['数字重构', '数据生成', '全息组装', '方块重塑', '扫描生成', '数字传送'],
  },
  events: ['spawn', 'teleport.in'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  center: [0, 0.9],
  // At height 3.4, width 1.8, blockSize 1.6, flyIn 1.6, glow 1.5 the top sparks and column reach ~3.55 units from center.
  extentMax: 3.85,
  elemental: true,
  source: 'teleportation/wireframe-rebuild',
  params: {
    height: { default: 2, min: 1.1, max: 3.4, about: 'Height of the assembled column in units; 2 fits a standing character.' },
    blockSize: { default: 1, min: 0.55, max: 1.6, about: 'Size of the square data blocks snapping into place, as a multiple of their usual size.' },
    width: { default: 1.1, min: 0.6, max: 1.8, about: 'Width of the floor wireframe box and assembled column in units.' },
    gridLines: { default: 4, min: 2, max: 8, about: 'Number of wireframe grid divisions across the box; rounded to a whole number.' },
    flyIn: { default: 1, min: 0, max: 1.6, about: 'How far around the box incoming square blocks fly in from; 0 keeps only the inner grid.' },
    blocks: { default: 36, min: 8, max: 72, about: 'Number of incoming square blocks flying in from around to snap behind the scan line.' },
    glow: { default: 1, min: 0, max: 1.5, about: 'Width and strength of the smooth glow column the blocks melt into; 0 for none.' },
    sparks: { default: 14, min: 0, max: 36, about: 'Number of rising digital sparks lifted off the scan line and top flash; 0 for none.' },
  },
  variants: {
    hologram: {
      about: 'A tall cyan-blue hologram projection: fine micro-blocks, dense wireframe grid and a bright lingering glow.',
      colors: ['#36e2ff', '#1652cc', '#b8f7ff'],
      params: { height: 2.7, width: 1.25, blockSize: 0.65, gridLines: 7, blocks: 52, glow: 1.35 },
    },
    matrix: {
      about: 'A green terminal code rebuild: tall emerald wireframe with crisp lime data blocks and heavy rising sparks.',
      colors: ['#29f27a', '#0c6b36', '#d8ff4d'],
      params: { height: 2.5, blockSize: 0.8, gridLines: 6, sparks: 32, flyIn: 1.35 },
    },
    cyber: {
      about: 'A bold magenta-and-cyan cyber teleport: wide chunky voxel blocks snapping in rapidly from far out.',
      colors: ['#ff38b8', '#5e14b8', '#3cf0ff'],
      speed: 1.28,
      params: { width: 1.5, blockSize: 1.4, blocks: 54, flyIn: 1.45, sparks: 24 },
    },
    compact: {
      about: 'A small item or drone spawn: short tight wireframe box with crisp blocks and no final glow column.',
      params: { height: 1.15, width: 0.72, blockSize: 0.85, gridLines: 3, blocks: 18, glow: 0, sparks: 8 },
    },
    amber: {
      about: 'A warm amber industrial fabricator: slower, heavy golden-orange blocks assembling inside a broad cage.',
      colors: ['#ffa928', '#9c3c08', '#fff078'],
      speed: 0.8,
      params: { width: 1.45, blockSize: 1.3, gridLines: 5, glow: 1.2, sparks: 18 },
    },
    crateScan: {
      about: 'A precise violet inspection scan that sweeps a wide solid crate, revealing the fine wireframe mesh as it climbs with no glow column.',
      colors: ['#b46bff', '#41208f', '#f0e2ff'],
      speed: 0.85,
      params: { height: 1.8, width: 1.8, blockSize: 1.05, gridLines: 8, flyIn: 0, blocks: 8, glow: 0, sparks: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
