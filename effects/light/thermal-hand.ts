import { defineEffect, keys } from '../../core/index.ts';
import { thermalHand } from '../../shapes/thermal-hand.ts';

export default defineEffect({
  id: 'light.thermal-hand', category: 'light', title: 'Thermal color blend on a hand',
  use: 'Center on an open palm when a thermal scan reveals heat spreading from the wrist to the fingertips.',
  find: {
    en: ['thermal color blend on hand', 'infrared handprint', 'palm heat map', 'warming fingertips', 'hand temperature scan'],
    zh: ['手部热成像', '手掌热力图', '指尖升温', '手部温度渐变'],
  },
  events: ['ui.confirm'], elemental: true,
  timing: 'once', duration: 2, extent: 1.65, extentMax: 2.08,
  kind: 'glow', objects: ['hand'],
  params: {
    radius: { default: 1.42, min: 1, max: 1.74, about: 'Half-height of the hand projection in effect units.' },
    fan: { default: 1, min: 0.58, max: 1.36, about: 'How far the thumb and fingers open away from the middle finger.' },
    spread: { default: 0.34, min: 0.16, max: 0.59, about: 'Depth of the warm band travelling across the palm.' },
    warmth: { default: 1, min: 0.78, max: 1.35, about: 'Strength of the hottest patches on the palm and finger pads.' },
    travel: { default: 0.63, min: 0.43, max: 0.71, about: 'Fraction of the scan spent moving heat toward the fingertips.' },
    count: { default: 4, min: 1, max: 9, about: 'Heat motes released per fingertip as the scan reaches it.' },
  },
  variants: {
    infrared: { about: 'A wide false-color scan blends violet skin through red and yellow to white.',
      colors: { secondary: '#331378', primary: '#cf194f', accent: '#ffad19', core: '#fffbd0' }, params: { spread: 0.51, warmth: 1.1 } },
    frostbite: { about: 'A narrow blue trace recedes from chilled fingers into the wrist.', reverse: true,
      colors: ['#346fc9', '#181451', '#38e6ef', '#ecffff'], params: { warmth: 0.83, spread: 0.2, count: 2 } },
    fever: { about: 'A quick flush floods spread fingers and sends off extra flecks of heat.',
      speed: 1.32, params: { warmth: 1.28, fan: 1.31, travel: 0.45, count: 8 }, colors: ['#fa531d', '#7b103b', '#ffbf36'] },
  },
  build(fx) {
    const { radius, fan, spread, warmth, travel, count } = fx.p as Record<'radius' | 'fan' | 'spread' | 'warmth' | 'travel' | 'count', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * 9;
    const open = keys([0, 0], [0.09, 0.93], [0.16, 1], [0.78, 1], [0.94, 0.16], [0.985, 0]);
    const size = (u: number) => r * open(u);
    const front = (u: number) => -0.16 + 1.78 * Math.min(1, u / travel);
    const p = { fan, spread, phase, front, warmth: (u: number) => warmth * (1 - 0.58 * Math.max(0, (u - travel) / (1 - travel))) };
    fx.shape(thermalHand, { name: 'hand', size, color: 'secondary', color2: 'primary', p, glow: 0 });
    fx.shape(thermalHand, { name: 'heat', size, color: 'primary', color2: 'accent', color3: 'core',
      p: { ...p, heat: 1 }, glow: 0.18 });

    // Release in order of distance from the heel, at each pad's own depth.
    const tips = [
      [-0.479 - 0.197 * fan, 0.083, 0.214], [0.251 + 0.176 * fan, 0.523, 0.136],
      [-0.247 - 0.113 * fan, 0.696, 0.098], [0.092 + 0.068 * fan, 0.722, 0.089], [-0.076 - 0.028 * fan, 0.805, 0.062],
    ] as const;
    for (const [x, y, z] of tips) {
      const distance = Math.hypot(x + 0.052, y + 0.679, z - 0.155);
      fx.field({ name: 'flecks', at: 2 * travel * (distance + 0.12) / 1.78, emit: 0.16, life: [0.2, 0.35],
        from3d: { shape: 'sphere', at: [(x + 0.084) * r, y * r, z * r], r: 0.055 * r },
        sprite: 'mote', count: Math.ceil(count * fx.intensity), speed: [0.19 * r, 0.64 * r], gravity: -0.72 * r,
        size: [0.022 * r, 0.042 * r], sizeOver: keys([0, 0.1], [0.4, 1], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.6 });
    }
    fx.sound('hit', { at: 0.15, pitch: 1.24, volume: 0.19 });
  },
});
