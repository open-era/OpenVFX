import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pressureCore, pressureHalo, pressureRipple } from '../../shapes/pressure-lamp.ts';

type Params =
  | 'radius' | 'coreSize' | 'rippleReach' | 'rippleCount' | 'rippleLife' | 'rippleWidth'
  | 'rippleGap' | 'sputter' | 'vent';

/** Seconds the whole fade takes. The lamp dies early so the last drawing is dark in every theme. */
const DURATION = 2.8;
/** Fraction of the fade over which the pressure falls to zero. */
const DIE_AT = 0.86;
/** Quad radius parameters of the halo and core shapes (see shapes/pressure-lamp.ts). */
const HALO_R = 0.78;
const CORE_R = 0.5;

/** Smooth bell in 0..1: 0 outside [a, b], peaking at 1 in the middle. */
function bell(x: number, a: number, b: number): number {
  if (x <= a || x >= b) return 0;
  const t = (x - a) / (b - a);
  return 0.5 - 0.5 * Math.cos(t * TAU);
}

/** Shared builder: `calm` is the reduced-motion version (steady fade, no sputter, fewer ripples). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, coreSize, rippleReach, rippleCount, rippleLife, rippleWidth, rippleGap, sputter, vent } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;

  // Seeded per-play details: halo phase, core tick tilt and where the sputtering dips fall.
  const phase = fx.rand.next();
  const tilt = (fx.rand.next() - 0.5) * 0.5;
  const shift = (fx.rand.next() - 0.5) * 0.06;
  const sput = calm ? 0 : sputter;

  // Pressure falls smoothly to zero before the effect ends, with up to three sputtering dips in between.
  const press = (u: number) => Math.pow(clamp01((DIE_AT - u) / DIE_AT), 1.15);
  const sputWave = (u: number) => {
    if (sput <= 0) return 1;
    const s = (((u + shift) % 1) + 1) % 1;
    const d1 = bell(s, 0.20, 0.31) * 0.24;
    const d2 = bell(s, 0.38, 0.51) * 0.36;
    const d3 = bell(s, 0.57, 0.74) * 0.46;
    return clamp01(1 - sput * Math.max(d1, d2, d3));
  };
  const haloLevel = (u: number) => clamp01(Math.pow(press(u), 0.72) * sputWave(u));
  const coreLevel = (u: number) => clamp01(Math.pow(press(u), 1.05) * sputWave(u));

  // The wide lamp halo: warm inner pool, deep penumbra, faint accent band on the cooling glass.
  fx.shape(pressureHalo, {
    name: 'halo',
    dur: DURATION,
    size: (radius * k) / HALO_R,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.7,
    p: { radius: HALO_R, level: haloLevel, band: 0.72, wobble: 0.55, phase },
  });

  // The hot lamp core with short sputtering pressure ticks.
  fx.shape(pressureCore, {
    name: 'core',
    dur: DURATION,
    size: coreSize * k * 1.9,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0 : 0.9,
    p: { radius: CORE_R, level: coreLevel, rays: 5, sputter: sput, phase, tilt },
  });

  // Pressure ripples expanding away from the lamp source.
  const rippleSize = rippleReach * k;
  const count = calm ? Math.min(2, Math.round(rippleCount)) : Math.round(rippleCount);
  const life = Math.min(rippleLife, DURATION - 0.1);
  const gap = count > 1 ? Math.min(rippleGap, (DURATION - 0.1 - life) / (count - 1)) : 0;
  for (let i = 0; i < count; i += 1) {
    fx.shape(pressureRipple, {
      name: 'ripple',
      at: 0.06 + i * gap,
      dur: life,
      size: rippleSize,
      color: 'accent',
      color2: 'secondary',
      glow: flat ? 0 : 0.55,
      p: {
        radius: (u: number) => 0.12 + 0.76 * ease.outCubic(u),
        width: (u: number) => (rippleWidth / rippleSize) * (1.0 - 0.5 * Math.pow(u, 1.2)),
        bloom: 0.7,
      },
      alpha: keys([0, 1], [0.86, 1], [1, 0]),
    });
  }

  // Escaping pressure motes drifting out of the lamp and buoying upward.
  fx.sprites({
    name: 'vent',
    sprite: 'mote',
    at: 0.06,
    emit: 1.0,
    count: Math.max(1, Math.round(vent * fx.intensity)),
    life: [0.5, 1.2],
    from: { shape: 'disc', r: 0.14 * k },
    speed: [0.6, 2.0],
    drag: 2.0,
    gravity: -0.32,
    size: [0.06, 0.13],
    sizeOver: (u: number) => 1.0 - 0.65 * u,
    alphaOver: (u: number) => Math.pow(1 - u, 1.45),
    color: ['core', 'primary', 'secondary'],
    glow: 1.0,
  });

  fx.sound('click', { volume: 0.22, pitch: 0.7 });
  fx.sound('hiss', { at: 0.05, volume: 0.38, pitch: 0.85 });
}

export default defineEffect({
  id: 'light.pressure-lamp-fade',
  title: 'Pressure lamp fading',
  category: 'light',
  use: 'Place at a pressure lamp as its piston loses pressure: the light sputters and dims while pressure ripples expand away from it.',
  find: {
    en: ['piston pressure light fading', 'pressure lamp dimming', 'lamp losing pressure fading out', 'steam pressure light dies', 'ripple from a failing lamp'],
    zh: ['活塞压力灯渐暗', '压力灯熄灭', '灯光随压力消退', '压力波纹扩散'],
  },
  events: ['game.over', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  extentMax: 3.6,
  kind: 'glow',
  objects: [],
  params: {
    radius: { default: 1.2, min: 0.8, max: 1.8, about: 'Reach of the lamp halo at full pressure.' },
    coreSize: { default: 0.46, min: 0.28, max: 0.7, about: 'Size of the bright lamp core and its ticks.' },
    rippleReach: { default: 2.4, min: 1.6, max: 3.3, about: 'Distance the pressure ripples travel from the lamp.' },
    rippleCount: { default: 3, min: 1, max: 4, about: 'How many pressure ripples leave the lamp.' },
    rippleLife: { default: 1.5, min: 1.0, max: 1.8, about: 'Seconds one pressure ripple takes to spread and fade.' },
    rippleWidth: { default: 0.14, min: 0.08, max: 0.28, about: 'Thickness of each pressure ripple in units.' },
    rippleGap: { default: 0.24, min: 0.12, max: 0.3, about: 'Seconds between one ripple leaving and the next.' },
    sputter: { default: 0.55, min: 0, max: 1, about: 'How much the dying light stutters; 0 for a steady fade.' },
    vent: { default: 9, min: 2, max: 18, about: 'How many pressure motes vent from the lamp.' },
  },
  variants: {
    steady: {
      about: 'A calm leak: the lamp dims evenly without a flicker over just two soft ripples.',
      params: { sputter: 0, rippleCount: 2, rippleGap: 0.28, rippleLife: 1.6, vent: 5 },
      speed: 0.9,
    },
    blowout: {
      about: 'A violent loss of pressure: four fast wide ripples and a burst of steam as the lamp gutters out.',
      params: { rippleReach: 3.2, rippleCount: 4, rippleGap: 0.2, rippleLife: 1.25, sputter: 1, vent: 18, radius: 1.55 },
      colors: ['#ff8a3d', '#b8341c', '#ffe08a'],
    },
    coldLeak: {
      about: 'A cold blue lamp fading slowly on a long thin hiss with wide lazy ripples.',
      params: {
        rippleReach: 2.9, rippleWidth: 0.18, rippleLife: 1.75, rippleGap: 0.3, sputter: 0.3, radius: 1.05, coreSize: 0.36,
      },
      colors: ['#5fc8ff', '#1e4f9c', '#c9efff'],
      speed: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
