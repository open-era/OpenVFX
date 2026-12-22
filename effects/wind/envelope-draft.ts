import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { foldedMail } from '../../shapes/envelope-draft.ts';

type Control = 'count' | 'size' | 'drift' | 'spread' | 'turns' | 'flutter' | 'seal' | 'streak';

function draft(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, size, drift, spread, turns, flutter, seal, streak } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const tau = Math.PI * 2;
    const gust = fx.rand.range(-0.28, 0.28);
    const travel = calm ? 0.28 : 1;
    const air = (t: number) => travel * (0.47 * Math.sin(tau * (t - 0.17) + gust) + 0.55 * (t - 0.5));
    const wind = (t: number) => travel * fx.look.wind * 0.025 * t * t;
    const sweep = keys([0, 0], [0.19, 1], [0.59, 0.87], [0.96, 0]);
    // Thin strands lead the letters, lifting in the middle before the draft spills away.
    for (let j = -1; j <= 1; j++) {
      const side = j * spread * 0.69;
      fx.ribbon({
        name: 'streamers', at: (1 - j) * 0.21, dur: 1.87, segments: 36,
        path: (s, u) => {
          const t = 0.5 + (s - 0.5) * 0.58 + (u - 0.5) * 0.78 * travel;
          return [drift * (2 * t - 1) + wind(t), side + air(t) + 0.08 * j * Math.cos(tau * (u + t))];
        },
        head: 1, tail: 0,
        width: u => streak * k * sweep(u) * (j === 0 ? 1 : 0.77),
        taper: s => Math.max(0, Math.sin(Math.PI * s)), color: ['secondary', 'primary', 'accent'], glow: 0.14,
      });
    }
    const n = Math.max(2, Math.round(count * k));
    const appear = keys([0, 0], [0.1, 0.78], [0.21, 1], [0.68, 1], [0.82, 0.86], [0.98, 0]);
    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const near = i % 2 === 0;
      const phase = fx.rand.range(-0.65, 0.65) + i * 2.4;
      const angle = fx.rand.range(-0.54, 0.54);
      const r = size * k * fx.rand.range(0.92, 1.08) * (near ? 1 : 0.8);
      const rate = turns * fx.rand.range(0.78, 1.17) * (near ? -1 : 1);
      const delay = (near ? 0.04 : 0.47) + fx.rand.range(0, 0.18);
      const wave = (u: number) => tau * u * 1.6 + phase;
      const roll = (u: number) => u - 0.07 * Math.sin(tau * u + phase);
      const breadth = (u: number) => 1.24 * r * appear(u);
      fx.shape(foldedMail, {
        name: near ? 'letters' : 'smallMail', at: delay, dur: fx.duration - 0.28 - delay * 0.71,
        pos: u => [drift * (2 * u - 1) * travel * (near ? 1 : 0.81) + wind(u) + (near ? 1 : -1) * (calm ? 0.52 : 0.22 + 0.34 * Math.sin(Math.PI * u))
          + travel * (0.24 * Math.sin(wave(u)) + 0.29 * Math.sin(phase) * appear(u)),
          spread * lane + air(u) + travel * (flutter * 0.34 * Math.cos(wave(u)) - 0.27 * fx.look.gravity * u * u)],
        size: [breadth, u => breadth(u) * (1 - travel * flutter * 0.55 * Math.sin(wave(u)) ** 4)],
        rot: u => angle + (calm ? 0.13 * Math.sin(wave(u)) : tau * rate * roll(u)),
        color: near ? 'primary' : 'accent', color2: 'secondary', color3: near ? 'accent' : 'core', glow: 0,
        p: { seal, bow: u => 0.11 * travel * flutter * Math.sin(wave(u)) },
      });
    }
    fx.sound('whoosh', { volume: 0.28 });
  };
}

export default defineEffect({
  id: 'wind.envelope-draft', title: 'Envelopes spinning in a draft', category: 'wind',
  use: 'Place in the middle of a cross breeze that picks up sealed letters and spins them from left to right.',
  find: {
    en: ['envelopes spinning in draft', 'windblown letters', 'mail whirling through the air', 'gust scattering sealed envelopes'],
    zh: ['气流中旋转的信封', '风吹散信件', '随风翻飞的邮件', '穿堂风卷起信封'],
  },
  events: ['item.drop'], timing: 'once', duration: 2.85, extent: 2.7, extentMax: 3.55,
  kind: 'sweep', objects: ['letters', 'smallMail'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of envelopes caught in the gust.' },
    size: { default: 0.56, min: 0.36, max: 0.74, about: 'Half width of a foreground envelope in units.' },
    drift: { default: 1.84, min: 1.15, max: 2.45, about: 'Horizontal reach of the draft on either side.' },
    spread: { default: 1.28, min: 0.8, max: 1.7, about: 'Vertical space between the centre and the outer letters.' },
    turns: { default: 1.24, min: 0.42, max: 2.15, about: 'Full rotations during the crossing before individual variation.' },
    flutter: { default: 0.74, min: 0.18, max: 1.16, about: 'How far each letter dips and tilts out of plane.' },
    seal: { default: 0.14, min: 0.075, max: 0.225, about: 'Radius of the wax seal relative to the paper.' },
    streak: { default: 0.088, min: 0.04, max: 0.14, about: 'Width of the tapering strands of air.' },
  },
  variants: {
    airmail: { about: 'A rush of small blue and red letters spins through a strong crosswind.',
      colors: ['#81cbff', '#c23541', '#3777c2', '#fff7df'], speed: 1.32, params: { count: 8, size: 0.42, turns: 2, drift: 2.32 } },
    invitations: { about: 'Three broad rose invitations turn slowly under heavy wax seals.',
      colors: ['#f8c6bd', '#95214d', '#eda775', '#fff4df'], speed: 0.8, params: { count: 3, size: 0.73, seal: 0.22, turns: 0.55, flutter: 0.32 } },
    eddy: { about: 'A tight swirl of pitching envelopes hangs close to the centre of the draft.',
      params: { drift: 1.17, spread: 1.56, turns: 1.84, flutter: 1.14, streak: 0.11 } },
    settlingMail: { about: 'A few sealed cream letters drop with a slow heavy flutter, as if settling onto a doormat.',
      colors: ['#f7e8c6', '#a62a26', '#d29a52', '#fff8e8'], speed: 0.68, gravity: 4, stretch: [0.72, 1],
      parts: { streamers: { off: true } },
      params: { count: 3, size: 0.68, drift: 1.15, spread: 0.8, turns: 0.42, flutter: 1.16, seal: 0.2, streak: 0.04 } },
    spunAway: { about: 'Felt-brown envelopes spin hard and fast right across the whole scene, carried off by a strong gust.',
      colors: ['#b5844f', '#6b3f22', '#d9a86c', '#fff0d2'], speed: 1.18,
      params: { count: 6, size: 0.62, drift: 2.45, spread: 1.5, turns: 2.15, flutter: 0.44, streak: 0.12 } },
  },
  build: draft(false), reduced: draft(true),
});
