import { defineEffect, ease } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { irisBand, irisRefocusRim, refocusLens, refocusVeil } from '../../shapes/iris-refocus.ts';

type Param = 'hold' | 'closing' | 'snap' | 'stagger' | 'refocus' | 'rim' | 'soft' | 'wave' | 'tint';

const EXTENT = 4;
/**
 * The rim width (the `rim` parameter) is a share of the screen height when this many effect units fill half of it:
 * the framing of the effect's own previews, which show its extent with an 8% margin. In a game it is tied to the
 * effect unit: the rim is rim x 2 x UNITS units wide (0.028 is 0.24 units, 12 px at 48 px a unit).
 */
const UNITS = EXTENT * 1.08;
/** The least share of the duration the bands take to close, and to open, so a stepped theme always shows the move. */
const MOVE = 0.16;
/**
 * The three staggered band layers, drawn in order from the innermost band (which leads the close and lags the open, so
 * its edge is always the hole) to the outermost cover (which trails the close and leads the open). Each paints its
 * own colour role and a `depth` of tint: the inner band is the brightest, the outer cover the deepest ink.
 */
const BANDS: readonly { name: string; color: Role; color2: Role; color3: Role; depth: number }[] = [
  { name: 'innerBand', color: 'accent', color2: 'primary', color3: 'secondary', depth: 0.92 },
  { name: 'middleBand', color: 'secondary', color2: 'accent', color3: 'primary', depth: 0.62 },
  { name: 'outerBand', color: 'primary', color2: 'secondary', color3: 'accent', depth: 0.32 },
];

/**
 * The transition. The screen is covered from share `a` to share `b` of the duration, and 'covered' fires halfway
 * through that stretch. Three band layers close in a staggered order (the inner band first, the outer cover last) and
 * reopen in the opposite order, so a ring of each colour peels away from the hole as it opens. The revealed scene
 * starts out of focus and pulls sharp as the hole grows (a scene warp; hosts without a scene picture draw a soft
 * bokeh veil inside the hole instead). `calm` is the reduced-motion version: one calm full-screen fade of the cover
 * colour and back with the same coverage over time, no moving edge, bands, rim or blur.
 *
 * Colours. In the theme's own colours the bands are deep ink tinted toward each layer's main role (`tint` x `depth`),
 * the inner band the brightest and the outer cover the deepest, each lit along its edge by its second role, and the
 * rim is the pale `core` with an `accent` highlight. A recolour (one colour, a list or colour stops: fx.recoloured)
 * lands on the bands outright: the outer cover takes the first colour, the middle band the second, the inner band the
 * third, and the rim the accent; each band deepens toward the screen's edges and is lit by the next colour.
 */
