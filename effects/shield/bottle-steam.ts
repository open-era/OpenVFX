import { bump, defineEffect, keys, TAU } from '../../core/index.ts';
import { vapourWard, wardFlask } from '../../shapes/shield-bottle-steam.ts';

export default defineEffect({
  id: 'shield.bottle-steam',
  title: 'Bottle steam shield',
  category: 'shield',
  use: 'Center on a protected target when an uncorked restorative potion spins its steam into a shield.',
  find: {
    en: ['green bottle swirling steam shield', 'potion vapor barrier', 'swirling mist around a flask', 'alchemy protection buff'],
    zh: ['绿色药瓶蒸汽护盾', '药水瓶旋转雾气', '炼金防护罩', '药剂护盾'],
  },
  events: ['shield.on', 'buff.defense'],
  kind: 'vapour', objects: ['bottle'], elemental: true,
  timing: 'sustained', duration: 2, release: 0.56, attack: 0.16,
  extent: 1.85, extentMax: 2.55,
  params: {
    radius: { default: 1.62, min: 1.1, max: 2.24, about: 'Half height of the shield and its orbiting steam.' },
    bottleSize: { default: 0.49, min: 0.35, max: 0.61, about: 'Size of the potion flask relative to the shield.' },
    level: { default: -0.07, min: -0.36, max: 0.14, about: 'Height of the liquid surface inside the bulb.' },
    rim: { default: 0.065, min: 0.034, max: 0.11, about: 'Width of the outer bevel on the shield.' },
    thickness: { default: 0.13, min: 0.073, max: 0.2, about: 'Width of the two rolling steam trails.' },
    curl: { default: 1.18, min: 0.78, max: 1.6, about: 'Turns in each scroll of vapour above the bottle.' },
    drift: { default: 0.1, min: 0.025, max: 0.19, about: 'Sideways sway of the steam leaving the lip.' },
    count: { default: 13, min: 4, max: 26, about: 'Bubbles per second lifting away from the open neck.' },
  },
  variants: {
    antidote: { about: 'A full green antidote flask under thick mint steam for poison resistance.',
      colors: ['#39df83', '#065444', '#a7fbd0'], params: { level: 0.1, thickness: 0.18, bottleSize: 0.56 } },
    frost: { about: 'A thin silver plume inside a heavy ice rim for a slow ward.',
      colors: ['#74ccff', '#31449f', '#d4faff'], speed: 0.68, params: { rim: 0.105, thickness: 0.082, curl: 0.84 } },
    volatile: { about: 'A small bubbling flask with tight pink eddies for a charged defence.',
      colors: ['#ff769d', '#8d2679', '#ffd786'], speed: 1.28, params: { bottleSize: 0.38, count: 26, curl: 1.54, drift: 0.17 } },
  },
  build(fx) {
    const { radius, bottleSize, level, rim, thickness, curl, drift, count } = fx.p as
      Record<'radius' | 'bottleSize' | 'level' | 'rim' | 'thickness' | 'curl' | 'drift' | 'count', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const r = radius * Math.pow(fx.intensity, 0.22);
    const phase = fx.rand.range(0, TAU);
    const mouth = 0.78 * bottleSize - 0.12;
    const close = { size: keys([0, 1], [0.1, 1.03], [0.56, 0.18], [0.72, 0]) };
    const disperse = {
      size: keys([0, 1], [0.09, 0.94], [0.35, 0]),
      alpha: keys([0, 1], [0.13, 1], [0.35, 0]),
    };
    const wave = (u: number) => phase + TAU * u;
    fx.shape(vapourWard, {
      name: 'shield', size: r, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.25, close,
      p: { rim, mist: flat ? 0 : 0.21, angle: calm ? phase : wave },
    });

    // A cloud at the split softens the two streams; detached puffs can blow clear of the rim.
    fx.sprites({
      name: 'steam', sprite: 'puff', rate: 1.4 * count * fx.intensity, life: [0.32, 0.5],
      from: { shape: 'disc', at: [0, r * mouth], r: 0.06 * r },
      speed: [0.04 * r, 0.42 * r], gravity: (calm ? -1.4 : -3.6) * r,
      size: [0.72 * r * thickness, 1.54 * r * thickness], sizeOver: bump(0.49),
      alpha: flat ? 0.62 : 0.72, color: ['primary', 'accent', 'core'], spin: [-2, 2], glow: 0.24,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
    // Steam splits at the lip. Each branch rolls back into itself like the cap of a breaking wave.
    for (const side of [-1, 1]) {
      const scroll = (s: number, u: number): [number, number] => {
        const t = calm ? phase : wave(u) + side * 1.35;
        const wobble = drift * Math.sin(t - s * 8);
        const cy = 0.285 + 0.105 * Math.cos(t);
        const cx = 0.606 + 0.58 * wobble;
        if (s < 0.37) {
          const a = s / 0.37;
          const x = cx * a * a + wobble * Math.sin(a * Math.PI);
          return [r * side * x, r * (mouth + (cy + 0.29 - mouth) * a * (2 - a))];
        }
        const a = (s - 0.37) / 0.63;
        const turn = TAU * a * curl + 0.45 * a * Math.sin(t);
        const rad = 0.29 * (1 - 0.89 * a);
        return [r * side * (cx + rad * Math.sin(turn)), r * (cy + rad * Math.cos(turn))];
      };
      fx.ribbon({
        name: 'steam', path: scroll, close: disperse, segments: 60, width: u => r * thickness * (calm ? 1.37 : 1.42 + 0.28 * Math.sin(wave(u) + side)),
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.57) * (0.96 + 0.28 * Math.sin(19 * s + side)),
        color: ['primary', 'accent', 'secondary', 'accent'], alpha: flat ? 1 : 0.82, glow: 0.23,
      });
      fx.ribbon({
        name: 'steam', path: scroll, close: disperse, segments: 60, width: r * thickness * 0.26,
        taper: s => Math.sin(Math.PI * s), color: ['accent', 'core', 'accent'], glow: 0.55,
      });
    }
    fx.shape(wardFlask, {
      name: 'bottle', size: r * (bottleSize + 0.12), close,
      color: 'good', color2: 'secondary', color3: 'core', glow: 0.05,
      p: { level, offset: 0.12 / bottleSize, rock: calm ? 0 : u => 0.115 * Math.sin(wave(u) * 2) },
    });
    // Two banks of cloud pass in front of the lower bevel, leaving the liquid visible between them.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'swirl', segments: 44, close: disperse, width: r * thickness * 0.95,
        path: (s, u) => {
          const a = 2.72 * s - 0.34 + (calm ? 0 : 0.31 * Math.sin(wave(u) + side));
          const y = -0.26 - 0.32 * Math.sin(a) + 0.12 * side * Math.cos(a);
          return [side * r * 0.96 * Math.cos(a), r * (side === 1 ? y : y + 0.13)];
        },
        taper: s => Math.sin(Math.PI * s) ** 0.7,
        color: ['secondary', 'primary', 'accent', 'core'], glow: 0.3,
      });
    }
    fx.sprites({
      name: 'bubbles', sprite: 'mote', rate: count * fx.intensity, from: { shape: 'disc', at: [0, r * mouth], r: 0.055 * r },
      life: [0.45, 0.5], speed: [0.1 * r, 0.7 * r], gravity: (calm ? -1.1 : -3.2) * r,
      size: [0.022 * r, 0.049 * r], sizeOver: bump(0.29), color: ['primary', 'core', 'accent'], glow: 0.6,
      close: { size: keys([0, 1], [0.28, 0]) },
    });
    fx.sound('shield');
    fx.sound('pop', { when: 'stop', volume: 0.52 });
  },
});
