import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { beetleFrame, splitBark, wingCases } from '../../shapes/bark-beetle-flicker.ts';

// The bark slabs and the beetle's wing cases are real planes in space rather than
// camera-facing cards. The cleft opens toward the viewer between two bark slabs
// turned apart about the vertical; the beetle climbs in the V, its frame upright
// at the lips and its twin wing cases domed forward between them.
const BARK_TURN = 0.34;
const BARK_LIP_Z = 0.10;
const ELYTRA_TURN = 0.13;
const FRAME_Z = 0.13;
const SHELL_Z = 0.29;

export default defineEffect({
  id: 'nature.bark-beetle-flicker',
  title: 'Beetle flickering between bark ridges',
  category: 'nature',
  use: 'Centre on a split in a tree trunk to reveal a jewel beetle as its wing cases catch successive glints of light.',
  find: {
    en: ['insect colour flickers between barks', 'iridescent beetle in tree bark', 'bug color flickering in a crevice', 'jewel beetle shell shimmer'],
    zh: ['树皮缝隙间闪烁的虫色', '吉丁虫鞘翅变色', '树皮里的甲虫', '甲壳虹彩闪光'],
  },
  events: [],
  timing: 'once', duration: 2.4,
  extent: 1.85, extentMax: 2.35,
  kind: 'glow', objects: ['bark', 'beetle'],
  params: {
    radius: { default: 1.85, min: 1.5, max: 2.3, about: 'Half-size of the patch of tree bark.' },
    gap: { default: 0.37, min: 0.29, max: 0.49, about: 'Half-width of the cleft as a fraction of the patch radius.' },
    ridges: { default: 5, min: 3, max: 8, about: 'Number of grain ridges on each lip of bark.' },
    size: { default: 0.65, min: 0.49, max: 0.74, about: 'Beetle size including its legs relative to the patch radius.' },
    climb: { default: 0.23, min: 0.06, max: 0.32, about: 'Distance above and below centre reached by the beetle in patch radii.' },
    flickers: { default: 3.7, min: 1.5, max: 5.5, about: 'Number of colour sweeps over the wing cases during the reveal.' },
    band: { default: 0.23, min: 0.07, max: 0.49, about: 'Breadth of the brightest reflection on the wing cases.' },
    spots: { default: 3, min: 1, max: 5, about: 'Number of pale spots on each wing case, rounded to whole spots.' },
  },
  variants: {
    emerald: { about: 'A broad green beetle squeezes up a narrow crack, flashing gold.',
      colors: ['#12b685', '#09385b', '#ffbf37', '#ffffbc'], params: { size: 0.74, gap: 0.3, band: 0.36, spots: 1 } },
    dusk: { about: 'A violet beetle pauses under a slow sweep of blue twilight.',
      colors: ['#8870ee', '#402360', '#48c5f2', '#c9faff'], params: { climb: 0.08, flickers: 1.6, ridges: 3, gap: 0.46 }, speed: 0.78 },
    skitter: { about: 'A small spotted beetle scurries up deeply furrowed bark in sharp glints.',
      params: { size: 0.51, ridges: 8, climb: 0.32, band: 0.09, spots: 5, flickers: 5.2 }, speed: 1.18 },
  },
  build(fx) {
    const { radius, gap, ridges, size, climb, flickers, band, spots } = fx.p as
      Record<'radius' | 'gap' | 'ridges' | 'size' | 'climb' | 'flickers' | 'band' | 'spots', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.next() * TAU;
    const lean = (fx.rand.next() - 0.5) * 0.16;
    const wood = keys([0, 0], [0.17, 1], [0.77, 1], [0.965, 0]);
    const emerge = keys([0.025, 0], [0.17, 1], [0.77, 1], [0.95, 0]);
    const sweep = (u: number) => phase + TAU * (calm ? 0.65 : flickers) * u + (calm ? 0 : 0.42 * Math.sin(TAU * 2 * u));
    const pace = (u: number) => TAU * (calm ? 0.5 : 5) * u + phase;
    const gait = (u: number) => (calm ? 0.12 : 1) * Math.sin(pace(u));
    const height = (u: number) => (calm ? 0.13 : 1) * climb * (2 * ease.smooth(u) - 1);
    const across = (u: number) => r * (lean + 0.034 * Math.cos(sweep(u))) * emerge(u);
    const rise = (u: number) => r * height(u) * emerge(u);
    const squash = (u: number) => r * size * emerge(u);
    const turn = (u: number) => lean + 0.12 * gait(u);

    // Bark: the two torn strips stand as slabs turned apart around the vertical, their
    // inner lips forward of the outer edges, so the trunk opens into a V around the
    // beetle. The split shader is drawn once per slab on its own plane, keeping the
    // original grain, knot and rim highlight and projecting the same silhouette in 2D.
    const c = Math.cos(BARK_TURN);
    const s = Math.sin(BARK_TURN);
    const cardInner = gap - 0.22;
    const cardOuter = 0.99;
    const cardCenter = (cardInner + cardOuter) / 2;
    const cardHalf = (cardOuter - cardInner) / 2;
    const barkX = cardCenter * c + gap * (1 - c);
    const barkZ = BARK_LIP_Z + (gap - cardCenter) * s;
    for (const side of [1, -1] as const) {
      fx.shape(splitBark, {
        name: 'bark',
        pos: (u: number): Vec3 => [side * r * wood(u) * barkX, 0, r * wood(u) * barkZ],
        facing: [side * s, 0, c],
        size: [u => r * wood(u) * cardHalf, u => r * wood(u)],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: {
          gap, ridges, offset: phase, reflection: u => 0.5 + 0.5 * Math.cos(sweep(u) - 0.3),
          side, center: cardCenter, half: cardHalf,
        },
      });
    }

    // Beetle: the drawn frame stands upright at the mouth of the cleft. Its twin wing
    // cases are two planes hinged forward along the body's seam and turned apart
    // like a domed shell, so the shell reads in depth against the frame and the bark.
    const eb = Math.cos(ELYTRA_TURN);
    const es = Math.sin(ELYTRA_TURN);
    const panelOff = 0.25;
    const panelHalf = 0.75;
    fx.shape(beetleFrame, {
      name: 'beetle', pos: (u: number): Vec3 => [across(u), rise(u), r * FRAME_Z * emerge(u)],
      facing: 'upright', size: squash, rot: turn,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { stepPhase: gait },
    });
    for (const side of [1, -1] as const) {
      fx.shape(wingCases, {
        name: 'sheen',
        pos: (u: number): Vec3 => {
          const off = panelOff * squash(u) * eb;
          return [
            across(u) + side * off * Math.cos(turn(u)),
            rise(u) + side * off * Math.sin(turn(u)),
            r * SHELL_Z * emerge(u) - panelOff * squash(u) * es,
          ];
        },
        facing: [side * es, 0, eb],
        size: [u => panelHalf * squash(u), u => squash(u)],
        rot: turn,
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.16,
        p: { shine: sweep, band, spots: Math.round(spots), side },
      });
    }
    fx.sound('whoosh', { at: 0.16, volume: 0.1 });
  },
});
