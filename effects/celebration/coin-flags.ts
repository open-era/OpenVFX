import { defineEffect, keys } from '../../core/index.ts';
import { forkedFlag, mintedCoin } from '../../shapes/coin-flags.ts';

const turn = 2 * Math.PI;
const close = { size: keys([0, 1], [0.18, 1], [0.55, 0.2], [0.72, 0]) };
const untie = { size: keys([0, 1], [0.21, 0]), alpha: keys([0, 1], [0.21, 0]) };

export default defineEffect({
  id: 'celebration.coin-flags', category: 'celebration', title: 'Swaying string of coin flags',
  use: 'Place the midpoint between the two ties above a prize stall or treasure counter to hang a swaying line of coin pennants.',
  find: {
    en: ['swaying string of coin flags', 'gold coin bunting', 'fluttering money pennants', 'hanging coin garland', 'waving prize banners'],
    zh: ['摇摆的金币旗串', '金币彩旗', '随风飘动的金钱旗帜', '挂着金币的燕尾旗'],
  },
  events: ['level.start'], kind: 'cord', objects: ['cord', 'flags', 'coins'],
  timing: 'loop', duration: 4, release: 0.5, extent: 3.65, extentMax: 4.55, center: [0, -1.15],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of coin flags spaced along the line.' },
    span: { default: 6.8, min: 5, max: 8.4, about: 'Distance between fixed end ties.' },
    sag: { default: 1.16, min: 0.44, max: 1.68, about: 'Resting drop to the middle of the cord.' },
    length: { default: 1.48, min: 0.94, max: 1.88, about: 'Drop from sleeve to swallowtail tips.' },
    coin: { default: 0.75, min: 0.48, max: 0.86, about: 'Diameter of the struck coins relative to the fabric width.' },
    sway: { default: 0.31, min: 0.09, max: 0.46, about: 'Peak swing of the weighted cloth in radians.' },
    notch: { default: 0.21, min: 0.06, max: 0.31, about: 'Depth of the fork cut into each hem.' },
    beats: { default: 2, min: 1, max: 4, about: 'Number of gusts passing along the cord per loop.' },
    gauge: { default: 0.072, min: 0.045, max: 0.115, about: 'Thickness of the two-tone hanging cord.' },
  },
  variants: {
    jackpot: { about: 'Three large crimson prize banners with broad gold seals dipping low.',
      colors: ['#ed3644', '#701333', '#ff8545', '#fff5c7'], parts: { coins: { colors: ['#ffbf29', '#913503', '#fffad9'] } },
      params: { count: 3, sag: 1.57, coin: 0.85, length: 1.86 } },
    market: { about: 'A brisk, tightly strung row of little pennants above a busy market.',
      speed: 1.15, params: { count: 6, span: 6.2, sag: 0.52, beats: 3, length: 1.09, notch: 0.29 } },
    moonSilver: { about: 'Silver coins on long indigo tails with a lazy back and forth swing.',
      colors: ['#483ebb', '#192757', '#4298b7', '#eefaff'], parts: { coins: { colors: ['#bbe4ff', '#385279', '#ffffff'] } },
      params: { count: 4, beats: 1, notch: 0.28, length: 1.8, sway: 0.18 } },
  },
  build(fx) {
    const { count, span, sag, length, coin, sway, notch, beats, gauge } = fx.p as Record<
      'count' | 'span' | 'sag' | 'length' | 'coin' | 'sway' | 'notch' | 'beats' | 'gauge', number>;
    const n = Math.round(count);
    const pitch = span / (n + 0.46);
    const half = Math.min(0.418 * pitch, 0.405 * length);
    const drop = Math.min(length, 3.9 * half);
    const phase = fx.rand.angle();
    const motion = (fx.reduced ? 0.14 : 1) * Math.min(1.18, Math.sqrt(fx.intensity));
    const wave = (s: number, u: number) => phase + turn * (Math.round(beats) * u - 0.57 * s);
    // A bowed cord with pinned ends. Project its depth and that of each hanging weight
    // into the two-coordinate paths used by ribbons and procedural shapes.
    const tie = (s: number, u: number) => {
      const bow = 4 * s * (1 - s);
      const gust = wave(s, u);
      const drift = bow * motion * sway;
      return { x: span * (s - 0.5) + drift * 0.44 * Math.sin(gust),
        y: -bow * sag + drift * 0.38 * Math.cos(gust), z: drift * 0.98 * Math.sin(gust + 0.7) };
    };
    const project = (x: number, y: number, z: number): [number, number] => {
      const k = 9 / (9 - z);
      return [x * k, (y - z * 0.2) * k];
    };
    const line = (s: number, u: number) => {
      const { x, y, z } = tie(s, u);
      return project(x, y, z);
    };
    const cord = { name: 'cord', head: 1, tail: 0, taper: () => 1, path: line, segments: 40, close: untie };
    fx.ribbon({ ...cord, width: gauge * 1.5, color: 'secondary' });
    fx.ribbon({ ...cord, width: gauge * 0.68, color: 'core' });
    for (let i = 0; i < n; i++) {
      const s = 0.5 + (i - (n - 1) / 2) * pitch / span;
      const lag = fx.rand.range(-0.22, 0.22);
      const swing = (u: number) => wave(s, u) + lag - 0.8;
      const twist = (u: number) => motion * Math.sin(swing(u) + 0.84);
      const width = (u: number) => half * Math.cos(0.56 * twist(u));
      const tilt = (u: number) => sway * motion * Math.sin(swing(u));
      const weight = (u: number) => {
        const { x, y, z } = tie(s, u);
        return project(x + drop * Math.sin(tilt(u)), y - drop * Math.cos(tilt(u)) * Math.cos(0.38 * twist(u)),
          z + drop * Math.sin(0.38 * twist(u)));
      };
      const reach = (u: number) => line(s, u)[1] - weight(u)[1];
      const lean = (u: number) => Math.max(-0.82, Math.min(0.82, (weight(u)[0] - line(s, u)[0]) / width(u)));
      const pos = (u: number): [number, number] => {
        const [x, y] = line(s, u);
        return [x + 0.43 * width(u) * lean(u), y - 0.43 * reach(u)];
      };
      const slope = (u: number) => (line(s + width(u) / span, u)[1] - line(s - width(u) / span, u)[1]) / (2 * reach(u));
      fx.shape(forkedFlag, { name: 'flags', pos, size: [u => width(u) * 1.66, u => reach(u) * 0.74],
        color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core', close,
        p: { lean, slope, notch, fold: twist } });
      fx.shape(mintedCoin, { name: 'coins', pos, size: [u => width(u) * coin * 1.14, u => half * coin * 1.14 * Math.cos(twist(u) * 0.38)],
        color: 'gold', color2: 'secondary', color3: 'core', rot: u => 0.64 * tilt(u), close,
        p: { shine: u => 1.28 * Math.sin(swing(u) + 0.45) * motion } });
    }
    fx.field({ name: 'glints', sprite: 'flare', rate: 7 * fx.intensity, life: [0.55, 1],
      from3d: { shape: 'box', at: [0, -sag - drop * 0.44, 0], w: span * 0.87, h: drop * 1.38, d: 1.1 },
      speed: [0.035, 0.17], drag: 1.8, size: [0.05, 0.115], sizeOver: keys([0, 0], [0.35, 1], [1, 0]),
      color: ['core', 'gold', 'accent'], glow: 0.52, close });
    fx.sound('coin', { volume: 0.24 });
  },
});
