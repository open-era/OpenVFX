import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { screenTint } from '../../shapes/basic.ts';
import { inkCreep, inkPool } from '../../shapes/ambient-ink.ts';

type Param = 'depth' | 'spread' | 'softness' | 'ragged' | 'strength' | 'lean' | 'breaths' | 'dim';

/** One slow breath of the dark. 3 s is a whole number of drawings at 12 and 15 a second. */
const PERIOD = 3;
/** Seconds the dark takes to creep in, and to draw back when the lamp comes on. */
const ATTACK = 1;
const RELEASE = 1;

function build(fx: Fx<Param>, calm: boolean): void {
  const turn = calm ? 0 : Math.round(fx.p.breaths);
  const swell = (u: number): number => 1 + (calm ? 0 : 0.1) * Math.min(1, turn) * Math.sin(6.2831853 * u * Math.max(1, turn));
  const px = fx.look.theme.pixel;
  // Whole-screen paint: the theme's own ink unless a game gave the effect (or the part) colours, as in the iris.
  const whole = (part: string): number => (fx.recoloured(part) ? 1 : 0);
  const alpha = fx.p.strength * Math.min(1, fx.intensity);
  const fadeOut = keys([0, 1], [0.85, 0]);
  const close = { p: { reach: keys([0, 1], [1, 0]), len: keys([0, 1], [0.8, 0]) } };
  // The corner pools and their tendrils, drawn twice: opening (creeping in, from nothing) and standing (breathing).
  for (const opening of [true, false]) {
    const timing = opening ? { loop: false, dur: ATTACK } : { at: ATTACK };
    const still = opening ? 1 : 0;
    const grow = opening ? ramp(0, 1, ease.outCubic) : (): number => 1;
    const gate = opening ? (u: number): number => (u < 1 ? alpha : 0) : alpha;
    const common = { lean: fx.p.lean, rag: fx.p.ragged, soft: fx.p.softness, turn, still, px };
    fx.post(inkPool, {
      ...timing, name: 'pool', color: 'primary', color2: 'secondary', color3: 'accent', alpha: gate,
      p: { ...common, reach: (u) => fx.p.depth * grow(u) * (opening ? 1 : swell(u)), whole: whole('pool') },
      close: opening ? undefined : { p: { reach: close.p.reach }, alpha: fadeOut },
    });
    if (fx.p.spread > 0) {
      fx.post(inkCreep, {
        ...timing, name: 'creep', color: 'primary', color2: 'secondary', color3: 'accent', alpha: gate,
        p: { ...common, len: (u) => fx.p.spread * grow(u) * (opening ? 1 : swell(u)), thick: 0.2, whole: whole('creep') },
        close: opening ? undefined : { p: close.p, alpha: fadeOut },
      });
    }
  }
  // The room dims as a whole, a little: a vignette of the deep colour.
  fx.post(screenTint, {
    name: 'dim', color: fx.recoloured('dim') ? 'secondary' : 'dark', alpha: (u) => fx.p.dim * 0.4 * alpha * (1 - Math.abs(2 * u - 1) * 0.0) * (calm ? 1 : 0.85 + 0.15 * Math.sin(6.2831853 * u)),
    p: { radial: 1 }, anchored: false, close: { alpha: fadeOut },
  });
  fx.sound('rise', { volume: 0.4 });
  fx.sound('whoosh', { when: 'stop', volume: 0.35, pitch: 0.8 });
}

export default defineEffect({
  id: 'ambient.horror',
  title: 'Creeping dark',
  category: 'ambient',
  kind: 'creep',
  objects: [],
  use: 'Darkness gathers in the corners of the screen and creeps along its edges: dread in a room, a low-health warning or a haunted place. Play it over the whole screen and stop it when the lamp comes on.',
  find: {
    en: ['horror', 'creeping darkness', 'dread', 'dark corners', 'vignette', 'shadow creeping', 'haunted', 'low health darkness', 'tunnel vision'],
    zh: ['恐怖', '黑暗蔓延', '暗角', '阴影', '压迫感', '鬼屋'],
  },
  events: ['player.lowhealth', 'debuff.blind'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 4,
  params: {
    depth: { default: 0.42, min: 0.2, max: 0.65, about: 'How far each corner pool spreads, as a share of half the screen height.' },
    spread: { default: 0.5, min: 0, max: 0.9, about: 'How far the dark creeps along the screen edges from each corner, as a share of half the screen height; 0 for none.' },
    softness: { default: 1, min: 0, max: 4, about: 'Softness of the pools\' edges in styles that have soft edges: 0 is a crisp cut, 4 a wide feather. Flat styles keep a hard edge.' },
    ragged: { default: 0.6, min: 0, max: 1.2, about: 'How ragged the edge of the dark is: 0 smooth rounded pools, higher wandering fingers and bays.' },
    strength: { default: 0.9, min: 0.4, max: 1, about: 'How dense the dark is: 1 hides the scene under it, 0.4 leaves it showing through.' },
    lean: { default: 0.25, min: -0.4, max: 0.4, about: 'Which corners are deeper: positive darkens the bottom ones more (the floor), negative the top ones, 0 all four alike.' },
    breaths: { default: 1, min: 0, max: 3, about: 'Slow swells of the dark per three seconds; 0 holds it still. Rounded to a whole number so the loop has no jump.' },
    dim: { default: 0.5, min: 0, max: 1, about: 'How much the whole screen darkens toward its edges, in the deep colour; 0 for none.' },
  },
  variants: {
    ink: { about: 'Black ink with a violet sheen, thick and heavy in every corner.', colors: ['#07030f', '#010005', '#7a4dff'], params: { depth: 0.6, strength: 1, ragged: 0.9 } },
    blood: { about: 'A dark red tide that creeps along the edges and swells slowly.', colors: ['#3a0408', '#12000a', '#ff3b30'], params: { spread: 0.9, breaths: 2, lean: 0 } },
    fog: { about: 'A cold green-grey mist gathering in the corners with soft, smooth edges.', colors: ['#5b6a60', '#2c352f', '#9fb3a5'], params: { softness: 4, ragged: 0.2, strength: 0.6, spread: 0.3 } },
    crawl: { about: 'Thin black tendrils running far along the edges, with small corner pools.', params: { depth: 0.25, spread: 0.9, ragged: 1.2, breaths: 3 } },
    smother: { about: 'A heavy, even closing in from all four corners, with no tendrils.', params: { depth: 0.65, spread: 0, lean: 0, ragged: 0.3, dim: 1 } },
    closingThreads: { about: 'A thin, ragged darkness closing in around the screen edge, leaving the middle faintly lit.', params: { depth: 0.3, spread: 0.9, ragged: 1.2, strength: 0.5, dim: 1, softness: 1, breaths: 1 } },
    forestFloor: { about: 'Dark moss-green shade spreading inward from the bottom corners across a forest floor.', colors: ['#1d2a16', '#070c05', '#647544'], params: { depth: 0.65, spread: 0.9, softness: 3.5, ragged: 0.3, strength: 0.9, lean: 0.4, breaths: 1, dim: 1 } },
    lampsOut: { about: 'A warm, soft closing vignette that swallows the screen evenly and slowly, as if the lamps are going out.', colors: ['#3a2410', '#050302', '#b07838'], speed: 0.6, params: { depth: 0.6, spread: 0.7, softness: 3, ragged: 0.45, strength: 1, lean: 0, dim: 1 } },
  },
  source: 'horror/ink-from-the-corners',
  build(fx) {
    build(fx, false);
  },
  // Reduced motion: the same pools, standing still.
  reduced(fx) {
    build(fx, true);
  },
});
