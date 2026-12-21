import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Knob = 'span' | 'count' | 'radius' | 'lilt' | 'breath' | 'trail' | 'reflection';

function build(fx: Fx<Knob>) {
  const { span, count, radius, lilt, breath, trail, reflection } = fx.p as Record<Knob, number>;
  const calm = fx.reduced;
  const soft = fx.look.edge > 0.2;
  const weight = Math.pow(fx.intensity, 0.32);
  const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
  const r = radius * weight * (soft ? 1 : 1.12);
  const phase = fx.rand.range(-0.35, 0.35);
  const swell = (u: number) => Math.sin(Math.PI * 0.5 * Math.max(0, Math.min(1, u / 0.11, (1 - u) / 0.2)));

  // Short pickup, high answering phrase, low resolution. Each breath leaves room for its last bead.
  const score = [[0, 0.35, 1], [0.53, 0.68, 1.5], [1.21, 0.2, 1.125]] as const;
  for (let i = 0; i < score.length; i++) {
    const [at, register, pitch] = score[i]!;
    const dur = 2.3 - breath;
    const voice = i === 1 ? 'accent' : 'primary';
    const bend = fx.rand.range(0.9, 1.1);
    const x = (u: number) => span * (calm ? (i - 1) * 0.52 + 0.18 * (u - 0.5) : 2 * u - 1 + 0.025 * Math.sin(TAU * u));
    const y = (u: number) => register + lilt * bend * (calm ? 0.18 : 1) * Math.sin(Math.PI * u)
      * (0.58 + 0.69 * Math.sin(TAU * (u * 1.4 + i * 0.19) + phase));
    fx.sound('sparkle', { at, volume: 0.26, pitch });

    // Broken mirror strokes slide under the leading light, out of phase like ripples on moving water.
    for (let j = 0; j < 3; j++) {
      const drift = fx.rand.angle();
      const half = reflection * [0.84, 1.22, 0.58][j]!;
      fx.ribbon({ name: 'reflections', at, dur, segments: 10,
        path: (s, u) => {
          const wave = drift + u * TAU * (calm ? 0.3 : 2.2);
          return [x(u) + half * ((2 * s - 1) * (0.83 + 0.17 * Math.sin(wave)) + 0.28 * Math.cos(wave)),
            -0.29 - j * 0.135 - 0.27 * y(u) + 0.022 * Math.sin(wave + s * TAU)];
        },
        width: u => r * (j === 1 ? 0.86 : 0.58) * swell(u), taper: s => Math.sin(Math.PI * s),
        color: j === 0 ? voice : j === 1 ? 'secondary' : 'accent', glow: 0.36,
      });
    }

    fx.ribbon({ name: 'reflections', at: at + breath, dur, segments: 10,
      path: (s, u) => [x(u) - (calm ? 0.65 : 0) + reflection * 1.32 * (s - 0.5) * swell(u),
        -0.46 - 0.27 * y(u) + 0.026 * Math.sin(TAU * (s + (calm ? 0 : u)))],
      width: u => r * 0.55 * swell(u), taper: s => Math.sin(Math.PI * s),
      color: ['secondary', voice, 'secondary'], glow: 0.4,
    });

    // The ribbon samples the same flight as the note, including its bends at the banks.
    fx.ribbon({ name: 'breath', at, dur, segments: 20,
      path: (s, u) => {
        const v = Math.max(0, u - trail * (1 - s));
        return [x(v) - (calm ? (1 - s) * trail * span : 0), y(v)];
      },
      taper: s => Math.sin(Math.PI * s) * (0.35 + s), width: u => r * 0.52 * swell(u),
      color: ['secondary', voice, 'accent'], glow: 0.64,
    });
    for (let j = n - 1; j >= 0; j--) {
      const f = j / (n - 1);
      const start = at + breath * f;
      const size = r * (j === 0 ? 1.34 : fx.rand.range(0.55, 0.91) * (1 - 0.33 * f));
      const offset = j === 0 ? 0 : fx.rand.range(-0.18, 0.18);
      const colour = j === 0 ? voice : j % 2 ? 'accent' : 'secondary';
      const pos = (u: number): Vec2 => [x(u) - (calm ? f * 0.65 : 0), y(u) + offset * Math.sin(Math.PI * u)];
      const pulse = (u: number) => size * swell(u) * (1 + (calm ? 0 : 0.12) * Math.sin(TAU * (2 * u + f)));
      if (j === 0) {
        if (soft) fx.shape(glow, { name: 'motes', at: start, dur, pos, size: u => 3.6 * pulse(u),
          color: colour, color2: voice, alpha: 0.45, glow: 0.93 });
        fx.shape(disc, { name: 'motes', at: start, dur, pos, size: [u => 1.66 * pulse(u), u => 1.44 * pulse(u)], rot: 0.38,
          color: colour, color2: 'core', p: { radius: 0.58, hole: -0.5, bloom: 0.28 }, glow: 0.68 });
      } else {
        // Elliptical cross-sections batch with the wake while keeping each bead on its own clock.
        fx.ribbon({ name: 'motes', at: start, dur, segments: 12,
          path: (s, u) => {
            const [px, py] = pos(u);
            const d = (2 * s - 1) * pulse(u);
            return [px + d, py + d * 0.23];
          },
          width: u => 1.8 * pulse(u), taper: s => Math.sqrt(4 * s * (1 - s)),
          color: [colour, voice, colour], glow: 0.87,
        });
      }
    }

    // A curved eighth-note flag grows out of the front bead rather than marking the banks.
    fx.ribbon({ name: 'flags', at, dur, segments: 16,
      path: (s, u) => {
        const h = r * swell(u);
        const turn = Math.max(0, (s - 0.65) / 0.35);
        return [x(u) + h * (0.95 + 0.38 * s + 1.65 * Math.sin(turn * 2)),
          y(u) + h * (5.8 * Math.min(s, 0.65) - 1.75 * turn * turn)];
      },
      width: u => r * (soft ? 0.69 : 0.85) * swell(u), taper: s => s < 0.65 ? 0.78 : 0.78 * (1 - s) / 0.35 + 1.25 * Math.sin(Math.PI * (s - 0.65) / 0.35),
      color: [voice, 'accent', voice], glow: 0.62,
    });
  }
}

