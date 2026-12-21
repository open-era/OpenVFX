import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { flashLens } from '../../shapes/flash-lens.ts';

type Params = 'length' | 'thickness' | 'flashSize' | 'snap' | 'taper' | 'sparks' | 'sparkSpeed' | 'spread' | 'embers';

/** Share of the flash-lens quad the visible body fills (see shapes/flash-lens.ts). */
const FIT_X = 0.93;
const FIT_Y = 0.8;

function paint(fx: Fx<Params>, calm: boolean): void {
  const { length, thickness, flashSize, snap, taper, sparks, sparkSpeed, spread, embers } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dur = 0.54;
  const open = calm ? 0.08 : 0.03;
  const snapT = calm ? Math.max(snap, 0.26) : snap;
  const collapse = open + snapT;
  const fadeStart = collapse + 0.05;
  const tilt = (fx.rand.next() - 0.5) * 0.12;
  const len = length * k * (1 + (fx.rand.next() - 0.5) * 0.08);
  const R = flashSize * k;
  const thick = thickness * k;

  // Half-width and half-height of the lens body in units at time t: a quick pop open, then the broad flash
  // squeezes shut while its width stretches into the line.
  const halfH = (t: number): number => {
    if (t <= open) return R * ease.outCubic(t / open);
    if (t <= collapse) return lerp(R, thick, ease.inOut((t - open) / snapT));
    return thick;
  };
  const halfW = (t: number): number => {
    if (t <= open) return R * ease.outCubic(t / open);
    if (t <= collapse) return lerp(R, len, ease.inOut((t - open) / snapT));
    return len;
  };
  // 1 until `start`, then off smoothly, reaching 0 at `end`.
  const fade = (t: number, start: number, end: number): number => {
    if (t <= start) return 1;
    if (t >= end) return 0;
    return (1 - (t - start) / Math.max(1e-4, end - start)) ** 1.5;
  };

  // The broad flash: a soft lens of the second colour behind the hot lens, the lens itself, and a quick starburst pop.
  fx.shape(flashLens, {
    name: 'bloom', dur, rot: tilt,
    size: [(u) => (halfW(u * dur) * 1.06) / FIT_X, (u) => (halfH(u * dur) * 1.45) / FIT_Y],
    color: 'secondary', alpha: (u) => 0.55 * fade(u * dur, fadeStart - 0.03, dur),
    glow: 0.5, p: { waist: Math.max(0.35, taper * 0.8), core: 0.35, bloom: 0.5 },
  });
  fx.shape(flashLens, {
    name: 'flash', dur, rot: tilt,
    size: [(u) => halfW(u * dur) / FIT_X, (u) => halfH(u * dur) / FIT_Y],
    color: 'primary', color2: 'core', alpha: (u) => fade(u * dur, fadeStart, dur),
    glow: 0.9, p: { waist: taper, core: 0.6, bloom: 0.6 },
  });
  fx.shape(burst, {
    name: 'flash', dur: calm ? 0.1 : 0.16,
    size: (u) => R * (calm ? 0.55 + 0.35 * ease.outCubic(u) : 0.45 + 1.05 * ease.outExpo(u)),
    rot: fx.rand.angle(), color: 'accent',
    alpha: calm ? keys([0, 0.6], [1, 0]) : fall(0.15, ease.out), glow: 0.85,
    p: { spikes: 6 + fx.rand.int(3), sharp: 2.3, inner: ramp(0.26, 0.07), jitter: 0.5 },
  });

  // The hot core that burns along the finished line, a little narrower than the lens and slower to go.
  const burnIn = calm ? 0.1 : 0.12;
  fx.shape(flashLens, {
    name: 'burn', at: 0.02, dur: dur - 0.02, rot: tilt,
    size: [(u) => Math.max(len * 0.8, halfW((u * (dur - 0.02)) + 0.02) * 0.88) / FIT_X,
      (u) => Math.max(thick * 0.9, 0.105 * k, halfH((u * (dur - 0.02)) + 0.02) * 0.75) / FIT_Y],
    color: 'accent', color2: 'core',
    alpha: (u) => {
      const t = u * (dur - 0.02) + 0.02;
      return Math.min(1, t / burnIn) * fade(t, fadeStart + 0.01, dur - 0.08);
    },
    glow: 1, p: { waist: Math.max(0.4, taper * 0.9), core: 1.9, bloom: 0.5 },
  });

  // Sparks squeezed out of the two ends of the line as it snaps shut.
  if (sparks >= 1) {
    const half = Math.max(1, Math.round((sparks * fx.intensity) / 2));
    const emitAt = Math.max(0.04, collapse * 0.72);
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'sparks', at: emitAt, emit: 0.04, sprite: 'spark', count: half, life: [0.2, 0.34],
        from: { shape: 'point', at: [side * len * 0.8 * ct, side * len * 0.8 * st] },
        dir: side > 0 ? tilt : Math.PI + tilt, spread, speed: [sparkSpeed * 0.45 * k, sparkSpeed * k],
        drag: 5.5, gravity: 4.5, size: [0.06, 0.1], aspect: [2.8, 5.2],
        sizeOver: keys([0, 0], [0.1, 1], [0.65, 0.9], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.9,
      });
    }
  }

  // A few slow motes cooling along the line.
  if (embers >= 1) {
    const reach = len * 0.85;
    fx.sprites({
      name: 'embers', at: collapse, sprite: 'mote', count: embers * fx.intensity, life: [0.18, 0.3],
      from: { shape: 'line', from: [-reach * Math.cos(tilt), -reach * Math.sin(tilt)], to: [reach * Math.cos(tilt), reach * Math.sin(tilt)] },
      spread: 6.28, speed: [0.25, 1.1], drag: 2.5, gravity: -2,
      size: [0.055, 0.09], sizeOver: keys([0, 0.4], [0.2, 1], [1, 0]),
      color: ['primary', 'secondary'], glow: 0.9,
    });
  }

  fx.light({ name: 'light', dur: 0.2, color: 'primary', intensity: (u) => (1 - u) ** 2, radius: 3 * k });
  fx.feel({ shake: calm ? 0.06 : 0.22, hitstop: calm ? 20 : 45 });
  fx.sound('hit');
}

