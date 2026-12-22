import { defineEffect } from '../../core/index.ts';
import { frostPane, frostStar, glassFern } from '../../shapes/glass-fern.ts';

export default defineEffect({
  id: 'ice.glinting-ice-on-glass',
  title: 'Glinting ice on glass',
  category: 'ice',
  use: 'Centre on a window struck by a freezing blow, or hide the pane to trace sparkling frost on existing glass.',
  find: {
    en: ['glinting ice on glass', 'frosted window sparkle', 'ice fern on a pane', 'glittering window frost'],
    zh: ['玻璃上的冰晶闪光', '窗花结霜', '冰花蔓延', '窗玻璃结冰'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.4,
  extent: 2.1,
  kind: 'branch',
  objects: ['glass'],
  elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'How many fronds spread in from the edges of the pane.' },
    pairs: { default: 7, min: 4, max: 12, about: 'Pairs of ice needles along each spine.' },
    span: { default: 0.24, min: 0.13, max: 0.36, about: 'How far the feathered sides open from each vein.' },
    thickness: { default: 1, min: 0.65, max: 1.6, about: 'Width of the crystalline ribs and their fine teeth.' },
    grow: { default: 0.95, min: 0.5, max: 1.38, about: 'Seconds for a branch to reach its tip.' },
    curl: { default: 0.09, min: 0.02, max: 0.21, about: 'Bow of the central vein across the pane.' },
    glint: { default: 0.18, min: 0.1, max: 0.28, about: 'Length of the rays caught on the ice.' },
    bevel: { default: 1, min: 0.55, max: 1.5, about: 'Width of the glass lip and diagonal reflections.' },
  },
  variants: {
    creepingBranches: {
      about: 'Sparse ice branches creep slowly across a clear window in a hard freeze.',
      params: { count: 4, pairs: 4, span: 0.35, grow: 1.38, curl: 0.18, thickness: 1.32, glint: 0.11 },
      colors: ['#8ccfff', '#447bc8', '#c8f9ff', '#ffffff'],
    },
    featherFrost: {
      about: 'Fine fans of feathery ice spread across the glass on a cold morning.',
      params: { count: 7, pairs: 12, thickness: 0.76, span: 0.34, grow: 1.22, curl: 0.14 },
      colors: ['#aff9ef', '#448fbf', '#ebfffe', '#ffffff'],
    },
    sunCatch: {
      about: 'A few thick crystals catch large flashes of low winter sunlight.',
      params: { count: 3, thickness: 1.55, grow: 0.55, glint: 0.28, pairs: 5, bevel: 1.4 },
      colors: ['#96e4ff', '#5583aa', '#ffd58f', '#fffbea'],
    },
  },
  build(fx) {
    const p = fx.p;
    const size = 2 * Math.sqrt(fx.intensity);
    const clamp = (x: number) => Math.max(0, Math.min(1, x));
    const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
    const yaw = fx.rand.range(0.38, 0.56) * (fx.rand.next() < 0.5 ? 1 : -1);
    const nx = Math.sin(yaw);
    const ny = 0.22;
    const nz = Math.cos(yaw);
    const nLen = Math.hypot(nx, ny, nz);
    const paneFacing: [number, number, number] = [nx / nLen, ny / nLen, nz / nLen];
    const atDepth = (d: number): [number, number, number] => [paneFacing[0] * d, paneFacing[1] * d, paneFacing[2] * d];

    // Two bevelled panes separated along the window normal give the upright glass real slab thickness.
    fx.shape(frostPane, {
      name: 'glass', dur: 2.32, size, pos: atDepth(-0.18), facing: paneFacing,
      color: 'secondary', color2: 'primary', color3: 'accent', alpha: 0.72,
      p: { strength: u => p.bevel * smooth(u / 0.07) * smooth((1 - u) / 0.16) },
    });
    fx.shape(frostPane, {
      name: 'glass', dur: 2.32, size, pos: atDepth(0), facing: paneFacing,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { strength: u => p.bevel * smooth(u / 0.07) * smooth((1 - u) / 0.16) },
    });

    // Opposing corner fans leave a lane of unobstructed glass between them.
    const fronds = [
      [-0.89, -0.69, 0.22, 0.32, 1], [0.89, 0.65, 0.17, -0.48, -1],
      [-0.84, -0.73, 0.46, -0.48, 1], [-0.88, -0.57, -0.55, 0.51, -1],
      [0.83, 0.73, -0.34, 0.50, 1], [0.89, 0.49, 0.75, -0.61, -1],
      [-0.88, 0.73, -0.16, -0.11, 1],
    ];
    const count = Math.round(p.count);
    for (let i = 0; i < count; i++) {
      const [ax, ay, tx, ty, sign] = fronds[i]! as [number, number, number, number, number];
      const bx = tx + (fx.rand.range(0, 1) - 0.5) * 0.15;
      const by = ty + (fx.rand.range(0, 1) - 0.5) * 0.13;
      const bend = sign * p.curl;
      const at = 0.06 + 0.066 * i;
      const dur = 2.27 - at - 0.018 * i;
      const thaw = (u: number) => smooth((1 - u) * dur / 0.44);
      const frondDepth = 0.03 + i * 0.016;
      fx.shape(glassFern, {
        name: i < 2 ? 'veins' : 'fronds', at, dur, size,
        pos: atDepth(frondDepth), facing: paneFacing,
        color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'primary' : 'accent',
        p: {
          ax, ay, bx, by, bend, span: p.span, pairs: Math.round(p.pairs), girth: p.thickness,
          reach: u => (1 - (1 - clamp(u * dur / p.grow)) ** 1.6) * thaw(u), melt: thaw,
        },
      });
      // Tie each flash to the curved vein, lifted slightly proud of its frost relief.
      const len = Math.hypot(bx - ax, by - ay);
      for (let j = 0; j < 2; j++) {
        const t = 0.3 + j * 0.43 + fx.rand.range(0, 1) * 0.14;
        const offset = 4 * bend * t * (1 - t) / len;
        const peak = p.glint * (j ? 1 : 0.7);
        fx.shape(frostStar, {
          name: 'glints', at: at + (j ? 0.74 : 0.31) * p.grow + i * 0.044, dur: 0.39, size,
          pos: atDepth(frondDepth + 0.05 + j * 0.025), facing: paneFacing,
          color: 'primary', color2: 'core', glow: 0.64,
          p: {
            cx: ax + (bx - ax) * t - (by - ay) * offset,
            cy: ay + (by - ay) * t + (bx - ax) * offset,
            ray: u => peak * smooth(u / 0.32) * smooth((1 - u) / 0.68),
          },
        });
      }
    }
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.06 + 0.31 * p.grow, volume: 0.44 });
  },
});
