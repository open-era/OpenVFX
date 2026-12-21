import { defineEffect } from '../../core/index.ts';
import { dartingBat } from '../../shapes/darting-bat.ts';

const tau = 2 * Math.PI;

function openWing(u: number) {
  const t = Math.max(0, Math.min(1, u / 0.17, (0.98 - u) / 0.23));
  return t * t * (3 - 2 * t);
}

// A flock crosses the frame in three depths. Each bat brakes and jinks at
// different times; its roll anticipates the next change of altitude.
function flight(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { count, span, reach, height, swerve, beats, bank, rim } = fx.p as Record<'count' | 'span' | 'reach' | 'height' | 'swerve' | 'beats' | 'bank' | 'rim', number>;
    // Each articulated silhouette takes one draw; keep up to five per depth.
    const n = Math.max(3, Math.min(15, Math.round(count * Math.sqrt(fx.intensity))));
    const k = Math.sqrt(fx.intensity);
    const lanes = ['stragglers', 'outriders', 'leaders'];
    const roles = ['accent', 'primary', 'secondary'] as const;
    for (let depth = 0; depth < 3; depth++) {
      for (let i = depth; i < n; i += 3) {
        const phase = tau * fx.rand.range(0, 1);
        const offset = fx.rand.range(0, 1);
        const lane = 2 * ((0.5 + i * 0.618034 + 0.1 * (offset - 0.5)) % 1) - 1;
        const size = span * (0.65 + 0.21 * depth + 0.1 * fx.rand.range(0, 1)) * k;
        const delay = (2 - depth) * 0.105 + 0.29 * fx.rand.range(0, 1);
        const dur = 1.72 + 0.26 * fx.rand.range(0, 1) - 0.09 * depth;
        const dart = (u: number) => tau * (1.6 + offset) * u + phase;
        const jump = (u: number) => Math.tanh(1.9 * Math.sin(dart(u)));
        const travel = calm ? 0.12 : 1;
        const drift = (u: number) => (2 * u - 1) * travel * 0.91
          + (calm ? 0.72 : 0.39 * Math.sin(Math.PI * u)) * Math.cos(phase);
        const name = lanes[depth];
        fx.shape(dartingBat, {
          name, at: delay, dur,
          pos: u => [
            k * (reach * drift(u) + travel * swerve * (0.58 * Math.cos(dart(u)) + 0.22 * Math.sin(phase + 27 * u))),
            k * (height * lane + travel * swerve * (jump(u) + 0.37 * Math.sin(23 * u + phase))),
          ],
          rot: u => bank * travel * (0.78 * Math.cos(dart(u) + 0.45) + 0.22 * Math.sin(29 * u + phase)),
          size: u => size * openWing(u) * (1 + travel * 0.12 * Math.sin(dart(u))),
          color: roles[depth]!, color2: roles[(depth + 1) % 3], color3: roles[(depth + 2) % 3], glow: 0,
          p: { phase, beats: beats * (0.9 + 0.2 * offset) * (calm ? 0.24 : 1), stroke: calm ? 0.24 : 1,
            rim, shade: fx.recoloured(name) ? 0.82 : 0.36 },
        });
      }
    }
    fx.sound('whoosh', { at: 0.14 });
  };
}

export default defineEffect({
  id: 'ambient.erratic-bat-silhouettes',
  title: 'Erratic bat silhouettes',
  category: 'ambient',
  use: 'Play at the middle of a cave mouth or night sky as startled bats dart across it in uneven bursts.',
  find: {
    en: ['erratic bat silhouettes', 'zigzagging bat swarm', 'bats dart across the sky', 'startled bats', 'flapping bat wings'],
    zh: ['蝙蝠剪影', '蝙蝠群乱飞', '惊飞的蝙蝠', '蝙蝠振翅掠过夜空'],
  },
  events: ['spawn.enemy'],
  timing: 'once', duration: 2.55, extent: 3.65, extentMax: 5.1,
  kind: 'flock', objects: [],
  params: {
    count: { default: 11, min: 5, max: 15, about: 'Number of bats in the passing flock.' },
    span: { default: 0.75, min: 0.45, max: 0.92, about: 'Half the width of a foreground bat with wings spread.' },
    reach: { default: 2.45, min: 1.45, max: 3.45, about: 'Half the horizontal crossing distance.' },
    height: { default: 1.75, min: 1, max: 2.55, about: 'How far above and below the centre the flock spreads.' },
    swerve: { default: 0.54, min: 0.15, max: 0.88, about: 'How far each bat dodges out of its flight lane.' },
    beats: { default: 4.2, min: 2, max: 5.3, about: 'Wing strokes per second before individual variation.' },
    bank: { default: 0.64, min: 0.14, max: 1.1, about: 'Maximum roll in radians as a bat changes course.' },
    rim: { default: 0.09, min: 0.05, max: 0.16, about: 'Thickness of light caught along each scalloped wing.' },
  },
  variants: {
    scouts: { about: 'A few large scouts glide low with shallow turns.', speed: 0.78, params: { count: 5, span: 0.85, swerve: 0.2, beats: 2.4, bank: 0.23 } },
    startled: { about: 'A dense rush of small bats veers sharply away from a disturbance.', speed: 1.16, params: { count: 15, span: 0.47, swerve: 0.85, bank: 1.04, beats: 5 } },
    moonlit: { about: 'Cool slate silhouettes catch a wide silver rim high over a clearing.', colors: ['#34426e', '#171633', '#93cced'], params: { rim: 0.15, height: 2.35, reach: 3.1, count: 8 } },
    stillSwarm: {
      about: 'A scattered swarm hangs nearly still across the frame, its outline rippling as every pair of wings keeps beating.',
      reduced: true, speed: 1.6,
      params: { count: 15, span: 0.92, height: 2.2, reach: 2.8, swerve: 0.3, beats: 5.3, bank: 0.55, rim: 0.16 },
    },
  },
  build: flight(false), reduced: flight(true),
});
