import { defineEffect, fall, keys } from '../../core/index.ts';
import { claspPress } from '../../shapes/clasp-press.ts';

export default defineEffect({
  id: 'impact.clasp-dust',
  title: 'Metal clasp locking dust puff',
  category: 'impact',
  use: 'Place at the seam of a case as its clasp snaps shut and blows dust out on both sides.',
  find: {
    en: ['metal clasp locking dust puff', 'latch snaps shut', 'dusty case closing', 'buckle clicks into place'],
    zh: ['金属搭扣锁紧扬尘', '箱扣扣上', '锁扣合拢', '箱盖震出灰尘'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.08,
  extent: 2.15,
  extentMax: 2.95,
  kind: 'vapour',
  objects: ['clasp'],
  params: {
    gap: { default: 0.46, min: 0.25, max: 0.65, about: 'Travel of the raised latch before it seats.' },
    depth: { default: 0, min: 0, max: 1, about: 'Depth of the housing, from a flat clasp at 0 to a ribbed metal bin.' },
    snap: { default: 0.21, min: 0.14, max: 0.31, about: 'Seconds until the tongue strikes the keeper.' },
    count: { default: 10, min: 5, max: 17, about: 'Dust billows squeezed from each side of the joint.' },
    radius: { default: 0.26, min: 0.16, max: 0.36, about: 'Half width of a full dust curl.' },
    speed: { default: 7, min: 4.8, max: 9, about: 'Initial speed of the two jets of dust.' },
    spread: { default: 0.6, min: 0.28, max: 1.1, about: 'Opening angle of the side sprays.' },
    grit: { default: 9, min: 4, max: 18, about: 'Loose grains flung out beyond each cloud.' },
  },
  variants: {
    metalBin: {
      about: 'A deep fluted steel bin coughs two thick clouds of powder from under its lid.',
      colors: ['#92b6cb', '#42576f', '#deb986', '#fff0ce'],
      params: { depth: 1, count: 16, radius: 0.34, spread: 1, gap: 0.58, snap: 0.27 },
    },
    brass: {
      about: 'A small polished brass catch closes quickly with only a little dry grit.',
      colors: ['#f5b44d', '#814022', '#ffde91', '#fff9df'],
      scale: 0.78, speed: 1.25, params: { count: 5, radius: 0.17, gap: 0.29, grit: 5, spread: 0.35 },
    },
    powder: {
      about: 'A slow heavy clamp flings broad pale plumes and coarse chips across the seam.',
      colors: ['#83908f', '#41494d', '#d6cec2', '#fff5e7'],
      params: { radius: 0.35, speed: 8.5, count: 15, grit: 16, spread: 0.93, snap: 0.3 }, speed: 0.85,
    },
    gearDust: {
      about: 'A heavy oiled iron housing clunks shut and blows a thick, slow cloud of warm rust dust and grit with no sparks.',
      colors: ['#9aa7b2', '#262c31', '#c99b63', '#f7ebd2'],
      params: { depth: 0.82, count: 17, radius: 0.36, speed: 8.8, spread: 0.9, grit: 18, snap: 0.28, gap: 0.38 },
      parts: { click: { off: true }, dust: { size: 1.22 } },
      speed: 0.92, pitch: 0.82, shake: 1.3, volume: 1.05,
    },
  },
  build(fx) {
    const { gap, depth, snap, count, radius, speed, spread, grit } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const jet = speed * k * (1 + depth * 0.14);
    const hold = 0.9;
    const strike = snap / hold;
    fx.shape(claspPress, {
      name: 'clasp', dur: hold, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      size: keys([0, 1.32], [0.68, 1.32], [0.8, 1.2], [0.95, 0.18], [1, 0]),
      p: {
        depth,
        gap: keys([0, gap], [strike * 0.43, gap * 1.07], [strike * 0.75, gap * 0.73],
          [strike, 0], [strike + 0.048, gap * 0.11], [strike + 0.105, 0], [1, 0]),
        shine: keys([0, -0.6], [strike, -0.32], [strike + 0.22, 0.42], [1, 0.6]),
      },
    });
    for (const side of [-1, 1]) {
      const dir = side === 1 ? 0 : Math.PI;
      fx.sprites({
        name: 'dust', at: snap, sprite: 'puff', count: count * fx.intensity, emit: 0.075,
        life: [0.41, 0.68], dir: dir + side * 0.14, spread, speed: [jet * 0.66, jet],
        drag: 4.9, gravity: -2.1, size: [radius * 0.54, radius * (flat ? 1 : 1.38)],
        sizeOver: keys([0, 0.06], [0.18, 0.64], [0.44, 1], [0.71, 0.82], [1, 0]),
        color: ['secondary', 'accent', 'accent'], alpha: flat ? 0.83 : 0.91, alphaOver: fall(0.46), glow: 0,
      });
      fx.sprites({
        name: 'dust', at: snap + 0.035, sprite: 'puff', count: count * 0.58 * fx.intensity,
        life: [0.32, 0.51], dir: dir + side * 0.23, spread: spread * 0.69,
        speed: [jet * 0.74, jet * 0.94], drag: 5.4, gravity: -2.8,
        size: [radius * 0.36, radius * (flat ? 0.51 : 1.08)],
        sizeOver: keys([0, 0.2], [0.27, 0.92], [0.57, 1], [1, 0]),
        color: ['core', 'accent'], alphaOver: fall(0.37), glow: 0.1,
      });
      fx.sprites({
        name: 'grit', at: snap, sprite: 'mote', count: grit * fx.intensity, emit: 0.043,
        life: [0.27, 0.58], dir: dir + side * 0.36, spread: spread + 0.64,
        speed: [speed * k * 0.72, speed * k * 1.26], gravity: 8.4, drag: 3.8,
        size: [0.032, 0.068], sizeOver: fall(0.38), color: ['core', 'accent', 'secondary'], glow: 0.16,
      });
      fx.sprites({
        name: 'click', at: snap, sprite: 'spark', count: 3 * fx.intensity, life: [0.1, 0.2],
        dir: dir + side * 0.48, spread: 1.24, speed: [speed, speed * 1.35], gravity: 3.2, drag: 4,
        aspect: [2.2, 4], size: [0.041, 0.063], sizeOver: fall(0.28), color: ['core', 'primary'], glow: 0.55,
      });
    }
    fx.feel({ at: snap, shake: 0.08 });
    fx.sound('hit', { at: snap, pitch: 1.55, volume: 0.55 });
  },
});
