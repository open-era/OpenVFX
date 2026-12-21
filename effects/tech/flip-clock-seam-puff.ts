import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { flipClockFlap } from '../../shapes/flip-clock-flap.ts';

type Params = 'tile' | 'flipTime' | 'count' | 'puff' | 'speed' | 'spread' | 'grit';

const DURATION = 1.15;
const START = 0.06;
const INSET = 0.03;
const PIN_X = 0.86;

/** Both versions share one builder; `calm` is the reduced-motion one: a softer, smaller puff with no glint sparks. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { tile, flipTime, count, puff, speed, spread, grit } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const hw = tile * 0.76;
  const hh = tile;
  const seamX = hw * (1 - INSET) * PIN_X;
  const snap = START + flipTime;
  const jet = speed * k * (calm ? 0.72 : 1);
  const fan = spread * (calm ? 0.72 : 1);
  const old = fx.rand.int(10);
  const next = (old + 1) % 10;
  const billows = Math.max(1, Math.round(count * fx.intensity * (calm ? 0.75 : 1)));
  const grains = Math.max(1, Math.round(grit * fx.intensity));

  // The leaf falls under its own momentum, strikes the seam at `snap`, then gives one small recoil.
  const flipAt = (u: number): number => {
    const t = u * DURATION;
    if (t <= START) return 0;
    if (t < snap) return ease.in((t - START) / flipTime);
    const b = Math.min(1, (t - snap) / 0.11);
    return 1 + 0.05 * Math.sin(b * Math.PI) * (1 - b);
  };

  fx.shape(flipClockFlap, {
    name: 'clockFlap', dur: DURATION, size: [hw, hh],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: keys([0, 1], [0.84, 1], [0.97, 0]),
    p: { old, next, flip: flipAt, inset: INSET },
  });

  for (const side of [-1, 1]) {
    const dir = side > 0 ? 0 : Math.PI;
    const at: [number, number] = [side * seamX, 0];
    // Two-sided cloud squeezed from the seam end.
    fx.sprites({
      name: 'seamDust', at: snap, sprite: 'puff', count: billows, emit: 0.08,
      from: { shape: 'point', at }, life: [0.42, 0.68], dir: dir + side * 0.12, spread: fan,
      speed: [jet * 0.62, jet], drag: 4.3, gravity: -1.8,
      size: [puff * 0.6, puff * (flat ? 1 : 1.38)], aspect: [1, 1.35],
      sizeOver: keys([0, 0.05], [0.2, 0.64], [0.46, 1.06], [0.73, 0.88], [1, 0]),
      alpha: flat ? 0.84 : 0.92, alphaOver: fall(0.46),
      color: ['accent', 'accent', 'secondary'], glow: 0,
    });
    // Smaller, hotter curls tight to the hinge.
    fx.sprites({
      name: 'seamDust', at: snap + 0.035, sprite: 'puff', count: Math.max(1, Math.round(billows * 0.58)), emit: 0.05,
      from: { shape: 'point', at }, life: [0.34, 0.54], dir: dir + side * 0.22, spread: fan * 0.7,
      speed: [jet * 0.72, jet * 0.95], drag: 5.2, gravity: -2.4,
      size: [puff * 0.34, puff * (flat ? 0.5 : 1.02)], aspect: [1, 1.3],
      sizeOver: keys([0, 0.18], [0.27, 0.9], [0.58, 1], [1, 0]),
      alphaOver: fall(0.36), color: ['accent', 'core', 'core'], glow: 0.1,
    });
    // Loose grains flung past each cloud, falling back down.
    fx.sprites({
      name: 'seamGrit', at: snap, sprite: 'mote', count: grains, emit: 0.04,
      from: { shape: 'point', at }, life: [0.3, 0.56], dir: dir + side * 0.34, spread: fan + 0.62,
      speed: [speed * k * 0.78, speed * k * 1.32], gravity: 8.6, drag: 3.8,
      size: [0.032 * k, 0.07 * k], aspect: [1, 1.6],
      sizeOver: keys([0, 0.42], [0.16, 1], [0.6, 0.78], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.14,
    });
    if (!calm) {
      // Bright chips of grit flashing off the hinge on the strike.
      fx.sprites({
        name: 'glint', at: snap, sprite: 'spark', count: Math.max(1, Math.round(3 * fx.intensity)),
        from: { shape: 'point', at }, life: [0.11, 0.22], dir: dir + side * 0.4, spread: 1.1,
        speed: [speed * k, speed * k * 1.4], gravity: 3.2, drag: 4.2,
        size: [0.042 * k, 0.065 * k], aspect: [2.2, 4],
        sizeOver: fall(0.25), color: ['core', 'primary'], glow: 0.55,
      });
    }
  }
  // A thin film of dust squeezed along the seam itself, parting above and below the hinge.
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'seamHaze', at: snap, emit: 0.09, sprite: 'puff',
      count: Math.max(1, Math.round(count * 0.55 * fx.intensity)),
      from: { shape: 'line', from: [-seamX * 0.82, 0], to: [seamX * 0.82, 0] },
      life: [0.34, 0.52], dir: (side * Math.PI) / 2, spread: 0.6 * (calm ? 0.72 : 1),
      speed: [1.2 * k, 2.6 * k], drag: 4.8, gravity: side > 0 ? -1.3 : 1.5,
      size: [puff * 0.3, puff * 0.62], aspect: [1, 1.5],
      sizeOver: keys([0, 0.12], [0.3, 0.85], [0.62, 1], [0.9, 0.7], [1, 0]),
      alpha: flat ? 0.78 : 0.86, alphaOver: fall(0.42),
      color: ['primary', 'accent', 'core'], glow: 0,
    });
  }

  fx.signal('snap', snap);
  fx.feel({ at: snap, shake: 0.06 });
  fx.sound('click', { at: START, volume: 0.22, pitch: 1.25 });
  fx.sound('tick', { at: snap, volume: 0.55, pitch: 0.9 });
}

export default defineEffect({
  id: 'tech.flip-clock-seam-puff',
  title: 'Flip clock seam dust puff',
  category: 'tech',
  kind: 'vapour',
  objects: ['clockFlap'],
  use: 'Play on a split-flap clock or scoreboard tile when its leaf snaps down and squeezes a two-sided puff of seam dust from the centre hinge.',
  find: {
    en: ['flip clock seam dust puff', 'split flap dust', 'clock flap snap', 'flip tile puff', 'scoreboard dust'],
    zh: ['翻页时钟接缝扬尘', '翻牌合拢灰尘', '翻板接缝喷尘', '时钟翻片落灰'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.0,
  params: {
    tile: { default: 0.82, min: 0.52, max: 1.04, about: 'Half height of the clock tile in units; its width is three-quarters of that.' },
    flipTime: { default: 0.24, min: 0.12, max: 0.36, about: 'Seconds the leaf takes to swing down and strike the seam.' },
    count: { default: 10, min: 4, max: 16, about: 'Dust billows squeezed from each side of the seam.' },
    puff: { default: 0.26, min: 0.14, max: 0.36, about: 'Half width of a full dust curl in units.' },
    speed: { default: 5.5, min: 3.5, max: 8, about: 'Initial speed of the two dust jets from the seam ends.' },
    spread: { default: 0.62, min: 0.3, max: 1.1, about: 'Opening angle of the two side sprays in radians.' },
    grit: { default: 9, min: 3, max: 16, about: 'Loose grains flung out past each dust cloud.' },
  },
  variants: {
    brass: {
      about: 'A polished brass tile drops slower and throws a wide cloud of warm golden dust.',
      colors: ['#f2b450', '#7a4a22', '#ffd98a', '#fff6e0'],
      params: { flipTime: 0.3, count: 13, puff: 0.3, spread: 0.85, speed: 6.2, grit: 12 },
    },
    quickSnap: {
      about: 'A crisp, quick flip with a tight fast puff of pale grit.',
      speed: 1.15,
      params: { flipTime: 0.12, count: 5, puff: 0.16, speed: 7.6, spread: 0.38, grit: 6 },
    },
    heavy: {
      about: 'A tall heavy tile slams down and blasts a broad thick cloud from the hinge.',
      params: { tile: 1.04, flipTime: 0.34, count: 15, puff: 0.34, speed: 6.4, spread: 0.96, grit: 16 },
      shake: 2,
    },
    quietDust: {
      about: 'Just the clock flap and a soft slow curl of seam dust, with no grit or glint sparks.',
      speed: 0.75,
      parts: { seamGrit: { off: true }, glint: { off: true } },
      params: { count: 11, puff: 0.28, speed: 4.4, spread: 0.7, flipTime: 0.26 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
