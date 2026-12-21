import { defineEffect, TAU } from '../../core/index.ts';

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'celebration.party-horn-ribbon-dust',
  title: 'Party horn ribbon dust',
  category: 'celebration',
  use: 'Place at the bell of a dusty party horn when a toot shakes powder from its paper streamers toward the right.',
  find: {
    en: ['party horn ribbons shake dust', 'dusty party whistle', 'powder shaken off streamers', 'fluttering noisemaker ribbons', 'dust falling from party horn fringe'],
    zh: ['派对喇叭彩带抖落灰尘', '庆祝喇叭飘带', '纸条抖灰', '吹响积灰的派对喇叭'],
  },
  events: ['victory', 'levelup'],
  timing: 'once', duration: 1.72, center: [0.45, 0], extent: 3.05, extentMax: 4.05,
  kind: 'strips', objects: ['horn', 'trim'],
  params: {
    bell: { default: 0.54, min: 0.39, max: 0.68, about: 'Radius of the flared end of the horn.' },
    length: { default: 2.42, min: 1.75, max: 3.1, about: 'Reach of the longest streamer from the rim.' },
    width: { default: 0.21, min: 0.145, max: 0.28, about: 'Width of each paper strip before it twists.' },
    fan: { default: 0.87, min: 0.48, max: 1.22, about: 'Distance the outer streamers spread above and below the bell.' },
    flutter: { default: 0.32, min: 0.15, max: 0.46, about: 'Height of the travelling folds in the paper.' },
    speed: { default: 3.6, min: 2.6, max: 4.6, about: 'Number of shakes per second during the toot.' },
    count: { default: 84, min: 36, max: 144, about: 'Number of dust grains shaken loose across all three strips.' },
    size: { default: 0.055, min: 0.036, max: 0.079, about: 'Typical radius of a speck of powder.' },
    scatter: { default: 2.3, min: 1.25, max: 3.35, about: 'Speed of the fastest grains leaving a fold.' },
  },
  variants: {
    attic: { about: 'A tired old horn drops thick ochre dust from short, heavy streamers.', colors: ['#efa34f', '#934459', '#fbe5ac'], params: { count: 144, size: 0.075, speed: 2.7, length: 1.85, width: 0.22 }, speed: 0.86 },
    parade: { about: 'Long bright ribbons flare wide and snap sharply for a parade.', colors: ['#f74379', '#5635bf', '#ffd548'], params: { fan: 1.2, length: 3, bell: 0.66, flutter: 0.44, speed: 4.3 } },
    squeak: { about: 'A tiny whistle gives one quick squeak and sheds a pinch of fine dust.', params: { count: 36, size: 0.043, fan: 0.49, width: 0.15, bell: 0.4, scatter: 1.3 }, scale: 0.72, speed: 1.4 },
  },
  build(fx) {
    const { bell, length, width, fan, flutter, speed, count, size, scatter } = fx.p as Record<
      'bell' | 'length' | 'width' | 'fan' | 'flutter' | 'speed' | 'count' | 'size' | 'scatter', number>;
    const calm = fx.reduced;
    const dur = 1.42;
    const tilt = fx.rand.range(0.19, 0.29);
    const phase = fx.rand.range(-0.35, 0.35);
    const rate = TAU * speed * (calm ? 0.38 : 1);
    const scale = (u: number) => (0.64 + 0.36 * smooth(u / 0.11)) * (1 - smooth((u - 0.72) / 0.28));
    const breath = (t: number) => smooth(t / 0.17) * (1 - smooth((t - 0.57) / 0.52));
    const place = (x: number, y: number, u: number): [number, number] => {
      const t = u * dur;
      const angle = tilt + (calm ? 0.012 : 0.065) * Math.sin(t * rate + phase) * breath(t);
      const k = scale(u);
      return [k * (x * Math.cos(angle) - y * Math.sin(angle)), k * (x * Math.sin(angle) + y * Math.cos(angle))];
    };

    // A narrow reed, a flared paper cone, then diagonal wraps fitted to its slope.
    const flare = (s: number) => 0.21 + 0.79 * s ** 1.4;
    for (const [x, span, w, color] of [[-2.18, 0.63, 0.36, 'secondary'], [-2.15, 0.52, 0.2, 'primary'], [-2.22, 0.11, 0.51, 'accent']] as const) {
      fx.ribbon({ name: 'horn', dur, segments: 3, path: (s, u) => place(x + span * s, 0, u),
        width: u => bell * w * scale(u), taper: () => 1, color });
    }
    fx.ribbon({ name: 'horn', dur, segments: 18, path: (s, u) => place(-1.65 * (1 - s), 0, u),
      width: u => 2 * bell * scale(u), taper: flare, color: ['secondary', 'primary', 'primary', 'accent'] });
    for (let i = 0; i < 4; i++) {
      const mid = 0.15 + 0.22 * i;
      fx.ribbon({ name: 'trim', dur, segments: 8, color: i % 2 ? 'secondary' : 'accent',
        path: (s, u) => {
          const f = mid + 0.16 * (s - 0.5);
          return place(-1.65 * (1 - f), (2 * s - 1) * bell * flare(f) * 0.93, u);
        }, width: u => 0.145 * scale(u), taper: () => 1 });
    }
    fx.ribbon({ name: 'trim', dur, segments: 12, color: 'core', path: (s, u) => place(-1.53 + 1.4 * s, bell * 0.64 * flare(0.07 + 0.85 * s), u),
      width: u => bell * 0.09 * scale(u), taper: s => 1 - 0.65 * s });

    // Take the dust origins from the very same moving folds as the visible paper.
    for (const [lane, color, reach] of [[-1, 'secondary', 0.88], [1, 'accent', 0.81], [0, 'primary', 1]] as const) {
      const offset = phase + lane * 1.35 + fx.rand.range(-0.28, 0.28);
      const wave = (s: number, t: number) => rate * t - TAU * 1.27 * s + offset;
      const strip = (s: number, u: number): [number, number] => {
        const t = u * dur;
        const air = breath(t);
        const bend = wave(s, t);
        const swing = flutter * (calm ? 0.28 : 1) * (0.25 + 0.75 * air);
        const x = length * s * reach * (0.55 + 0.45 * air) + 0.075 * s * Math.cos(bend);
        const y = lane * (0.53 * bell + fan * s * (0.55 + 0.45 * air))
          + swing * (0.28 + 0.72 * s) * Math.sin(bend) * smooth(s / 0.19) - s * s * (0.94 - 0.73 * air);
        return place(x, y, u);
      };
      fx.ribbon({ name: 'ribbons', dur, segments: 40, color, path: strip,
        width: u => width * scale(u), taper: s => 0.68 + 0.32 * Math.cos(8 * s + offset) ** 2 });
      fx.ribbon({ name: 'ribbons', dur, segments: 6, color: ['core', color],
        path: (s, u) => strip(0.84 + 0.14 * s, u), width: u => width * scale(u), taper: s => 0.85 - 0.35 * s });
      for (let j = 0; j < 4; j++) {
        const s = 0.28 + 0.22 * j + fx.rand.range(-0.045, 0.045);
        const at = 0.19 + j * 0.155 + fx.rand.range(0, 0.075) + 0.025 * (lane + 1);
        const origin = strip(s, at / dur);
        const side = Math.cos(wave(s, at)) > 0 ? 1 : -1;
        const dir = side * 1.22 + tilt;
        const kick = scatter * (calm ? 0.43 : 1);
        const r = size * (1 + 0.55 * fx.look.edge);
        const powder = r / Math.sqrt(fx.look.chunk);
        fx.sprites({ name: 'powder', at, from: { shape: 'disc', at: origin, r: width * 0.42 },
          sprite: 'puff', count: 2 * fx.intensity, life: [0.31, 0.54], dir, spread: 1.8,
          speed: [0.21 * kick, 0.54 * kick], drag: 3.6, gravity: 1.2,
          size: [powder * 2.1, powder * 3.55], sizeOver: v => (0.35 + 1.25 * smooth(v / 0.52)) * (1 - smooth((v - 0.48) / 0.52)),
          color: ['accent', 'primary', 'secondary'], alpha: 0.54, alphaOver: v => 1 - v * v });
        fx.sprites({ name: 'dust', at, from: { shape: 'disc', at: origin, r: width * 0.56 },
          sprite: 'mote', count: count * fx.intensity / 12, life: [0.52, 0.86], dir, spread: 2.65,
          speed: [0.38 * kick, kick], drag: 2.35, gravity: 3.8, size: [r * 0.55, r * 1.28],
          sizeOver: v => 1 - smooth((v - 0.44) / 0.56), color: ['core', 'accent', 'primary'], glow: 0.12 });
      }
    }
    for (const [x, w, color] of [[-0.045, 0.21, 'secondary'], [-0.062, 0.115, 'accent'], [-0.086, 0.034, 'core']] as const) {
      fx.ribbon({ name: 'horn', dur, segments: 8, path: (s, u) => place(x - 0.045 * Math.sin(s * Math.PI), (s - 0.5) * 2.18 * bell, u),
        width: u => w * scale(u), taper: () => 1, color });
    }
    fx.sound('hit', { at: 0.14, pitch: 1.9, volume: 0.32 });
    fx.sound('hit', { at: 0.47, pitch: 1.63, volume: 0.15 });
  },
});
