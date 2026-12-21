import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  hotBasin,
  sensorLamps,
  sensorPools,
  sensorProbes,
  steamBank,
} from '../../shapes/water-submerged-sensor-lights.ts';

type Params =
  | 'probes'
  | 'probeSpan'
  | 'probeHeight'
  | 'probeWidth'
  | 'lampSize'
  | 'chaseCycles'
  | 'pulseDepth'
  | 'basinRadius'
  | 'causticCells'
  | 'flowCycles'
  | 'bubbleRate'
  | 'bubbleSize'
  | 'steamDensity'
  | 'steamHeight';

/** Three seconds: 45 drawings at 15 fps (toon) and 36 at 12 fps (pixel), so the stepped loop never stutters. */
const PERIOD = 3;
/** Seconds the incoming power-down shrink takes after stop(). */
const RELEASE = 0.6;
const UP = Math.PI / 2;

/** Shared builder for the normal and calm (reduced-motion) plays so their shapes never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    probes, probeSpan, probeHeight, probeWidth, lampSize, chaseCycles, pulseDepth,
    basinRadius, causticCells, flowCycles, bubbleRate, bubbleSize, steamDensity, steamHeight,
  } = fx.p as Record<Params, number>;
  // A game's intensity scales how many sensor probes stand in the basin, within the row's room.
  const n = Math.max(2, Math.min(6, Math.round(probes * (0.55 + 0.45 * fx.intensity))));
  const soft = fx.look.edge > 0.2;
  const cycles = calm ? 0 : Math.max(1, Math.round(chaseCycles));
  const flow = calm ? 0 : Math.max(0, Math.round(flowCycles));
  const steamCycles = Math.max(1, flow);
  const phase = fx.rand.range(0, TAU);

  // Probe geometry (must match the sensorProbes / sensorLamps shaders).
  const h = probeHeight;
  const hr = 0.54 * probeWidth;
  const hy = Math.min(0.70 * h, 0.86 * h - hr);
  // Room around the row so the drawing stays clear of the quad border, even on chunky pixel art.
  const probeHalfW = probeSpan + probeWidth + 0.12;
  const probeHalfH = 0.5 * h + 0.12;
  const lampRoom = lampSize * 1.8;
  const lampHalfW = probeSpan + lampRoom;

  // Floor light pool each lamp casts around its probe base.
  const poolR = lampSize * 2.45;
  const poolHalfW = probeSpan + poolR * 1.5;
  const poolHalfH = poolR * 1.5;

  // Ground basin and steam column.
  const basinHalf = basinRadius * 1.12;
  const steamW = basinRadius * 0.72;
  const steamHalfH = steamHeight * 0.5;
  const steamLift = 0.35;

  const closeShape = { size: keys([0, 1], [0.28, 0.88], [0.68, 0]) };
  const closeRig = { size: keys([0, 1], [0.26, 0.88], [0.62, 0]) };
  const closeSteam = { size: keys([0, 1], [0.30, 0.86], [0.70, 0]) };
  const closePuff = { size: keys([0, 1], [0.34, 0]) };

  // ---- 1. Hot-water basin floor: warm wash, rippling caustic web and bright rim (`water`, ground)
  fx.shape(hotBasin, {
    name: 'water',
    space: 'ground',
    pos: [0, 0],
    dur: PERIOD,
    size: basinHalf,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    p: { cells: causticCells, cycles: flow, width: 0.042, warp: 1, radius: 0.84 },
    close: closeShape,
  });

  // ---- 2. Light pools cast on the basin floor around the probes (`pools`, ground)
  fx.shape(sensorPools, {
    name: 'pools',
    space: 'ground',
    pos: [0, 0],
    dur: PERIOD,
    size: [poolHalfW, poolHalfH],
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.5 : 0,
    p: { count: n, span: probeSpan, pool: poolR, cycles, depth: pulseDepth, phase },
    close: closeShape,
  });

  // ---- 3. Rising steam bank over the water (`steam`, 3D volume with its ordinary fallback shape)
  fx.volume({
    name: 'steam',
    material: 'water',
    fallback: steamBank,
    dur: PERIOD,
    pos: [0, steamLift + steamHalfH],
    size: [steamW, steamHalfH],
    thickness: 0.5,
    density: 1,
    turbulence: 1,
    flow: 0.8,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.18 : 0,
    p: { thick: steamDensity, cycles: steamCycles, phase, open: 1 },
    close: closeSteam,
  });

  // ---- 4. Spatial steam puffs lifting off the water surface (`steam`, 3D field)
  fx.field({
    name: 'steam',
    sprite: 'puff',
    rate: (9 + 7 * steamDensity) * fx.intensity * (calm ? 0.55 : 1) * (soft ? 1 : 0.5),
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: basinRadius * 1.1, h: 0.16, d: basinRadius * 0.8, at: [0, 0.3, 0] },
    dir: UP,
    spread: 0.7,
    speed: [0.08, 0.36],
    gravity: -0.3 - 0.1 * steamDensity,
    drag: 1.6,
    size: soft ? [0.2 + 0.08 * steamDensity, 0.38 + 0.12 * steamDensity] : [0.08, 0.16],
    sizeOver: keys([0, 0.16], [0.32, 0.84], [0.72, 1], [1, 0.34]),
    alpha: soft ? 0.32 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0]),
    flow: { strength: calm ? 0.05 : 0.16, scale: 0.55, scroll: 0.8, z: 0.12 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.3 : 0,
    close: closePuff,
  });

  // ---- 5. Submerged sensor probes standing on the basin floor (`probes`, upright object)
  fx.shape(sensorProbes, {
    name: 'probes',
    pos: [0, h * 0.5],
    dur: PERIOD,
    size: [probeHalfW, probeHalfH],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.06 : 0,
    p: { count: n, span: probeSpan, width: probeWidth, height: h },
    close: closeRig,
  });

  // ---- 6. Indicator lamps on the sensor heads, chasing and scanning around the row (`signals`)
  fx.shape(sensorLamps, {
    name: 'signals',
    pos: [0, hy],
    dur: PERIOD,
    size: [lampHalfW, lampRoom],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.55,
    p: { count: n, span: probeSpan, lamp: lampSize, cycles, depth: pulseDepth, phase },
    close: closeRig,
  });

  // ---- 7. Bubbles rising from the basin floor through the warm water (`bubbles`, 3D volume)
  fx.field({
    name: 'bubbles',
    sprite: 'mote',
    rate: bubbleRate * fx.intensity * (calm ? 0.55 : 1),
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: basinHalf * 1.12, h: 0.1, d: basinHalf * 0.82, at: [0, 0.08, 0] },
    dir: UP,
    spread: 0.75,
    speed: [0.05, 0.32],
    gravity: -0.45,
    drag: 1.2,
    size: [bubbleSize * 0.55, bubbleSize * 1.15],
    sizeOver: keys([0, 0.4], [0.35, 0.86], [1, 1.12]),
    alphaOver: fade(0.12, 0.3),
    flow: { strength: calm ? 0.05 : 0.22, scale: 0.5, scroll: 1.1, z: 0.16 },
    color: ['core', 'primary', 'accent'],
    glow: 0.75,
    close: closePuff,
  });

  // ---- 8. Warm light thrown from the basin (`pools`, lights-only host path)
  fx.light({
    name: 'pools',
    pos: [0, basinHalf * 0.35],
    color: 'accent',
    radius: basinHalf * 1.7 + 0.6,
    intensity: (u) => (0.5 + 0.25 * Math.cos(TAU * cycles * u + phase)) * (calm ? 0.75 : 1),
    close: { alpha: keys([0, 1], [0.35, 1], [0.78, 0]) },
  });

  // ---- Ambient hot water and gentle electronics hum
  fx.sound('water', { loop: true, volume: 0.3, pitch: 0.85 });
  fx.sound('hum', { loop: true, volume: 0.22, pitch: 0.72 });
}

export default defineEffect({
  id: 'water.submerged-sensor-lights',
  title: 'Submerged sensor lights',
  category: 'water',
  use: 'Place in a hot-water basin, thermal tank or spa pool to show submerged sensor probes with chasing indicator lights under rippling warm water and rising steam; loop it while the water is hot and stop it when it drains.',
  find: {
    en: [
      'sensor lights in hot water',
      'submerged thermal sensors',
      'hot water basin sensors',
      'underwater status lights',
      'hot spring probe lights',
    ],
    zh: ['热水中的传感器灯', '热水下传感指示灯', '温泉池底传感灯', '水下状态指示灯', '热水浴缸感应灯'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  extent: 1.7,
  extentMax: 2.2,
  elemental: true,
  kind: 'lamprow',
  objects: ['probes'],
  params: {
    probes: {
      default: 5, min: 3, max: 6,
      about: 'Sensor probes standing in the basin; intensity scales it a little within the row.',
    },
    probeSpan: {
      default: 0.86, min: 0.58, max: 1.15,
      about: 'Half the distance between the outer probes, in units.',
    },
    probeHeight: {
      default: 0.86, min: 0.6, max: 1,
      about: 'Height of each sensor probe above the basin floor.',
    },
    probeWidth: {
      default: 0.2, min: 0.13, max: 0.28,
      about: 'Half-width of a probe housing, lamp lens and trim rings.',
    },
    lampSize: {
      default: 0.2, min: 0.14, max: 0.27,
      about: 'Radius of each indicator lamp and the reach of its floor light pool.',
    },
    chaseCycles: {
      default: 2, min: 1, max: 4,
      about: 'Whole chase and scan cycles per loop; rounded to a whole number so the loop stays seamless.',
    },
    pulseDepth: {
      default: 0.6, min: 0.15, max: 0.85,
      about: 'How far each lamp dims and shrinks between its pulses.',
    },
    basinRadius: {
      default: 1.32, min: 1, max: 1.8,
      about: 'Radius of the warm caustic basin on the floor.',
    },
    causticCells: {
      default: 3.4, min: 2, max: 5.5,
      about: 'Number of caustic cells across the basin.',
    },
    flowCycles: {
      default: 1, min: 0, max: 2,
      about: 'Whole flow cycles of the caustic web per loop; 0 holds the water still.',
    },
    bubbleRate: {
      default: 11, min: 4, max: 24,
      about: 'Bubbles rising from the basin per second.',
    },
    bubbleSize: {
      default: 0.055, min: 0.035, max: 0.085,
      about: 'Half-width of the largest rising bubbles.',
    },
    steamDensity: {
      default: 0.85, min: 0.4, max: 1.3,
      about: 'How thick and high the rising steam bank is.',
    },
    steamHeight: {
      default: 1.05, min: 0.7, max: 1.5,
      about: 'Height the steam column reaches above the basin.',
    },
  },
  variants: {
    thermalBath: {
      about: 'A warm amber spa bath with slow laps of light, big soft steam and only a few bubbles.',
      colors: ['#ffb45e', '#b8442c', '#ffe6a3', '#fff7e6'],
      params: { chaseCycles: 1, pulseDepth: 0.4, steamHeight: 1.3, steamDensity: 1.15, bubbleRate: 7, basinRadius: 1.65, lampSize: 0.2 },
      speed: 0.85,
    },
    faultScan: {
      about: 'A fast red-amber diagnostic chase with thin steam and few bubbles, for an alarm state.',
      colors: ['#ff4a22', '#5e1424', '#ffc13b', '#fff3d8'],
      params: { probes: 6, probeSpan: 0.95, chaseCycles: 4, pulseDepth: 0.85, steamDensity: 0.45, steamHeight: 0.8, bubbleRate: 4, lampSize: 0.17 },
      speed: 1.25,
    },
    deepSpring: {
      about: 'A cool blue hot spring with bright dense caustics and a busy column of bubbles.',
      colors: ['#37c9ff', '#12377e', '#7dffcf', '#eefcff'],
      params: { basinRadius: 1.75, causticCells: 5, flowCycles: 2, bubbleRate: 23, bubbleSize: 0.066, probeHeight: 0.88, lampSize: 0.19, chaseCycles: 1, pulseDepth: 0.35 },
    },
    quietPool: {
      about: 'A still warm pool with rising steam only, the sensor rig and bubbles switched off.',
      params: { flowCycles: 0, steamDensity: 1.15, steamHeight: 1.25, pulseDepth: 0.3 },
      parts: { probes: { off: true }, signals: { off: true }, pools: { off: true }, bubbles: { off: true } },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
