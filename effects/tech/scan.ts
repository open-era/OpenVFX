import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { scanBeam, scanFrame, scanGrid, scanPing } from '../../shapes/scan.ts';

type Param = 'area' | 'direction' | 'gridSize' | 'radial' | 'band' | 'pingSize' | 'motes' | 'sweepTime';

const DURATION = 1.35;
// Inner active radius of the scan shapes inside their quads, leaving margin so soft glow never clips a quad border.
const INNER = 0.84;

/**
 * Scanner sweep. `calm` is the reduced-motion version: steadier low-contrast sweep, gentle grid reveal,
 * calm target diamond ping, fewer motes and no camera shake.
 */
function scan(fx: Fx<Param>, calm: boolean): void {
  const area = fx.p.area;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const isRadial = fx.p.radial >= 0.5;
  const radialFlag = isRadial ? 1 : 0;
  const dir = isRadial ? 0 : fx.p.direction;
  const sweepDur = fx.p.sweepTime;
  const trailSec = 0.4;
  const gridDur = Math.min(DURATION - 0.05, sweepDur + trailSec);
  const sweepU = sweepDur / gridDur;
  const quad = area / INNER;
  const cells = Math.round(fx.p.gridSize);
  const soft = fx.look.edge > 0.2;
  const space = isRadial ? 'ground' : 'view';

  // Target point for the final diamond ping: follows live handle.aim() clamped inside the scan area, or [0, 0].
  const pingPos = (): Vec2 => {
    const t = fx.target;
    if (!t) return [0, 0];
    const lim = area * 0.82;
    return [Math.max(-lim, Math.min(lim, t[0])), Math.max(-lim, Math.min(lim, t[1]))];
  };

  // ---- 1. Revealed thin tech grid lighting up over everything the scanner passes and fading over 0.4 s.
  fx.shape(scanGrid, {
    name: 'grid',
    space,
    at: 0,
    dur: gridDur,
    size: quad,
    rot: dir,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    alpha: soft ? keys([0, 1], [0.94, 1], [1, 0]) : keys([0, 1], [0.95, 1], [1, 0]),
    glow: soft ? 0.78 : 0.14,
    p: {
      front: keys([0, 0.02], [sweepU, 1.02], [1, 1.02]),
      fade: keys([0, 1], [sweepU, 1], [0.93, 0], [1, 0]),
      cells,
      radial: radialFlag,
      gain: calm ? 0.72 : 1,
    },
  });

  // ---- 2. Subtle tactical corner brackets (or radial compass ticks) framing the scanned zone.
  const frameDur = Math.min(DURATION - 0.08, sweepDur + 0.28);
  const frameW = (soft ? 0.024 : 0.03 * Math.sqrt(fx.look.chunk)) * (calm ? 0.85 : 1);
  fx.shape(scanFrame, {
    name: 'frame',
    space,
    at: 0,
    dur: frameDur,
    size: quad,
    rot: dir,
    color: 'core',
    color2: 'accent',
    alpha: soft ? keys([0, 0.2], [0.1, 0.85], [0.78, 0.75], [1, 0]) : keys([0, 1], [0.92, 1], [1, 0]),
    glow: soft ? 0.75 : 0.12,
    p: {
      width: keys([0, frameW * 0.4], [0.1, frameW], [0.78, frameW], [0.94, 0], [1, 0]),
      radial: radialFlag,
      open: keys([0, 0.2], [0.12, 1], [0.8, 1], [0.95, 0.1], [1, 0]),
    },
  });

  // ---- 3. Bright leading scanline (or expanding floor ring) with its soft trailing band crossing in sweepTime s.
  fx.shape(scanBeam, {
    name: 'beam',
    space,
    at: 0,
    dur: sweepDur,
    size: quad,
    rot: dir,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    alpha: soft ? 1 : keys([0, 1], [0.92, 1], [1, 0]),
    glow: soft ? 0.95 : 0.22,
    p: {
      pos: ramp(0.02, 1, ease.linear),
      band: fx.p.band,
      radial: radialFlag,
      gain: keys([0, 0.35], [0.08, 1], [0.88, 1], [1, 0]),
      bloom: soft ? (calm ? 0.55 : 0.9) : 0,
    },
  });

  // ---- 4. Crisp data motes lifting gently off the scanned surface while the beam crosses.
  if (fx.p.motes >= 1) {
    fx.sprites({
      name: 'motes',
      space,
      sprite: 'mote',
      at: 0.04,
      count: fx.p.motes * n,
      emit: Math.max(0.2, sweepDur * 0.82),
      life: [0.24, Math.min(0.42, Math.max(0.26, DURATION - sweepDur - 0.1))],
      from: isRadial ? { shape: 'disc', r: area * 0.82 } : { shape: 'box', w: area * 1.55, h: area * 1.55 },
      dir: Math.PI / 2,
      spread: 0.65,
      speed: [0.22, 0.75],
      drag: 1.8,
      gravity: -0.65,
      size: [0.048, 0.082],
      sizeOver: keys([0, 0.2], [0.2, 1], [0.75, 0.8], [1, 0]),
      alphaOver: soft ? fade(0.15, 0.35) : keys([0, 1], [0.82, 1], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.95 : 0.2,
    });
  }

  // ---- 5. Small target diamond ping at the end of the sweep with a crisp hollow diamond echo.
  const pingAt = Math.max(0.2, sweepDur - 0.02);
  const pingDur = Math.min(0.42, DURATION - pingAt - 0.04);
  const pingQuad = fx.p.pingSize * (soft ? 1.65 : 1.95) * Math.min(1.25, 0.85 + 0.15 * k);
  fx.shape(scanPing, {
    name: 'ping',
    at: pingAt,
    dur: pingDur,
    pos: pingPos,
    size: pingQuad,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: soft ? keys([0, 0.95], [0.65, 0.9], [1, 0]) : keys([0, 1], [0.86, 1], [1, 0]),
    glow: soft ? 1 : 0.25,
    p: {
      core: keys([0, 0.1], [0.16, 0.38], [0.64, 0.3], [0.92, 0], [1, 0]),
      echo: ramp(0.26, 0.88, ease.outCubic),
      echoWidth: keys([0, 0.12], [0.25, 0.1], [0.88, 0], [1, 0]),
      bloom: soft ? (calm ? 0.55 : 0.92) : 0,
    },
  });

  // ---- 6. Light, light tactile feel and sweep + soft target-beep sounds.
  fx.light({
    name: 'light',
    at: 0,
    dur: DURATION - 0.08,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0.3], [0.15, 0.9], [sweepDur / DURATION, 1.35], [1, 0]),
    radius: area * 2.4,
  });

  if (!calm) {
    fx.feel({ at: pingAt, shake: 0.04 });
  }
  fx.sound('sweep', { at: 0, pitch: 1.08, volume: 0.6 });
  fx.sound('sparkle', { at: pingAt, pitch: 1.48, volume: 0.52 });
}

