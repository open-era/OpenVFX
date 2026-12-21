import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { almondKernel, sugarPiece } from '../../shapes/ambient-almond-sprinkles.ts';

export default defineEffect({
  id: 'ambient.almond-sprinkles', category: 'ambient', title: 'Pastel sprinkles sticking to an almond',
  use: 'Play at the centre of a glazed almond when a player rolls it in candy sprinkles.',
  find: {
    en: ['pastel sprinkles sticking to almond', 'sugar strands coating a nut', 'candied almond', 'rainbow candy beads cling to glaze'],
    zh: ['杏仁粘上彩色糖针', '糖衣杏仁', '粉彩糖珠裹坚果', '撒糖粒'],
  },
  events: ['hit.light'], kind: 'motes', objects: ['almond'],
  timing: 'once', duration: 1.7, extent: 1.68, extentMax: 2.36,
  params: {
    radius: { default: 1.16, min: 0.9, max: 1.4, about: 'Half length of the almond in units.' },
    breadth: { default: 0.49, min: 0.4, max: 0.58, about: 'Plumpness of the kernel across its middle.' },
    tilt: { default: 0.64, min: -0.95, max: 1.15, about: 'Angle of the pointed end from upright in radians.' },
    count: { default: 11, min: 7, max: 13, about: 'Number of sugar strands and round pearls in the coating.' },
    size: { default: 0.16, min: 0.112, max: 0.19, about: 'Length scale of each piece relative to the almond.' },
    reach: { default: 1.23, min: 0.9, max: 1.47, about: 'Distance from the centre where the sugar starts to curl inward.' },
    spread: { default: 0.65, min: 0.35, max: 0.8, about: 'Seconds between the first and last handfuls of sprinkles.' },
  },
  variants: {
    confetti: { about: 'A quick dense coat of tiny rainbow sugar for a party treat.',
      params: { count: 13, size: 0.116, spread: 0.38, tilt: -0.75 },
      parts: { strands: { colors: ['#ff86b5', '#a0edda', '#afacff'] }, pearls: { colors: '#ffe379' } } },
    marzipan: { about: 'Large rose and mint pieces press into a broad pale almond.',
      params: { size: 0.144, breadth: 0.57, count: 13, tilt: 0.12 },
      parts: { almond: { colors: '#f3c28d' }, strands: { colors: '#ed83ac' }, pearls: { colors: '#7ce3c5' } } },
    cocoa: { about: 'A long cocoa almond with a slow sweep of vanilla and raspberry sugar.',
      params: { breadth: 0.42, tilt: 1.09, spread: 0.8, reach: 1.43 },
      parts: { almond: { colors: '#91492e' }, strands: { colors: '#ffe39b' }, pearls: { colors: '#ff81ad' } } },
  },
  build(fx) {
    const { radius, breadth, tilt, count, size, reach, spread } = fx.p as Record<
      'radius' | 'breadth' | 'tilt' | 'count' | 'size' | 'reach' | 'spread', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const n = Math.max(5, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.7 : 1)));
    const ca = Math.cos(tilt), sa = Math.sin(tilt);
    const phase = fx.rand.angle();
    const envelope = (u: number) => ease.outCubic(clamp01(u / 0.12)) * (1 - ease.inOut(clamp01((u - 0.74) / 0.22)));
    const skin = fx.recoloured('almond') ? (['primary', 'secondary', 'accent'] as const) : (['gold'] as const);
    skin.forEach((color, region) => {
      fx.shape(almondKernel, {
        name: 'almond', size: u => r * envelope(u), color,
        color2: 'secondary', color3: 'accent', glow: 0, p: { breadth, tilt, grain: phase, region },
      });
    });

    // Distribute landing sites across the curved face, then wind each strand in along its own short arc.
    for (let i = 0; i < n; i++) {
      const angle = phase + i * 2.399963 + fx.rand.range(-0.12, 0.12);
      const ring = Math.min(0.82, 1 - 0.72 * size / breadth) * Math.sqrt((i + 0.55) / n);
      const y = ring * Math.sin(angle);
      const x = ring * Math.cos(angle) * breadth * (1 - 0.32*y - 0.2*y*y) + 0.035*y*y;
      const tx = ca*x + sa*y*0.91, ty = -sa*x + ca*y*0.91;
      const approach = Math.atan2(ty, tx) + fx.rand.range(-0.45, 0.45);
      const distance = reach * fx.rand.range(0.84, 1.02);
      const start = 0.035 + spread * ((i * 0.618034 + phase) % 1);
      const flight = fx.rand.range(0.25, 0.36);
      const turn = fx.rand.angle(), spin = calm ? 0 : fx.rand.range(-3.6, 3.6);
      const bead = i % 3 === 1;
      const piece = size * r * fx.rand.range(0.84, 1.12) * (bead ? 0.78 : 1);
      const progress = (u: number) => (u * fx.duration - start) / flight;
      const remaining = (u: number) => (1 - clamp01(progress(u)) ** 1.6) * (calm ? 0.12 : 1);
      fx.shape(sugarPiece, {
        name: bead ? 'pearls' : 'strands',
        pos: u => {
          const t = remaining(u), a = approach + t * 0.38;
          const scale = r * envelope(u);
          return [scale * (tx * (1-t) + distance * t * Math.cos(a)), scale * (ty * (1-t) + distance * t * Math.sin(a))];
        },
        size: u => {
          const t = progress(u);
          const seat = Math.max(0, 1 - Math.abs(t - 1) * 4);
          return piece * envelope(u) * ease.outCubic(clamp01(t * 3)) * (1 + 0.18*seat);
        },
        rot: u => turn + spin * remaining(u), glow: 0,
        color: (['accent', 'primary', 'secondary', 'primary', 'secondary', 'accent'] as const)[i % 6]!,
        color2: 'core', color3: 'core',
        p: { length: bead ? 0 : 0.48, width: (bead ? 0.63 : 0.34) + (fx.look.theme.pixel > 0 ? 0.08 : 0),
          press: u => clamp01((progress(u) - 0.91) * 10) },
      });
    }
    for (let i = 0; i < 3; i++) {
      fx.sound('hit', { at: 0.34 + i * spread * 0.42, volume: 0.12, pitch: 1.55 + i * 0.16 });
    }
  },
});
