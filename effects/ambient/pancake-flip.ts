import { defineEffect, clamp01, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { pancakeFlip, skilletPan } from '../../shapes/pancake-flip.ts';

type Knob = 'radius' | 'height' | 'reach' | 'turns' | 'brown' | 'sparkles' | 'trailWidth' | 'steam' | 'panSize';

const duration = 2;
const takeoff = 0.08;
const landing = 0.72;
const restY = 0.07;

function sequence(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { radius, height, reach, turns, brown, sparkles, trailWidth, steam, panSize } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const D = duration;
    const arcH = calm ? 0.34 * height : height;
    const arcR = calm ? 0.24 * reach : reach;
    const flight = (u: number) => clamp01((u - takeoff) / (landing - takeoff));
    const arcPos = (t: number): [number, number] => [
      arcR * (Math.sin(Math.PI * t) + 0.25 * Math.sin(2 * Math.PI * t)),
      restY + arcH * 4 * t * (1 - t),
    ];
    const vanish = (u: number) => 1 - ease.smooth(clamp01((u - 0.84) / 0.13));
    const phase = fx.rand.angle();
    const lean = fx.rand.range(-0.07, 0.07);
    const sizeJitter = fx.rand.range(0.96, 1.04);
    const restAspect = 0.43;
    const turnAt = (u: number) => {
      const t = flight(u);
      return TAU * turns * (calm ? ease.inOut(t) : t);
    };
    const aspectAt = (u: number) => {
      const t = flight(u);
      const air = restAspect + (1 - restAspect) * Math.pow(Math.sin(Math.PI * t), 0.85);
      const settle = u > landing ? 1 - 0.10 * Math.sin(Math.PI * clamp01((u - landing) / 0.1)) : 1;
      return air * settle;
    };
    const wobble = calm ? 0.04 : 0.11;
    const rotAt = (u: number) => {
      const t = flight(u);
      return lean + wobble * Math.sin(t * Math.PI * 2 + phase) * Math.sin(Math.PI * t);
    };

    // 1. The pan, an object the effect happens to.
    fx.shape(skilletPan, {
      name: 'pan', dur: D,
      pos: [-0.15 * panSize, 0],
      size: [(u) => 2.15 * panSize * vanish(u), (u) => 0.62 * panSize * vanish(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.03,
    });

    // 2. A sizzle ring spreading on the pan when the pancake lands.
    fx.shape(ring, {
      name: 'sizzle', at: landing * D, dur: 0.5, pos: [0, restY + 0.02],
      size: [
        (u) => (1.55 + 0.75 * ease.outCubic(u)) * (0.72 + 0.26 * panSize),
        (u) => (1.55 + 0.75 * ease.outCubic(u)) * (0.28 + 0.10 * panSize),
      ],
      color: 'accent', color2: 'accent', glow: 0.75,
      alpha: fall(0.3, ease.out),
      p: { radius: ramp(0.55, 0.78, ease.outCubic), width: ramp(0.22, 0.04, ease.out) },
    });

    // 3. Golden arc trail left behind the flipping pancake, drawn along the very same toss curve.
    const span = 0.42;
    const head = (u: number) => flight(u);
    const tail = (u: number) => {
      const t = flight(u);
      const after = clamp01((u - landing) / 0.12);
      return Math.max(0, t - span * (1 - after));
    };
    const trailOn = (u: number) => clamp01((u - takeoff + 0.015) / 0.07) * (1 - clamp01((u - landing) / 0.13));
    const flat = fx.look.solid > 0;
    const trailW = (u: number) => trailWidth * trailOn(u) * (0.62 + 0.38 * flight(u));
    if (!flat) {
      fx.ribbon({
        name: 'arcTrail', dur: D, segments: 30, path: (s: number) => arcPos(s), head, tail,
        width: (u) => 2.3 * trailW(u), taper: (s: number) => 0.12 + 0.88 * Math.pow(s, 0.5),
        color: 'gold', alpha: 0.3, glow: 1,
      });
    }
    fx.ribbon({
      name: 'arcTrail', dur: D, segments: 30, path: (s: number) => arcPos(s), head, tail,
      width: trailW, taper: (s: number) => 0.12 + 0.88 * Math.pow(s, 0.5),
      color: ['gold', 'core'], glow: 0.8,
    });

    // 4. Curling steam wisps lifting off the hot pan before and after the toss.
    const steamW = flat ? 0.07 + 0.08 * steam : 0.15 + 0.17 * steam;
    const steamLen = 0.55 + 0.75 * steam;
    const steamAlpha = flat ? 1 : 0.42;
    for (let i = 0; i < 3; i++) {
      const lane = (i - 1) * 0.34;
      const sway = fx.rand.range(0.1, 0.19) * (0.6 + 0.4 * steam);
      const curl = phase + i * 2.1;
      const len = steamLen * (i === 1 ? 1.15 : 0.9);
      for (const wave of [0, 1]) {
        const at = wave === 0 ? 0 : landing * D;
        const dur = wave === 0 ? 1.1 : 0.5;
        const startU = wave === 0 ? 0 : landing;
        const open = wave === 0
          ? keys([0, 0], [0.18, 1], [0.74, 1], [1, 0])
          : keys([0, 0], [0.22, 1], [0.62, 1], [1, 0]);
        const shrink = (u: number) => vanish(startU + clamp01(u) * dur / D);
        fx.ribbon({
          name: 'steam', at, dur, segments: 14, alpha: steamAlpha, glow: 0.18,
          width: (u) => steamW * open(u) * shrink(u),
          taper: (s: number) => Math.sin(Math.PI * s) ** 0.6,
          path: (s: number, u: number) => [
            lane + (0.25 + 0.75 * s) * sway * Math.sin(5.0 * s - u * 8.0 + curl) * (0.35 + 0.65 * u) * shrink(u),
            restY + 0.04 + s * len * (0.32 + 0.68 * ease.outCubic(u)) * shrink(u),
          ],
          color: ['gold', 'core', 'core'],
        });
      }
    }

    // 5. The golden pancake itself: up the toss arc, one or more flips, back into the pan.
    const rEff = (radius * sizeJitter) / 0.84;
    fx.shape(pancakeFlip, {
      name: 'pancake', dur: D,
      pos: (u) => {
        const t = flight(u);
        const [x, y] = arcPos(t);
        const dip = u > landing ? 0.045 * Math.sin(Math.PI * clamp01((u - landing) / 0.1)) : 0;
        return [x, y - dip];
      },
      size: [(u) => rEff * vanish(u), (u) => rEff * vanish(u) * aspectAt(u)],
      rot: rotAt,
      color: 'gold', color2: 'secondary', color3: 'core', glow: 0.06,
      p: { turn: turnAt, thick: 0.17, brown },
    });

    // 6. Golden glints shed along the arc.
    const perBurst = Math.max(1, Math.round(sparkles * fx.intensity / 4));
    for (const tf of [0.15, 0.38, 0.62, 0.86]) {
      const p = arcPos(tf);
      fx.sprites({
        name: 'sparkles', at: (takeoff + tf * (landing - takeoff)) * D, count: perBurst, emit: 0.05,
        life: [0.28, 0.46], sprite: 'spark',
        from: { shape: 'point', at: [p[0] + fx.rand.range(-0.1, 0.1) * k, p[1] + fx.rand.range(-0.1, 0.1) * k] },
        dir: Math.PI / 2 + fx.rand.range(-0.5, 0.5), spread: 2.6,
        speed: [0.4 * k, 1.45 * k], gravity: 2.4, drag: 1.6,
        size: [0.055, 0.1], aspect: [1.4, 2.6], rot: 'velocity', spin: [-2, 2],
        sizeOver: (u) => 1 - 0.55 * u * u, alphaOver: fade(0.08, 0.45),
        color: ['core', 'accent', 'gold'], glow: 0.85,
      });
    }

    // 7. A golden glint star on the pancake as it lands.
    fx.shape(burst, {
      name: 'sizzle', at: landing * D, dur: 0.32, pos: [0, restY + 0.06],
      size: (u) => 0.9 * Math.sin(Math.PI * Math.sqrt(u)) * (0.75 + 0.25 * radius),
      rot: (u) => u * 0.35 + phase,
      color: 'core', color2: 'gold', color3: 'accent', glow: 0.9,
      p: { spikes: 8, inner: 0.16, sharp: 2.3, radius: 0.86, jitter: 0.3 },
    });

    fx.sound('whoosh', { at: takeoff * D, volume: 0.5, pitch: 1.05 });
    fx.sound('sparkle', { at: (takeoff + 0.5 * (landing - takeoff)) * D, volume: 0.32, pitch: 1.15 });
    fx.sound('pop', { at: landing * D, volume: 0.55, pitch: 1.1 });
    fx.sound('hiss', { at: landing * D, volume: 0.24, pitch: 0.95 });
    fx.feel({ at: landing * D, shake: 0.06 });
  };
}

export default defineEffect({
  id: 'ambient.pancake-flip',
  title: 'Golden pancake flip',
  category: 'ambient',
  use: 'Play over a hot skillet when a golden pancake is tossed up, flips over along an arc and drops back into the pan.',
  find: {
    en: ['golden pancake flipping in arc', 'pancake toss', 'flipping pancake', 'pancake flip', 'tossing pancake in pan', 'cooking flip'],
    zh: ['黄金煎饼翻转', '煎饼翻面', '抛煎饼', '平底锅翻饼', '煎饼抛回锅里'],
  },
  events: ['pickup.item'],
  timing: 'once', duration, extent: 2.6, extentMax: 3.4, center: [0.1, 1.35],
  kind: 'debris', objects: ['pan', 'pancake'],
  params: {
    radius: { default: 0.82, min: 0.58, max: 1.05, about: 'Radius of the pancake.' },
    height: { default: 2.25, min: 1.25, max: 2.75, about: 'Height of the toss arc in units.' },
    reach: { default: 1.45, min: 0.75, max: 1.9, about: 'How far the toss swings to the side before coming back to the pan.' },
    turns: { default: 1, min: 0.5, max: 2, about: 'Number of flips the pancake makes in the air.' },
    brown: { default: 0.65, min: 0.15, max: 1, about: 'How deeply toasted the golden patches are.' },
    sparkles: { default: 16, min: 6, max: 30, about: 'How many golden glints fly off along the arc.' },
    trailWidth: { default: 0.34, min: 0.16, max: 0.5, about: 'Width of the golden arc left behind the pancake.' },
    steam: { default: 0.7, min: 0.3, max: 1.1, about: 'Amount and reach of steam lifting off the hot pan.' },
    panSize: { default: 1, min: 0.82, max: 1.22, about: 'Size of the skillet.' },
  },
  variants: {
    blueberry: {
      about: 'A deep violet pancake with darker toasted spots and a plum glow.',
      params: { brown: 0.95, trailWidth: 0.3 },
      colors: ['#8a6bff', '#3a2a8f', '#ffe6a8'],
    },
    shortToss: {
      about: 'A small pancake barely lifts off the pan and turns over once low over the rim.',
      params: { radius: 0.62, height: 1.3, reach: 0.8, turns: 0.5, sparkles: 8 },
      speed: 1.15,
    },
    doubleFlip: {
      about: 'A wide high toss with two full flips and a broad golden trail.',
      params: { turns: 2, height: 2.75, reach: 1.85, trailWidth: 0.46, sparkles: 28 },
    },
    steamy: {
      about: 'A slow, steamier flip that billows extra vapour over a hot pan with the landing glint off.',
      params: { steam: 1.1, height: 2.5, sparkles: 24, trailWidth: 0.36 },
      speed: 0.82,
      parts: { sizzle: { off: true } },
    },
  },
  build: sequence(false),
  reduced: sequence(true),
});
