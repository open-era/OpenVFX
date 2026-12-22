import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const DURATION = 2.7;
const SPLASH_STATIONS = 3;
const GLINT_STATIONS = 2;
const CLOD_STATIONS = 2;
const CLOD_DUR = 0.78;

type Controls = 'length' | 'gauge' | 'wave' | 'bends' | 'groove' | 'rim' | 'dragTime' | 'splash' | 'clods';

function layTwinDrag(fx: Fx<Controls>, calm: boolean): void {
  const { length, gauge, wave, bends, groove, rim, dragTime: dragP, splash, clods } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const L = length * k;
  const Gc = gauge * k;
  const A = wave * k;
  const G = groove * k;
  const R = rim * k;
  const dragTime = dragP * (calm ? 0.55 : 1);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, TAU);
  const lumpPhase = fx.rand.range(0, TAU);
  const turns = Math.max(0.5, bends);
  const freq = TAU * turns;

  // A shared sinuous drag line; the two furrows ride side by side on its normal.
  const yAt = (s: number): number =>
    A * (Math.sin(freq * s + phase) + 0.16 * Math.sin(freq * 2.3 * s + phase * 1.9));
  const dyAt = (s: number): number =>
    A * freq * (Math.cos(freq * s + phase) + 0.16 * 2.3 * Math.cos(freq * 2.3 * s + phase * 1.9));
  const center = (s: number): [number, number] => [-L + 2 * L * s, yAt(s)];
  const tangent = (s: number): [number, number] => {
    const dx = 2 * L;
    const dy = dyAt(s);
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };
  const normal = (s: number): [number, number] => {
    const [tx, ty] = tangent(s);
    return [-ty, tx];
  };
  // Point on one of the twin rails (side -1 or 1), with a slight organic wobble so they stay twin but never identical.
  const rail = (side: number, s: number, d: number): [number, number] => {
    const [px, py] = center(s);
    const [nx, ny] = normal(s);
    const wob = side * 0.05 * k * Math.sin(s * 14 + phase * 0.7 + side * 1.1);
    const off = side * Gc * 0.5 + d + wob;
    return [px + nx * off, py + ny * off];
  };

  const dragHead = (u: number): number => ease.smooth(clamp01((u * DURATION) / dragTime));
  const bankHead = (u: number): number => ease.smooth(clamp01((u * DURATION - 0.03) / Math.max(0.1, dragTime - 0.03)));
  const retractEnd = DURATION * 0.955;
  const retractSpan = 0.56;
  const retractStart = retractEnd - retractSpan;
  const sweep = (start: number, span: number) => (u: number): number =>
    ease.smooth(clamp01((u * DURATION - start) / span));
  const furrowTail = sweep(retractStart, retractSpan);
  const wallTail = sweep(retractStart + 0.02, retractSpan - 0.04);
  const rimTail = sweep(retractStart + 0.04, retractSpan - 0.08);

  for (const side of [-1, 1] as const) {
    // Raised wet mud pushed up on both sides of the trough, lifted a little off the floor.
    fx.ribbon({
      name: 'rims', space: 'ground', segments: 48, dur: DURATION,
      head: bankHead, tail: rimTail,
      path: (s) => {
        const [x, y] = rail(side, s, 0);
        return [x, y, 0.012 * k];
      },
      width: () => G + 2 * R,
      taper: (s) => ease.smooth(clamp01(s / 0.07)) *
        (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(s * 22 + lumpPhase + side * 1.4)) *
          (0.6 + 0.4 * Math.sin(s * 8.4 + lumpPhase * 0.7))),
      color: 'primary', alpha: 1, glow: soft ? 0.12 : 0,
    });

    // The cut trough itself: dark wet mud running the whole length of the drag.
    fx.ribbon({
      name: 'furrow', space: 'ground', segments: 48, dur: DURATION,
      head: dragHead, tail: furrowTail,
      path: (s) => {
        const [x, y] = rail(side, s, 0);
        return [x, y, 0.026 * k];
      },
      width: () => G,
      taper: (s) => ease.smooth(clamp01(s / 0.06)) *
        (0.84 + 0.16 * Math.sin(s * 18 + lumpPhase) * (0.7 + 0.3 * Math.sin(s * 7.3 + phase))),
      color: 'secondary', alpha: 1, glow: soft ? 0.08 : 0,
    });

    // Slick wet sheen along the sunlit inner wall of each trough.
    fx.ribbon({
      name: 'sheen', space: 'ground', segments: 48, dur: DURATION,
      head: dragHead, tail: wallTail,
      path: (s) => {
        const [x, y] = rail(side, s, -G * 0.3);
        return [x, y, 0.04 * k];
      },
      width: () => G * 0.46,
      taper: (s) => ease.smooth(clamp01(s / 0.08)) *
        (0.14 + 0.86 * Math.pow(0.5 + 0.5 * Math.sin(s * 46 + lumpPhase + side * 1.7), 2)),
      color: 'accent', alpha: 1, glow: soft ? 0.22 : 0,
    });

    // Wet clump of mud riding the leading head of each furrow.
    const headEnter = (t: number): number => ease.smooth(clamp01(t / 0.09));
    const headLeave = (t: number): number => 1 - ease.smooth(clamp01((t - (dragTime - 0.12)) / 0.18));
    const headSize = (u: number): number => {
      const t = u * DURATION;
      return Math.max(0, (G * 0.5 + R * 0.4) * headEnter(t) * headLeave(t));
    };
    fx.shape(disc, {
      name: 'head', space: 'ground', dur: DURATION,
      pos: (u) => {
        const s = dragHead(u);
        const [x, y] = rail(side, s, 0);
        return [x, y, 0.05 * k];
      },
      rot: (u): number => {
        const [tx, ty] = tangent(dragHead(u));
        return Math.atan2(ty, tx);
      },
      size: headSize,
      alpha: (u) => (headSize(u) > 0.001 ? 1 : 0),
      color: 'accent', color2: 'primary',
      glow: soft ? 0.16 : 0,
      p: { radius: 0.8, hole: -0.1, bloom: 0.4 },
    });
  }

  // Mud spatter thrown off the twin drag at stations along its length.
  const perRow = calm ? 0.5 : 1;
  const splashPer = Math.max(1, Math.round((splash * fx.intensity * perRow) / SPLASH_STATIONS));
  const splashSpeed = (calm ? 0.55 : 1) * k;
  const glintPer = Math.max(1, Math.round((splash * 0.4 * fx.intensity * perRow) / GLINT_STATIONS));
  const spreadR = Gc * 0.5 + G * 0.4 + R;

  for (let i = 0; i < SPLASH_STATIONS; i++) {
    const q = (i + 0.5) / SPLASH_STATIONS;
    const s = ease.smooth(q);
    const [px, py] = center(s);
    const [tx, ty] = tangent(s);
    const start = Math.max(0, dragTime * q - (dragTime / SPLASH_STATIONS) * 0.35);
    const span = (dragTime / SPLASH_STATIONS) * 0.7;

    fx.sprites({
      name: 'splash', space: 'ground', sprite: 'puff', at: start, emit: span,
      count: splashPer, life: [0.36, 0.72],
      from: { shape: 'disc', at: [px, py], r: spreadR },
      flight: { from3d: { shape: 'sphere', at: [px, py, G * 0.24 + 0.05], r: spreadR }, tilt: 0.82, dragZ: 1.9 },
      spread: 0.9,
      speed: [0.4 * splashSpeed, 1.3 * splashSpeed],
      gravity: 0.68, drag: 2.1,
      size: [0.07 * k, 0.16 * k],
      sizeOver: keys([0, 0.55], [0.2, 1], [0.62, 0.82], [0.9, 0], [1, 0]),
      alpha: flat ? 0.9 : 0.72,
      alphaOver: keys([0, 0.22], [0.12, 1], [0.6, 0.85], [0.92, 0], [1, 0]),
      color: ['primary', 'secondary', 'accent', 'primary'],
      glow: soft ? 0.12 : 0,
    });

  }

  // Wet glints inside the troughs, sparkling as the drag exposes fresh mud.
  for (let i = 0; i < GLINT_STATIONS; i++) {
    const q = (i + 0.5) / GLINT_STATIONS;
    const s = ease.smooth(q);
    const [px, py] = center(s);
    const start = Math.max(0, dragTime * q - (dragTime / GLINT_STATIONS) * 0.25);
    const span = (dragTime / GLINT_STATIONS) * 0.65;

    fx.sprites({
      name: 'glints', space: 'ground', sprite: 'mote', at: start + 0.03, emit: span,
      count: glintPer, life: [0.26, 0.56],
      from: { shape: 'disc', at: [px, py], r: Gc * 0.5 + G * 0.3 },
      flight: { from3d: { shape: 'sphere', at: [px, py, 0.08 + G * 0.2], r: Gc * 0.5 + G * 0.3 }, tilt: 0.76, dragZ: 2.7 },
      dir: Math.PI / 2, spread: TAU,
      speed: [0.08 * k, 0.5 * k], gravity: 0.3, drag: 2.4,
      size: [0.024 * k, 0.05 * k],
      sizeOver: keys([0, 1], [0.55, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  // Wet clods of mud flung out from the twin drag, tumbling and settling in 3D.
  const clodPer = Math.max(1, Math.round((clods * fx.intensity * perRow) / CLOD_STATIONS));
  const clodR = Math.max(0.075, G * 0.5);
  const clodSpeed = (calm ? 0.55 : 1) * k;
  for (let i = 0; i < CLOD_STATIONS; i++) {
    const q = (i + 0.5) / CLOD_STATIONS;
    const s = ease.smooth(q);
    const [px, py] = center(s);
    const start = Math.max(0, dragTime * q - (dragTime / CLOD_STATIONS) * 0.25);
    fx.mesh({
      name: 'clods', geometry: 'chunks', at: start, dur: CLOD_DUR,
      count: clodPer, pos: [px, py, 0.05],
      radius: Gc * 0.42 + G * 0.3,
      size: (u) => clodR * (0.58 + 0.42 * (1 - u)),
      speed: 0.95 * clodSpeed, lift: 2.9 * (calm ? 0.55 : 1), gravity: 6.8, drag: 1.2,
      spin: 8, variation: 0.34,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.68, emissive: 0.26,
      erode: keys([0, 0], [0.55, 0], [0.95, 1], [1, 1]),
      alpha: 1,
      fallback: {
        shape: disc,
        spec: {
          at: start, dur: CLOD_DUR, pos: [px, py],
          size: (u: number) => clodR * 1.7 * (0.7 + 0.3 * (1 - u)),
          color: 'primary', color2: 'secondary',
          alpha: keys([0, 0], [0.08, 1], [0.62, 0.85], [0.95, 0], [1, 0]),
          p: { radius: 0.7, hole: -0.1, bloom: 0 },
        },
      },
    });
  }

  fx.sound('whoosh', { volume: 0.34, pitch: 0.78 });
  fx.sound('hiss', { at: 0.12, volume: 0.24, pitch: 0.9 });
}

export default defineEffect({
  id: 'earth.twin-mud-drag-marks',
  title: 'Twin drag marks in mud',
  category: 'earth',
  use: 'Place on a muddy track or field where two heavy things are dragged side by side, cutting two parallel wet furrows with raised mud rims, spatter and clods.',
  find: {
    en: ['twin drag marks in mud', 'two parallel furrows in mud', 'double mud drag trail', 'dragged twin tracks in mud', 'twin wet furrows'],
    zh: ['泥地双拖痕', '泥地两条平行拖沟', '双道泥地拖痕', '泥泞双拖沟'],
  },
  events: ['dash', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.5,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    length: { default: 1.45, min: 0.85, max: 1.95, about: 'Half-length of the twin dragged furrows.' },
    gauge: { default: 0.7, min: 0.38, max: 0.98, about: 'Spacing between the two parallel furrows.' },
    wave: { default: 0.36, min: 0.12, max: 0.6, about: 'Sideways swing of the wavy path.' },
    bends: { default: 1.35, min: 0.7, max: 2.4, about: 'Sideways waves along the furrows, whole or half.' },
    groove: { default: 0.28, min: 0.14, max: 0.36, about: 'Width of each cut trough.' },
    rim: { default: 0.11, min: 0.06, max: 0.19, about: 'Width of the pushed-up mud rim beside each trough.' },
    dragTime: { default: 1.1, min: 0.65, max: 1.65, about: 'Seconds the twin drag takes to cross the mud.' },
    splash: { default: 50, min: 14, max: 90, about: 'Number of wet mud splashes kicked up along the drag.' },
    clods: { default: 12, min: 4, max: 18, about: 'Number of mud clods flung off the furrows.' },
  },
  variants: {
    heavyTwin: {
      about: 'A long slow heavy drag with wide deep troughs, broad rims and many heavy clods.',
      colors: ['#a57a52', '#3b241a', '#d9b98a', '#fff1d6'],
      speed: 0.72,
      params: { length: 1.85, gauge: 0.78, wave: 0.5, bends: 2.2, groove: 0.32, rim: 0.17, dragTime: 1.6, splash: 58, clods: 17 },
    },
    quickSkid: {
      about: 'A short quick narrow dual skid throwing up far more spray than clods.',
      colors: ['#b48a63', '#4a2f20', '#e0c49a', '#fff6e8'],
      speed: 1.35,
      params: { length: 0.95, gauge: 0.44, wave: 0.18, bends: 0.75, groove: 0.14, rim: 0.07, dragTime: 0.66, splash: 82, clods: 6 },
    },
    wetClay: {
      about: 'A dark glossy clay drag with narrow deep troughs, bright sheen and few clods.',
      colors: ['#7d6a52', '#2a1f1a', '#c9b089', '#f4ead6'],
      params: { length: 1.35, gauge: 0.55, wave: 0.32, groove: 0.29, rim: 0.12, splash: 22, clods: 5 },
    },
    wideHarness: {
      about: 'A wide-set pair of shallow drag marks spread across a broad harness gap.',
      colors: ['#9d7d5c', '#463024', '#d3b489', '#fff4e0'],
      params: { length: 1.55, gauge: 0.92, wave: 0.44, bends: 1.7, groove: 0.18, rim: 0.13, splash: 52, clods: 14 },
    },
  },
  build(fx) {
    layTwinDrag(fx, false);
  },
  reduced(fx) {
    layTwinDrag(fx, true);
  },
});
