import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { toyTrack } from '../../shapes/toy-track-assembly.ts';

function smooth(t: number) {
  return ease.smooth(Math.max(0, Math.min(1, t)));
}

function railway(calm: boolean) {
  return function build(fx: Fx) {
    const { count, radius, gauge, ties, width, travel, cadence, twist } = fx.p as Record<
      'count' | 'radius' | 'gauge' | 'ties' | 'width' | 'travel' | 'cadence' | 'twist', number>;
    const n = Math.round(count), half = Math.PI / n;
    const k = Math.sqrt(fx.intensity), r = radius * k;
    const span = Math.max(0.44, (1.16 + gauge) * Math.sin(half) + 0.045);
    const start = fx.rand.range(1.12, 2.02);
    const glide = 0.38;
    for (let i = 0; i < n; i++) {
      const fraction = i / (n - 1), at = fraction * cadence, dur = fx.duration - at;
      const angle = start - (2 * i + 1) * half;
      const slip = travel * fx.rand.range(0.81, 1.05) * (calm ? 0.08 : 1);
      const skew = calm ? 0 : (i % 2 ? 1 : -1) * twist * fx.rand.range(0.68, 1);
      const inset = (u: number) => 1 - smooth(u * dur / glide);
      const seat = (u: number) => 1 - smooth(Math.abs(u * dur - glide) / 0.135);
      const close = (u: number) => {
        const t = Math.max(0, Math.min(1, (at + u * dur - 1.94 - 0.22 * fraction) / 0.36));
        return 1 - t * t;
      };
      const piece = {
        at, dur, space: 'ground' as const, glow: 0,
        pos: (u: number) => {
          const press = Math.sin(Math.PI * smooth((u * dur - glide * 0.71) / (glide * 0.29)));
          const d = r * (1 + slip * inset(u) - (calm ? 0 : 0.023 * press));
          const a = angle - 0.22 * slip * inset(u);
          return [d * Math.cos(a), d * Math.sin(a)] as const;
        },
        rot: (u: number) => angle + skew * inset(u),
        size: (u: number) => r * span * smooth(u * dur / 0.15) * close(u),
      };
      fx.shape(toyTrack, {
        ...piece, name: 'track', color: 'primary', color2: 'secondary', color3: 'accent',
        p: { half, span, gauge, ties: Math.round(ties), grain: fx.rand.next(), width, gleam: seat },
      });
      const join = angle + half, contact = at + glide;
      const reach = r * (1 + gauge), speed = (calm ? 0.24 : 1) * k;
      const x = reach * Math.cos(join), y = reach * Math.sin(join);
      // A short three-stroke snap stays at the socket even in a strong wind.
      for (let j = -1; j <= 1; j++) {
        const a = join + j * 0.77;
        const length = (j === 0 ? 0.34 : 0.23) * r * (calm ? 0.48 : 1);
        fx.ribbon({
          name: 'clicks', at: contact, dur: 0.24, space: 'ground', segments: 3,
          color: ['accent', 'core', 'primary'], glow: 0.38,
          width: u => 0.063 * r * Math.sin(Math.PI * Math.sqrt(u)), taper: s => 1 - 0.79 * s,
          path: (s, u) => {
            const d = 0.055 * r + length * (0.38 * u + s * (1 - u * u));
            return [x + d * Math.cos(a), y + d * Math.sin(a)];
          },
        });
      }
      fx.sprites({
        name: 'sparks', space: 'ground', at: contact, sprite: 'spark', count: 7 * fx.intensity,
        from: { shape: 'disc', at: [x, y], r: 0.045 * k },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0.03 * k], r: 0.045 * k }, tilt: 0.52 },
        speed: [0.9 * speed, 2.2 * speed], drag: 3,
        life: [0.15, 0.27], size: [0.045 * k, 0.08 * k], aspect: [1.35, 2.6],
        color: ['core', 'accent', 'primary'], sizeOver: u => 1 - u * u, glow: 0.65,
      });
      fx.sound('hit', { at: contact, volume: i === n - 1 ? 0.33 : 0.19, pitch: 1.08 + 0.53 * fraction });
    }
    fx.signal('assembled', cadence + glide);
  };
}

export default defineEffect({
  id: 'ambient.toy-track-assembly', category: 'ambient', title: 'Toy train track assembling itself',
  use: 'Place at the centre of a play mat when curved track pieces snap together into a complete railway loop.',
  find: {
    en: ['toy train track assembling itself', 'self building model railway', 'snap together circular railroad', 'lay curved rails piece by piece'],
    zh: ['玩具火车轨道自动拼装', '环形铁路逐段铺设', '模型铁轨自动拼接'],
  },
  events: ['spawn'], kind: 'growth', objects: ['track'],
  timing: 'once', duration: 2.7, extent: 3.25, extentMax: 4.45,
  params: {
    count: { default: 8, min: 5, max: 10, about: 'Number of curved sections in the loop.' },
    radius: { default: 1.65, min: 1.2, max: 2.1, about: 'Distance from the centre to the middle of the track.' },
    gauge: { default: 0.155, min: 0.11, max: 0.22, about: 'Half the separation of the rails as a fraction of the radius.' },
    ties: { default: 3, min: 2, max: 4, about: 'Number of cross ties on each piece of track.' },
    width: { default: 0.043, min: 0.027, max: 0.062, about: 'Half the width of each rail relative to the radius.' },
    travel: { default: 0.48, min: 0.18, max: 0.7, about: 'How far each section slides in from outside the circle in radii.' },
    cadence: { default: 1.13, min: 0.72, max: 1.4, about: 'Seconds between the first and last clicks.' },
    twist: { default: 0.66, min: 0.15, max: 1.26, about: 'Initial turn of each loose section in radians.' },
  },
  variants: {
    nursery: { about: 'Five chunky, brightly painted pieces click into a small starter loop.',
      params: { count: 5, ties: 3, radius: 1.32, width: 0.06, gauge: 0.21 }, colors: ['#ffb647', '#a23829', '#2ea4cc'] },
    express: { about: 'A fast run of narrow silver rails for an express line.',
      params: { count: 10, cadence: 0.78, gauge: 0.12, width: 0.034, travel: 0.32 }, speed: 1.25, colors: ['#537acc', '#19315c', '#baf8ff'] },
    timber: { about: 'A wide wooden railway with close ties slides gently into place.',
      params: { radius: 2, ties: 4, gauge: 0.19, twist: 0.23, cadence: 1.36 }, colors: ['#da8640', '#75391d', '#ffe3a1'] },
  },
  build: railway(false), reduced: railway(true),
});
