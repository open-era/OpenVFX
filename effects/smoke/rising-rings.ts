import { defineEffect } from '../../core/index.ts';
import { smokeRoll } from '../../shapes/smoke-roll.ts';

function rise(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { count, radius, height, width, tilt, spin, roughness, interval } = fx.p as Record<'count' | 'radius' | 'height' | 'width' | 'tilt' | 'spin' | 'roughness' | 'interval', number>;
  const n = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const life = 3.2 - interval * (n - 1);
  const flat = fx.look.solid > 0;
  for (let i = 0; i < n; i++) {
    const phase = i * 2.4;
    const at = i * interval;
    const travel = (u: number) => calm ? 0.17 + (n - 1 - i) / n * 0.77 + 0.09 * u : u * (1.24 - 0.24 * u);
    const size = (u: number) => k * radius * (0.28 + 0.72 * travel(u) * (1.43 - 0.43 * travel(u))) / 0.69;
    const y = (u: number) => k * height * travel(u);
    const x = (u: number) => k * radius * 0.08 * Math.sin(phase + 3 * u) * travel(u);
    const z = (u: number) => k * radius * 0.14 * Math.cos(phase + 2.4 * u) * travel(u);
    const turn = (u: number) => phase + spin * (calm ? 0.06 : 1) * u * (1.4 - 0.4 * u) * Math.PI * 2;
    const fade = (u: number) => Math.min(1, u * 11, (1 - u) * 2.6);
    for (const [layer, name] of ['veil', 'rings', 'curls'].entries()) {
      const opacity = [0.32, 0.86, 0.62][layer]!;
      fx.shape(smokeRoll, {
        name, facing: 'floor', at, dur: life, size,
        pos: (u: number) => [x(u), y(u), z(u) + (layer - 1) * 0.045 * size(u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        alpha: flat ? 1 : (u) => opacity * fade(u),
        p: {
          layer, phase: turn, tilt, rough: roughness,
          width: (u) => width * (1.14 - 0.28 * u) * (flat ? Math.min(1, u * 10) : 1),
          roll: (u) => u * (calm ? 0.22 : 1.45),
          shed: (u) => Math.pow(Math.max(0, (u - 0.56) / 0.44), 2) * 4,
        },
      });
    }
    fx.sound('whoosh', { at, volume: 0.24, pitch: 0.75 + 0.07 * i });
  }
}

export default defineEffect({
  id: 'smoke.rising-rings',
  title: 'Rising smoke rings',
  category: 'smoke',
  use: 'Play at a vent or chimney mouth to send a train of smoke rings widening into the air.',
  find: {
    en: ['rising smoke rings widening upward', 'ascending smoke hoops', 'expanding vapour rings', 'chimney smoke rings', 'vortex ring train'],
    zh: ['向上扩散的烟圈', '升腾烟环', '烟囱吐烟圈', '上升涡环'],
  },
  events: [],
  timing: 'once', duration: 3.3,
  extent: 3.9, center: [0, 1.7], extentMax: 5.3,
  kind: 'rings', objects: [], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'How many smoke rings the vent releases.' },
    radius: { default: 1.43, min: 1, max: 1.8, about: 'Radius reached by the widening rings in units.' },
    height: { default: 3.5, min: 2.7, max: 4.3, about: 'Distance each vortex climbs before dispersing.' },
    width: { default: 0.085, min: 0.06, max: 0.11, about: 'Thickness of the rolling bank relative to the ring size.' },
    tilt: { default: 0.32, min: 0.26, max: 0.44, about: 'How much of the opening is visible from above.' },
    spin: { default: 0.31, min: -0.6, max: 1.65, about: 'Turns of the smoke around each opening, reversed for negative values.' },
    roughness: { default: 0.95, min: 0.4, max: 1.25, about: 'How deeply the curling eddies cut into each rim.' },
    interval: { default: 0.54, min: 0.36, max: 0.6, about: 'Seconds between consecutive puffs.' },
  },
  variants: {
    spinningDark: {
      about: 'Dark spinning smoke rings with thick charcoal folds for a cursed vent.',
      colors: ['#4c4e60', '#1e1e2a', '#a9a6b4'], params: { spin: 1.5, width: 0.1, roughness: 1.2, tilt: 0.36, interval: 0.58 },
    },
    steam: {
      about: 'Four small white steam rings escape in quick succession from a pressure valve.',
      colors: ['#bddde6', '#6894ad', '#f4fcff'], speed: 1.3, params: { count: 4, radius: 1.04, interval: 0.38, height: 4.1 },
    },
    incense: {
      about: 'Two thin rings of lavender incense drift slowly above a censer.',
      colors: ['#b792d6', '#694c91', '#f9d0ef'], speed: 0.73, params: { count: 2, interval: 0.6, width: 0.06, spin: -0.38, roughness: 0.52 },
    },
    candleRing: {
      about: 'Four warm amber halos rise like a ring of candle flames glowing through thick incense.',
      colors: ['#ffb347', '#b3541e', '#fff2c2'], speed: 0.58, glow: 1.6, intensity: 1.1,
      params: { count: 4, radius: 1.5, height: 3.8, width: 0.11, tilt: 0.44, spin: 0.28, roughness: 0.86, interval: 0.44 },
    },
    wickSpiral: {
      about: 'Four thin pale curls stack and spiral slowly upward from a candle wick while the wide rings stay off.',
      colors: ['#e4d3b8', '#8a7058', '#ffdf9a'], speed: 0.8,
      params: { count: 4, radius: 1.12, height: 4.3, width: 0.07, tilt: 0.3, spin: 1.65, roughness: 0.5, interval: 0.36 },
      parts: { rings: { off: true } },
    },
  },
  build(fx) { rise(fx, false); },
  reduced(fx) { rise(fx, true); },
});
