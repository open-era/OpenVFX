import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.rope-split-pulse',
  title: 'Rope lights up both ways',
  category: 'light',
  use: 'Place at the low point of a hanging rope when a strike sends twin lights from the middle to both ends.',
  find: {
    en: ['rope lights up both ways', 'bidirectional rope pulse', 'two sparks race along a cord', 'cable lights from the center out', 'twin pulses on a rope'],
    zh: ['绳子向两端亮起', '绳索双向脉冲', '光从绳子中间传向两头', '双向导光绳'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.4, extent: 3.25, extentMax: 4.5,
  kind: 'pathpulse', objects: ['rope', 'bindings'], elemental: true,
  params: {
    span: { default: 5.4, min: 3.6, max: 7.4, about: 'Horizontal distance between the two bound ends.' },
    sag: { default: 0.94, min: 0.08, max: 1.65, about: 'Height of the ends above the middle of the rope.' },
    width: { default: 0.24, min: 0.12, max: 0.32, about: 'Thickness of the twisted cord and its bindings.' },
    twists: { default: 12, min: 7, max: 23, about: 'Number of turns in the rope between its ends.' },
    travel: { default: 0.84, min: 0.48, max: 0.96, about: 'Seconds for both lights to reach their ends.' },
    tail: { default: 0.49, min: 0.2, max: 0.85, about: 'Length of each luminous wake as a fraction of its half of the rope.' },
    flare: { default: 0.43, min: 0.22, max: 0.53, about: 'Radius of the two moving glints.' },
  },
  variants: {
    tripwire: { about: 'A fast pair of icy lights races down a taut fine line.', colors: ['#087ebf', '#142e72', '#26c9dd'], params: { sag: 0.08, width: 0.19, travel: 0.59, tail: 0.32 } },
    lanternCord: { about: 'Warm long streaks run up a deeply slung festival cord.', colors: ['#ff9440', '#a02d4c', '#ffea77'], params: { sag: 1.53, twists: 10, tail: 0.81, travel: 0.95 } },
    hawser: { about: 'A short heavy braid carries two large violet sparks.', colors: ['#bb83ff', '#59218b', '#f8bafa'], params: { width: 0.29, span: 4.1, twists: 8, flare: 0.49 } },
  },
  build(fx) {
    const { span, sag, width, twists, travel, tail, flare } = fx.p as Record<'span' | 'sag' | 'width' | 'twists' | 'travel' | 'tail' | 'flare', number>;
    const calm = fx.reduced;
    const soft = fx.look.edge > 0.2;
    const phase = fx.rand.angle();
    const radius = flare * Math.sqrt(fx.intensity);
    const end = 0.08 + travel;
    const life = end + 0.34;
    const thread = keys([0, 0.18], [0.085, 1], [end / life, 1], [(end + 0.16) / life, 0.58], [(end + 0.23) / life, 0]);
    const tipFade = fall(0.2);
    // Signed distance along the span: the low point sits at the origin while the bound ends sweep back in depth.
    const bow = 0.16 * span;
    const point = (t: number): Vec3 => [span * 0.5 * t, sag * t * t, -bow * t * t];
    const turn = (s: number) => phase + Math.round(twists) * Math.PI * 2 * s;
    fx.ribbon({ name: 'rope', dur: life, path: s => point(2 * s - 1), segments: 48,
      width: u => width * thread(u), taper: () => 1, color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'rope', dur: life, segments: Math.round(twists) * 6,
      path: (s, u) => {
        const [x, y, z] = point(2 * s - 1);
        const r = 0.34 * width * thread(u);
        return [x, y + r * Math.sin(turn(s)), z + r * Math.cos(turn(s))];
      },
      width: u => width * 0.47 * thread(u), taper: s => 0.58 + 0.42 * Math.cos(turn(s)), color: 'primary', glow: 0.12 });

    const launch = fade(0.25, 0.75);
    fx.shape(burst, { name: 'ignition', pos: [0, 0, 0.04], dur: 0.29, rot: phase, size: u => radius * (calm ? 0.72 : 1.45) * launch(u),
      color: 'accent', color2: 'core', glow: 0.65, p: { spikes: 6, sharp: 2.7, inner: 0.26, jitter: 0.22 } });
    fx.sound('hit', { at: 0.07, volume: 0.34, pitch: 1.35 });

    for (const side of [-1, 1]) {
      const angle = Math.atan2(4 * sag * side, span);
      const [x, y, z] = point(side);
      for (const offset of [0.14, 0.86]) {
        const [cx, cy, cz] = point(side * (1 - offset * width / span * 2));
        fx.ribbon({ name: 'bindings', dur: life, segments: 6,
          path: (s, u) => {
            const d = (s - 0.5) * width * 1.65 * thread(u);
            const wrap = width * 0.26 * Math.sin(Math.PI * s) * thread(u);
            return [cx - d * Math.sin(angle), cy + d * Math.cos(angle), cz + wrap];
          }, width: u => width * 0.62 * thread(u), taper: s => 0.86 + 0.14 * Math.sin(Math.PI * s),
          color: offset > 0.5 ? 'secondary' : 'primary', glow: 0.12 });
      }
      // The broad stripe stays charged behind each narrow, bright travelling crest.
      const progress = (u: number) => calm ? 1 : u * (1.25 - 0.25 * u);
      const run = travel + 0.23;
      const front = (u: number) => progress(Math.min(1, u * run / travel));
      const charge = fade(calm ? 0.39 : 0.09, 0.26 / run);
      fx.ribbon({ name: 'charge', at: 0.08, dur: run, segments: 32,
        path: (s, u) => {
          const [px, py, pz] = point(side * s * front(u));
          return [px, py, pz + 0.018];
        }, width: u => width * 0.64 * charge(u),
        color: ['primary', 'accent', 'primary'], glow: 0.52 });
      const crest = fade(calm ? 0.44 : 0.1, 0.23 / run);
      fx.ribbon({ name: 'wakes', at: 0.08, dur: run, segments: 24,
        path: (s, u) => {
          const head = front(u);
          const [px, py, pz] = point(side * (head - (1 - s) * Math.min(head, tail)));
          return [px, py, pz + 0.028];
        },
        width: u => (width + radius * 0.3) * crest(u), taper: s => 0.09 + 0.91 * s,
        color: ['primary', 'accent', 'accent', 'core'], glow: 0.82 });
      const pos = (u: number): Vec3 => {
        const [px, py, pz] = point(side * front(u));
        return [px, py, pz + 0.04];
      };
      if (soft) fx.shape(glow, { name: 'pulses', at: 0.08, dur: run, pos, size: u => radius * 1.5 * crest(u),
        color: 'primary', alpha: 0.65, glow: 1, p: { power: 2.3 } });
      fx.shape(burst, { name: 'pulses', at: 0.08, dur: run, pos, size: u => radius * crest(u),
        rot: u => side * (0.12 + (calm ? 0 : 0.65 * front(u))), color: 'accent', color2: 'core', glow: 0.75,
        p: { spikes: 4, sharp: 2.1, inner: 0.34, jitter: 0 } });
      fx.shape(disc, { name: 'pulses', at: 0.08, dur: run, pos, size: u => radius * 0.64 * crest(u),
        color: 'core', glow: 0.85, p: { radius: 0.48, hole: -0.1, bloom: 0.15 } });
      fx.shape(burst, { name: 'tips', at: end, dur: 0.29, pos: [x, y, z + 0.04], rot: angle + Math.PI / 4,
        size: u => radius * (calm ? 0.58 : 1.34) * ease.outCubic(Math.min(1, u * 5)) * tipFade(u),
        color: 'accent', color2: 'core', glow: 0.65, p: { spikes: 6, sharp: 2.8, inner: 0.18, jitter: 0.2 } });
    }
  },
});
