import { defineEffect, keys } from '../../core/index.ts';
import { leafRime } from '../../shapes/leaf-rime.ts';

export default defineEffect({
  id: 'ice.leaf-rime',
  title: 'Ice creeping over green leaves',
  category: 'ice',
  use: 'Place on a sprig as a cold spell freezes the veins and coats each green leaf in crystals.',
  find: {
    en: ['creeping ice over green leaves', 'frost spreading through leaf veins', 'freezing foliage', 'hoarfrost on a sprig'],
    zh: ['冰霜爬满绿叶', '沿叶脉结冰', '叶片冻结', '枝叶凝霜'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 2.8,
  extent: 1.95,
  extentMax: 2.45,
  kind: 'creep',
  objects: ['leaves'],
  params: {
    length: { default: 1, min: 0.74, max: 1.2, about: 'Length of the sprig from stem to leaf tips.' },
    breadth: { default: 0.39, min: 0.26, max: 0.46, about: 'Width of the blades across the central vein.' },
    spread: { default: 1.13, min: 0.83, max: 1.42, about: 'Angle between the upright blade and the side leaves.' },
    veins: { default: 5, min: 3, max: 8, about: 'Number of pairs of ribs that conduct the frost.' },
    travel: { default: 1.36, min: 0.76, max: 1.77, about: 'Seconds for the freeze to run from the base to the tips.' },
    edgeNoise: { default: 0.16, min: 0.04, max: 0.32, about: 'Raggedness of the advancing ice between the veins.' },
    crystalSize: { default: 0.115, min: 0.065, max: 0.16, about: 'Reach of the six branches on each ice flower.' },
  },
  variants: {
    snapFreeze: { about: 'A sudden freeze coats a wide fan of leaves in large frost stars.', speed: 1.35, params: { travel: 0.78, spread: 1.37, crystalSize: 0.155 } },
    winterBud: { about: 'A small, tight cluster of narrow leaves freezes slowly at dawn.', scale: 0.74, params: { spread: 0.86, breadth: 0.28, travel: 1.7, veins: 4 } },
    silverFern: { about: 'Fine silver rime traces the many veins of a fern under moonlight.', colors: ['#82d8fa', '#395b99', '#cdfaff'], parts: { leaves: { colors: '#249875' } }, params: { veins: 8, crystalSize: 0.07, edgeNoise: 0.3 } },
  },
  build(fx) {
    const p = fx.p;
    const scale = p.length * Math.sqrt(fx.intensity);
    const life = 2.66;
    const turn = (fx.rand.next() - 0.5) * 0.15;
    const open = keys([0, 0.04], [0.08, 1], [0.81, 1], [0.92, 0.68], [1, 0]);
    for (const side of [-1, 1, 0]) {
      const angle = 1.43 + turn + side*p.spread + (fx.rand.next() - 0.5)*0.1;
      const radius = (side === 0 ? 1.16 : 0.96) * scale;
      const delay = side === 0 ? 0.12 : side === 1 ? 0.28 : 0.4;
      const front = (u: number) => {
        const progress = Math.min(1, Math.max(0, (u*life-delay) / p.travel));
        return -0.11 + 1.43 * progress - Math.max(0, u-0.8)*6.8;
      };
      // Splay each blade in 3D while keeping all three petioles locked to one stem point.
      const fx0 = side === 0 ? 0 : side === -1 ? 0.42 : -0.38;
      const fy0 = side === 0 ? 0.18 : 0.24;
      const fz0 = side === 0 ? 0.98 : 0.88;
      const fLen = Math.hypot(fx0, fy0, fz0);
      const nx = fx0 / fLen, ny = fy0 / fLen, nz = fz0 / fLen;
      const hLen = Math.hypot(nx, nz);
      const cf = nz / hLen, sf = nx / hLen;
      const ca = Math.cos(angle), sa = Math.sin(angle);
      const ax = cf * ca - ny * sf * sa;
      const ay = hLen * sa;
      const az = -sf * ca - ny * cf * sa;
      const facing = [nx, ny, nz] as const;
      const atLayer = (zLift: number) => (u: number): [number, number, number] => {
        const o = open(u);
        const dist = 0.9 * radius * o;
        const lift = zLift * scale * o;
        return [-0.1 * scale * o + dist * ax + lift * nx, -0.65 * scale * o + dist * ay + lift * ny, dist * az + lift * nz];
      };
      const width = (u: number) => radius * open(u);
      const common = {
        dur: life,
        facing,
        size: [width, (u: number) => width(u)*0.62] as const,
        rot: angle, glow: 0,
      };
      const blade = {
        bow: (side || -1)*(0.05 + fx.rand.next()*0.065), breadth: p.breadth,
        phase: fx.rand.next()*6.28, front, grain: p.veins, rough: p.edgeNoise, flake: p.crystalSize,
      };
      const recolour = fx.recoloured('leaves');
      fx.shape(leafRime, {
        ...common, pos: atLayer(0), name: 'leaves', color: recolour ? 'primary' : 'good', color2: recolour ? 'secondary' : 'good', color3: 'core',
        p: { ...blade, layer: 0 },
      });
      const soft = fx.look.edge > 0.2;
      const tintIce = fx.recoloured('ice');
      fx.shape(leafRime, {
        ...common, pos: atLayer(0.022), name: 'ice', color: tintIce || soft ? 'secondary' : 'accent',
        color2: soft && !tintIce ? 'primary' : 'accent', color3: tintIce ? 'core' : 'light',
        p: { ...blade, layer: 1 },
      });
      fx.shape(leafRime, {
        ...common, pos: atLayer(0.055), name: 'crystals', color: fx.recoloured('crystals') || soft ? 'primary' : 'accent',
        color2: soft && !fx.recoloured('crystals') ? 'core' : 'accent', color3: fx.recoloured('crystals') ? 'core' : 'light', glow: 0.16,
        p: { ...blade, layer: 2 },
      });
    }
    fx.sound('sweep', { at: 0.12, pitch: 1.45, volume: 0.22 });
    fx.sound('sparkle', { at: 0.28+p.travel*0.7, pitch: 1.36, volume: 0.42 });
  },
});
