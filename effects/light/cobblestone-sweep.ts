import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cobbleLight } from '../../shapes/cobblestone-sweep.ts';

type Controls = 'radius' | 'rows' | 'stones' | 'gap' | 'rake' | 'beam' | 'trail' | 'crossing';

function sweep(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, rows, stones, gap, rake, beam, trail, crossing } = fx.p as Record<Controls, number>;
    const reach = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const strength = keys([0, 0], [0.16, 1], [0.7, 1], [0.96, 0], [1, 0]);
    const front = (u: number) => {
      if (calm) return 0.08;
      const t = Math.min(1, u / crossing);
      return -0.95 + 2.18 * (t - 0.035 * Math.sin(t * Math.PI * 2));
    };
    const p = {
      rows: Math.round(rows), span: Math.round(stones), gap, rake,
      beam: calm ? beam * 1.65 : beam, trail, front, strength, seed: fx.rand.next() * 13,
    };
    // Keep the paving registered while the lit area changes, even in solid styles.
    const size = (u: number) => reach * Math.min(1, Math.max(0, (0.99 - u) / 0.04));
    const base = {
      space: 'ground' as const, size: [size, (u: number) => 0.76 * size(u)] as const,
      dur: 1.8, alpha: flat ? 1 : strength,
    };
    fx.shape(cobbleLight, {
      ...base, name: 'pool', color: 'secondary', color2: 'accent', glow: 0.64, p: { ...p, pass: 0 },
    });
    fx.shape(cobbleLight, {
      ...base, name: 'cobbles', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.04, p: { ...p, pass: 1 },
    });
    fx.shape(cobbleLight, {
      ...base, name: 'reflections', color: 'accent', color2: 'core', glow: 0.75, p: { ...p, pass: 2 },
    });
    fx.sound('hit', { at: 0.06, pitch: 0.72, volume: 0.12 });
  };
}

export default defineEffect({
  id: 'light.cobblestone-sweep',
  title: 'Light across cobblestones',
  category: 'light',
  use: 'Place at the centre of a hidden lane to reveal staggered rows of worn stones as a light passes from left to right.',
  find: {
    en: ['light reveals cobblestone rows', 'light sweeping across cobblestones', 'lantern on a stone street', 'wet paving reflections', 'reveal a paved path'],
    zh: ['灯光扫过石板路', '光照显出成排的鹅卵石', '街道铺路石反光', '照亮石子路'],
  },
  events: ['spell.cast'],
  kind: 'sweep',
  objects: ['cobbles'],
  timing: 'once', duration: 1.8, elemental: true,
  extent: 2.8, extentMax: 4,
  params: {
    radius: { default: 2.8, min: 1.6, max: 4, about: 'Half the width of the lane in ground units.' },
    rows: { default: 6, min: 4, max: 9, about: 'Number of staggered courses across the lit ground.' },
    stones: { default: 7, min: 5, max: 10, about: 'Number of setts across one course.' },
    gap: { default: 0.045, min: 0.018, max: 0.105, about: 'Recess on either side of a joint as a fraction of a stone.' },
    rake: { default: 0.26, min: -0.45, max: 0.55, about: 'Sideways lean of the lamp beam across the lane.' },
    beam: { default: 0.42, min: 0.23, max: 0.68, about: 'Half-width of the bright pool relative to the lane radius.' },
    trail: { default: 0.96, min: 0.45, max: 1.65, about: 'Length of paving still visible behind the light in lane radii.' },
    crossing: { default: 0.9, min: 0.69, max: 1, about: 'Fraction of the play spent crossing the lane.' },
  },
  variants: {
    lamplight: {
      about: 'A wide amber lantern beam lingers on a few large sandstone setts.',
      colors: ['#e39346', '#533440', '#ffdf89', '#fff7d2'], params: { rows: 4, stones: 5, beam: 0.61, trail: 1.45 }, speed: 0.82,
    },
    rainSlick: {
      about: 'A narrow blue reflection skims wet paving at a reverse slant.',
      colors: ['#548cd1', '#20294c', '#75e4fc', '#e4faff'], params: { rake: -0.38, gap: 0.022, beam: 0.29, crossing: 0.75 },
    },
    alley: {
      about: 'A small patch of closely laid cobbles appears briefly in a dark alley.',
      params: { radius: 2.1, rows: 8, stones: 10, trail: 0.54, rake: 0.08 }, speed: 1.35,
    },
    paleTracks: {
      about: 'A pale lime wash light leaves long wet pale tracks across tight, dark cobbles.',
      colors: ['#e6edf0', '#3f525d', '#f2f8fa', '#ffffff'],
      params: { gap: 0.018, trail: 1.65, beam: 0.25, rows: 6, stones: 8, rake: 0.04, crossing: 0.78 },
      speed: 0.76, glow: 1.1,
    },
  },
  build: sweep(false),
  reduced: sweep(true),
});
