import { defineEffect, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { skylightCut, skylightSpill } from '../../shapes/overhead-golden-slit.ts';

export default defineEffect({
  id: 'light.overhead-golden-slit', title: 'Stationary golden slit overhead', category: 'light',
  use: 'Place at the feet of a character or shrine to hold a narrow seam of gold light above it until stopped.',
  find: {
    en: ['stationary golden slit overhead', 'fixed slit of light above head', 'steady ceiling light gap', 'thin horizontal gold seam', 'sunlight through a narrow opening'],
    zh: ['头顶静止的金色光缝', '上方悬停的金光', '天花板透光缝隙', '水平金色光线', '狭缝透下的阳光'],
  },
  events: ['charge.gather'], kind: 'lightcast', objects: [],
  timing: 'sustained', duration: 2, release: 0.48,
  center: [0, 1.48], extent: 1.95, extentMax: 2.65,
  params: {
    span: { default: 2.72, min: 1.45, max: 3.7, about: 'Tip to tip length of the opening.' },
    height: { default: 2.35, min: 1.7, max: 3, about: 'Height of the slit above the anchor.' },
    gap: { default: 0.15, min: 0.085, max: 0.24, about: 'Thickness of the bright seam.' },
    bevel: { default: 0.29, min: 0.09, max: 0.65, about: 'Fraction of each half that tapers to a point.' },
    reach: { default: 1.92, min: 0.68, max: 2.45, about: 'Depth of the wash of light below the seam.' },
    bloom: { default: 0.39, min: 0.16, max: 0.73, about: 'Vertical radius of the halo along the lip.' },
    dust: { default: 12, min: 3, max: 26, about: 'Number of dust motes catching light per second.' },
    drift: { default: 0.21, min: 0.06, max: 0.45, about: 'Speed of dust drifting across the opening.' },
  },
  variants: {
    hairline: { about: 'A fine, clean thread of gold above a quiet checkpoint.', params: { gap: 0.09, reach: 0.75, bloom: 0.2, bevel: 0.12 }, parts: { dust: { off: true } } },
    clerestory: { about: 'A long high opening with shafts of dusty sunlight for a grand hall.', params: { span: 3.65, height: 2.9, reach: 2.45, dust: 25, bloom: 0.64, gap: 0.21 } },
    moonlit: { about: 'A short silver-blue cut with pointed ends above a hidden doorway.', colors: ['#9adfff', '#4262bf', '#cbfaff', '#f4ffff'], params: { span: 1.7, bevel: 0.63, gap: 0.19, drift: 0.09 } },
  },
  build(fx) {
    const { span, height, gap, bevel, reach, bloom, dust, drift } = fx.p as Record<
      'span' | 'height' | 'gap' | 'bevel' | 'reach' | 'bloom' | 'dust' | 'drift', number>;
    const flat = fx.look.solid > 0;
    const half = span * 0.5;
    const wash = Math.min(reach, height);
    const k = Math.sqrt(fx.intensity);
    const offset = fx.rand.range(0.3, 9.8);
    const fade = keys([0, 1], [0.22, 0.8], [0.76, 0]);
    const gold = (part: string) => fx.recoloured(part) ? 'primary' as const : 'gold' as const;

    // The shaft pattern and both tips stay locked to the aperture across every period.
    fx.shape(skylightSpill, {
      name: 'rays', pos: [0, height - wash * 0.84 / 1.84], size: [half / 0.72, wash / 1.84],
      color: fx.recoloured('rays') ? 'accent' : 'gold', color2: fx.recoloured('rays') ? 'secondary' : 'gold', glow: 0.46,
      p: { offset, aperture: 1, reach: flat ? 0.8 : 1 }, close: { p: { reach: fade }, alpha: fade },
    });
    const halo = fx.recoloured('halo') ? 'secondary' : 'gold';
    if (flat) {
      fx.shape(skylightCut, {
        name: 'halo', pos: [0, height], size: [half * 1.08, (gap * 0.58 + bloom * 0.13) * k],
        color: halo, color2: halo, color3: halo, p: { bevel: bevel * 1.3 }, close: { size: fade },
      });
    } else {
      fx.shape(glow, {
        name: 'halo', pos: [0, height], size: [half * 1.31, bloom * k],
        color: halo, glow: 0.72, alpha: 0.68, close: { size: fade, alpha: fade },
      });
    }
    fx.shape(skylightCut, {
      name: 'slit', pos: [0, height], size: [half, gap * 0.66 * k],
      color: gold('slit'), color2: fx.recoloured('slit') ? 'accent' : 'gold',
      color3: flat && fx.recoloured('slit') ? 'accent' : 'core',
      glow: 0.28, p: { bevel }, close: { size: keys([0, 1], [0.18, 0.96], [0.81, 0]) },
    });
    // A shallow volume of suspended dust, not a row of sparks fired from the rim.
    const pockets = 7;
    for (let i = 0; i < pockets; i++) {
      const x = span * 0.86 * ((i + fx.rand.range(0.17, 0.83)) / pockets - 0.5);
      const y = height - wash * fx.rand.range(0.1, 0.48);
      const z = fx.rand.range(-gap, gap);
      const r = Math.min(gap, wash * 0.09);
      fx.sprites({
        name: 'dust', sprite: 'mote', rate: dust * fx.intensity / pockets, life: [0.86, 2],
        from: { shape: 'disc', at: [x, y], r },
        flight: { from3d: { shape: 'sphere', at: [x, y, z], r }, tilt: fx.rand.range(-0.6, 0.6), dragZ: 1.1 },
        speed: [drift * 0.35, drift], dir: 0, spread: Math.PI * 2, drag: 1.6, gravity: 0.24,
        size: [0.024, 0.052], sizeOver: keys([0, 0], [0.24, 1], [0.64, 0.8], [1, 0]),
        color: ['core', gold('dust'), fx.recoloured('dust') ? 'accent' : 'gold'], glow: 0.58,
        close: { size: keys([0, 1], [0.32, 0]) },
      });
    }
    fx.sound('sparkle', { volume: 0.1, pitch: 0.76, loop: false });
  },
});
