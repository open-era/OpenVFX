import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { cutStopper, popFlask } from '../../shapes/glass-stopper-pop.ts';

export default defineEffect({
  id: 'arcane.glass-stopper-pop',
  title: 'Glass stopper pop',
  category: 'arcane',
  use: 'Play at the mouth of a potion bottle when the stopper pops free and releases a spray of sparks.',
  find: {
    en: ['popping glass stopper sparks', 'uncork potion', 'crystal bottle stopper', 'open magic flask', 'potion bottle spark spray'],
    zh: ['玻璃瓶塞弹出火花', '打开魔药瓶', '拔出水晶瓶塞', '药瓶喷出火星'],
  },
  events: ['pickup.powerup', 'pickup.health'],
  timing: 'once', duration: 1.08, extent: 2.22, extentMax: 3.05,
  kind: 'spray', objects: ['bottle', 'stopper'], elemental: true,
  params: {
    bottleSize: { default: 1.08, min: 0.8, max: 1.32, about: 'Size of the flask and its matching plug.' },
    fillLevel: { default: -0.22, min: -0.51, max: 0.07, about: 'Height of the liquid relative to the centre of the flask.' },
    pressure: { default: 0.19, min: 0.11, max: 0.29, about: 'Seconds the glass rattles in its seat before release.' },
    height: { default: 1.38, min: 0.82, max: 1.88, about: 'Distance the stopper springs above its seat.' },
    turn: { default: 1.15, min: 0.28, max: 3.3, about: 'How far the crystal tumbles in radians.' },
    count: { default: 19, min: 7, max: 36, about: 'Number of bright streaks in the initial pop.' },
    spread: { default: 3.15, min: 1.5, max: 4.45, about: 'Opening angle of the spark fan in radians.' },
    speed: { default: 7.4, min: 4.6, max: 9.5, about: 'Launch speed of the fastest sparks in units per second.' },
  },
  variants: {
    tonic: {
      about: 'A small green tonic opens with a quick, narrow fizz.',
      colors: ['#69eeae', '#127987', '#eaff75'], params: { bottleSize: 0.84, pressure: 0.12, spread: 1.58, height: 0.95, count: 10 },
    },
    overcharged: {
      about: 'An overfilled violet flask hurls its stopper high through a wide shower of gold.',
      colors: ['#b789ff', '#6430ba', '#ffca54'], params: { fillLevel: 0.05, count: 34, speed: 9.2, height: 1.83, spread: 4.23, turn: 3 },
    },
    lastDrop: {
      about: 'A nearly empty rose vial gives a slow, gentle pop with just a few glints.',
      colors: ['#ff7697', '#a22562', '#ffd5a8'], speed: 0.79, params: { fillLevel: -0.48, pressure: 0.28, height: 0.84, turn: 0.34, count: 7, speed: 4.9 },
      parts: { pulse: { off: true } },
    },
    haloLift: {
      about: 'A golden halo opens above the violet flask as its crystal stopper rises.',
      colors: ['#ae88ff', '#492492', '#ffdf72'], speed: 0.55, glow: 1.85,
      params: { pressure: 0.21, height: 1.67, turn: 0.32 },
      parts: {
        pulse: { size: 1.24, colors: ['#fff5ac', '#ffbd49', '#fffde4'] },
        pop: { off: true }, sparks: { off: true }, glints: { off: true },
      },
    },
    fizzyCork: {
      about: 'A tan cork springs free through a wide, cheerful spray of pale blue fizz bubbles.',
      colors: ['#8fe9ff', '#2b86ad', '#f2fdff'],
      params: { fillLevel: -0.08, count: 30, spread: 4.25, height: 1.74, turn: 2.7, pressure: 0.13 },
      parts: {
        sparks: { off: true },
        glints: { sprite: 'ring', size: 1.42, density: 2.4, glow: 0.45, colors: ['#e8fcff', '#5ccbe9', '#ffffff'] },
        pop: { size: 0.38, colors: ['#9be6fa', '#3e9dc2', '#ffffff'] },
        stopper: { colors: ['#d9a46b', '#8a5730', '#ffe8bf'] },
        pulse: { size: 1.08, colors: ['#c8f4ff', '#5ec4e0', '#ffffff'] },
      },
    },
    moteJar: {
      about: 'A wide blue-glass jar lifts its lid and lets a slow cloud of glowing golden specks drift out.',
      colors: { primary: '#5fc8e8', secondary: '#1f5f8c', accent: '#ffd166', core: '#fff7cc' },
      speed: 0.68, glow: 1.6, gravity: -0.85, stretch: [0.82, 1.25],
      params: { bottleSize: 1.32, fillLevel: -0.1, pressure: 0.2, height: 1, turn: 0.7, count: 34, spread: 3.6, speed: 5.2 },
      parts: {
        sparks: { off: true },
        glints: { sprite: 'glow', size: 1.15, density: 2.45, glow: 0.6, colors: ['#fffbe0', '#ffc93d', '#fff6c2'] },
        pop: { size: 0.34, colors: ['#fff0b3', '#ffc857', '#fffde8'] },
        pulse: { size: 1.05, colors: ['#e9fbff', '#ffd166', '#fffde8'] },
        stopper: { size: 0.88, colors: ['#d8ecf5', '#7fa8bd', '#ffe9a8'] },
      },
    },
  },
  build(fx) {
    const { bottleSize, fillLevel, pressure, height, turn, count, spread, speed } = fx.p as Record<
      'bottleSize' | 'fillLevel' | 'pressure' | 'height' | 'turn' | 'count' | 'spread' | 'speed', number>;
    const calm = fx.reduced;
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const drift = side * fx.rand.range(0.43, 0.78) * (calm ? 0.29 : 1);
    const k = Math.sqrt(fx.intensity);
    const release = pressure / fx.duration;
    const flight = (u: number) => Math.max(0, (u - release) / (1 - release));
    const lift = (u: number) => ease.outCubic(Math.min(1, flight(u) * (calm ? 1.3 : 1.75)));
    const recoil = keys([0, 0], [0.055, -0.092], [0.18, 0.018], [0.31, 0]);
    const close = fall(0.68, ease.smooth);
    const vanish = fall(0.61, ease.smooth);
    const flare = bump(0.24);
    const flat = fx.look.solid > 0;
    const bottle = (u: number) => bottleSize * close(u);
    const plug = 0.46 * bottleSize;

    fx.shape(popFlask, {
      name: 'bottle', size: bottle, pos: u => [0, -0.78 * bottleSize + (calm ? 0 : recoil(flight(u)))],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.04,
      p: { level: fillLevel, flat: fx.look.solid > 0 ? 1 : 0,
        slosh: u => (calm ? 0 : side * 0.105 * Math.sin(17 * flight(u)) * (1 - flight(u)) ** 2) },
    });
    fx.shape(ring, {
      name: 'pulse', at: pressure, dur: 0.26, size: [0.86 * k, 0.31 * k],
      pos: u => [0, 0.03 + 0.23 * ease.out(u)], color: 'accent', color2: 'primary', glow: 0.52,
      alpha: fall(0.24), p: { radius: ramp(0.2, 0.91, ease.outCubic), width: ramp(0.16, 0.022) },
    });
    fx.shape(burst, {
      name: 'pop', at: pressure, dur: 0.2, rot: fx.rand.angle(), size: u => (flat ? 0.51 : 0.79) * k * flare(u),
      color: 'accent', color2: 'core', glow: 0.68, p: { spikes: 6, sharp: 1.75, inner: 0.21, jitter: 0.35 },
    });
    // Pressure vents around both shoulders of the departing plug, leading on the side it tips toward.
    const total = Math.round(count * fx.intensity);
    const launch = speed * (calm ? 0.56 : 1);
    for (const lip of [-side, side]) {
      const lead = lip === side;
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: pressure + (lead ? 0 : 0.028), emit: 0.043,
        from: { shape: 'point', at: [lip * 0.14 * bottleSize, 0.02] },
        count: lead ? Math.ceil(total / 2) : Math.floor(total / 2), life: [0.27, 0.47],
        dir: Math.PI / 2 - lip * spread * 0.266, spread: 0.41 * spread,
        speed: [0.53 * launch, launch], drag: 2.55, gravity: 7.5,
        size: [0.048 * k, 0.087 * k], sizeOver: fall(0.24), aspect: calm ? 1.4 : 2.15,
        velocityStretch: { amount: 0.48, max: 4.6 }, color: ['core', 'accent', 'primary', 'secondary'], glow: 0.87,
      });
    }
    fx.sprites({
      name: 'glints', at: pressure + 0.045, count: Math.round(0.66 * count * fx.intensity), emit: 0.105,
      sprite: 'flare', life: [0.32, 0.57], from: { shape: 'disc', r: 0.11 }, dir: Math.PI / 2,
      speed: [1.8, 4.8], spread: spread * 0.83, gravity: 4.5, drag: 1.75,
      size: fx.look.solid > 0 ? [0.085, 0.165] : [0.14, 0.245], sizeOver: bump(0.36), color: ['core', 'accent', 'primary'], glow: 0.81,
    });
    // The grip stays upright until the narrow end clears the lip.
    fx.shape(cutStopper, {
      name: 'stopper', size: u => plug * vanish(u),
      pos: u => [drift * ease.out(flight(u)), 0.4 * plug + height * lift(u) * (calm ? 0.53 : 1)],
      rot: u => calm ? 0 : u < release ? 0.07 * Math.sin(4 * Math.PI * u / release) : -side * turn * ease.out(Math.max(0, flight(u) - 0.055)),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.07,
      p: { glint: u => -0.47 + 1.06 * lift(u) },
    });
    fx.feel({ at: pressure, shake: 0.085 });
    fx.sound('hit', { at: pressure, pitch: 1.56, volume: 0.56 });
  },
});
