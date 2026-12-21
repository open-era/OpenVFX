import { defineEffect } from '../../core/index.ts';

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'celebration.confetti-horn',
  title: 'Confetti horn',
  category: 'celebration',
  use: 'Place the mouthpiece at a celebrating character’s lips to unroll a striped party horn and spray confetti toward the right.',
  find: {
    en: ['paper horn unfurls spraying confetti', 'party blower shoots confetti', 'unrolling party horn', 'birthday blowout', 'confetti noisemaker'],
    zh: ['纸喇叭展开喷出彩纸', '派对吹卷', '生日吹龙喷彩纸', '庆祝彩纸喇叭'],
  },
  events: ['victory', 'levelup'],
  timing: 'once', duration: 1.65, center: [2.85, 0.85], extent: 3.25, extentMax: 4.2,
  kind: 'spray', objects: ['mouthpiece', 'paper', 'stripes'],
  params: {
    length: { default: 3.05, min: 2.5, max: 3.65, about: 'Length of the unrolled sleeve, beyond the mouthpiece.' },
    width: { default: 0.36, min: 0.28, max: 0.44, about: 'Diameter of the inflated paper sleeve.' },
    unfurl: { default: 0.41, min: 0.31, max: 0.54, about: 'Seconds from the first puff to the spray.' },
    bands: { default: 6, min: 4, max: 9, about: 'Number of slanting bands printed along the roll.' },
    count: { default: 36, min: 15, max: 60, about: 'Number of paper scraps in the puff.' },
    size: { default: 0.083, min: 0.055, max: 0.12, about: 'Half width of the fluttering scraps.' },
    speed: { default: 6.4, min: 4.4, max: 7.8, about: 'Fastest launch speed at the open tip.' },
    spread: { default: 2.08, min: 1.1, max: 2.75, about: 'Opening angle of the paper fan in radians.' },
  },
  variants: {
    birthday: { about: 'A broad pink and yellow shower with chunky paper for a birthday wish.', colors: ['#fc4382', '#7545ce', '#ffd12b'], params: { size: 0.115, spread: 2.7, bands: 4, width: 0.43 } },
    whistle: { about: 'A compact whistle with a quick narrow jet for a small reward.', params: { length: 2.5, width: 0.28, count: 18, unfurl: 0.31, spread: 1.15 }, speed: 1.22 },
    parade: { about: 'A long striped blower scatters a dense stream of fine foil for a parade.', colors: ['#16dcca', '#2365df', '#ff7244'], params: { length: 3.6, bands: 9, count: 60, size: 0.066, unfurl: 0.52, speed: 7.6 } },
  },
  build(fx) {
    const { length, width, unfurl, bands, count, size, speed, spread } = fx.p as Record<
      'length' | 'width' | 'unfurl' | 'bands' | 'count' | 'size' | 'speed' | 'spread', number>;
    const calm = fx.reduced;
    const tilt = fx.rand.range(0.27, 0.38);
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const neck = 0.94;
    const dur = 1.46;
    const vanish = (unfurl + 0.72) / dur;
    const scale = (u: number) => (0.57 + 0.43 * smooth(u / 0.085)) * (1 - smooth((u - vanish) / (1 - vanish)));
    const place = (x: number, y: number, u: number): [number, number] => {
      const k = scale(u);
      return [k * (x * cos - y * sin), k * (x * sin + y * cos)];
    };
    // Only the rolled part bends. Moving the tangent down the sleeve unwinds the
    // printed bands with the paper, keeping the open end still during emission.
    const sleeve = (s: number, u: number, edge = 0): [number, number] => {
      const t = u * dur;
      const open = smooth((t - 0.07) / (unfurl - 0.07)) * (1 - smooth((t - unfurl - 0.29) / 0.39));
      const straight = 1 - (1 - open) * (calm ? 0.32 : 0.89);
      const bend = Math.max(0, s - straight);
      const a = bend * 8.25;
      const r = length / 8.25;
      const inner = r * (1 - 0.56 * bend) - edge * width;
      const x = neck + length * Math.min(s, straight) + inner * Math.sin(a);
      const y = r - inner * Math.cos(a);
      return place(x, y, u);
    };
    const full = () => 1;
    for (const [edge, thickness, color] of [[0, 1.06, 'secondary'], [0.07, 0.82, 'primary'], [0.29, 0.1, 'core']] as const) {
      fx.ribbon({ name: 'paper', dur, path: (s, u) => sleeve(s, u, edge), segments: 58,
        width: u => width * thickness * scale(u), taper: s => 1 - 0.28 * s ** 5, color });
    }
    const n = Math.round(bands);
    const skew = fx.rand.range(0.32, 0.53);
    for (let i = 0; i < n; i++) {
      const start = (i + 0.5) / n;
      fx.ribbon({ name: 'stripes', dur, segments: 8, taper: full,
        path: (s, u) => sleeve(start + (s - 0.5) * skew / n, u, (s - 0.5) * (0.84 - 0.23 * start ** 5)),
        width: u => Math.min(width * 0.52, length * 0.33 / n) * scale(u), color: i % 2 ? 'accent' : 'secondary' });
    }
    for (const [a, b, w, flare, color] of [
      [0, 1, 0.61, 0.58, 'secondary'], [0.08, 0.94, 0.42, 0.54, 'accent'],
      [0.03, 0.14, 0.82, 0, 'primary'], [0.73, 1.07, 1.48, 0.16, 'secondary'],
      [0.79, 0.98, 1.43, 0.16, 'accent'], [0.81, 0.85, 1.45, 0, 'core'],
    ] as const) {
      fx.ribbon({ name: 'mouthpiece', dur, segments: 4, path: (s, u) => place(neck * (a + s * (b - a)), 0, u),
        width: u => width * w * scale(u), taper: s => 1 + flare * s, color });
    }
    // The folded hem turns with the tip even as it rolls back into the coil.
    fx.ribbon({ name: 'paper', dur, segments: 4, taper: full, color: 'accent',
      path: (s, u) => sleeve(0.956 + 0.044 * s, u), width: u => width * 0.92 * scale(u) });
    const tip: [number, number] = [(neck + length) * cos, (neck + length) * sin];
    const launch = speed * (calm ? 0.48 : 1);
    const spin = calm ? 1.4 : 9;
    const scrap = size * (1 + 0.58 * fx.look.edge);
    for (const [color, delay, shape] of [['accent', 0, 1.9], ['primary', 0.025, 1.25], ['secondary', 0.05, 1.6]] as const) {
      fx.sprites({ name: 'confetti', sprite: 'square', from: { shape: 'point', at: tip },
        count: Math.round(count * fx.intensity / 3), at: unfurl + delay, emit: 0.15,
        life: [0.56, 0.87], speed: [0.31 * launch, launch], spread, dir: tilt + 0.12,
        gravity: calm ? 2 : 6, drag: 2.15, rot: [0, Math.PI], spin: [-spin, spin],
        size: [scrap * 0.74, scrap * 1.18], aspect: [shape * 0.83, shape * 1.14], color,
        sizeOver: u => (0.45 + 0.55 * smooth(u / 0.13)) * (1 - smooth((u - 0.63) / 0.37)),
        each(p) { p.aspect *= 0.35 + 0.65 * Math.abs(Math.cos(p.r[0] * Math.PI + p.age * spin)); },
      });
    }
    fx.sound('hit', { at: unfurl, pitch: 1.85, volume: 0.45 });
  },
});
