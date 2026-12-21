import { defineEffect } from '../../core/index.ts';
import { puppetMask, puppetRig, puppetRobe } from '../../shapes/puppet-robe-wave.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

// A sudden tug, followed by the much slower escape of air from the robe.
function gust(t: number) {
  return smooth(t / 0.23) * smooth((0.91 - t) / 0.68);
}

export default defineEffect({
  id: 'ambient.puppet-robe-wave',
  title: 'Puppet robes billow in sequence',
  category: 'ambient',
  use: 'Place at the middle of a puppet stage as a gust lifts each marionette’s sleeves and fills its robe in turn.',
  find: {
    en: ['puppet robes billow in sequence', 'marionette costumes puff up one by one', 'gust through a row of string puppets', 'pleated skirts flare in a wave'],
    zh: ['木偶衣袍依次鼓起', '提线木偶裙摆逐个飘起', '风吹木偶戏服', '衣袖依次扬起'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.8, extent: 2.32, extentMax: 3.3,
  kind: 'figure', objects: ['rigging', 'masks'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of marionettes in the line.' },
    spacing: { default: 1.32, min: 1.21, max: 1.5, about: 'Distance between adjacent control bars.' },
    crossing: { default: 1.12, min: 0.75, max: 1.34, about: 'Seconds from the first tug to the last.' },
    billow: { default: 1, min: 0.45, max: 1.22, about: 'Fullness of the skirt when the air catches it.' },
    length: { default: 1, min: 0.83, max: 1.09, about: 'Length of silk below the collar.' },
    folds: { default: 5, min: 3, max: 7, about: 'Number of pleats along each hem.' },
    lift: { default: 0.21, min: 0.06, max: 0.32, about: 'Height each puppet rises as its strings tighten.' },
  },
  variants: {
    duet: { about: 'Two long violet robes open in a slow duet.', colors: ['#9d6eff', '#412461', '#ffbc62', '#fff5d5'], params: { count: 2, spacing: 1.5, folds: 3, length: 1.09 }, speed: 0.86 },
    festival: { about: 'Four short red costumes ripple in quick succession.', colors: ['#f64646', '#742040', '#ffd455', '#fff3cc'], params: { count: 4, length: 0.84, crossing: 0.84, lift: 0.32 }, speed: 1.15 },
    silk: { about: 'A low sweep fills finely pleated sea-green silk.', colors: ['#21c6ac', '#105271', '#f7ebae', '#eaffff'], params: { lift: 0.07, folds: 7, billow: 1.22, crossing: 1.32 } },
  },
  build(fx) {
    const { count, spacing, crossing, billow, length, folds, lift } = fx.p as Record<
      'count' | 'spacing' | 'crossing' | 'billow' | 'length' | 'folds' | 'lift', number>;
    const n = Math.round(count);
    const calm = fx.reduced ? 0.32 : 1;
    const strength = Math.min(1.15, Math.sqrt(fx.intensity));
    const dur = fx.duration;
    for (let i = 0; i < n; i++) {
      const rank = i / (n - 1);
      const x = (i - (n - 1) / 2) * spacing;
      const start = 0.26 + crossing * rank;
      const tilt = (fx.rand.next() - 0.5) * 0.26;
      const y = 0.09 - 0.21 * Math.abs(2 * rank - 1) + 0.055 * (fx.rand.next() - 0.5);
      const breadth = 0.94 + 0.1 * fx.rand.next();
      const pull = (u: number) => calm * strength * gust(u * dur - start);
      const swell = (u: number) => billow * strength * (0.45 + 0.55 * calm) * gust(u * dur - start - 0.13);
      const curl = (u: number) => calm * gust(u * dur - start - 0.23) * Math.sin(8 * (u * dur - start));
      const size = (u: number) => {
        const enter = smooth((u * dur - 0.06 * rank) / 0.24);
        const exit = smooth((dur * (1 - u) - 0.13 * (1 - rank) - 0.055) / 0.37);
        const scale = enter * exit;
        return fx.look.theme.pixel > 0 && scale < 0.11 ? 0 : scale;
      };
      // Stand each marionette upright in space on its own depth lane across the stage, turned
      // slightly toward the middle; the rigging hangs behind the silk, the mask rides in front,
      // and the gust lifts the puppet and fills the robe toward the viewer.
      const zBase = (0.5 - rank) * 0.42;
      const yaw = (0.5 - rank) * 0.36;
      const facing: [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
      const placed = (z: (u: number) => number) => (u: number): [number, number, number] =>
        [x + 0.04 * pull(u), y + lift * pull(u), zBase + z(u)];
      const frame = { dur, size, glow: 0, facing };
      const sway = (u: number) => 0.1 * swell(u) + 0.05 * pull(u);
      fx.shape(puppetRig, { ...frame, pos: placed(u => -0.05 + sway(u)), name: 'rigging', color: 'secondary', color2: 'accent', color3: 'primary', p: { pull, tilt } });
      fx.shape(puppetRobe, { ...frame, pos: placed(u => sway(u) + 0.02 * curl(u)), name: 'robes', color: 'primary', color2: 'secondary', color3: 'accent',
        p: { pull, swell, curl, breadth, length, folds: Math.round(folds) } });
      fx.shape(puppetMask, { ...frame, pos: placed(u => 0.055 + 0.02 * swell(u) + sway(u)), name: 'masks', color: 'core', color2: 'secondary', color3: 'accent',
        p: { nod: u => tilt - 0.22 * pull(u) } });
      fx.sound('hit', { at: start, pitch: 1.35 + 0.42 * rank, volume: 0.095 });
    }
  },
});
