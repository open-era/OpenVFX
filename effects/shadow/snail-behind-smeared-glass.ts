import { defineEffect } from '../../core/index.ts';
import { fogPane, snailShade, wipeMarks, glassBeads } from '../../shapes/snail-glass.ts';

export default defineEffect({
  id: 'shadow.snail-behind-smeared-glass',
  title: 'Snail shadow behind smeared glass',
  category: 'shadow',
  use: 'Place at the centre of a misted window to reveal a passing snail in silhouette behind the wet glass.',
  find: {
    en: ['snail shadow behind smeared glass', 'snail silhouette on a foggy window', 'snail crawling behind frosted glass', 'snail on a rain streaked pane'],
    zh: ['污渍玻璃后的蜗牛影子', '雾窗上的蜗牛剪影', '蜗牛爬过磨砂玻璃', '雨窗蜗牛'],
  },
  events: ['spawn'],
  timing: 'once', duration: 5.4, extent: 2.4, extentMax: 3.1,
  kind: 'shadow', objects: ['pane'],
  params: {
    radius: { default: 2.4, min: 1.4, max: 3.1, about: 'Half-width of the window patch in scene units.' },
    travel: { default: 0.23, min: 0.08, max: 0.28, about: 'Distance the snail crawls either side of centre, in pane radii.' },
    shell: { default: 0.33, min: 0.25, max: 0.39, about: 'Radius of the coiled shell in pane radii.' },
    reach: { default: 0.29, min: 0.17, max: 0.39, about: 'Height of the extended eye stalks above the head.' },
    blur: { default: 0.044, min: 0.012, max: 0.085, about: 'Spread of the shadow through the glass.' },
    smear: { default: 0.65, min: 0.22, max: 1, about: 'Width and strength of the curved wipe marks.' },
    beads: { default: 9, min: 5, max: 14, about: 'Number of condensation cells across the window.' },
    tilt: { default: 0.4, min: -0.55, max: 0.7, about: 'Slope of the wipe across the pane.' },
  },
  variants: {
    amber: { about: 'Low evening light silhouettes a large shell on a lightly wiped pane.', colors: ['#ed9934', '#823236', '#ffe598'], params: { shell: 0.39, smear: 0.27, beads: 5 } },
    shower: { about: 'A cool rain shower beads over a heavily streaked, misty shadow.', colors: ['#65cce7', '#334594', '#b1fbf1'], params: { beads: 14, blur: 0.078, tilt: -0.48, smear: 1 } },
    hatchling: { about: 'A smaller, quick snail stretches its feelers across a clearer pane.', scale: 0.78, speed: 1.35, params: { travel: 0.28, reach: 0.38, shell: 0.25, blur: 0.018 } },
  },
  build(fx) {
    const { radius, travel, shell, reach, blur, smear, beads, tilt } = fx.p as Record<
      'radius' | 'travel' | 'shell' | 'reach' | 'blur' | 'smear' | 'beads' | 'tilt', number>;
    const seed = fx.rand.next() * 6.28;
    const motion = fx.reduced ? 0.18 : 1;
    const span = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => {
      const t = Math.min(1, u / 0.115, (1 - u) / 0.175);
      return span * t * t * (3 - 2 * t);
    };
    const common = { dur: 5.4, size, glow: 0 };
    fx.shape(fogPane, { ...common, name: 'pane', color: 'primary', color2: 'secondary', color3: 'accent', p: { seed, tilt, smear } });
    fx.shape(snailShade, { ...common, name: 'shadow', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { seed, shell, reach, blur, motion, shift: u => travel * motion * Math.sin((u - 0.48) * 3.6) } });
    fx.shape(wipeMarks, { ...common, name: 'smears', color: 'accent', color2: 'primary', color3: 'core',
      p: { seed, tilt, smear, motion } });
    fx.shape(glassBeads, { ...common, name: 'dew', color: 'primary', color2: 'secondary', color3: 'core',
      p: { seed, beads, motion } });
    fx.sound('rain', { volume: 0.16, pitch: 0.83 });
  },
});
