import { defineEffect, keys, fall } from '../../core/index.ts';
import { wrungTowel } from '../../shapes/cloth-wring.ts';

export default defineEffect({
  id: 'liquid.cloth-wring', category: 'liquid', title: 'Wringing out a wet cloth',
  use: 'Play at the centre of a wet towel when it twists tight and releases a run of drops.',
  find: {
    en: ['squeezed cloth dripping liquid', 'wring out wet towel', 'water squeezed from rag', 'twisting washcloth', 'dripping laundry'],
    zh: ['拧毛巾滴水', '挤出湿布里的水', '拧干抹布', '湿衣服滴水'],
  },
  events: ['water.splash'], kind: 'spray', objects: ['cloth'], elemental: true,
  timing: 'once', duration: 1.7, extent: 1.7, extentMax: 2.15, center: [0, -0.75],
  params: {
    span: { default: 1.54, min: 1.03, max: 2, about: 'Half length of the towel between the free ends.' },
    thickness: { default: 0.58, min: 0.4, max: 0.77, about: 'Thickness of the rolled fabric before twisting.' },
    turns: { default: 1, min: 0.55, max: 1.45, about: 'Twist in the gathered folds at full pressure.' },
    pressure: { default: 0.91, min: 0.49, max: 1, about: 'How tightly the wet middle is pinched.' },
    count: { default: 6, min: 3, max: 10, about: 'Drops released from each low fold.' },
    radius: { default: 0.068, min: 0.044, max: 0.095, about: 'Radius of a bead as it pulls free.' },
    drain: { default: 0.56, min: 0.32, max: 0.68, about: 'Seconds for the centre fold to drain.' },
    spread: { default: 0.48, min: 0.16, max: 0.68, about: 'Fraction of the cloth span that sheds water.' },
  },
  variants: {
    dampRag: { about: 'A small rag gives up only a few fine beads.', params: { span: 1.08, thickness: 0.41, count: 3, radius: 0.049, pressure: 0.58 }, speed: 1.16 },
    drenched: { about: 'A heavy bath towel drains in a broad shower of large drops.', params: { count: 10, thickness: 0.75, spread: 0.65, radius: 0.087, drain: 0.67 }, colors: ['#299bc9', '#183665', '#a5f4f2'] },
    dyeBath: { about: 'A tight twist sends a narrow trickle of purple dye down the middle.', params: { turns: 1.42, spread: 0.18, drain: 0.45 }, colors: ['#a652ba', '#402376', '#f193c2'], speed: 0.8 },
  },
  build(fx) {
    const { span, thickness, turns, pressure, count, radius, drain, spread } = fx.p as Record<
      'span' | 'thickness' | 'turns' | 'pressure' | 'count' | 'radius' | 'drain' | 'spread', number>;
    const phase = fx.rand.next() * 2.5;
    const calm = fx.reduced;
    const squeeze = keys([0, 0], [0.11, 0.12], [0.29, 1], [0.47, 0.91], [0.54, 1], [0.78, 0.21], [1, 0]);
    const pinch = (u: number) => pressure * squeeze(u) * (calm ? 0.62 : 1);
    const presence = keys([0, 0.52], [0.09, 1], [0.74, 1], [0.83, 0.88], [0.95, 0]);
    const width = (u: number) => span * presence(u) * (1 - 0.11 * pinch(u));
    const bead = radius * Math.pow(fx.intensity, 0.2) * (1.14 + 0.65 * fx.look.edge);

    // Each stream starts on the lower arc of the roll, alternating near and far
    // pleats. Only the short meniscus follows the cloth after a drop detaches.
    for (const i of [0, -1, 1, -2, 2]) {
      const lane = (i * 0.5 + 0.12 * (fx.rand.next() - 0.5)) * spread;
      const side = Math.abs(i);
      const at = 0.32 + 0.064 * side + 0.06 * fx.rand.next();
      const flow = drain * (1 - 0.18 * side);
      const reach = (0.32 - 0.075 * side) * (0.67 + 0.56 * fx.rand.next());
      const y = thickness * (0.15 * lane - 0.09 * Math.cos(4 * lane) - 0.51 + 0.32 * pinch(at / 1.7));
      const x = lane * width(at / 1.7);
      const z = thickness * 0.28 * Math.sin(phase + lane * turns * 6 + i);
      const weight = 1 - side * 0.13;
      const wet = keys([0, 0], [0.21, 1], [0.56, 0.82], [0.83, 0.52], [1, 0]);
      fx.ribbon({ name: 'threads', at: at - 0.1, dur: flow + 0.16, segments: 9,
        path: (s, u) => [x + 0.014 * s * Math.sin(5 * s + 9 * u + phase), y + 0.09 - (reach + 0.09) * s * wet(u)],
        width: u => 1.45 * bead * weight * wet(u), taper: keys([0, 1.37], [0.48, 0.38], [0.76, 0.67], [0.88, 1.05], [1, 0.08]),
        color: ['accent', 'primary', 'core'], glow: 0.06 });
      const originY = y - reach * 0.6;
      fx.sprites({ name: 'drops', at, count: Math.round(count * weight * fx.intensity), emit: flow,
        from: { shape: 'disc', at: [x, originY], r: bead * 0.38 },
        flight: { from3d: { shape: 'sphere', at: [x, originY, z], r: bead * 0.38 }, tilt: z, dragZ: 0.5 },
        sprite: 'drop', life: [0.41, 0.54], gravity: calm ? 6 : 10.8, dir: -Math.PI / 2 + lane * 0.16, spread: 0.46 + 0.95 * spread,
        speed: [0.16, 0.66], size: [bead * weight * 0.74, bead * weight * 1.23], rot: 'velocity',
        aspect: [1.19, 1.62], sizeOver: fall(0.74), color: ['primary', 'core', 'primary'], glow: 0.04 });
      if (side < 2) {
        fx.sprites({ name: 'beads', at: at + flow * 0.18, count: Math.round(4 * fx.intensity), emit: flow * 0.85,
          from: { shape: 'disc', at: [x, y], r: bead },
          flight: { from3d: { shape: 'sphere', at: [x, y, z], r: bead }, tilt: 0.45 * i, dragZ: 1 },
          sprite: 'disc', life: [0.26, 0.43], gravity: calm ? 5 : 10, dir: -Math.PI / 2 + i * 0.63, spread: 1.65,
          speed: [0.31, 1.13], size: [0.38 * bead, 0.76 * bead], sizeOver: fall(0.58), color: ['accent', 'core', 'primary'], glow: 0.04 });
      }
    }
    fx.shape(wrungTowel, { name: 'cloth', dur: 1.7, size: [width, u => thickness * presence(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { phase, turns, squeeze: pinch } });
    fx.sound('sweep', { at: 0.11, pitch: 0.81, volume: 0.19 });
    fx.sound('pop', { at: 0.39, pitch: 1.2, volume: 0.25 });
    fx.sound('pop', { at: 0.43 + drain * 0.72, pitch: 1.49, volume: 0.15 });
  },
});
