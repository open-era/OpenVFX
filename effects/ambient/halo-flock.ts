import { defineEffect } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { haloSwift } from '../../shapes/halo-swift.ts';

const tau = Math.PI * 2;
function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.halo-flock',
  title: 'Moving flock with pulsing halos',
  category: 'ambient',
  use: 'Place midway along a flyby to send a V of luminous swifts across the sky as a level ends.',
  find: {
    en: ['moving flock with pulsing halos', 'glowing birds flying in formation', 'spirit bird flyby', 'swifts with rippling auras'],
    zh: ['带脉动光环的飞鸟群', '发光的雁阵', '灵鸟飞过', '光环鸟群'],
  },
  events: ['level.complete'],
  timing: 'once', duration: 2.8, extent: 4, extentMax: 5.4,
  kind: 'flock', objects: ['birds'], elemental: true,
  params: {
    count: { default: 7, min: 3, max: 7, about: 'Number of swifts in the formation.' },
    spacing: { default: 0.87, min: 0.7, max: 1.04, about: 'Distance between successive ranks of the V.' },
    travel: { default: 4.6, min: 2.4, max: 5.6, about: 'Distance the formation flies across the sky.' },
    wingspan: { default: 0.88, min: 0.62, max: 1.02, about: 'Tip to tip span of a gliding swift.' },
    radius: { default: 0.52, min: 0.39, max: 0.63, about: 'Outer reach of each bird’s halo at its brightest.' },
    pulses: { default: 3, min: 1, max: 5, about: 'Number of light pulses that travel through the flock.' },
    beats: { default: 5, min: 2, max: 8, about: 'Wing strokes over the flight.' },
    wake: { default: 0.92, min: 0.48, max: 1.32, about: 'Length of the streamers behind the last two birds.' },
  },
  variants: {
    escort: { about: 'Three large birds glide slowly beside a companion.', speed: 0.76, params: { count: 3, wingspan: 0.92, beats: 2, radius: 0.62, travel: 2.8 } },
    migration: { about: 'A long open flight of small birds crosses the horizon.', params: { count: 7, spacing: 1.02, wingspan: 0.64, radius: 0.41, travel: 5.6, wake: 0.5 } },
    comet: { about: 'A close golden flock races by with long streaming tails.', speed: 1.28, colors: ['#ffaf43', '#ef4860', '#ffdf72'], params: { count: 5, spacing: 0.76, wake: 1.24, pulses: 5, beats: 7 } },
  },
  build(fx) {
    const { count, spacing, travel, wingspan, radius, pulses, beats, wake } = fx.p as Record<
      'count' | 'spacing' | 'travel' | 'wingspan' | 'radius' | 'pulses' | 'beats' | 'wake', number>;
    const calm = fx.reduced;
    const n = Math.min(7, Math.max(3, Math.round(count * Math.sqrt(fx.intensity))));
    const depth = Math.floor(n / 2);
    const flight = travel * (calm ? 0.21 : 1);
    const turn = fx.rand.range(-0.45, 0.45);
    const size = Math.pow(fx.intensity, 0.22);
    for (let i = n - 1; i >= 0; i--) {
      const rank = Math.ceil(i / 2);
      const side = i % 2 ? -1 : 1;
      const lag = 0.032 * rank + fx.rand.range(0, 0.014);
      const start = fx.rand.range(0, tau);
      const x = (depth * 0.5 - rank) * spacing + fx.rand.range(-0.11, 0.11);
      const y = side * rank * spacing * 0.82 + fx.rand.range(-0.08, 0.08);
      const scale = size * (i === 0 ? 1.1 : fx.rand.range(0.83, 1));
      const envelope = (u: number) => smooth((u - lag) / 0.14) * smooth((0.86 + lag * 0.72 - u) / 0.15);
      const bend = (u: number) => tau * (u - lag * 1.5) + turn;
      const pulse = (u: number) => 0.5 - 0.5 * Math.cos(tau * ((calm ? 1 : pulses) * u - lag * 3));
      const pos = (u: number): [number, number] => [
        x + flight * (u - 0.5) + 0.085 * Math.sin(bend(u) + start),
        y + (calm ? 0.1 : 0.45) * Math.sin(bend(u)) + 0.1 * Math.sin(2 * bend(u) + start),
      ];
      const tilt = (u: number) => (calm ? 0.09 : 0.48) * Math.cos(bend(u));
      if (i >= n - 2) fx.ribbon({
        name: 'wakes', dur: fx.duration, segments: 12, color: ['secondary', 'secondary', 'accent'], glow: 0.54,
        head: 1, tail: 0, alpha: envelope,
        width: u => scale * (0.12 + 0.085 * pulse(u)) * envelope(u), taper: s => s * (2 - s),
        path: (s, u) => {
          const d = (1 - s) * wake * envelope(u) * (calm ? 0.5 : 1);
          const [px, py] = pos(u - d / travel);
          return [px - (calm ? d * 0.79 : 0), py];
        },
      });
      fx.shape(ring, {
        name: 'halos', dur: fx.duration, pos, color: 'primary', color2: 'secondary', glow: 0.65,
        size: u => 1.37 * scale * envelope(u) * (Math.max(radius * 0.9, wingspan * 0.59) + radius * (calm ? 0.08 : 0.29) * pulse(u)),
        p: { radius: 0.58, width: u => 0.08 + 0.055 * fx.look.solid + 0.05 * pulse(u), bloom: 1.2 },
      });
      fx.shape(haloSwift, {
        name: 'birds', dur: fx.duration, pos, rot: tilt, size: u => scale * wingspan * 0.55 * envelope(u),
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.22,
        p: { beat: u => 0.55 + (calm ? 0.12 : 0.45) * Math.cos(tau * u * (calm ? 1 : beats) + start), bank: u => 0.09 * Math.sin(bend(u)) },
      });
    }
    fx.sound('sparkle', { at: 0.24, volume: 0.24, pitch: 0.86 });
  },
});