function transition(fx: Fx<Param>, calm: boolean): void {
  const { hold, closing, snap, stagger, refocus, rim, soft, wave, tint } = fx.p;
  const a = Math.max(MOVE, (1 - hold) * closing);
  const b = Math.max(a, 1 - Math.max(MOVE, (1 - hold) * (1 - closing)));
  /** Ease in and out; `snap` 2 is the plain quadratic. */
  const move = snap === 2 ? ease.inOut : (x: number): number => (x < 0.5 ? 0.5 * (2 * x) ** snap : 1 - 0.5 * (2 * (1 - x)) ** snap);
  const n = BANDS.length;
  // How far apart the layers are staggered. Closing spreads them wider (so each coloured band settles in its own
  // time) while opening stays tighter, leaving the hole most of the opening to reveal and focus the new scene.
  const gapClose = 0.34 * stagger;
  const gapOpen = 0.18 * stagger;
  /** A layer's window inside a move of the phase, 0 to 1: close runs inner to outer, open runs outer to inner. */
  const layerWindow = (i: number, opening: boolean): readonly [number, number] => {
    const g = opening ? gapOpen : gapClose;
    return opening ? [(n - 1 - i) * g, 1 - i * g] : [i * g, 1 - (n - 1 - i) * g];
  };
  const eased = (x: number, from: number, to: number): number => move(Math.min(1, Math.max(0, (x - from) / (to - from))));
  /**
   * How open band layer i is at share u of the duration: 1 open (the edge past the screen's far corner), 0 shut. The
   * inner band closes first and opens last, the outer cover last to close and first to open, so the radii nest inner
   * <= middle <= outer throughout and each band shows between its own edge and the next layer's.
   */
  const openOf = (i: number, u: number): number => {
    if (u < a) {
      const [s, e] = layerWindow(i, false);
      return 1 - eased(u / a, s, e);
    }
    if (u > b) {
      const [s, e] = layerWindow(i, true);
      return eased((u - b) / (1 - b), s, e);
    }
    return 0;
  };
  /** How covered the screen is over the whole run, as a smooth 0..1 fade for the reduced-motion version. */
  const fadeAt = (u: number): number => (u < a ? move(u / a) : u > b ? 1 - move((u - b) / (1 - b)) : 1);
  /** Smoothstep between two edges. */
  const smooth = (e0: number, e1: number, x: number): number => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  /**
   * Out-of-focus amount: 0 sharp at the start, rising as the hole closes, held while covered, then strong as the hole
   * starts to open and pulling sharp through the last of the reveal (so the new scene is seen blurred and comes in).
   */
  const blurAt = (u: number): number => (u < a ? smooth(0, 0.32, u / a) : u > b ? 1 - smooth(0.5, 0.94, (u - b) / (1 - b)) : 1);
  const px = fx.look.theme.pixel;
  const seedPhase = fx.rand.angle();
  const waved = calm ? 0 : wave;
  if (calm) {
    // Reduced motion: one calm full-screen fade of the cover colour and back, with no moving edge, colour bands, rim
    // or blur, and the same coverage over time.
    fx.post(irisBand, {
      name: 'outerBand', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: fadeAt,
      p: { open: 0, soft, wave: 0, phase: seedPhase, tint, depth: 0.5, whole: fx.recoloured('outerBand') ? 1 : 0, px },
    });
  } else {
    // Drawn first: blurs the picture behind the iris, seen through the hole and sharpening as the hole opens.
    fx.post(refocusLens, {
      name: 'refocus', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { blur: (u) => blurAt(u) * refocus, strength: 0.06 * Math.sqrt(fx.intensity) },
      fallback: {
        shape: refocusVeil,
        spec: {
          name: 'refocus', pos: [0, 0], size: [EXTENT, EXTENT], color: 'core', color2: 'accent',
          alpha: (u) => Math.min(1, blurAt(u) * refocus * 3),
          p: { hole: (u) => openOf(0, u), phase: seedPhase },
        },
      },
    });
    // The staggered band layers, innermost first so the outer cover never overwrites a band inside its edge.
    BANDS.forEach((band, i) => {
      fx.post(irisBand, {
        name: band.name, anchored: true, color: band.color, color2: band.color2, color3: band.color3,
        p: {
          open: (u) => openOf(i, u), soft, wave: waved, phase: seedPhase, tint, depth: band.depth,
          whole: fx.recoloured(band.name) ? 1 : 0, px,
        },
      });
    });
    // The bright rim riding the innermost band's edge (so it is the hole's edge).
    fx.post(irisRefocusRim, {
      name: 'rim', anchored: true, color: 'core', color2: 'accent',
      p: {
        open: (u) => openOf(0, u), rim: rim * fx.look.chunk * Math.sqrt(fx.intensity), units: UNITS, px,
        wave: waved, phase: seedPhase, hi: fx.recoloured() ? 1 : 0,
      },
    });
  }
  fx.signal('covered', fx.duration * (a + b) / 2);
  fx.sound('sweep');
  fx.sound('shimmer', { at: fx.duration * (a + b) / 2, volume: 0.7 });
  fx.sound('sweep', { at: fx.duration * b, pitch: 1.25 });
}

