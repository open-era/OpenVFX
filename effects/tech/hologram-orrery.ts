import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chartTrack, chartWorld } from '../../shapes/tech-hologram-orrery.ts';

type Controls = 'radius' | 'planet' | 'spread' | 'speed' | 'unfold' | 'ticks' | 'weight' | 'satellite';
const duration = 3.2;
const progress = (u: number, a: number, b: number) => ease.inOut(Math.max(0, Math.min(1, (u - a) / (b - a))));

function projection(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, planet, spread, speed, unfold, ticks, weight, satellite } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const globeScale = k * 0.84 / 0.68; // Leave space for the luminous atmosphere outside each world.
    const soft = fx.look.edge > 0.2;
    const seed = fx.rand.angle();
    const drift = fx.rand.range(-0.18, 0.18);
    const turn = (u: number) => (calm ? 0.055 : 1) * speed * u * TAU;
    const body = (u: number) => ease.outCubic(Math.min(1, u / 0.2)) * (1 - progress(u, 0.77, 0.968));
    const span = 0.31 / unfold;

    // Open like a fan from one horizontal line; close from the outside in.
    const yaws = [0.62, -0.3, 0.22];
    const tracks = [0, 1, 2].map(i => {
      const start = 0.025 + 0.042 * i;
      const open = (u: number) => progress(u, start, start + span);
      const fold = (u: number) => 1 - progress(u, 0.765 - i * 0.032, 0.94 - i * 0.024);
      const size = (u: number) => k * radius * (0.64 + 0.18 * i) * ease.outCubic(Math.min(1, Math.max(0, (u - start) / span))) * fold(u);
      const tilt = (u: number) => (i === 1 ? -0.92 : i === 2 ? 0.42 : 1.23) * spread * open(u) * fold(u) + drift;
      const depth = (u: number) => 0.12 + (0.27 + 0.08 * i) * open(u);
      const phase = (u: number) => seed + i * 2.1 + (i === 1 ? -0.72 : 0.94 - i * 0.23) * turn(u);
      const yaw = yaws[i]!;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const facing: [number, number, number] = [sy, 0, cy];
      const position = (u: number): [number, number, number] => {
        const x = 0.85 * size(u) * Math.cos(phase(u));
        const y = 0.85 * size(u) * depth(u) * Math.sin(phase(u));
        const t = tilt(u);
        const lx = x * Math.cos(t) - y * Math.sin(t);
        const ly = x * Math.sin(t) + y * Math.cos(t);
        return [lx, ly, -lx * sy];
      };
      return { open, fold, size, tilt, depth, phase, position, facing };
    });

    for (const side of [1, -1]) {
      if (side < 0) {
        fx.shape(chartWorld, {
          name: 'planet', dur: duration, size: u => globeScale * planet * body(u), rot: -0.28,
          facing: 'camera', pos: [0, 0, 0],
          color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.17 : 0,
          p: { spin: u => seed + turn(u), detail: 1 },
        });
      }
      for (const [i, track] of tracks.entries()) {
        fx.shape(chartTrack, {
          name: i === 2 ? 'outerDial' : 'orbitRings', dur: duration, size: track.size,
          facing: track.facing, pos: [0, 0, 0],
          color: i === 1 ? 'accent' : 'primary', color2: i === 1 ? 'secondary' : 'accent',
          color3: 'core', glow: soft ? 0.56 : 0,
          p: { tilt: track.tilt, depth: track.depth, side, phase: track.phase,
            sweep: u => Math.min(1, 1.2 * track.open(u)) * track.fold(u),
            weight: weight * (soft || fx.look.theme.pixel > 0 ? 1 : 1.45) * (1.18 - 0.15 * i), ticks: Math.round(ticks * (0.6 + 0.2 * i)) },
        });
      }
      for (const i of [1, 2]) {
        const track = tracks[i]!;
        fx.shape(chartWorld, {
          name: 'satellites', dur: duration, pos: track.position, rot: i === 1 ? 0.57 : -0.45,
          facing: 'camera',
          size: u => {
            // Only change depth order where the planet is clear of the central globe.
            const rear = Math.sin(track.phase(u)) >= 0;
            if (rear !== (side === 1)) return 0;
            return globeScale * satellite * (i === 1 ? 0.68 : 1) * progress(track.open(u), 0.48, 1) * track.fold(u);
          },
          color: 'accent', color2: 'secondary', color3: 'core', glow: soft ? 0.22 : 0,
          p: { spin: u => seed + i + turn(u) * (i === 1 ? -1.3 : 1.6), detail: 0 },
        });
      }
    }
    fx.sound('sweep', { at: 0.06, volume: 0.42, pitch: 0.9 * unfold });
    fx.sound('sparkle', { at: (0.109 + span) * duration, volume: 0.32, pitch: 1.2 });
  };
}

