import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { muleCargo, muleSpan, packMule } from '../../shapes/pack-mule-bridge.ts';

export default defineEffect({
  id: 'ambient.pack-mule-bridge', title: 'Pack animals crossing a bridge', category: 'ambient',
  use: 'Place at the middle of a ravine to show a train of laden mules crossing a rope bridge from left to right.',
  find: {
    en: ['pack animals crossing bridge', 'pack mules crossing a rope bridge', 'donkey caravan', 'laden mule train', 'pack animals on a suspension bridge'],
    zh: ['驮畜过桥', '骡队过吊桥', '驮货的毛驴', '商队过索桥'],
  },
  events: ['checkpoint'], timing: 'once', duration: 6,
  extent: 3.9, extentMax: 4.8, kind: 'flock', objects: ['bridge', 'mules', 'packs'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of mules in the caravan.' },
    span: { default: 3.65, min: 3.1, max: 4.5, about: 'Half length of the crossing.' },
    sag: { default: 0.57, min: 0.2, max: 0.9, about: 'Drop of the planks below the anchors at midspan.' },
    rail: { default: 1.28, min: 0.85, max: 1.46, about: 'Height of the rope above the ends of the road.' },
    size: { default: 0.94, min: 0.69, max: 1.12, about: 'Size of a mule together with its pannier.' },
    load: { default: 1, min: 0.65, max: 1.36, about: 'Height of the packs strapped to the saddle.' },
    pace: { default: 0.86, min: 0.62, max: 0.94, about: 'Fraction of the scene spent traversing the span.' },
  },
  variants: {
    highPass: { about: 'A deep swinging span with a slow pair of heavily laden mules.', params: { count: 2, size: 1.1, load: 1.34, sag: 0.9, rail: 1.45 }, speed: 0.78 },
    spiceRoute: { about: 'A long file of small animals with bright spice bales on a broad crossing.', params: { count: 4, span: 4.35, size: 0.82 }, colors: ['#e6b56f', '#703640', '#ed592b', '#fff1be'] },
    courier: { about: 'Two lightly packed runners take a taut short bridge at speed.', params: { count: 2, load: 0.68, sag: 0.23, span: 3.12, pace: 0.66 }, speed: 1.18 },
    lanternProcession: {
      about: 'A slow file of small figures carries bright golden lanterns across the rope bridge at dusk.',
      colors: ['#ffb347', '#4a2c16', '#ff7a1f', '#fff2c8'],
      params: { count: 4, span: 4, sag: 0.5, rail: 1.32, size: 0.8, load: 0.68, pace: 0.76 },
      speed: 0.88,
      parts: {
        bridge: { colors: { primary: '#7a4c28', secondary: '#3b2410', accent: '#f0a840' }, brightness: 0.95 },
        mules: { colors: { primary: '#6a3e1c', secondary: '#331a0c', core: '#ffc97a' }, brightness: 1.1 },
        packs: { colors: { accent: '#ffbb3a', secondary: '#b04412', core: '#fff6cc' }, size: 1.28, brightness: 1.35, saturation: 1.2 },
      },
    },
  },
  build(fx) {
    const { count, span, sag, rail, size, load, pace } = fx.p as Record<'count' | 'span' | 'sag' | 'rail' | 'size' | 'load' | 'pace', number>;
    const n = Math.round(count);
    const gap = 2.05 * size;
    const reach = 0.94 * span;
    const travel = 2 * reach + (n - 1) * gap;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const reveal = (u: number) => ease.smooth(clamp01(Math.min(u / 0.1, (0.963 - u) / 0.105)));
    const dip = (u: number) => sag + (calm ? 0 : 0.038 * Math.sin(phase + 10 * Math.PI * u) * Math.sin(Math.PI * u));
    const halfWidth = 0.32 * size;
    const bridgeP = { sag: dip, span, rail, boards: Math.round(span * 6) };
    const bridgeSize: [((u: number) => number), ((u: number) => number)] = [u => span * reveal(u), u => 2 * reveal(u)];
    for (const z of [-halfWidth, halfWidth]) {
      fx.shape(muleSpan, {
        name: 'bridge', dur: fx.duration, size: bridgeSize, pos: [0, 0, z], facing: 'upright',
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: bridgeP,
      });
    }
    for (let i = 0; i < n; i++) {
      const offset = fx.rand.angle();
      const height = size * (0.97 + 0.044 * Math.sin(offset));
      const x = (u: number) => (travel * (u - 0.5) / pace) * (calm ? 0.24 : 1) + ((n - 1) * 0.5 - i) * gap;
      const t = (u: number) => Math.max(-1, Math.min(1, x(u) / (span * 0.88)));
      const angle = (u: number) => Math.atan(2 * dip(u) * t(u) / (span * 0.88));
      const step = (u: number) => offset + x(u) * 5.4 / height;
      const bob = (u: number) => (calm ? 0.008 : 0.032) * Math.cos(2 * step(u));
      const radius = (u: number) => height * ease.smooth(clamp01((reach - Math.abs(x(u))) / (0.93 * height))) * reveal(u);
      const anchorX = (u: number) => Math.min(reach, Math.max(-reach, x(u))) * reveal(u);
      const deck = (u: number) => (-0.63 + dip(u) * t(u) ** 2) * reveal(u);
      const pos = (u: number, y: number, z = 0): [number, number, number] => [anchorX(u) - y * Math.sin(angle(u)), deck(u) + y * Math.cos(angle(u)), z];
      const packRot = (u: number) => angle(u) + (calm ? 0 : 0.065 * Math.sin(step(u)));
      fx.shape(muleCargo, {
        name: 'packs', dur: fx.duration, size: radius, pos: u => pos(u, (0.78 + bob(u)) * radius(u), -0.15 * radius(u)),
        rot: packRot, facing: 'upright', color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { load },
      });
      fx.shape(packMule, {
        name: 'mules', dur: fx.duration, size: radius, pos: u => pos(u, 0.78 * radius(u), 0), rot: angle,
        facing: 'upright', color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { beat: step, bob, stride: calm ? 0.08 : 0.19 },
      });
      fx.shape(muleCargo, {
        name: 'packs', dur: fx.duration, size: radius, pos: u => pos(u, (0.78 + bob(u)) * radius(u), 0.15 * radius(u)),
        rot: packRot, facing: 'upright', color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { load },
      });
      const crossing = 0.5 + (i - (n - 1) * 0.5) * gap * pace / travel;
      for (const beat of [-0.5, 0.5]) {
        fx.sound('hit', { at: fx.duration * (crossing + beat * 0.55 * height * pace / travel), pitch: 0.65 + beat * 0.15, volume: 0.08 });
      }
    }
  },
});