export default defineEffect({
  id: 'light.flute-crossing', title: 'Flute lights across the river', category: 'light',
  use: 'Place at midstream to send three phrases of a flute spell from the left bank to the right with glints on the water.',
  find: {
    en: ['glowing flute motes crossing river', 'flute melody drifting across water', 'floating notes with rippling reflections', 'musical light trail'],
    zh: ['笛声光点过河', '河面上飘过的音符', '笛音流光', '水中音符倒影'],
  },
  events: ['spell.cast'], timing: 'once', duration: 3.6, elemental: true,
  extent: 3.25, extentMax: 4.4, kind: 'glow', objects: [],
  params: {
    span: { default: 2.8, min: 1.8, max: 3.7, about: 'Distance from midstream to either bank.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of lights in each musical phrase.' },
    radius: { default: 0.145, min: 0.1, max: 0.2, about: 'Size of the beads and their note flags.' },
    lilt: { default: 0.56, min: 0.2, max: 0.93, about: 'Height of the lilting bends between the banks.' },
    breath: { default: 0.42, min: 0.29, max: 0.6, about: 'Seconds between the first and last light leaving the bank in each phrase.' },
    trail: { default: 0.26, min: 0.13, max: 0.41, about: 'Fraction of the crossing traced in the wake of the note.' },
    reflection: { default: 0.45, min: 0.25, max: 0.67, about: 'Half-width of the broken light on the river.' },
  },
  variants: {
    lullaby: { about: 'A slow, low melody of large lights over a narrow stream.', speed: 0.74, params: { count: 3, radius: 0.19, lilt: 0.23, span: 2 } },
    trill: { about: 'Quick runs of violet notes arc high above the water.', speed: 1.28, colors: ['#8954eb', '#344dc2', '#d54891'], params: { count: 7, radius: 0.14, lilt: 0.92, breath: 0.56 } },
    moonlit: { about: 'Long silver-blue wakes cast broad reflections on a wide river.', colors: ['#72ddff', '#5361de', '#cdf9ff'], params: { trail: 0.4, reflection: 0.66, span: 3.6 } },
  },
  build, reduced: build,
});
