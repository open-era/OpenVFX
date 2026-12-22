import { defineEffect } from '../../core/index.ts';
import { bankingBird } from '../../shapes/banking-bird.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

function flock(fx: Parameters<Builder>[0], calm: boolean) {
  const { count, width, height, wingspan, travel, roll, ripple, beats } = fx.p as Record<'count' | 'width' | 'height' | 'wingspan' | 'travel' | 'roll' | 'ripple' | 'beats', number>;
  const birds = Math.min(15, Math.max(6, Math.round(count * Math.sqrt(fx.intensity))));
  const motion = calm ? 0.18 : 1;
  const bell = (x: number) => Math.exp(-x * x);
  for (let i = 0; i < birds; i++) {
    const row = i % 3;
    const name = ['farFlight', 'middleFlight', 'nearFlight'][row];
    const column = Math.floor(i / 3);
    const n = Math.ceil((birds - row) / 3);
    const place = (column + 0.5 + (row - 1) * 0.23 + fx.rand.range(-0.095, 0.095)) / n;
    const x = (place - 0.5) * width;
    const y = height * ((1 - row) * 0.34 + 0.23 * Math.sin(5.6 * place - 1.5) + fx.rand.range(-0.09, 0.09));
    // Fan the three flights across real Z depth with an undulating curve so the flock wheels in 3D space.
    const z = (row - 1) * width * 0.26 + height * 0.24 * Math.cos(5.6 * place - 1.5) + fx.rand.range(-0.22, 0.22);
    const phase = fx.rand.range(0, 6.28);
    const radius = wingspan * (0.37 + 0.065 * row) * fx.rand.range(0.87, 1.12);
    const crest = 0.5 + (0.5 - place) * ripple + fx.rand.range(-0.023, 0.023);
    const bank = (u: number) => bell((u - crest) / (calm ? 0.24 : 0.13));
    const flap = (u: number) => Math.sin(phase + u * beats * 6.28 * (calm ? 0.25 : 1));
    const enter = (1 - place) * 0.10;
    const leave = 0.96 - place * 0.09;
    const envelope = (u: number) => Math.max(0, Math.min(1, (u - enter) / 0.16, (leave - u) / 0.20));
    fx.shape(bankingBird, {
      name, facing: 'upright', dur: 2.4, size: u => radius * envelope(u),
      pos: u => [
        x + motion * travel * (u - 0.5) * (0.84 + row * 0.16),
        y + motion * (0.32 * Math.sin(5 * u + place * 2) + 0.24 * bank(u) + 0.043 * flap(u)),
        z + motion * (0.4 * Math.sin(3.6 * u + place * 2.2) + 0.44 * bank(u) * (row - 0.8) * 0.35 - 0.2 * travel * (u - 0.5)),
      ],
      rot: u => 0.14 * Math.cos(5.6 * place - 1.5) + motion * (roll * bank(u) - 0.13 + 0.08 * flap(u)),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: {
        beat: u => motion * flap(u) * (1 - 0.75 * bank(u)),
        bank: u => motion * bank(u),
        gleam: u => (calm ? 0.55 : 1) * bell((u - crest) / (calm ? 0.17 : 0.085)),
        silver: fx.recoloured(name) ? 0 : 0.88,
      },
    });
  }
  fx.sound('whoosh', { at: 0.85, volume: 0.32 });
}

export default defineEffect({
  id: 'nature.banking-flock',
  title: 'Banking flock',
  category: 'nature',
  use: 'Place in open sky as a flock turns and a wave of silver underwings flashes from the leaders to the stragglers.',
  find: {
    en: ['banking birds grey flash wave', 'gray flock turning', 'starling murmuration', 'silver wing ripple', 'birds wheeling in flight'],
    zh: ['鸟群侧身转向', '灰色鸟群闪光波', '椋鸟群飞', '银色翅膀翻飞'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, extent: 4.1, extentMax: 5.3,
  kind: 'flock', objects: [],
  params: {
    count: { default: 13, min: 8, max: 15, about: 'Number of birds across the three flights.' },
    width: { default: 5.6, min: 4.1, max: 7, about: 'Horizontal spread of the flock.' },
    height: { default: 2.7, min: 1.8, max: 4, about: 'Vertical spacing and curvature of the flights.' },
    wingspan: { default: 1.42, min: 0.98, max: 1.65, about: 'Tip-to-tip span of the nearest birds.' },
    travel: { default: 2.4, min: 0.8, max: 3.5, about: 'Forward glide distance during the turn.' },
    roll: { default: 1, min: 0.45, max: 1.45, about: 'Steepest angle of the bank in radians.' },
    ripple: { default: 0.52, min: 0.21, max: 0.64, about: 'Fraction of the flight the turn takes to pass along the flock.' },
    beats: { default: 4, min: 2, max: 6, about: 'Wing beats per crossing outside the gliding turn.' },
  },
  variants: {
    gulls: { about: 'A handful of large coastal birds banking slowly in loose formation.', speed: 0.74, params: { count: 9, wingspan: 1.4, beats: 2, height: 3.6 } },
    starlings: { about: 'A tight, fast turn through a dense cloud of slate blue birds.', colors: ['#90acd3', '#505782', '#e2ebff'], speed: 1.26, params: { count: 15, wingspan: 1.28, width: 5.1, height: 2.3, roll: 1.36 } },
    sunset: { about: 'Copper feathers catch the last light in a broad, shallow turn.', colors: ['#db7753', '#773955', '#ffdf98'], params: { width: 6.7, roll: 0.52, ripple: 0.3 } },
    paintedSwallows: {
      about: 'Cobalt, cream and rust swallows beat their wings one after another in a painted wave across the flock.',
      colors: ['#2b58a3', '#ead9b8', '#c74a2c'],
      speed: 0.82,
      outline: 0.16,
      params: { count: 12, width: 6.2, height: 2.5, wingspan: 1.6, travel: 1.7, roll: 0.68, ripple: 0.64, beats: 6 },
    },
  },
  build(fx) { flock(fx, false); },
  reduced(fx) { flock(fx, true); },
});
