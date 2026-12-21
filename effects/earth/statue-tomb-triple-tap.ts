import { defineEffect, type Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { mourner, sarcophagus } from '../../shapes/earth-statue-tomb-triple-tap.ts';

type Controls = 'interval' | 'lift' | 'fist' | 'hood' | 'length' | 'seal' | 'grit' | 'echo';

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function animate(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { interval, lift, fist, hood, length, seal, grit, echo } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const vein = fx.rand.range(1, 56);
    const depth = fx.rand.range(0.12, 0.26);
    const beats = [0.59, 0.59 + interval, 0.59 + 2 * interval];
    const scale = (u: number) => k * smooth(u / 0.104) * smooth((0.976 - u) / 0.137);
    const elapsed = (u: number) => u * fx.duration;
    // Each wind-up holds at its apex; a short hard downstroke has a longer recovery.
    const strike = (u: number) => {
      let contact = 0;
      for (const at of beats) {
        const dt = elapsed(u) - at;
        contact += smooth((dt + 0.18) / 0.18) * (1 - smooth((dt - 0.038) / 0.235));
      }
      return contact;
    };
    const kick = (u: number) => {
      let press = 0;
      for (const at of beats) {
        const dt = elapsed(u) - at;
        press += smooth((dt + 0.018) / 0.044) * (1 - smooth((dt - 0.026) / 0.104));
      }
      return press * (calm ? 0.008 : 0.036);
    };
    const rise = (u: number) => (1 - strike(u)) * lift * (calm ? 0.36 : 1)
      * (0.54 + 0.46 * smooth((elapsed(u) - 0.22) / 0.18) - 0.41 * smooth((elapsed(u) - beats[2]! - 0.12) / 0.24));
    const handY = (u: number) => 0.175 * fist + rise(u) - kick(u);
    const handZ = (u: number) => depth * rise(u);
    const handX = (u: number) => {
      const height = handY(u) - 0.43 - 0.17 * rise(u);
      return Math.sqrt(0.68 ** 2 + (0.175 * fist - 0.43) ** 2 - height ** 2 - handZ(u) ** 2) - 0.68;
    };
    const grey = (name: string) => fx.recoloured(name) ? 0 : 0.66;
    fx.shape(sarcophagus, {
      name: 'tomb', size: [u => 1.5 * length * scale(u), u => 0.8 * scale(u)],
      pos: u => [0, -0.54 * scale(u)], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { vein, grey: grey('tomb'), kick, seal, inset: Math.max(0, length - 1) * 0.36,
        strikes: u => beats.reduce((sum, at) => sum + smooth((elapsed(u) - at) / 0.07), 0) },
    });
    for (const [index, at] of beats.entries()) {
      const reach = echo * k * (0.88 + 0.12 * index) * (calm ? 0.62 : 1);
      const duration = 0.32;
      fx.mesh({
        name: 'echo', geometry: 'ring3', at, dur: duration, pos: [0, 0, 0.015 * k],
        size: u => reach * (1 - (1 - u) ** 3), erode: u => smooth((u - 0.22) / 0.72),
        color: 'accent', color2: 'primary', color3: 'core', emissive: 0.35,
        fallback: { shape: ring, spec: { at, dur: duration, space: 'ground', size: reach,
          color: 'accent', color2: 'core', p: { radius: u => 0.86 - 0.71 * (1 - u) ** 3,
            width: u => 0.14 * (1 - u) }, alpha: u => 1 - u * u } },
      });
    }
    fx.shape(mourner, {
      name: 'statue', size: u => 1.78 * scale(u), pos: u => [-0.68 * scale(u), 0.36 * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { vein, grey: grey('statue'), hood, fist, handX, handY, handZ,
        bow: u => strike(u) * (calm ? 0.32 : 1) },
    });
    for (const [index, at] of beats.entries()) {
      const force = (0.9 + 0.12 * index) * (calm ? 0.6 : 1);
      fx.shape(burst, {
        name: 'knock', at, dur: 0.2, size: u => 0.56 * k * force * (1 - u * u),
        color: 'accent', color2: 'core', glow: 0.42, rot: fx.rand.angle(),
        p: { spikes: 6, sharp: 1.85, inner: 0.29, jitter: 0.19 },
      });
      fx.field({
        name: 'chips', at, count: Math.round(grit * fx.intensity), sprite: 'shard', life: [0.23, 0.4],
        from3d: { shape: 'cone', at: [0, 0.012 * k, 0], h: 0.062 * k, r: 0.16 * k },
        dir: Math.PI / 2, speed: [1.3 * force, 3.4 * force], gravity: 10, drag: 1.7, dragZ: 1.9,
        spin: [-7, 7], size: [0.037, 0.076], sizeOver: u => 1 - smooth((u - 0.25) / 0.74),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.15,
      });
      fx.signal('tap', at);
      fx.sound('hit', { at, pitch: 0.84 - 0.095 * index, volume: 0.4 + 0.07 * index });
    }
  };
}

export default defineEffect({
  id: 'earth.statue-tomb-triple-tap', title: 'Statue tapping a tomb three times', category: 'earth',
  use: 'Place the origin on a tomb lid for a stone guardian to knock three times and wake the seals of a crypt.',
  find: {
    en: ['statue tapping tomb three times', 'stone guardian knocks on sarcophagus', 'three knocks on a coffin lid', 'crypt puzzle statue', 'hooded mourner strikes grave'],
    zh: ['石像轻敲墓盖三次', '石雕守卫敲击石棺', '墓穴机关', '三声叩棺', '守墓人雕像'],
  },
  kind: 'figure', objects: ['statue', 'tomb'], events: ['hit.light'],
  timing: 'once', duration: 2.6, center: [-0.24, 0.34], extent: 2.24, extentMax: 2.44,
  params: {
    interval: { default: 0.59, min: 0.48, max: 0.68, about: 'Seconds between consecutive knocks.' },
    lift: { default: 0.76, min: 0.41, max: 0.86, about: 'Height of the raised hand above the lid.' },
    fist: { default: 1, min: 0.78, max: 1.24, about: 'Weight of the stone hand and its cuff.' },
    hood: { default: 1, min: 0.8, max: 1.16, about: 'Size of the carved cowl around the bowed face.' },
    length: { default: 1, min: 0.82, max: 1.36, about: 'Length of the sealed sarcophagus relative to the guardian.' },
    seal: { default: 1, min: 0.65, max: 1.28, about: 'Size of the three diamond inlays on the tomb.' },
    grit: { default: 13, min: 5, max: 26, about: 'Stone fragments flicked out by each tap.' },
    echo: { default: 0.74, min: 0.42, max: 1.04, about: 'Radius of the resonance across the stone lid.' },
  },
  variants: {
    marble: { about: 'A pale marble mourner quietly taps a narrow family tomb.', colors: ['#cec8bb', '#555665', '#ffbb58'],
      params: { length: 0.85, lift: 0.49, grit: 5, echo: 0.45, interval: 0.65 } },
    colossus: { about: 'A massive basalt fist pounds a broad vault and throws a shower of fragments.',
      colors: ['#786f82', '#302434', '#fd8051'], params: { length: 1.33, fist: 1.24, grit: 25, echo: 1, hood: 1.12 }, speed: 0.84 },
    iceCrypt: { about: 'A frost guardian raps out a quick code on bright blue seals.', colors: ['#85dff5', '#29408a', '#a5fff1'],
      params: { interval: 0.49, seal: 1.24, hood: 0.86, lift: 0.62 }, speed: 1.15 },
  },
  build: animate(false), reduced: animate(true),
});
