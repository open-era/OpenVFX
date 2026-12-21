import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { anemoneFan } from '../../shapes/anemone-ripple.ts';

function build(fx: Fx) {
  const { arms, spacing, height, girth, bulb, sway, breadth, travel } = fx.p as Record<
    'arms' | 'spacing' | 'height' | 'girth' | 'bulb' | 'sway' | 'breadth' | 'travel', number>;
  const calm = fx.reduced ? 1 : 0;
  const k = Math.sqrt(fx.intensity);
  const close = { size: (u: number) => Math.max(0, 1 - u / 0.84) ** 1.5 };
  // Arrange three taller crowns behind two young ones in 3D space. Phase is in world space,
  // so the same ribbon of light can cross arms belonging to different animals.
  const crowns = [
    [-1.23, 0.19, 0.89, -0.52, 0.34],
    [1.23, 0.09, 0.92, -0.44, -0.38],
    [0, 0.41, 1.07, -0.78, 0.12],
    [-0.71, -0.63, 0.75, 0.42, 0.28],
    [0.65, -0.57, 0.84, 0.36, -0.3],
  ] as const;
  for (const [x, y, scale, z, yaw] of crowns) {
    const cx = x * spacing;
    const cy = y + fx.rand.range(-0.055, 0.055);
    const cz = z * spacing;
    const r = scale * fx.rand.range(0.96, 1.04);
    const phase = fx.rand.angle();
    const span = r * travel / 5.6;
    const offset = (cx + 0.31 * cy) * travel / 5.6;
    // Young crowns have not yet grown their second row.
    for (const near of y < 0 ? [0] : [0, 1]) {
      const fanYaw = yaw + (near ? 0.34 : -0.18);
      const facing = [Math.sin(fanYaw), 0, Math.cos(fanYaw)] as const;
      const fanZ = cz * k + (near ? 0.14 : -0.05) * r * k;
      const basePos = [cx * k, cy * k, fanZ] as const;
      const litPos = [cx * k, cy * k, fanZ + 0.016] as const;
      const fan = {
        pos: basePos,
        facing,
        size: [r * k, r * height * k] as const, close,
        p: {
          arms: Math.round(arms), phase, sway: sway * (calm ? 0.12 : 1), girth, bulb, near,
          front: (u: number) => u - 0.38 - offset, span, height, breadth, calm,
          drift: (u: number) => calm ? 0.22 * Math.sin(u * Math.PI * 2) : u * Math.PI * 2,
        },
      };
      fx.shape(anemoneFan, {
        ...fan, name: near ? 'innerArms' : 'outerArms', color: 'secondary',
        color2: near ? 'accent' : 'primary', color3: near ? 'primary' : 'accent', glow: 0.06,
      });
      fx.shape(anemoneFan, {
        ...fan, pos: litPos, name: 'ripple', p: { ...fan.p, lit: 1 },
        color: 'primary', color2: 'core', glow: 0.86,
      });
    }
  }
  fx.sound('sparkle', { loop: true, volume: 0.12, pitch: 0.8 });
}

export default defineEffect({
  id: 'light.anemone-ripple', title: 'Light ripples through sea anemones', category: 'light',
  use: 'Place at the centre of a reef bed to send a rolling glint from one swaying anemone to the next.',
  find: {
    en: ['light ripples through sea anemones', 'anemone tentacles catching light', 'bioluminescent reef wave', 'swaying sea anemone bed'],
    zh: ['光波掠过海葵群', '海葵触手发光', '海底荧光波纹', '摇曳的海葵'],
  },
  kind: 'sweep', objects: ['outerArms', 'innerArms'], elemental: true, events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.65, extent: 2.25, extentMax: 2.65,
  params: {
    arms: { default: 7, min: 5, max: 8, about: 'Tentacles in the outer fan of each anemone.' },
    spacing: { default: 1, min: 0.8, max: 1.22, about: 'Distance between neighbouring crowns.' },
    height: { default: 1.14, min: 0.85, max: 1.48, about: 'Vertical stretch of the tentacles.' },
    girth: { default: 0.052, min: 0.041, max: 0.067, about: 'Thickness of each arm in crown radii.' },
    bulb: { default: 1.38, min: 1.08, max: 1.72, about: 'Swelling of the club at each tip.' },
    sway: { default: 0.094, min: 0.025, max: 0.14, about: 'Sideways bend under the current.' },
    breadth: { default: 0.165, min: 0.09, max: 0.26, about: 'Fraction of the cycle over which a crest spreads.' },
    travel: { default: 1.04, min: 0.74, max: 1.48, about: 'Time the wave takes to travel between crowns, relative to the current.' },
  },
  variants: {
    lagoon: { about: 'Low, widely spaced turquoise fans under a broad glimmer.', colors: ['#26d4b9', '#134882', '#78f3d4'], params: { spacing: 1.2, height: 0.87, breadth: 0.24, arms: 5 } },
    deepSea: { about: 'Tall violet tendrils with luminous pink clubs in a slow current.', colors: ['#ac83ff', '#432580', '#ff69b9'], params: { height: 1.46, bulb: 1.7, girth: 0.044, sway: 0.13 }, speed: 0.7 },
    quicksilver: { about: 'A fine, fast gleam across a tightly packed colony.', params: { arms: 8, spacing: 0.84, breadth: 0.09, travel: 0.78, sway: 0.04 }, speed: 1.35 },
  },
  build, reduced: build,
});