export default defineEffect({
  id: 'transition.layered-iris-refocus',
  title: 'Layered iris refocus wipe',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Change scene or level with a slow layered iris: three staggered coloured bands close on the player, the game swaps the scene on the "covered" signal, and they peel open again as the new scene pulls from soft focus into sharp.',
  find: {
    en: ['layered iris wipe with refocus', 'layered iris wipe', 'staggered iris wipe', 'refocus transition', 'rack focus iris wipe', 'blur to sharp reveal', 'concentric iris transition', 'scene change', 'iris out'],
    zh: ['分层虹膜转场', '叠层圆形转场', '虚焦转清晰', '拉焦转场', '模糊转清晰', '场景切换', '圆形擦除'],
  },
  events: ['scene.change', 'level.complete', 'level.start', 'player.death'],
  timing: 'transition',
  duration: 1.3,
  extent: EXTENT,
  needs: ['scene-image'],
  params: {
    hold: { default: 0.16, min: 0.04, max: 0.4, about: 'Share of the time the screen stays covered. The bands always keep at least a sixth of the time to close and a sixth to open, so a long hold with a lopsided closing gives way a little.' },
    closing: { default: 0.5, min: 0.25, max: 0.75, about: 'Share of the moving time spent closing rather than opening: low snaps shut and opens slowly, high closes slowly and snaps open.' },
    snap: { default: 2, min: 1, max: 5, about: 'How sharply the bands speed up and slow down: 1 moves at an even pace, 5 lingers at the ends and rushes through the middle.' },
    stagger: { default: 0.65, min: 0.2, max: 1, about: 'How far apart the three band layers are timed: low moves them nearly together into a single thick edge, high spreads them so each coloured ring travels on its own.' },
    refocus: { default: 0.7, min: 0, max: 1, about: 'How out of focus the revealed scene starts and how strongly it pulls sharp as the hole opens; 0 keeps the scene sharp throughout.' },
    rim: { default: 0.028, min: 0.008, max: 0.07, about: 'Width of the bright rim round the hole: rim x 9.3 effect units, so 0.008 is a hairline of 0.07 units, 0.028 is 0.26 units and 0.07 a bold band of 0.65 units. It grows with scale, the rim part\'s size and intensity.' },
    soft: { default: 1, min: 0, max: 4, about: 'Softness of the bands\' edges in themes with soft edges: 0 is a crisp cut, 4 a wide feather. Flat themes keep a hard edge.' },
    wave: { default: 0.03, min: 0, max: 0.1, about: 'How wavy the bands\' edges are: 0 a clean circle, higher slow turning scallops shared by every band and the rim.' },
    tint: { default: 0.55, min: 0, max: 1, about: 'Colour of the bands in the theme\'s own colours: 0 is the theme\'s plain dark ink on all three, 1 their roles (primary, secondary, accent) at full strength. A recolour of the effect or of a band part draws it in the given colours instead.' },
  },
  variants: {
    dreamy: {
      about: 'A slow dreamy wipe: widely staggered soft wavy bands with a heavy out-of-focus start that pulls sharp late.',
      speed: 0.85, params: { stagger: 0.92, refocus: 0.95, soft: 3, wave: 0.075, rim: 0.02, hold: 0.2, snap: 2.6 },
    },
    snappy: {
      about: 'A brisk graphic wipe: tight staggered bands with a thick rim and only a quick touch of blur.',
      speed: 1.55, params: { snap: 3.4, stagger: 0.45, refocus: 0.35, rim: 0.048, soft: 0.5, hold: 0.08 },
    },
    deepFocus: {
      about: 'A crisp layered iris with the refocus switched off: pure staggered coloured bands closing and opening, sharp from the first frame.',
      params: { refocus: 0, stagger: 0.9, rim: 0.05, soft: 0.7, hold: 0.2 },
    },
    crimson: {
      about: 'A deep red layered iris: a crimson-black outer cover, a dark middle band and a bright red inner band with a pale rim, closing slowly.',
      colors: ['#3a0006', '#0a0002', '#ff3b30'], speed: 0.9, params: { refocus: 0.65, hold: 0.24, stagger: 0.75, rim: 0.034 },
    },
    classic: {
      about: 'The plain ink layered wipe: all three bands in the theme\'s own dark ink, separated only by their lit edges and the rim.',
      params: { tint: 0, stagger: 0.6, rim: 0.024 },
    },
    quick: {
      about: 'A fast room-change wipe at almost twice the speed with a short hold.',
      speed: 1.8, params: { snap: 2.5, hold: 0.08, stagger: 0.55 },
    },
  },
  build(fx) {
    transition(fx, false);
  },
  // Reduced motion: a calm full-screen fade of the cover colour over the same covered stretch, no moving edge or blur.
  reduced(fx) {
    transition(fx, true);
  },
});
