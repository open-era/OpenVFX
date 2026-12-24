import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { bridgeSpan } from '../../shapes/ambient-bridge.ts';

// Four seconds: a whole number of drawings in the stepped themes (60 at 15 a second, 48 at 12), so the loop is exact.
const PERIOD = 4;
// Seconds the cable takes to sink from its empty curve into its loaded one, with the towers leaning in as it goes.
const OPEN = 1.6;
const RELEASE = 0.9;
// Half the span between the tower feet, in quad coordinates: the quad is 2 / (2 x SPAN) times the bridge's width.
const SPAN = 0.76;
const BASE = -0.62;

const MODE = { towers: 0, cable: 1, hangers: 2, deck: 3, trucks: 4, water: 5 } as const;

export default defineEffect({
  id: 'ambient.bridges',
  title: 'Loaded suspension bridge',
  category: 'ambient',
  kind: 'cord',
  objects: ['towers', 'deck', 'hangers', 'cable', 'trucks', 'water'],
  use: 'A suspension bridge carries traffic: a convoy crosses the deck, the main cable sinks into a deeper curve, the hangers stretch in turn and the towers lean in a little. Play it at the bridge and stop it when the load is gone.',
  find: {
    en: ['suspension bridge', 'bridge load', 'cable sag', 'bridge traffic', 'trucks on a bridge', 'bridge cable', 'crossing', 'stress', 'engineering', 'bridge under load'],
    zh: ['吊桥', '悬索桥', '桥梁荷载', '缆索下垂', '桥上车流', '工程应力', '过桥'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.3,
  center: [0, 0],
  extentMax: 3.1,
  elemental: true,
  params: {
    width: { default: 3.4, min: 2.2, max: 4.6, about: 'Width of the bridge between its tower feet, in units.' },
    trucks: { default: 3, min: 1, max: 6, about: 'Trucks in the convoy that crosses the deck. Rounded to a whole number.' },
    load: { default: 1, min: 0.4, max: 1.6, about: 'How heavy the traffic is: how far the cable sinks, how far the deck dips under a truck and how far the towers lean.' },
    sag: { default: 0.26, min: 0.12, max: 0.34, about: 'How deeply the main cable hangs between the towers when loaded, as a share of half the bridge height.' },
    hangers: { default: 16, min: 6, max: 30, about: 'Hangers between the cable and the deck. Rounded to a whole number.' },
    stretch: { default: 1, min: 0, max: 2, about: 'How far each hanger stretches and brightens as a truck passes; 0 for none.' },
    lean: { default: 1, min: 0, max: 1.6, about: 'How far the tower tops lean inward under load; 0 for none, keeping the towers upright.' },
    passes: { default: 1, min: 1, max: 3, about: 'Convoys crossing per 4 s loop. Rounded to a whole number so the loop has no jump.' },
    tower: { default: 1, min: 0.9, max: 1.25, about: 'Height of the towers, as a share of the usual height.' },
    water: { default: 3, min: 0, max: 4, about: 'Lines of light on the water under the bridge. Rounded to a whole number; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A heavy load: a long convoy of six, a deeply bowed cable and towers pulled well inward.',
      params: { trucks: 6, load: 1.6, sag: 0.34, lean: 1.6, stretch: 1.8 },
    },
    quiet: {
      about: 'A quiet night crossing: one truck, a shallow curve and hangers that barely move.',
      params: { trucks: 1, load: 0.4, sag: 0.14, stretch: 0.3, lean: 0.3, passes: 1 },
      speed: 0.7,
    },
    frost: {
      about: 'A frozen crossing in pale blue, with four lines of light on the water and a slow convoy.',
      colors: ['#bfeaff', '#6fc3ff', '#e8f7ff', '#ffffff'],
      params: { water: 4, trucks: 2 },
      speed: 0.8,
    },
    harp: {
      about: 'A harp of fine hangers close together under a tall bridge, thin and bright.',
      colors: ['#ffd36a', '#ff8a3c', '#fff1b8', '#7a3cff'],
      params: { hangers: 30, tower: 1.25, stretch: 2, sag: 0.2, water: 0 },
    },
    rush: {
      about: 'Rush hour: three convoys a loop with a wide bridge and an extra jolt in the hangers.',
      params: { passes: 3, trucks: 4, stretch: 1.6, width: 4.4 },
    },
    bambooPlank: {
      about: 'A yellow-green bamboo plank bows under a moving weight and springs back as it passes.',
      colors: ['#758727', '#b18c36', '#99a747', '#c8b65e'],
      glow: 0,
      scale: 1.65,
      stretch: [1, 2.1],
      params: { width: 2.2, trucks: 3, passes: 1, load: 0.8, water: 0 },
      parts: {
        towers: { off: true }, hangers: { off: true }, cable: { off: true }, trucks: { off: true },
      },
    },
  },
  build(fx) {

    const W = fx.p.width;
    const S = W / (2 * SPAN); // quad half-size in units
    const halfW = fx.rand.range(0.21, 0.25) * S;
    const load = fx.p.load;
    const chunk = Math.sqrt(fx.look.chunk);

    const passes = Math.round(fx.p.passes);
    const tower = fx.p.tower;
    const top = BASE + 0.97 * tower;
    const loaded = fx.p.sag * (0.6 + 0.4 * load);
    const rest = 0.45 * loaded;
    const dsagLoaded = 0.09 * (0.6 + 0.4 * load);
    const dsagRest = 0.4 * dsagLoaded;
    const lean = 0.045 * fx.p.lean * load;
    const trucks = Math.round(fx.p.trucks);
    const dip = 0.04 * fx.p.stretch * load;
    const solid = { sp: SPAN, ty: top, by: BASE, dy: -0.22, n: Math.round(fx.p.hangers * (fx.look.theme.pixel > 0 ? 0.6 : 1)), dip, trucks, w: chunk, tk: 1.6, rows: Math.round(fx.p.water) };
    const sink = (u: number): number => ease.inOut(Math.min(1, u));
    const standing = { sag: loaded, dsag: dsagLoaded, lean };
    const opening = {
      sag: (u: number): number => rest + (loaded - rest) * sink(u),
      dsag: (u: number): number => dsagRest + (dsagLoaded - dsagRest) * sink(u),
      lean: (u: number): number => lean * sink(u),
    };
    // The convoy's place is the same in the opening copy and the standing copy: the opening runs OPEN seconds of the
    // loop's clock, and the standing layers start OPEN seconds in.
    const clockOpen = { rate: (passes * OPEN) / PERIOD, ph: 0 };
    const clockStand = { rate: passes, ph: ((passes * OPEN) / PERIOD) % 1 };
    // The ending: the cable rises back to its empty curve, the towers stand up, the convoy thins out; then everything
    // draws shut. It stays solid all the way, so flat styles leave no ghost.
    const relax = (from: number, to: number) => (e: number): number => to + (from - to) * (1 - ease.out(Math.min(1, e / 0.6)));
    const closing = (extra: Record<string, (e: number) => number> = {}) => ({
      size: keys([0, 1], [0.6, 1], [0.93, 0]),
      alpha: keys([0, 1], [0.75, 1], [0.96, 0]),
      p: {
        sag: relax(1, rest / loaded),
        dsag: relax(1, dsagRest / dsagLoaded),
        lean: (e: number) => 1 - ease.out(Math.min(1, e / 0.6)),
        ...extra,
      },
    });
    const gone = (e: number): number => Math.max(0, 1 - e / 0.45);
    const part = (name: string, c1: 'primary' | 'secondary' | 'accent', c2: 'core' | 'primary' | 'accent') =>
      ({ name, size: S, color: c1, color2: c2, glow: name === 'cable' ? 0.7 : 0.4 }) as const;

    const draw = (kind: 'open' | 'stand'): void => {
      const timing = kind === 'open' ? { loop: false, dur: OPEN } : { at: OPEN };
      const clock = kind === 'open' ? clockOpen : clockStand;
      const sag = kind === 'open' ? opening : standing;
      const alpha = kind === 'open' ? fade(0.1, 0) : undefined;
      const go = (name: string, mode: number, c1: 'primary' | 'secondary' | 'accent', c2: 'core' | 'primary' | 'accent', trucksGone = false): void => {
        const isWater = mode === MODE.water;
        const baseZ = mode === MODE.trucks ? 0 : mode === MODE.deck ? -halfW * 0.82 : -halfW;
        const place = isWater
          ? ({ facing: 'floor' as const, pos: [0, BASE * S, 0] as const, size: [S, S * 0.38] as const })
          : ({ facing: 'upright' as const, pos: [0, 0, baseZ] as const });
        fx.shape(bridgeSpan, {
          ...part(name, c1, c2), ...timing, ...place, alpha,
          p: { ...solid, ...(isWater ? { by: -0.15, w: chunk / 0.38 } : {}), ...clock, ...sag, mode },
          ...(kind === 'open' ? {} : { close: closing(trucksGone ? { trucks: gone } : {}) }),
        });
        if (kind === 'stand' && !isWater && mode !== MODE.trucks) {
          fx.shape(bridgeSpan, {
            ...part(name, c1, c2), ...timing, facing: 'upright', pos: [0, 0, -baseZ], alpha,
            p: { ...solid, ...clock, ...sag, mode },
            close: closing(),
          });
        }
      };
      go('towers', MODE.towers, 'primary', 'accent');
      go('deck', MODE.deck, 'accent', 'core');
      go('hangers', MODE.hangers, 'secondary', 'accent');
      go('cable', MODE.cable, 'primary', 'core');
      go('trucks', MODE.trucks, 'primary', 'core', true);
      go('water', MODE.water, 'secondary', 'core');
    };
    draw('open');
    draw('stand');

    fx.sound('whoosh', { loop: true, volume: 0.18 });
  },
});
