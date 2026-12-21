import { defineEffect, keys, type Vec2 } from '../../core/index.ts';
import { manePony } from '../../shapes/ambient-mane-shake.ts';

type Control = 'length' | 'shake' | 'beat' | 'count' | 'radius' | 'speed' | 'spread' | 'settle';

export default defineEffect({
  id: 'ambient.mane-shake', title: 'White puffs shaken from a mane', category: 'ambient',
  use: 'Place at the crest of a horse’s neck as a double head toss shakes white powder out of its mane.',
  find: {
    en: ['white puffs shaking mane', 'horse shaking powder from its mane', 'pony head toss', 'clouds of dust shaken out of hair', 'snow puffing off a mane'],
    zh: ['马鬃抖出白色粉雾', '马儿甩头', '鬃毛扬尘', '抖落鬃毛上的积雪'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.42, kind: 'vapour', objects: ['horse', 'mane'],
  extent: 1.95, extentMax: 2.75, center: [-0.23, 0.34],
  params: {
    length: { default: 0.86, min: 0.56, max: 1.14, about: 'Length of the flowing locks from the neck to the loose ends.' },
    shake: { default: 0.26, min: 0.1, max: 0.4, about: 'Sideways swing of the poll and its trailing locks.' },
    beat: { default: 0.17, min: 0.12, max: 0.24, about: 'Seconds between the two tosses of the head.' },
    count: { default: 7, min: 4, max: 12, about: 'Puffs thrown by each lock, with fine flecks between them.' },
    radius: { default: 0.22, min: 0.14, max: 0.31, about: 'Radius of a full puff before it breaks apart.' },
    speed: { default: 3.15, min: 1.85, max: 4.35, about: 'Speed at which powder leaves the hair.' },
    spread: { default: 0.88, min: 0.48, max: 1.44, about: 'Opening angle of each spray of powder in radians.' },
    settle: { default: 2.2, min: 0.65, max: 4.2, about: 'Downward acceleration of the loose powder flecks.' },
  },
  variants: {
    pony: { about: 'A short cropped mane sheds a few puffs with a quick twitch.', scale: 0.77, speed: 1.16, params: { length: 0.57, count: 4, radius: 0.15, beat: 0.125, shake: 0.15 } },
    snow: { about: 'A long winter mane sends up thick white clumps of snow that drop heavily.', colors: ['#89a6cb', '#374574', '#c2e6f7', '#ffffff'], params: { length: 1.09, settle: 4.1, radius: 0.29, count: 10, beat: 0.22 } },
    gallop: { about: 'A chestnut horse flings fine trail dust far behind its neck at a gallop.', colors: ['#c36a38', '#492032', '#ffb447', '#ffeed1'], params: { shake: 0.38, speed: 4.28, spread: 1.25, radius: 0.17, settle: 1.1 } },
    sunlitDust: { about: 'A short dusty coat shakes warm golden sunlit motes that hang and settle in low light.', scale: 0.88, colors: ['#9c8367', '#453a2d', '#ffbe55', '#ffe4a8'], params: { length: 0.64, shake: 0.34, beat: 0.13, count: 11, radius: 0.17, speed: 3.75, spread: 1.3, settle: 1.55 } },
  },
  build(fx) {
    const { length, shake, beat, count, radius, speed, spread, settle } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const size = 1.25 * k;
    const dur = 0.84 + beat;
    const swing = shake * (fx.reduced ? 0.18 : 1);
    const scale = keys([0, 0.46], [0.11, 1], [0.71, 1], [0.8, 0.94], [1, 0]);
    const toss = keys([0, 0], [0.095, 0.52], [0.19, -1], [0.19 + beat, 0.85],
      [0.29 + beat, -0.31], [0.41 + beat, 0.14], [0.54 + beat, 0]);
    const flick = (u: number) => swing * toss(u * dur);
    const cx = 0.42 * k;
    const soft = fx.look.edge > 0.2;
    const puff = radius * k * (soft ? 2.02 : 0.98) / Math.sqrt(fx.look.chunk);
    const bloom = keys([0, 0.12], [0.21, 0.88], [0.39, 1], [0.65, 0.73], [0.96, 0]);
    const taper = keys([0, 0.62], [0.25, 1], [0.63, 0.72], [1, 0]);
    const lean = fx.rand.range(-0.13, 0.13);
    fx.shape(manePony, {
      name: 'horse', dur, pos: [cx, 0], size: u => size * scale(u),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { flick },
    });

    const dust: Array<() => void> = [];
    const flecks: Array<() => void> = [];
    // A wave runs from the poll to the withers. The loose tips lag behind each reversal.
    for (let i = 6; i >= 0; i--) {
      const row = i / 6;
      const reach = length * fx.rand.range(0.88, 1.12) * (0.83 + 0.19 * Math.sin(row * 3.14));
      const arch = fx.rand.range(0.07, 0.17);
      const curl = fx.rand.range(4.3, 6.3) + 0.36 * row;
      const rootY = 0.54 - 0.95 * row;
      const rootX = -0.025 - row * row * 0.45;
      const lock = (s: number, u: number): Vec2 => {
        const lag = swing * toss(u * dur - s * (0.08 + 0.048 * row));
        const x = rootX + (rootY + 0.6) * lag - s * reach;
        const y = rootY + arch * Math.sin(curl * s) + s * (0.08 - row * 0.32) - s * lag * 0.8;
        return [cx + x * size * scale(u), y * size * scale(u)];
      };
      fx.ribbon({ name: 'mane', dur, path: lock, segments: 20, width: u => size * 0.292 * scale(u),
        taper, color: i % 2 ? ['secondary', 'accent', 'primary'] : ['secondary', 'primary', 'accent'], glow: 0 });
      fx.ribbon({ name: 'mane', dur, path: (s, u) => lock(0.09 + 0.89 * s, u), segments: 18,
        width: u => size * 0.042 * scale(u), taper: s => Math.sin(Math.PI * s), color: ['primary', 'accent', 'core'], glow: 0 });
      const tosses = i % 2 === 0 ? [-1, 1] : [];
      for (const side of tosses) {
        const at = 0.21 + row * 0.064 + (side > 0 ? beat : 0);
        const [x, y] = lock(side < 0 ? 0.68 : 0.27 + 0.49 * row, at / dur);
        const z = k * (side * 0.14 + fx.rand.range(-0.09, 0.09));
        const from3d = { shape: 'sphere' as const, at: [x, y, z] as const, r: puff * 0.31 };
        const dir = (side < 0 ? 2.06 + 0.88 * row : 0.82 + 0.86 * row) + lean;
        const tilt = side * fx.rand.range(0.2, 0.56);
        const v = speed * k * (fx.reduced ? 0.45 : 1) * fx.rand.range(0.84, 1.07);
        const dose = count * fx.intensity * (side < 0 ? 1 : 0.77);
        dust.push(() => fx.field({ name: 'puffs', sprite: 'puff', from3d, at, emit: 0.065, count: dose,
          dir, tilt, spread, speed: [v * 0.56, v], drag: 3.3, gravity: -0.26 * settle, life: [0.48, 0.8],
          flow: { strength: 0.11 * k, scale: 0.42, z: 0.16 * k }, spin: [-1.7, 1.7],
          size: [puff * 0.56, puff * 1.15], sizeOver: bloom, alpha: soft ? 0.81 : 1, alphaOver: u => 1 - u * u,
          color: ['primary', 'core', 'core', 'core', 'accent'], glow: 0 }));
        flecks.push(() => fx.sprites({ name: 'flecks', sprite: 'mote', at: at + 0.028, count: dose * 1.85, emit: 0.06,
          from: { shape: 'disc', at: [x, y], r: from3d.r }, flight: { from3d, tilt: -0.72 * tilt, dragZ: 3.2 },
          dir, spread: spread * 1.38, speed: [v * 0.82, v * 1.54], drag: 3.2,
          gravity: settle, life: [0.36, 0.79], size: [puff * 0.085, puff * 0.23], sizeOver: bloom,
          color: ['core', 'core', 'accent'], alphaOver: u => 1 - u * u, glow: 0.15 }));
      }
    }
    // Keep the loose powder above the locks and all its finer grains together in one pass.
    for (const emit of dust) emit();
    for (const emit of flecks) emit();
    fx.sound('whoosh', { at: 0.105, pitch: 1.24, volume: 0.29 });
    fx.sound('sweep', { at: 0.115 + beat, pitch: 1.48, volume: 0.18 });
  },
});
