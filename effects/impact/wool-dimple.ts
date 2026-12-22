import { defineEffect } from '../../core/index.ts';
import { woolDimple } from '../../shapes/wool-dimple.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'impact.wool-dimple',
  title: 'Wool dimple',
  category: 'impact',
  use: 'Place at the contact point when a tool pokes a tuft of wool and the flattened curls spring back.',
  find: {
    en: ['dimpling wool fibers being poked', 'poke soft fleece', 'felt indentation', 'wool fibres squish and rebound', 'compress fluffy fabric', 'press into a wool tuft'],
    zh: ['戳羊毛纤维凹陷', '羊毛毡按压', '绒毛回弹', '毛绒布料压痕', '戳软绵绵的毛团'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.12,
  extent: 1.7, extentMax: 2.25,
  kind: 'deform', objects: ['stylus'],
  params: {
    radius: { default: 1.7, min: 1.15, max: 2.25, about: 'Half-span of the wool close-up in scene units.' },
    depth: { default: 0.34, min: 0.17, max: 0.43, about: 'How far the point pushes into the fleece relative to the half-span.' },
    spread: { default: 0.32, min: 0.21, max: 0.48, about: 'Width of the hollow made by the poke.' },
    count: { default: 32, min: 18, max: 46, about: 'Number of curled locks along the surface.' },
    nap: { default: 0.13, min: 0.075, max: 0.18, about: 'Height of the standing wool loops.' },
    hold: { default: 0.16, min: 0.05, max: 0.28, about: 'Fraction of the play spent holding the fibers down.' },
    tip: { default: 0.085, min: 0.045, max: 0.12, about: 'Radius of the rounded stylus relative to the half-span.' },
  },
  variants: {
    roving: { about: 'Long cream curls fold into a broad hollow and recover slowly.', colors: ['#eac591', '#8b5743', '#fff1cb'], speed: 0.78, params: { nap: 0.18, count: 44, spread: 0.46, hold: 0.24 } },
    pinprick: { about: 'A narrow point makes a quick deep dent in tightly packed felt.', colors: ['#d65971', '#732443', '#ffbe95'], speed: 1.35, params: { tip: 0.045, spread: 0.21, depth: 0.4, nap: 0.08, hold: 0.06 } },
    pawPress: { about: 'A wide shallow impression for a paw or finger already drawn by the game.', parts: { stylus: { off: true } }, params: { depth: 0.23, spread: 0.48, count: 23, hold: 0.26 } },
  },
  build(fx) {
    const { radius, depth, spread, count, nap, hold, tip } = fx.p as Record<'radius' | 'depth' | 'spread' | 'count' | 'nap' | 'hold' | 'tip', number>;
    const phase = fx.rand.angle();
    const release = 0.35 + hold;
    const reach = fx.reduced ? 0.55 : 1;
    const size = (u: number) => radius * smooth(u / 0.1) * (1 - smooth((u - 0.79) / 0.19));
    // Reserve a complete rebound before shrinking, even for a long press.
    const recovery = Math.min(0.28, 0.81 - release);
    const lift = (u: number) => reach * 0.17 * (1 - smooth((u - 0.07) / 0.11) + smooth(((u - release) / recovery - 0.44) / 0.38));
    const dent = (u: number) => {
      const t = (u - release) / recovery;
      const press = smooth((u - 0.17) / 0.18) * (1 - smooth(t / 0.58));
      const bounce = fx.reduced ? 0 : 0.14 * Math.sin(Math.PI * 2 * smooth((t - 0.42) / 0.58));
      return depth * reach * (press - bounce);
    };
    const p = { dent, spread, nap, phase, tip, lift };
    fx.shape(woolDimple, { name: 'fleece', size: u => size(u) * 0.92, pos: [0, 0, -0.2], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', p });
    fx.shape(woolDimple, { name: 'fleece', size, pos: [0, 0, -0.02], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', p });
    fx.shape(woolDimple, { name: 'stylus', size, pos: [0, 0, 0.03], facing: 'upright', color: 'core', color2: 'secondary', color3: 'accent', p: { ...p, tool: 1 } });

    // The front row lies across the tip. Both feet follow the same compression as the fleece below.
    const locks = Math.max(8, Math.round(count * Math.sqrt(fx.intensity)));
    for (let i = 0; i < locks; i++) {
      const a = fx.rand.angle();
      const root = 1.54 * ((i + 0.5 + 0.26 * Math.sin(a)) / locks - 0.5);
      const h = nap * (0.82 + 0.26 * Math.cos(a));
      const lean = Math.sin(a) * 0.048;
      const front = i % 3 === 1;
      const foot = 0.32 * (Math.sqrt(1 - (root / 0.84) ** 2) - 1) - (front ? 0.245 + 0.075 * Math.sin(a) : 0.046);
      const padEdge = Math.max(0.25, 1 - (root / 0.95) ** 2 * 0.55);
      const zLayer = front
        ? 0.09 + 0.07 * (0.5 + 0.5 * Math.cos(a))
        : (i % 2 ? 1 : -1) * (0.1 + 0.16 * (0.4 + 0.6 * Math.abs(Math.sin(a)))) * padEdge - 0.06;
      fx.ribbon({
        name: front ? 'crimp' : 'loops', segments: 9,
        alpha: u => 1 - smooth((u - 0.8) / 0.13),
        color: front ? ['secondary', 'accent', 'primary'] : i % 2 ? ['primary', 'accent', 'primary'] : ['secondary', 'core', 'accent'],
        width: u => size(u) * (front ? 0.022 : 0.029) * (1 + 0.19 * Math.sin(a)),
        taper: s => 0.2 + 0.8 * Math.sin(Math.PI * s),
        path(s, u) {
          const turn = Math.PI * (2 * s - 1);
          const arch = 0.5 + 0.5 * Math.cos(turn);
          const load = dent(u) * Math.exp(-((root / spread) ** 2));
          const x = root + (s - 0.5) * 0.049 + 0.044 * Math.sin(turn) + arch * (lean + load * root * 1.4);
          const y = foot + arch * h * (1 - load * 1.65) + 0.016 * Math.sin(turn + a);
          const sink = dent(u) * Math.exp(-((x / spread) ** 2));
          const z = zLayer + arch * 0.04 * (front ? 1 : Math.cos(a)) + 0.018 * Math.sin(turn - a);
          return [size(u) * x, size(u) * (y - sink * (1 + y / 0.63)), size(u) * z];
        },
      });
    }
    fx.sound('hit', { at: 0.2, volume: 0.14, pitch: 0.75 });
  },
});