export default defineEffect({
  id: 'tech.scan',
  title: 'Scanner sweep',
  category: 'tech',
  kind: 'sweep',
  objects: ['frame'],
  use: 'A scanner sweeps across an area or a body, revealing a fading grid and pinging a small diamond on the target at the end. Play it over the scanned zone or character.',
  find: {
    en: ['scanner sweep', 'scan', 'radar sweep', 'sonar ping', 'area scan', 'biometric scan', 'grid scan', 'sensor pulse', 'tactical scan'],
    zh: ['扫描', '雷达扫描', '扫描波', '网格扫描', '探测脉冲', '生物扫描'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  // At area 3.4, quad half-size is 4.05 (reaching up to ~5.7 diagonally in random takes, within 4.6 x 1.3 = 5.98).
  extentMax: 4.6,
  elemental: true,
  params: {
    area: { default: 1.8, min: 0.8, max: 3.4, about: 'Half-size of the scanned area in units; 1.8 covers a character and its immediate surroundings.' },
    direction: { default: 0, min: -3.14, max: 3.14, about: 'Angle of the linear sweep in radians: 0 sweeps left to right, 1.57 bottom to top, -1.57 top to bottom.' },
    gridSize: { default: 6, min: 3, max: 12, about: 'Number of grid cells across the scanned area: 3 is a coarse tactical mesh, 12 a fine biometric grid.' },
    radial: { default: 0, min: 0, max: 1, about: 'Sweep mode: below 0.5 a bright line sweeps across the area; 0.5 or above a ring spreads out across the floor.' },
    band: { default: 0.24, min: 0.08, max: 0.5, about: 'Width of the soft trailing light band behind the bright scan line, as a share of the area.' },
    pingSize: { default: 0.42, min: 0.18, max: 0.85, about: 'Half-size of the target diamond ping that flashes at the end of the sweep, in units.' },
    motes: { default: 12, min: 0, max: 30, about: 'Number of crisp data motes lifting off the scanned surface as the beam passes; 0 leaves pure lines.' },
    sweepTime: { default: 0.8, min: 0.45, max: 0.92, about: 'Seconds the scan line takes to cross the area before the target diamond pings.' },
  },
  variants: {
    floorRadar: {
      about: 'A radial floor pulse: a crisp green sonar ring spreading across the ground with a coarse tactical grid and bold diamond ping.',
      colors: ['#38f28d', '#147a4c', '#c9ffe0', '#ffffff'],
      params: { radial: 1, area: 2.6, gridSize: 5, band: 0.28, pingSize: 0.55 },
    },
    biometric: {
      about: 'A vertical top-to-bottom body scan: a fine cyan-white high-density mesh sweeping downward over a single character.',
      colors: ['#47e8ff', '#1e6bd6', '#d9faff', '#ffffff'],
      params: { direction: -1.57, area: 1.35, gridSize: 11, band: 0.18, motes: 18 },
    },
    threatDetect: {
      about: 'A hostile security sweep: a fast crimson-amber scan with a wide trailing band, large target lock ping and no corner frame.',
      colors: ['#ff3b4e', '#8f1428', '#ffcf6b', '#fff4e0'],
      params: { sweepTime: 0.55, band: 0.42, pingSize: 0.72, gridSize: 8 },
      parts: { frame: { off: true } },
    },
    sonar: {
      about: 'A wide-area deep-space radial ping: a slow violet-blue expanding ring across a broad floor zone with pure grid lines and no motes.',
      colors: ['#7c6dff', '#2c2280', '#c8c2ff', '#ffffff'],
      speed: 0.8,
      params: { radial: 1, area: 3.1, gridSize: 8, motes: 0 },
      parts: { motes: { off: true } },
    },
    quickScan: {
      about: 'A rapid tactical check: a compact, brisk diagonal sweep with minimal grid lines and a tight, crisp target ping.',
      speed: 1.35,
      params: { area: 1.15, direction: 0.78, gridSize: 4, sweepTime: 0.5, motes: 6 },
    },
    pageScan: {
      about: 'A document page scanner: a pale grey-white sensor strip with a narrow trailing glow sliding steadily downward over a clean paper-like grid, with no frame, motes or target ping.',
      colors: ['#eceff1', '#7e858a', '#f4f6f7', '#ffffff'],
      speed: 0.85,
      params: { direction: -1.57, area: 1.5, gridSize: 8, band: 0.14, motes: 0, sweepTime: 0.9 },
      parts: { frame: { off: true }, motes: { off: true }, ping: { off: true } },
      sounds: { sparkle: false },
    },
    fingerprint: {
      about: 'A fingerprint-reader pad: a fine amber grid drawing in radially across the ground from the centre as a slow ring traces outward, with a small tidy target ping and no frame or motes.',
      colors: ['#ffc24a', '#a85f14', '#ffe9b8', '#ffffff'],
      speed: 0.9,
      params: { radial: 1, area: 1.45, gridSize: 12, band: 0.14, pingSize: 0.3, motes: 0, sweepTime: 0.92 },
      parts: { frame: { off: true }, motes: { off: true } },
    },
  },
  build(fx) {
    scan(fx, false);
  },
  reduced(fx) {
    scan(fx, true);
  },
});
