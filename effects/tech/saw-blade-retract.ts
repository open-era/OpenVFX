import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { guardHood, sawBlade } from '../../shapes/tech-saw-blade-retract.ts';

type Param = 'travel' | 'bladeSize' | 'guardSize' | 'slideTime' | 'spin' | 'sparks' | 'dust' | 'fan';

const dur = 1.25;

/**
 * A circular saw blade spinning above its guard and sliding down behind the hood. The origin is the centre of the
 * guard; the whole unit grows in, the blade drops into the slot throwing sparks and dust, the lip flashes and a
 * sheen runs along the hood as it seats, then the unit shrinks away. `calm` is the reduced-motion version: the blade
 * barely turns while it still slides in.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { travel, bladeSize, guardSize, slideTime, spin, sparks, dust, fan } = fx.p;
  const k = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Guard geometry in units; the blade is hidden when its centre rests at yEnd behind the hood.
  const g = guardSize;
  const R = bladeSize;
  const guardW = 1.42 * g;
  const guardH = 1.25 * g;
  const gw = 0.8 * guardW;
  const gh = 0.8 * guardH;
  const gc = -0.1 * g;
  const yTop = gc + gh;
  const yEnd = yTop - R - 0.03 * g;
  const yStart = yEnd + travel;
  const bq = R / 0.86;
  const slideStart = 0.05;
  const seat = slideStart + slideTime;
  const turns = spin * (calm ? 0.1 : 1);
  const phase = fx.rand.angle() / 6.2831853;

  // The whole unit grows in at the start and shrinks away at the end, so nothing is left behind.
  const asm = (t: number): number =>
    ease.outCubic(clamp01(t / 0.09)) * ease.smooth(clamp01((dur - t) / 0.25));

  // Blade: spins while it slides down from above the hood into it. Drawn first, so the guard covers it as it drops.
  fx.shape(sawBlade, {
    name: 'blade', at: slideStart, dur: slideTime,
    pos: u => {
      const s = asm(slideStart + u * slideTime);
      const y = yEnd + travel * (1 - ease.smooth(u));
      return [0, y * s];
    },
    size: u => bq * asm(slideStart + u * slideTime),
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.2,
    p: { turn: u => phase - turns * u, radius: 0.8, teeth: 22, depth: 0.09, hole: 0.13 },
  });

  // The protective hood. Its rounded plate sits in front of the blade and hides it once seated.
  fx.shape(guardHood, {
    name: 'guard',
    size: [u => guardW * asm(u * dur), u => guardH * asm(u * dur)],
    pos: u => [0, gc * asm(u * dur)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
  });

  // Sparks thrown off the entry groove while the teeth pass through the lip.
  const hole = 0.3 * g;
  const lipY = yTop + 0.02 * g;
  if (sparks > 0) {
    fx.sprites({
      name: 'sparks', at: slideStart, emit: slideTime * 0.78,
      from: { shape: 'line', from: [-hole, lipY], to: [hole, lipY] },
      sprite: 'spark', count: sparks * k, dir: Math.PI / 2, spread: fan,
      life: [0.14, 0.34], speed: [2.4, 6.6], drag: 2.8, gravity: 10,
      size: [0.05, 0.095], aspect: [1.8, 3.6], sizeOver: fall(0.3),
      alphaOver: flat ? undefined : fall(0.15),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  // Dust squeezed out of the slot and curling up as the blade drops.
  if (dust > 0) {
    fx.sprites({
      name: 'dust', at: slideStart, emit: slideTime * 0.78,
      from: { shape: 'line', from: [-hole * 1.3, lipY], to: [hole * 1.3, lipY] },
      sprite: 'puff', count: dust * k, dir: Math.PI / 2, spread: fan * 1.35,
      life: [0.16, 0.32], speed: [0.5, 1.7], drag: 1.4, gravity: -0.8,
      size: [0.17 * g, 0.36 * g],
      sizeOver: pix ? keys([0, 0.6], [0.35, 1], [1, 0.25]) : keys([0, 0.6], [0.35, 1.15], [1, 1.6]),
      alphaOver: keys([0, 1], [0.35, 0.75], [1, 0]),
      color: ['secondary', 'primary', 'accent'], glow: 0.5, close: { size: fall(0, ease.in) },
    });
  }

  // Sheen running along the lip once the blade seats.
  const xHalf = 1.02 * g;
  const sheenY = gc + 0.6 * guardH;
  const dirS = phase < 0.5 ? 1 : -1;
  fx.ribbon({
    name: 'sheen', at: seat - 0.01, dur: 0.24, segments: 16,
    path: (s) => [(-xHalf + 2 * xHalf * s) * dirS, sheenY],
    head: u => 0.1 + 0.9 * ease.outCubic(u),
    tail: u => 0.9 * ease.outCubic(u),
    width: u => 0.12 * g * Math.sin(Math.PI * clamp01(u)),
    color: ['accent', 'core', 'primary'], glow: 1,
  });

  // Lock flash at the slot as the blade seats.
  fx.shape(glow, {
    name: 'lock', at: seat, dur: 0.26,
    pos: [0, yTop], size: u => (0.5 + 0.85 * ease.outCubic(u)) * g,
    color: 'accent', color2: 'core', alpha: fall(0.15, ease.out), glow: 1,
    p: { radius: 1, power: 2 },
  });
  fx.shape(ring, {
    name: 'lock', at: seat, dur: 0.24,
    pos: [0, yTop - 0.06 * g], size: u => (0.45 + 0.9 * ease.outCubic(u)) * g,
    color: 'accent', color2: 'core', alpha: fall(0.12, ease.out), glow: 0.9,
    p: { radius: u => 0.24 + 0.6 * ease.outCubic(u), width: u => 0.14 - 0.11 * ease.outCubic(u), bloom: 0.5 },
  });

  fx.feel({ at: seat, shake: 0.2 });
  fx.signal('seat', seat);
  fx.sound('sweep', { volume: 0.55, pitch: 0.85 });
  fx.sound('hiss', { at: slideStart, volume: 0.3, pitch: 1.1 });
  fx.sound('click', { at: seat, volume: 0.85, pitch: 1.05 });
  fx.sound('hit', { at: seat, volume: 0.3, pitch: 0.7 });
}

export default defineEffect({
  id: 'tech.saw-blade-retract',
  title: 'Saw blade retract',
  category: 'tech',
  use: 'Play at the centre of a circular saw guard when its blade spins down and slides behind the protective hood.',
  find: {
    en: ['saw blade sliding into cover', 'retracting saw blade', 'blade into guard', 'saw guard closes', 'table saw retract'],
    zh: ['锯片缩回护罩', '锯片滑入护盖', '圆锯收回', '防护罩合上'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: dur,
  extent: 2.5,
  extentMax: 3.6,
  center: [0, 1.0],
  kind: 'spray',
  objects: ['blade', 'guard'],
  params: {
    travel: { default: 1.7, min: 1.0, max: 2.5, about: 'How far above the guard the blade starts before it slides down, in units.' },
    bladeSize: { default: 0.88, min: 0.58, max: 0.95, about: 'Radius of the circular blade in units.' },
    guardSize: { default: 1.1, min: 1.0, max: 1.35, about: 'Size of the protective guard hood.' },
    slideTime: { default: 0.5, min: 0.28, max: 0.68, about: 'Seconds the blade takes to slide down behind the guard.' },
    spin: { default: 4.5, min: 1.5, max: 9, about: 'How many turns the blade makes while it slides in.' },
    sparks: { default: 18, min: 0, max: 42, about: 'Sparks thrown off the slot lip as the blade passes; 0 for none.' },
    dust: { default: 16, min: 0, max: 34, about: 'Dust puffs squeezed out of the slot; 0 for none.' },
    fan: { default: 0.95, min: 0.4, max: 1.6, about: 'How wide the sparks and dust fan out from the slot, in radians.' },
  },
  variants: {
    quickStop: {
      about: 'A fast emergency stop: the blade drops in a blink and throws a wide shower of sparks.',
      colors: ['#ffcf6b', '#ff6a1f', '#fff3c4'], params: { slideTime: 0.28, spin: 9, sparks: 40, fan: 1.4 },
    },
    quietBench: {
      about: 'A tidy workshop stow: a slow, almost spark-free slide with a thin dust wisp.',
      colors: ['#9fb3c8', '#44576b', '#e8f1fa'], params: { slideTime: 0.68, spin: 2, sparks: 4, dust: 6, fan: 0.5 },
    },
    heavyDuty: {
      about: 'A huge blade and oversize guard with a long drop and a thick dust cloud.',
      colors: ['#ffb347', '#a35a16', '#fff0cf'],
      params: { guardSize: 1.32, bladeSize: 0.95, travel: 2.45, slideTime: 0.66, dust: 30 },
    },
    compactSaw: {
      about: 'A small bench saw that tucks neatly into a compact guard with a light spark.',
      params: { guardSize: 1.0, bladeSize: 0.58, travel: 1.05, spin: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
