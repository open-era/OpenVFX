import { defineEffect, keys } from '../../core/index.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const tau = 2 * Math.PI;
const close = {
  size: keys([0, 1], [0.15, 0.91], [0.52, 0], [1, 0]),
  alpha: keys([0, 1], [0.35, 1], [0.52, 0], [1, 0]),
};

function drift(fx: Builder, calm: boolean) {
  const { gap, spread, count, radius, curl, wake, speed, rim } = fx.p as Record<'gap' | 'spread' | 'count' | 'radius' | 'curl' | 'wake' | 'speed' | 'rim', number>;
  const half = gap / 2;
  const flat = fx.look.solid > 0;
  const n = Math.max(4, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.65 : 1)));
  const weight = (flat ? 1.14 : 1) * Math.pow(fx.intensity, 0.22);
  const round = (s: number) => Math.sqrt(Math.max(0, 4 * s * (1 - s)));

  // Facing crescents bow forward and back into 3D collector cups framing the electric field.
  for (const side of [-1, 1]) {
    const polarity = side < 0 ? 'primary' : 'accent';
    const reach = spread * 0.74 + 0.15;
    for (const inner of [false, true]) {
      for (const depth of [-1, 1]) {
        fx.ribbon({
          name: 'poles', segments: 10, dur: 3, head: 1, tail: 0, close,
          path: (s, u) => {
            const t = 2 * s - 1;
            const breathe = calm ? 1 : 1 + 0.055 * Math.sin(tau * u + side);
            const curve = 1 - t * t;
            return [side * (half + (inner ? 0 : rim * 0.72) - 0.19 * t * t),
              t * reach * breathe * (inner ? 0.87 : 1),
              depth * reach * 0.38 * curve * (inner ? 0.87 : 1)];
          },
          width: rim * (inner ? 0.48 : 1.35) * weight, taper: round,
          color: inner ? ['primary', 'core', 'accent'] : ['secondary', polarity, 'secondary'],
          glow: inner ? 0.44 : 0.18,
        });
      }
    }
    // A short polarity mark floats outside each crescent on the world axis.
    for (let j = 0; j < (side < 0 ? 1 : 2); j++) {
      fx.ribbon({
        name: 'signs', dur: 3, head: 1, tail: 0, close, color: polarity, glow: 0.5,
        segments: 2, taper: () => 1,
        width: u => rim * weight * (0.86 + (calm ? 0.04 : 0.15) * Math.sin(tau * u + side)),
        path: s => [side * (half + 3.45 * rim) + (j ? 0 : (s - 0.5) * 3.35 * rim),
          j ? (s - 0.5) * 3.35 * rim : 0, 0],
      });
    }
  }

  for (let i = 0; i < n; i++) {
    const phase = (i + fx.rand.range(0, 1) * 0.77) / n;
    const lane = ((i * 0.618034 + fx.rand.range(0, 1) * 0.17) % 1) * 2 - 1;
    const angle = fx.rand.range(0, 1) * tau;
    const size = radius * weight * (0.63 + 0.6 * fx.rand.range(0, 1));
    const laps = calm ? 0 : Math.round(speed) + (i % 4 === 0 ? 1 : 0);
    const pos = (u: number) => (phase + u * laps) % 1;
    const thickness = (u: number) => {
      const t = pos(u);
      return size * Math.min(1, t * 10, (1 - t) * 12) * (1 + 0.1 * Math.sin(angle + tau * u));
    };
    // The field fans out cylindrically in the open gap and gathers again at the collector.
    const laneZ = Math.cos(angle) * (0.45 + 0.55 * Math.sqrt(Math.max(0, 1 - lane * lane * 0.5)));
    const point = (t: number): [number, number, number] => {
      const bow = Math.sin(Math.PI * t);
      const x = gap * (t * (0.78 + 0.22 * t) - 0.5);
      const y = spread * lane * (0.52 + 0.48 * bow) + curl * bow * Math.sin(angle + tau * t);
      const z = spread * laneZ * 0.68 * (0.4 + 0.6 * bow) + curl * bow * Math.cos(angle + tau * t);
      return [x, y, z];
    };
    const color = i % 3 === 0 ? 'accent' : 'primary';
    fx.ribbon({
      name: 'wakes', segments: 6, dur: 3, head: 1, tail: 0, close, glow: 0.5,
      path: (s, u) => point(pos(u) * (1 - (1 - s) * wake / (gap * pos(u) + wake))),
      width: u => thickness(u) * (flat ? 0.95 : 1.18), taper: s => s,
      color: ['secondary', 'secondary', color],
    });
    fx.ribbon({
      name: 'ions', segments: 10, dur: 3, head: 1, tail: 0, close, glow: 0.52,
      path: (s, u) => {
        const [x, y, z] = point(pos(u));
        return [x + (s - 0.5) * 2.25 * thickness(u), y, z];
      },
      width: u => 2 * thickness(u), taper: round, color: [color, color, 'core', color],
    });
  }
  fx.sound('charge', { loop: true });
}

export default defineEffect({
  id: 'energy.ion-drift',
  title: 'Charged particles drifting across a gap',
  category: 'energy',
  use: 'Place midway between two contacts to show a steady flow of charge from the negative pole to the positive pole.',
  find: {
    en: ['charged particles drifting across gap', 'electron drift', 'ion flow between electrodes', 'electric field motes', 'charge transfer'],
    zh: ['带电粒子穿过间隙', '电子漂移', '电极间的离子流', '电荷转移'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: 3, release: 0.45,
  extent: 2.55, extentMax: 3.55,
  kind: 'motes', objects: [], elemental: true,
  params: {
    gap: { default: 3.8, min: 2.4, max: 5.4, about: 'Distance between the two poles.' },
    spread: { default: 0.77, min: 0.35, max: 1.2, about: 'How far the charge fans out from the centre line.' },
    count: { default: 15, min: 8, max: 24, about: 'Number of charges in motion.' },
    radius: { default: 0.095, min: 0.068, max: 0.14, about: 'Typical radius of an ion.' },
    curl: { default: 0.18, min: 0.04, max: 0.39, about: 'Sideways meander along each field path.' },
    wake: { default: 0.52, min: 0.16, max: 0.95, about: 'Length of the tapered wakes behind the charges.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole crossings per cycle for the main stream.' },
    rim: { default: 0.11, min: 0.075, max: 0.16, about: 'Thickness of the pole arcs and size of their signs.' },
  },
  variants: {
    trickle: { about: 'A few large, slow blue charges leak across a narrow gap.', colors: ['#489bff', '#364abc', '#4df5ef'], params: { count: 8, radius: 0.13, speed: 1, gap: 2.7 } },
    current: { about: 'A tight amber stream races between live contacts.', colors: ['#ffad23', '#f65a16', '#fff685'], params: { speed: 4, count: 21, spread: 0.4, curl: 0.065, radius: 0.073 } },
    plasma: { about: 'Violet particles weave through a broad turbulent field.', colors: ['#bf65ff', '#6244fb', '#ff75cb'], params: { spread: 1.17, curl: 0.38, wake: 0.87, gap: 4.8, rim: 0.15 } },
    reversal: { about: 'Mint ions run backward along the broad magnetic arcs, returning from the positive pole to the negative.', reverse: true, colors: ['#63f5c8', '#2a5cd8', '#f4fff8'], params: { count: 11, speed: 1, gap: 4.6, spread: 1.08, curl: 0.38, wake: 0.9, radius: 0.12, rim: 0.13 } },
  },
  build(fx) { drift(fx, false); },
  reduced(fx) { drift(fx, true); },
});
