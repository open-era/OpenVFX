import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

type Params = 'weights' | 'cordLength' | 'swingArc' | 'swings' | 'weightSize' | 'glintSize' | 'glintRate' | 'wallGlow' | 'trace';

// Two seconds: a whole number of drawings at 15 fps (30) and at 12 fps (24), and every swing count is whole, so the loop closes.
const PERIOD = 2;
const shutAway = { size: keys([0, 1], [1, 0]) };
const shutRibbon = { size: keys([0, 1], [0.6, 0], [1, 0]), alpha: keys([0, 1], [0.6, 0], [1, 0]) };

/** Shared builder for the normal play and the calm (reduced motion) play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.round(fx.p.weights);
  const L = fx.p.cordLength;
  const arc = fx.p.swingArc;
  const swings = Math.round(fx.p.swings);
  const wr = fx.p.weightSize;
  const k = Math.sqrt(fx.intensity);
  const rate = Math.round(fx.p.glintRate);
  const gap = 0.8;
  const lag = fx.p.trace;
  const start = fx.rand.next() * 0.15;

  // Angle of weight i at layer time u: a whole number of swings per period. The calm play rests it off to one side.
  const angle = (i: number, u: number): number =>
    calm ? arc * (0.45 - 0.25 * i) : arc * Math.sin(TAU * (swings * u + start + i * 0.22));
  const pivotX = (i: number): number => (i - (n - 1) / 2) * gap;
  const rowZ = (i: number): number => (i - (n - 1) / 2) * 0.12;
  const bobX = (i: number, u: number): number => pivotX(i) + L * Math.sin(angle(i, u));
  const bobY = (i: number, u: number): number => -L * Math.cos(angle(i, u));
  const bobZAt = (i: number, a: number): number => rowZ(i) + 0.18 + 0.32 * Math.sin(a);
  const bobZ = (i: number, u: number): number => bobZAt(i, angle(i, u));
  // 1 for the instant the weight catches the light, 0 between: `rate` flashes per swing.
  const catchLight = (i: number, u: number): number => {
    if (calm) return 0.55;
    const c = Math.cos(TAU * (rate * swings * u + start * 3 + i * 0.31));
    return c > 0.6 ? ((c - 0.6) / 0.4) ** 2 : 0;
  };

  // A soft pool of light on the wall behind the swing.
  fx.shape(fx.look.solid > 0 ? disc : glow, {
    name: 'wallLight', pos: [0, -L * 0.55, -0.38], facing: 'upright',
    size: [((n - 1) * gap * 0.5 + L * 0.9 + 0.8) * fx.p.wallGlow, (L * 0.75 + 0.6) * fx.p.wallGlow],
    color: 'secondary', color2: 'accent', alpha: fx.look.solid > 0 ? 1 : 0.38, close: shutAway,
    p: fx.look.solid > 0 ? { radius: 0.4, hole: -0.1 } : { radius: 1, power: 1.6 },
  });

  for (let i = 0; i < n; i++) {
    const mz = rowZ(i) - 0.04;
    // The arc the weight has just swept, a faint streak on the wall.
    fx.ribbon({
      name: 'sweep',
      path: (s, u) => {
        const a = angle(i, u - (1 - s) * lag * 0.35 / swings);
        return [pivotX(i) + L * Math.sin(a), -L * Math.cos(a), bobZAt(i, a) - 0.05];
      },
      head: 1, tail: 0, width: 0.1 * wr * 4, color: ['accent', 'primary'], alpha: 1, glow: 0.8, close: shutRibbon,
    });
    // The cord from its mount to the weight.
    fx.ribbon({
      name: 'cord',
      path: (s, u) => [pivotX(i) + s * (bobX(i, u) - pivotX(i)), s * bobY(i, u), mz + s * (bobZ(i, u) - mz)],
      head: 1, tail: 0, width: 0.07, taper: () => 1, color: 'accent', close: shutRibbon,
    });
    fx.shape(disc, {
      name: 'mount', pos: [pivotX(i), 0, mz], facing: 'upright', size: 0.16, color: 'secondary', color2: 'accent', close: shutAway,
      p: { radius: 0.6, hole: -0.1 },
    });
    // The weight: a heavy bob that hangs from the cord.
    fx.shape(disc, {
      name: 'weight', pos: (u) => [bobX(i, u), bobY(i, u), bobZ(i, u)], size: wr, color: 'secondary', color2: 'primary',
      close: shutAway, p: { radius: 0.6, hole: -0.1 },
    });
    // A bright patch on its shoulder that slides as it turns to the light.
    fx.shape(disc, {
      name: 'gleam', pos: (u) => [bobX(i, u) - wr * 0.3 + wr * 0.25 * Math.sin(angle(i, u)), bobY(i, u) + wr * 0.35, bobZ(i, u) + 0.04],
      size: wr * 0.3, color: 'core', color2: 'core', alpha: 0.95, close: shutAway, p: { radius: 0.6, hole: -0.1 },
    });
    // The flare when the weight catches the light.
    fx.shape(burst, {
      name: 'glint', pos: (u) => [bobX(i, u) - wr * 0.3, bobY(i, u) + wr * 0.35, bobZ(i, u) + 0.08],
      size: (u) => (calm ? 0.55 : 0.12 + 0.88 * catchLight(i, u)) * fx.p.glintSize * k * 1.2,
      rot: (u) => (calm ? 0.2 : TAU * 0.08 * Math.sin(TAU * swings * u + i)),
      color: 'core', color2: 'primary', glow: 1, close: shutAway,
      p: { radius: 1, spikes: 4, sharp: 2.4, inner: 0.1, jitter: 0 },
    });
  }
}

export default defineEffect({
  id: 'light.swinging-weight-glint',
  title: 'Swinging weight glint',
  category: 'light',
  use: 'A heavy weight swings on a cord against a wall and flares with a glint each time it catches the light: a pendulum, a plumb bob, a clock weight, a hanging trap. Place it at the mount.',
  find: {
    en: ['swinging weight', 'pendulum glint', 'weight glinting on wall', 'swinging plumb bob', 'hanging weight shine', 'two weights swing reflecting light'],
    zh: ['摆动的重物', '钟摆反光', '摆锤闪光'],
  },
  events: [],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.45,
  extent: 2.2,
  extentMax: 5,
  center: [0, -1.3],
  kind: 'glints',
  objects: ['cord', 'mount', 'weight'],
  params: {
    weights: { default: 1, min: 1, max: 3, about: 'How many weights hang side by side.' },
    cordLength: { default: 1.8, min: 1.2, max: 2.6, about: 'How long the cord is.' },
    swingArc: { default: 0.6, min: 0.25, max: 0.9, about: 'How wide it swings, in radians.' },
    swings: { default: 1, min: 1, max: 3, about: 'How many swings in each two seconds.' },
    weightSize: { default: 0.4, min: 0.25, max: 0.6, about: 'How big the weight is.' },
    glintSize: { default: 0.8, min: 0.4, max: 1.2, about: 'How big the flare of light is.' },
    glintRate: { default: 2, min: 1, max: 4, about: 'How many times a swing it catches the light.' },
    wallGlow: { default: 1, min: 0.5, max: 1.5, about: 'How wide the pool of light on the wall is.' },
    trace: { default: 0.5, min: 0.1, max: 1, about: 'How long a streak the weight leaves on the wall.' },
  },
  variants: {
    twin: { about: 'Two weights swing out of step, each catching the light.', params: { weights: 2 }, colors: ['#9fd8ff', '#4a7bd0', '#ffffff'] },
    trio: { about: 'Three weights in a row, a slow ripple of glints.', params: { weights: 3, swingArc: 0.5, glintSize: 0.6, wallGlow: 1.4 } },
    heavy: { about: 'One big brass weight on a long cord, slow and wide.', params: { weightSize: 0.6, cordLength: 2.4, swingArc: 0.8, glintRate: 1 }, colors: ['#ffb347', '#a8641a', '#fff0c0'] },
    tick: { about: 'A small weight ticking fast, flaring often.', params: { weightSize: 0.26, cordLength: 1.3, swings: 3, glintRate: 4, glintSize: 0.5, swingArc: 0.35 } },
    medal: { about: 'A big gold medal sways slowly, a broad sheen sliding across its face as the glint flares.', params: { weightSize: 0.6, cordLength: 1.5, swingArc: 0.78, swings: 1, glintSize: 0.7, glintRate: 1, wallGlow: 0.7, trace: 0.25 }, colors: ['#ffd45e', '#b07a1f', '#fff7d6'], parts: { gleam: { size: 1.55, offset: [0.18, -0.21], opacity: 0.9 }, wallLight: { opacity: 0.5 }, sweep: { opacity: 0.4 }, glint: { size: 0.85 } } },
  },
  build(fx) {
    make(fx, false);
    fx.sound('shimmer' as Parameters<typeof fx.sound>[0]);
  },
  reduced(fx) {
    make(fx, true);
    fx.sound('shimmer' as Parameters<typeof fx.sound>[0]);
  },
});
