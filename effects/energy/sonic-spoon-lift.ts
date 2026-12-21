import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { spoonLiftCircle, spoonLiftSpoon, spoonLiftWave } from '../../shapes/spoon-lift.ts';

type Params = 'radius' | 'spoonCount' | 'spoonSize' | 'lift' | 'turns' | 'waves' | 'waveReach' | 'waveWidth' | 'motes' | 'tilt';

const DURATION = 3;
// Matches the wave shape: radius grows as 1 - (1 - p)^2.2 from uv 0.05 to uv 0.92 of a quad 1.05 times waveReach.
const EASE_POW = 2.2;
const WAVE_QUAD = 1.25;
const WAVE_REACH = 0.74;
const WAVE_START = 0.05;

/** Wave phase at which the pressure ring crosses a given fraction of its reach. */
function phaseAtHit(ratio: number): number {
  const t = Math.min(0.999, Math.max(0, ratio));
  return 1 - Math.pow(1 - t, 1 / EASE_POW);
}

/** Shared builder for normal and reduced-motion plays: calm stops the orbit and softens the lift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const N = Math.max(1, Math.round(fx.p.spoonCount));
  const waves = Math.max(1, Math.round(fx.p.waves));
  const turns = calm ? 0 : Math.max(0, Math.round(fx.p.turns));
  const liftAmp = fx.p.lift * (calm ? 0.4 : 1);
  const tilt = Math.min(0.7, Math.max(0.15, fx.p.tilt));
  const spoonSize = fx.p.spoonSize;
  const quad = fx.p.waveReach * WAVE_QUAD;
  const hit = phaseAtHit((R / quad - WAVE_START) / (WAVE_REACH - WAVE_START));
  const base = fx.rand.next() * TAU;
  const flat = fx.look.solid > 0;

  // How far the wave has lifted a spoon at loop time u: a smooth pulse that starts as the ring passes its radius.
  const liftAt = (u: number): number => {
    const q = (((u * waves - hit) % 1) + 1) % 1;
    const s = Math.sin(Math.PI * q);
    return s * s;
  };
  const angleAt = (u: number, j: number): number => base + TAU * (j / N + turns * u);

  // Steady magic circle on the ground, with the spoons orbiting on its rim in a tilted plane.
  fx.shape(spoonLiftCircle, {
    name: 'circle', space: 'ground', size: R * 1.35,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.55,
    p: { radius: 0.8, line: 0.06, ticks: 14, turn: 0, pulse: calm ? 0.35 : 1 },
    close: { size: keys([0, 1], [0.55, 0]) },
  });

  // Kitchen spoons as rigid upright props; the orbit is projected from a tilted ground plane with depth scaling.
  for (let j = 0; j < N; j++) {
    const dir = j % 2 === 0 ? 1 : -1;
    fx.shape(spoonLiftSpoon, {
      name: 'spoons',
      size: (u: number): number => {
        const a = angleAt(u, j);
        const L = liftAt(u);
        return spoonSize * (1 - 0.12 * Math.sin(a)) * (1 + 0.15 * L);
      },
      pos: (u: number): [number, number] => {
        const a = angleAt(u, j);
        return [R * Math.cos(a), R * tilt * Math.sin(a) + liftAmp * liftAt(u)];
      },
      rot: (u: number): number => Math.PI / 2 - angleAt(u, j) + 0.24 * dir * liftAt(u),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.45,
      close: { size: keys([0, 1], [0.55, 0]) },
    });
  }

  // Passing sound waves on the ground: expanding pressure rings that reach the spoon ring and lift it.
  fx.shape(spoonLiftWave, {
    name: 'soundWave', space: 'ground', size: quad,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.8,
    p: { count: waves, reach: WAVE_REACH, width: fx.p.waveWidth, phase: 0 },
    close: { size: keys([0, 1], [0.55, 0]) },
  });

  // Sonic motes drifting up through the circle, filled in 3D and carried by real upward buoyancy.
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.round(fx.p.motes * fx.intensity), life: [0.5, 1],
    from3d: { shape: 'sphere', at: [0, 0.25, 0], r: R * 0.78 },
    speed: [0.25, 1.05], gravity: -0.75, drag: 1.15,
    size: [0.05, 0.085],
    sizeOver: flat ? keys([0, 0.25], [0.15, 1], [0.7, 0.7], [1, 0]) : keys([0, 0.1], [0.15, 1], [1, 0.25]),
    alphaOver: flat ? undefined : fade(0.12, 0.35),
    color: ['core', 'primary', 'accent'], glow: 0.85,
    close: { size: keys([0, 1], [0.55, 0]) },
  });

  fx.light({
    name: 'glow', color: 'accent', radius: R * 2.4,
    intensity: (u: number): number => 0.7 + 0.25 * Math.sin(TAU * u * waves),
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.35 });
  fx.sound('whoosh', { at: 0, volume: 0.45 });
}

export default defineEffect({
  id: 'energy.sonic-spoon-lift',
  title: 'Sonic spoon lift',
  category: 'energy',
  use: 'Play on a magic circle where passing sound waves lift orbiting kitchen spoons.',
  find: {
    en: ['sound wave lifts spoons', 'sonic spoon lift', 'spoons orbit magic circle', 'sound wave lifts kitchen spoons'],
    zh: ['声波托起勺子', '音波托起厨具', '魔法阵旋转勺子'],
  },
  events: ['buff.attack'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  attack: 0.3,
  extent: 2.5,
  extentMax: 3.35,
  kind: 'wave',
  objects: ['circle', 'spoons'],
  params: {
    radius: { default: 1.4, min: 0.95, max: 1.75, about: 'Orbit radius of the kitchen spoons.' },
    spoonCount: { default: 6, min: 3, max: 10, about: 'How many spoons orbit the circle.' },
    spoonSize: { default: 0.46, min: 0.3, max: 0.75, about: 'Size of each spoon.' },
    lift: { default: 1.0, min: 0.3, max: 1.4, about: 'How high a passing wave lifts the spoons.' },
    turns: { default: 1, min: 0, max: 3, about: 'Whole turns the spoons make each loop; 0 holds them still.' },
    waves: { default: 2, min: 1, max: 4, about: 'Sound waves passing each loop.' },
    waveReach: { default: 2.4, min: 1.8, max: 3.2, about: 'How far each sound wave expands.' },
    waveWidth: { default: 0.11, min: 0.04, max: 0.2, about: 'Thickness of the sound wave rings.' },
    motes: { default: 130, min: 20, max: 260, about: 'How many sonic motes drift around the circle.' },
    tilt: { default: 0.4, min: 0.16, max: 0.55, about: 'How steeply the spoon orbit is viewed in depth.' },
  },
  variants: {
    quiet: {
      about: 'A hushed single wave barely stirs a few cool-blue spoons.',
      params: { lift: 0.35, waves: 1, waveReach: 1.9, waveWidth: 0.05, turns: 0, spoonCount: 4, spoonSize: 0.4, motes: 40 },
      colors: ['#7fb8ff'],
    },
    crowded: {
      about: 'A busy ring of warm golden spoons churned by rapid waves.',
      params: { spoonCount: 10, waves: 4, turns: 2, lift: 1.1, radius: 1.55, spoonSize: 0.45, motes: 200 },
      colors: ['#ffb347', '#ff5e3a', '#fff2b0'],
    },
    colossal: {
      about: 'A huge violet circle heaving big spoons high on broad waves.',
      scale: 1.25,
      params: { radius: 1.7, spoonSize: 0.73, lift: 1.32, waveReach: 3.05, turns: 1, waves: 2, tilt: 0.5, motes: 160 },
      colors: ['#c58bff', '#5b2bd9', '#f4e9ff'],
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