export default defineEffect({
  id: 'tech.hologram-orrery',
  title: 'Holographic planet display',
  category: 'tech',
  use: 'Place at the centre of a navigation console when selecting a system to unfold its orbital map.',
  find: {
    en: ['hologram rings unfolding rotating planets', 'holographic orrery', 'planetary orbit projection', 'spinning globe with moons', 'solar system star map'],
    zh: ['全息星球投影', '行星轨道环展开', '旋转星球与卫星', '太阳系星图', '全息天体仪'],
  },
  events: ['ui.select', 'spawn'],
  timing: 'once', duration, extent: 2.95, extentMax: 3.85,
  kind: 'rings', objects: ['planet', 'satellites'], elemental: true,
  params: {
    radius: { default: 2.8, min: 2.3, max: 3.6, about: 'How far the outer orbit reaches from the console.' },
    planet: { default: 1.07, min: 0.76, max: 1.36, about: 'Size of the rotating central globe.' },
    spread: { default: 0.82, min: 0.36, max: 1.24, about: 'How far the three orbit planes fan apart.' },
    speed: { default: 1.18, min: 0.4, max: 2, about: 'Turns of the globe during the projection.' },
    unfold: { default: 1, min: 0.7, max: 1.7, about: 'Speed of the opening sweep and its confirmation tone.' },
    ticks: { default: 30, min: 12, max: 48, about: 'Number of graduations on the outer dial.' },
    weight: { default: 0.021, min: 0.014, max: 0.032, about: 'Thickness of the orbit lines and scale marks.' },
    satellite: { default: 0.36, min: 0.24, max: 0.5, about: 'Size of the two smaller orbiting worlds.' },
  },
  variants: {
    astrolabe: { about: 'A slow brass projection with closely stacked orbits for an antique navigation table.',
      colors: ['#ffcf68', '#86375a', '#ff9045'], params: { spread: 0.38, speed: 0.52, ticks: 44 } },
    deepSpace: { about: 'Widely separated violet tracks carry large moons around a distant blue world.',
      colors: ['#5edfff', '#3836a3', '#df7aff'], params: { radius: 3.35, planet: 0.81, satellite: 0.49, spread: 1.12 } },
    quickScan: { about: 'A compact green scanner opens quickly with heavy divisions and no moons.',
      colors: ['#4effad', '#156484', '#d6fc66'], speed: 1.5, parts: { satellites: { off: true } },
      params: { radius: 2.38, unfold: 1.6, weight: 0.029, ticks: 14 } },
    blueFilter: { about: 'A glowing blue hologram whose tightly stacked rings and finely segmented dial read as a spinning filter mesh.',
      colors: ['#2ea6ff', '#0a2c78', '#1d7fe0', '#7ad4ff'], glow: 1.25,
      params: { radius: 2.56, spread: 0.36, speed: 1.65, unfold: 1.25, ticks: 48, weight: 0.03, satellite: 0.26 },
      parts: { planet: { off: true }, satellites: { off: true } } },
    roomStack: { about: 'A rotating stack of thin mint-green holographic levels reads as layered room plans for a building scanner.',
      colors: ['#5cffd0', '#0b4a4a', '#ccffe8', '#8ff7ff'], glow: 1.0,
      params: { radius: 2.9, spread: 0.36, speed: 0.9, unfold: 1.45, ticks: 42, weight: 0.019 },
      parts: { planet: { off: true }, satellites: { off: true } } },
  },
  build: projection(false),
  reduced: projection(true),
});
