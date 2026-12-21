import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { claySeam } from '../../shapes/clay-seam-seal.ts';

const duration = 1.8;

export default defineEffect({
  id: 'earth.clay-seam-seal', title: 'Wet clay seam seal', category: 'earth',
  use: 'Place at the centre of a pottery join as a glossy bead of slip fills the cut from left to right.',
  find: {
    en: ['wet shine seals clay seam', 'pottery slip closing a join', 'glossy bead of wet clay', 'smooth a crack in terracotta', 'clay seam repair'],
    zh: ['湿亮泥浆封住陶土接缝', '陶泥补缝', '泥浆粘合陶坯', '湿泥珠沿裂缝滑动', '修补陶土裂痕'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 1.95, extentMax: 2.65,
  kind: 'sweep', objects: ['clay'],
  params: {
    span: { default: 1.9, min: 1.36, max: 2.55, about: 'Half length of the clay patch in ground units.' },
    breadth: { default: 1.48, min: 1.08, max: 1.9, about: 'Depth of the clay banks across the join.' },
    gap: { default: 0.106, min: 0.06, max: 0.17, about: 'Opening between the rough lips ahead of the drop.' },
    gauge: { default: 0.153, min: 0.105, max: 0.195, about: 'Thickness of the wet cord filling the seam.' },
    bend: { default: 0.13, min: 0.024, max: 0.22, about: 'Sideways curve of the cut through the clay.' },
    travel: { default: 0.56, min: 0.35, max: 0.63, about: 'Fraction of the play spent running slip along the join.' },
    gloss: { default: 1.12, min: 0.62, max: 1.65, about: 'Breadth of the reflections on fresh slip.' },
    grain: { default: 1, min: 0.32, max: 1.5, about: 'Roughness of the torn clay edges and tool marks.' },
    drops: { default: 5, min: 0, max: 10, about: 'Small flecks squeezed out at each pinch, 0 for none.' },
  },
  variants: {
    porcelain: { about: 'A thin milky ribbon seals a smooth, nearly straight porcelain joint.',
      colors: ['#ede0cc', '#826151', '#fff4db', '#ffffff'], params: { gap: 0.064, gauge: 0.11, bend: 0.04, grain: 0.35, gloss: 1.48, drops: 0 } },
    terracotta: { about: 'A thick roll of red slip plugs a deep cut in rough terracotta.',
      colors: ['#bf532d', '#562016', '#ef9954', '#fff5d6'], params: { gap: 0.16, gauge: 0.19, breadth: 1.84, grain: 1.44, travel: 0.62 } },
    glaze: { about: 'Blue glaze races along a crooked seam and scatters bright droplets.',
      colors: ['#238a98', '#123951', '#66e2ba', '#edffff'], params: { bend: 0.21, gloss: 1.63, travel: 0.36, drops: 9, span: 2.32 } },
  },
  build(fx) {
    const { span, breadth, gap, gauge, bend, travel, gloss, grain, drops } = fx.p as Record<
      'span' | 'breadth' | 'gap' | 'gauge' | 'bend' | 'travel' | 'gloss' | 'grain' | 'drops', number>;
    const phase = fx.rand.angle();
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const cover = keys([0, 0], [0.055, 0.86], [0.11, 1], [0.79, 1], [0.88, 0.67], [0.965, 0]);
    const front = (u: number) => {
      const t = clamp01((u - 0.09) / travel);
      const progress = 0.5*t + 0.5*t*t*(3 - 2*t);
      return 0.78 - (calm ? 1.04 : 1.56) * (1 - progress);
    };
    const pressure = (u: number) => (calm ? 0.74 : 1) * clamp01(u/0.09) * (1-clamp01((u-0.07-travel)/0.12));
    const ground = { space: 'ground' as const, dur: duration,
      size: [(u: number) => span * k * cover(u), (u: number) => breadth * k * cover(u)] as const };
    const p = { phase, front, pressure, gap, gauge, bend, gloss, grain };
    const clay = fx.recoloured('clay');
    const slip = fx.recoloured('slip');
    fx.shape(claySeam, { ...ground, name: 'clay', color: clay ? 'primary' : 'bad', color2: 'secondary',
      color3: clay ? 'accent' : 'gold', p: { ...p, pass: 0, tinted: clay ? 1 : 0 } });
    fx.shape(claySeam, { ...ground, name: 'slip', color: slip ? 'primary' : 'bad', color2: 'secondary',
      color3: slip ? 'accent' : 'gold', p: { ...p, pass: 1, tinted: slip ? 1 : 0 } });
    fx.shape(claySeam, { ...ground, name: 'shine', color: fx.recoloured('shine') ? 'core' : 'light',
      color2: 'gold', color3: 'accent', glow: 0.16, p: { ...p, pass: 2, tinted: fx.recoloured('shine') ? 1 : 0 } });

    // Emit only where the moving drop is pressing on the lips, not along the whole cut.
    for (const f of [0.22, 0.54, 0.82]) {
      const u = 0.09 + travel * f;
      const x = front(u);
      const y = bend * Math.sin(4.1*x + phase) + 0.034 * Math.sin(11*x - phase);
      fx.field({ name: 'flecks', space: 'ground', at: u * duration, emit: 0.044,
        count: Math.round(drops * fx.intensity), sprite: 'mote', life: [0.14, 0.31],
        from3d: { shape: 'sphere', r: gauge * k * 0.54, at: [x * span * k, y * breadth * k, 0.08 * k] },
        speed: [0.62*k, (calm ? 0.94 : 2.15)*k], tilt: 0.56, gravityZ: -7*k, drag: 1.4,
        size: [0.04*k, 0.076*k], sizeOver: t => 1-t*t,
        color: fx.recoloured('flecks') ? ['core', 'accent', 'primary'] : ['light', 'gold', 'bad'] });
    }
    fx.sound('sweep', { at: 0.09 * duration, volume: 0.13, pitch: 0.76 });
    fx.sound('pop', { at: (0.09 + travel) * duration, volume: 0.16, pitch: 0.74 });
  },
});
