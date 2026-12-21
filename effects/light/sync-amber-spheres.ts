import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { signalGlass } from '../../shapes/signal-glass.ts';

type Params = 'count' | 'spread' | 'radius' | 'tilt' | 'blinks' | 'hold' | 'halo' | 'glint';

// The diffuser switches on quickly, rests at full power, then cools more slowly.
function power(phase: number, hold: number): number {
  if (phase < 0.12) return ease.smooth(phase / 0.12);
  return 1 - ease.smooth(Math.min(1, Math.max(0, phase - 0.12 - hold) / 0.26));
}

function build(fx: Fx<Params>): void {
  const { count, spread, radius, tilt, blinks, hold, halo, glint } = fx.p as Record<Params, number>;
  const n = Math.round(count);
  const offset = fx.rand.range(-0.22, 0.22);
  const roll = fx.rand.range(-0.25, 0.25);
  const flat = fx.look.solid > 0;
  const calm = fx.reduced;
  const width = radius * Math.min(1, 0.9 * spread * Math.cos(tilt) * Math.sin(Math.PI / n) / 0.4);
  // Tilt a circular constellation about its horizontal axis, then roll the whole formation.
  const globes = Array.from({ length: n }, (_, i) => {
    const a = TAU * i / n + offset;
    const h = spread * Math.cos(a);
    const v = spread * Math.sin(a) * Math.cos(tilt);
    const z = -spread * Math.sin(a) * Math.sin(tilt);
    return {
      x: h * Math.cos(roll) - v * Math.sin(roll), y: h * Math.sin(roll) + v * Math.cos(roll), z,
      r: width * (1 + 0.18 * z / spread) * fx.rand.range(0.95, 1.05),
    };
  }).sort((a, b) => a.z - b.z);

  const blink = (u: number): number => calm ? 0.46 - 0.18 * Math.cos(TAU * u) : power((u * Math.round(blinks)) % 1, hold);
  const close = { size: keys([0, 1], [0.36, 0.48], [0.7, 0]) };
  const amber = (part: string) => fx.recoloured(part) ? 'primary' as const : 'gold' as const;
  // A single cloud fills the space inside the formation and catches each blink.
  fx.field({ name: 'glints', sprite: 'mote', count: Math.round(7 * n * fx.intensity), life: 2,
    from3d: { shape: 'sphere', r: spread * 0.82 }, speed: spread * 0.13,
    size: [width * 0.095, width * 0.21], color: fx.recoloured('glints') ? 'accent' : 'gold', glow: 0.8,
    sizeOver: u => Math.sin(Math.PI * u) * blink(u) * (calm ? 0.4 : 1), close });
  for (const globe of globes) {
    const { x, y } = globe;
    const pos: [number, number] = [x, y];
    const r = globe.r * Math.pow(fx.intensity, 0.15);
    // Project each camera-facing lens at the apparent radius for its depth.
    if (flat) {
      fx.shape(ring, { name: 'halos', pos, close, color: amber('halos'), color2: amber('halos'),
        size: u => r * (1.1 + halo * 0.17) * blink(u), p: { radius: 0.84, width: 0.12 } });
    } else {
      fx.shape(glow, { name: 'halos', pos, close, color: amber('halos'), color2: amber('halos'),
        size: u => r * halo * (0.6 + 0.4 * blink(u)), alpha: u => 0.88 * blink(u), glow: 1 });
    }
    fx.shape(signalGlass, { name: 'glass', pos, close, size: r / 0.88,
      color: fx.recoloured('glass') ? 'secondary' : 'gold', color2: amber('glass'),
      color3: fx.recoloured('glass') ? 'accent' : 'core', glow: 0,
      p: { power: blink, glint, flat: flat ? 1 : 0 } });
  }
  fx.sound('hit', { pitch: 1.7, volume: 0.1 });
}

export default defineEffect({
  id: 'light.sync-amber-spheres', title: 'Amber spheres blinking in sync', category: 'light',
  use: 'Centre a ring of floating signal spheres on a device to show that all its nodes are active together.',
  find: {
    en: ['spheres blinking amber in sync', 'synchronized flashing orbs', 'amber spheres blinking together', 'glowing balls pulsing in unison'],
    zh: ['同步闪烁的琥珀色光球', '同时亮灭的球灯', '一圈同步脉冲光球'],
  },
  events: ['charge.gather'], kind: 'glow', objects: ['glass'],
  timing: 'loop', duration: 2, release: 0.36, extent: 2.35, extentMax: 3.45,
  params: {
    count: { default: 6, min: 3, max: 7, about: 'Number of spheres sharing the signal.' },
    spread: { default: 1.24, min: 0.95, max: 1.65, about: 'Radius of the circular formation in units.' },
    radius: { default: 0.35, min: 0.21, max: 0.46, about: 'Globe radius before fitting adjacent lenses.' },
    tilt: { default: 0.6, min: 0.24, max: 0.94, about: 'Inclination of the formation in radians.' },
    blinks: { default: 3, min: 1, max: 4, about: 'Shared blinks in each two-second cycle.' },
    hold: { default: 0.23, min: 0.08, max: 0.48, about: 'Fraction of each blink spent fully lit.' },
    halo: { default: 2.5, min: 1.65, max: 3.3, about: 'Reach of the radiance in globe radii.' },
    glint: { default: 0.15, min: 0.09, max: 0.23, about: 'Width of the reflected highlight in globe radii.' },
  },
  variants: {
    warning: { about: 'Three large amber lamps give a brisk warning in short bursts.', params: { count: 3, radius: 0.46, hold: 0.1, blinks: 4 } },
    runway: { about: 'A shallow oval of small blue guide lights marks a landing zone.', colors: ['#43caff', '#1548ab', '#d5ffff'], params: { count: 7, radius: 0.22, tilt: 0.92, spread: 1.6, blinks: 2 } },
    standby: { about: 'Four green spheres hold a long, slow standby signal.', colors: ['#5ce391', '#106252', '#caffed'], params: { count: 4, tilt: 0.28, blinks: 1, hold: 0.47, halo: 2 } },
  },
  build, reduced: build,
});
