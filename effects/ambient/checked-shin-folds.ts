import { defineEffect } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { checkedShinFolds } from '../../shapes/checked-shin-folds.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function dress(fx: Builder, calm: boolean) {
  const { checks = 4, folds = 3, depth = 1, lift = 0.46, stance = 0.38, gather = 0.39, panels = 2 } = fx.p;
  const phase = fx.rand.range(0, Math.PI * 2);
  const smooth = (u: number) => {
    const v = Math.max(0, Math.min(1, u));
    return v * v * (3 - 2 * v);
  };
  const load = (u: number) => {
    const up = smooth((u - 0.09) / (gather - 0.09));
    const down = smooth((u - gather - 0.09) / (0.71 - gather));
    return (calm ? 0.36 : 0) + (calm ? 0.32 : 1) * up * (1 - down);
  };
  const size = (u: number) => 1.34 * Math.sqrt(fx.intensity) * smooth(u / 0.14) * smooth((0.95 - u) / 0.15);
  const TRIM = 0.46;
  const p = { load, lag: (u: number) => load(u - (calm ? 0 : 0.045)), phase, depth, lift, stance,
    checks, folds: Math.round(folds), panel: Math.round(panels) === 1 ? 1 : 0, trim: TRIM };
  const shared = { dur: 1.8, size, glow: 0 };
  // Stand the legs upright in space: each trouser leg is its own card turned slightly outward from the centre, so the
  // pair reads as two round legs with depth. The boots sit furthest back, the checked cloth in front of them and the
  // hem band closest to the viewer, each at its own distance so the camera turn separates the layers.
  const YAW = 0.28;
  const STANCE_Z = 0.045;
  const SPLIT = p.panel === 0;
  const legSize: readonly [typeof size, typeof size] = [(u: number) => TRIM * size(u), size];
  const legs: { side: number; x: number }[] = SPLIT ? [{ side: -1, x: -1 }, { side: 1, x: 1 }]
    : [{ side: 0, x: 0 }];
  const put = (name: string, part: number, z: number, colors: { color: Role; color2: Role; color3: Role }) => {
    for (const leg of legs) {
      const depth = z + leg.side * STANCE_Z;
      const facing: [number, number, number] = [leg.side * Math.sin(YAW), 0, Math.cos(YAW)];
      fx.shape(checkedShinFolds, {
        ...shared, name, ...colors, size: SPLIT ? legSize : size, p: { ...p, part, side: leg.side },
        pos: leg.side === 0 ? [0, 0, depth] : (u: number): [number, number, number] =>
          [leg.side * stance * size(u), 0, depth],
        facing: leg.side === 0 ? 'upright' : facing,
      });
    }
  };
  put('shins', 0, -0.05, { color: 'accent', color2: 'secondary', color3: 'primary' });
  put('cloth', 1, 0.03, { color: 'primary', color2: 'secondary', color3: 'accent' });
  put('hems', 2, 0.07, { color: 'secondary', color2: 'accent', color3: 'core' });
  fx.sound('whoosh', { at: 0.19, volume: 0.16 });
  fx.sound('whoosh', { at: 1.8 * (gather + 0.12), volume: 0.1 });
}

export default defineEffect({
  id: 'ambient.checked-shin-folds',
  title: 'Checked cloth bunching on shins',
  category: 'ambient',
  use: 'Place between the lower legs as checked trouser cuffs ride up the shins and slip back into place.',
  find: {
    en: ['checked cloth bunching on shins', 'plaid trousers scrunch up', 'gingham pants wrinkle', 'fabric gathers above boots', 'cloth folds flatten'],
    zh: ['格子裤腿堆叠在小腿上', '裤脚上缩', '格纹布料起皱', '布料褶皱展开'],
  },
  events: ['land'],
  timing: 'once',
  duration: 1.8,
  extent: 1.34,
  kind: 'deform',
  objects: ['shins'],
  params: {
    panels: { default: 2, min: 1, max: 2, about: 'One broad piece of fabric or two separate trouser legs.' },
    checks: { default: 4, min: 2, max: 6, about: 'Checks across each leg before folding.' },
    folds: { default: 3, min: 2, max: 5, about: 'Number of transverse pleats gathering above the cuff.' },
    depth: { default: 1, min: 0.46, max: 1.26, about: 'Relief of the fold crests and their shadows.' },
    lift: { default: 0.46, min: 0.22, max: 0.68, about: 'Distance the cloth slides up the shin.' },
    stance: { default: 0.38, min: 0.34, max: 0.49, about: 'Distance of each shin from the centre.' },
    gather: { default: 0.39, min: 0.26, max: 0.53, about: 'Fraction of the motion when the checks are most compressed.' },
  },
  variants: {
    flatten: { about: 'One loose cloth panel bunches up and then flattens out without the legs.',
      params: { panels: 1, checks: 3, lift: 0.68, gather: 0.3, depth: 1.2 }, parts: { shins: { off: true } }, colors: ['#ffdba4', '#a94a3d', '#552339'] },
    lumberjack: { about: 'Big red and black checks bunch into two deep folds above the boots.',
      params: { checks: 2, folds: 2, depth: 1.22, stance: 0.44 }, colors: ['#ff6555', '#742436', '#231f30'] },
    fineGingham: { about: 'Fine blue cotton draws into many small creases with a quick tug.',
      params: { checks: 6, folds: 5, lift: 0.31, gather: 0.27 }, speed: 1.24, colors: ['#e6fbff', '#498dc1', '#1e3c79'] },
  },
  build(fx) { dress(fx, false); },
  reduced(fx) { dress(fx, true); },
});
