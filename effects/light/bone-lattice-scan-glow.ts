import { bump, clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  boneLatticeGrid,
  boneLatticeNodes,
  latticeFrame,
  latticeScanBar,
} from '../../shapes/light-bone-lattice-scan-glow.ts';

type Param = 'barSpeed' | 'barWidth' | 'glowTail' | 'gridCells' | 'panelWidth' | 'nodeGlow' | 'motes';

// Three-second loop: 45 frames at 15 fps (toon), 36 frames at 12 fps (pixel) — clean integer sweeps with zero stutter.
const PERIOD = 3;
const OPEN = 0.24;
const RELEASE = 0.54;

/**
 * Shared builder for the bone-lattice scan sweep. `calm` is the reduced-motion version: the scan bar holds still near
 * the centre of the illuminated lattice without rapid sweeps or jitter, while a gentle glow and sparse calm motes
 * preserve full clinical readability and sounds.
 */
function buildLatticeScan(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { barSpeed, barWidth, glowTail, gridCells, panelWidth, nodeGlow, motes } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const sweeps = calm ? 0 : Math.max(1, Math.round(barSpeed));
  const cells = Math.max(3, Math.round(gridCells));
  const phase = calm ? 0.42 : fx.rand.next();

  // Quad dimensions: shapes sit safely inside 0.82 of the quad so glow halos never clip the quad edges.
  const halfW = panelWidth * 0.5 * k;
  const halfH = halfW * 0.64;
  const quadW = halfW / 0.80;
  const quadH = halfH / 0.70;

  // Clean shrink-out close curves over the release (e = 0 at stop, 1 at end), finishing cleanly by e = 0.68.
  const closeScale = keys([0, 1], [0.14, 1.02], [0.68, 0], [1, 0]);
  const closeAlpha = flat ? 1 : keys([0, 1], [0.40, 1], [0.70, 0], [1, 0]);
  const introPhase = (u: number): number => phase + sweeps * (u - 1) * (OPEN / PERIOD);
  const introOpen = (u: number): number => 0.25 + 0.75 * ease.outCubic(u);

  // 1. Scanner outer frame with corner registration brackets and sweep-tracking ticks.
  fx.shape(latticeFrame, {
    name: 'frame',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('frame') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: { sweeps: 0, phase: introPhase, tail: glowTail, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha },
  });
  fx.shape(latticeFrame, {
    name: 'frame',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('frame') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: { sweeps, phase, tail: glowTail, open: 1 },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // 2. Pale clinical bone-lattice grid whose crossed lines brighten behind the gliding scan bar.
  fx.shape(boneLatticeGrid, {
    name: 'latticeGrid',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('latticeGrid') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.65 : 0,
    p: { cells, sweeps: 0, phase: introPhase, tail: glowTail, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha },
  });
  fx.shape(boneLatticeGrid, {
    name: 'latticeGrid',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('latticeGrid') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.65 : 0,
    p: { cells, sweeps, phase, tail: glowTail, open: 1 },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // 3. Lattice intersection nodes that brighten and swell as each column is crossed.
  fx.shape(boneLatticeNodes, {
    name: 'latticeNodes',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('latticeNodes'),
    alpha: 1,
    glow: soft ? 0.85 : 0,
    p: { cells, sweeps: 0, phase: introPhase, tail: glowTail, nodeSize: nodeGlow, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha },
  });
  fx.shape(boneLatticeNodes, {
    name: 'latticeNodes',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('latticeNodes'),
    alpha: 1,
    glow: soft ? 0.85 : 0,
    p: { cells, sweeps, phase, tail: glowTail, nodeSize: nodeGlow, open: 1 },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // 4. The cool-white vertical scan bar gliding left-to-right and wrapping cleanly without a jump.
  fx.shape(latticeScanBar, {
    name: 'scanBar',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: hot('scanBar'),
    alpha: 1,
    glow: soft ? 0.95 : 0,
    p: { sweeps: 0, phase: introPhase, width: barWidth, tail: glowTail, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha, p: { width: keys([0, 1], [0.46, 0]) } },
  });
  fx.shape(latticeScanBar, {
    name: 'scanBar',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: hot('scanBar'),
    alpha: 1,
    glow: soft ? 0.95 : 0,
    p: { sweeps, phase, width: barWidth, tail: glowTail, open: 1 },
    close: { size: closeScale, alpha: closeAlpha, p: { width: keys([0, 1], [0.46, 0]) } },
  });

  fx.light({
    name: 'scanBar',
    color: 'accent',
    intensity: (u) => 0.9 + 0.25 * Math.cos(u * TAU * Math.max(1, sweeps)),
    radius: (1.8 + halfW * 1.1) * k,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // 5. Sleek top and bottom rail tracking ribbons gliding cleanly across the lattice border.
  const railY = halfH * 0.98;
  const railW = (0.045 + 0.025 * barWidth) * k;
  const segSpan = clamp01(0.14 + glowTail * 0.42);
  for (const side of [1, -1]) {
    const railPath = (s: number, u: number): [number, number] => {
      const scanPos = ((u * sweeps + phase) % 1 + 1) % 1;
      const xFrac = clamp01(scanPos - (1 - s) * segSpan);
      return [lerp(-halfW * 0.96, halfW * 0.96, xFrac), side * railY];
    };
    fx.ribbon({
      name: 'scanTicks',
      at: OPEN,
      path: railPath,
      width: (u) => {
        // Taper ribbon smoothly to 0 right as the tracking bar crosses the far edge so the wrap is invisible.
        const scanPos = ((u * sweeps + phase) % 1 + 1) % 1;
        const edgeFade = Math.min(clamp01(scanPos / 0.08), clamp01((1 - scanPos) / 0.08));
        return railW * (calm ? 1 : edgeFade);
      },
      taper: (s) => Math.sin(s * Math.PI),
      color: own('scanTicks') ? ['secondary', 'primary', 'primary'] : ['secondary', 'accent', 'core'],
      alpha: flat ? 1 : 0.9,
      glow: soft ? 0.85 : 0.25,
      segments: 16,
      // Drop alpha to 0 right after width reaches 0 at e = 0.42 so zero-width ribbon triangles stop emitting cleanly.
      close: { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 1], [0.44, 0], [1, 0]) },
    });
  }

  // 6. Calm luminous calibration motes drifting gently upward across the lattice field under real buoyant gravity.
  // Longest life (1.0 s) divides PERIOD (3 s) cleanly so the stream wraps seamlessly.
  if (motes >= 1) {
    fx.sprites({
      name: 'scanMotes',
      sprite: 'mote',
      rate: motes * (calm ? 0.55 : 1) * fx.intensity,
      life: [0.5, 1.0],
      from: { shape: 'box', w: halfW * 1.75, h: halfH * 1.55 },
      dir: Math.PI * 0.5,
      spread: 0.9,
      speed: [0.18 * k, 0.55 * k],
      drag: 2.4,
      // Real negative buoyant gravity lifts motes smoothly across the scan field; gravity: 0 noticeably alters drift.
      gravity: -2.2 * k,
      wobble: { amp: 0.04 * k, freq: 1.8 },
      size: [0.048 * k, 0.082 * k],
      sizeOver: keys([0, 0.25], [0.22, 1], [0.76, 0.85], [1, 0]),
      alphaOver: flat ? 1 : bump(0.35),
      color: own('scanMotes') ? ['primary', 'secondary'] : [hot('scanMotes'), 'accent', 'primary'],
      glow: soft ? 0.88 : 0,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
  }

  // Calm clinical hum and smooth sweep chime.
  fx.sound('charge', { loop: true, pitch: 1.12 + 0.1 * Math.max(1, Math.round(barSpeed)), volume: 0.36 });
  fx.sound('sweep', { at: 0.04, pitch: 1.2, volume: 0.42 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.08, volume: 0.4 });
  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.025 });
  }
}

export default defineEffect({
  id: 'light.bone-lattice-scan-glow',
  title: 'Bone Lattice Scan Glow',
  category: 'light',
  kind: 'sweep',
  objects: ['frame'],
  use: 'A cool-white scan bar glides evenly across a pale framed lattice grid, brightening each crossed line and joint with a seamless repeating sweep.',
  find: {
    en: ['bone lattice scan glow', 'scan bar', 'grid sweep', 'clinical scan', 'lattice glow', 'hologram grid', 'telemetry sweep'],
    zh: ['骨晶格扫描光', '扫描条', '网格扫光', '晶格发光', '临床扫描', '全息网格'],
  },
  events: ['ui.target', 'objective', 'buff.luck'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.24,
  release: RELEASE,
  extent: 2.1,
  // At panelWidth 4.0, quad half-width is 2.5 units with motes drifting inside 2.85 units.
  extentMax: 2.9,
  elemental: true,
  source: 'bone-lattice-scan-glow/lattice-scanbar-left-right-sweep',
  params: {
    barSpeed: { default: 2, min: 1, max: 4, about: 'Complete left-to-right scan sweeps per 3 s loop; rounded to a whole number so the sweep wraps with no jump.' },
    barWidth: { default: 1, min: 0.45, max: 2.1, about: 'Width of the gliding cool-white scanning bar across the lattice.' },
    glowTail: { default: 0.36, min: 0.12, max: 0.68, about: 'Share of the grid width behind the scan bar where crossed lattice lines and nodes stay brightened.' },
    gridCells: { default: 6, min: 3, max: 10, about: 'Number of lattice columns across the framed grid; rounded to a whole number.' },
    panelWidth: { default: 2.7, min: 1.7, max: 4.0, about: 'Horizontal width of the framed bone-lattice scan panel in units.' },
    nodeGlow: { default: 1, min: 0.35, max: 1.9, about: 'Size and prominence of the diamond intersection nodes flaring as the scan bar passes.' },
    motes: { default: 12, min: 0, max: 28, about: 'Rate of calm luminous calibration motes drifting upward across the scan field per second; 0 for none.' },
  },
  variants: {
    clinicalBone: {
      about: 'A cool radiographic bone-white and ice-cyan lattice with fine grid cells, sharp nodes and a calm slow sweep.',
      colors: ['#cfe9ff', '#5c7c99', '#8cf6ff', '#ffffff'],
      params: { barSpeed: 1, barWidth: 0.72, glowTail: 0.44, gridCells: 8, nodeGlow: 1.35 },
    },
    amberLockdown: {
      about: 'A warm amber diagnostic sweep with a broad scanning beam, lingering afterglow tail and dense rising motes.',
      colors: ['#ffb347', '#8c4414', '#ffe58f', '#fff9db'],
      params: { barSpeed: 3, barWidth: 1.75, glowTail: 0.62, motes: 24 },
    },
    blueprintWide: {
      about: 'A wide cobalt-blue architectural lattice scanning briskly with fine divisions and zero floating motes.',
      colors: ['#4fa3ff', '#163d73', '#9be8ff', '#eaf8ff'],
      params: { panelWidth: 3.75, gridCells: 9, barSpeed: 4, barWidth: 0.85, motes: 0 },
    },
    emeraldRadar: {
      about: 'A compact bio-emerald telemetry grid with chunky cells, prominent diamond joints and a long phosphor wake.',
      colors: ['#49e08a', '#166642', '#b8ffcf', '#f0fff5'],
      params: { panelWidth: 2.0, gridCells: 4, glowTail: 0.64, nodeGlow: 1.75, barWidth: 1.45 },
    },
  },
  build(fx) {
    buildLatticeScan(fx, false);
  },
  reduced(fx) {
    buildLatticeScan(fx, true);
  },
});