export default defineEffect<Params>({
  id: 'impact.flash-narrows',
  title: 'Flash narrows to line',
  category: 'impact',
  use: 'A solid blow lands and a broad impact flash snaps shut into one razor-thin line along the cut; point it along +x.',
  find: {
    en: ['impact flash narrows to line', 'flash to line', 'flash collapses into a line', 'thin line impact', 'narrow flash slash'],
    zh: ['闪光收窄成线', '冲击闪光变线', '细线闪击', '受击收束光线'],
  },
  events: ['hit.heavy', 'hit.crit'],
  timing: 'once',
  duration: 0.66,
  extent: 2.95,
  extentMax: 4.1,
  kind: 'glow',
  objects: [],
  elemental: true,
  params: {
    length: { default: 1.65, min: 1.1, max: 2.3, about: 'Half-length of the line the flash narrows into, in units.' },
    thickness: { default: 0.16, min: 0.13, max: 0.36, about: 'Half-height of the finished line in units: 0.13 a hairline, 0.36 a broad bar.' },
    flashSize: { default: 0.95, min: 0.5, max: 1.4, about: 'Half-height of the broad flash at impact, before it narrows.' },
    snap: { default: 0.17, min: 0.08, max: 0.32, about: 'Seconds the broad flash takes to collapse into the line.' },
    taper: { default: 0.65, min: 0.3, max: 1.5, about: 'How sharply the line tapers to points at its tips: 0.3 blunt, 1.5 needle sharp.' },
    sparks: { default: 8, min: 0, max: 22, about: 'How many sparks jet from the two ends of the line; 0 for none.' },
    sparkSpeed: { default: 7, min: 3.5, max: 10, about: 'Top speed of the end sparks in units per second.' },
    spread: { default: 0.42, min: 0.08, max: 1.1, about: 'Width of each end jet in radians: narrow shoots straight out, wide fans.' },
    embers: { default: 6, min: 0, max: 16, about: 'How many slow cooling motes lift off the line; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A heavier blow: a bigger broad flash, a longer line and a dense spray of end sparks.',
      scale: 1.08, shake: 1.6,
      params: { flashSize: 1.3, length: 2.1, thickness: 0.22, snap: 0.2, sparks: 18, sparkSpeed: 8.5 },
    },
    razor: {
      about: 'Just the razor line: a hairline with a tight, quick collapse and no sparks or motes.',
      params: { thickness: 0.13, length: 2.3, flashSize: 0.7, snap: 0.1, sparks: 0, embers: 0 },
    },
    minor: {
      about: 'A light hit: a small quick flash and a short thin line with only a few sparks.',
      scale: 0.78, speed: 1.18,
      params: { flashSize: 0.62, length: 1.15, thickness: 0.13, snap: 0.1, sparks: 4, embers: 2 },
    },
    slow: {
      about: 'Slow motion: the broad flash hangs before it narrows, so the collapse reads clearly.',
      speed: 0.6,
      params: { snap: 0.3, thickness: 0.24, length: 1.9, sparks: 10 },
    },
    crimson: {
      about: 'A hot crimson strike: a deep red flash and line with amber end sparks.',
      colors: ['#ff3355', '#8a0f2a', '#ffb347', '#fff0e0'],
      params: { sparks: 12, flashSize: 1.1 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
