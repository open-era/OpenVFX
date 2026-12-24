import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { MarkShape, Role } from '../../core/index.ts';

/**
 * How far a spark may stretch along its flight, by the shape it is drawn as (the theme's, the element's or the
 * game's): 1 the full streak, 0 not at all. A streak, drop or sliver reads as a spark when stretched; a cross, star
 * or ring stretched reads as a sword hilt or a smear, so those keep their own proportions.
 */
const STRETCH: Partial<Record<MarkShape, number>> = { streak: 1, drop: 1, triangle: 1, diamond: 0.8, glow: 0.6, disc: 0.5, petal: 0.5, smoke: 0.3 };
/** Pieces the swing's path is cut into for shedding sparks and glints behind the blade's leading end. */
const PIECES = 6;
/** The top of the width parameter's range: the thickest blade a swing allows. */
const WIDEST = 1.2;
/**
 * How far flat themes let a spark stretch, as a share of STRETCH: an inked, stretched spark born on the blade reads as
 * a thorn standing on it.
 */
const FLAT_STRETCH = 0.4;

export default defineEffect({
  id: 'slash.arc',
  title: 'Slash arc',
  category: 'slash',
  use: 'A sword, claw or blade swings. Place it on the attacker and point it the way they face; the crescent sweeps across in front.',
  find: {
    en: ['slash', 'sword swing', 'melee arc', 'blade trail', 'crescent', 'cut', 'swipe', 'claw'],
    zh: ['斩击', '刀光', '挥砍', '剑气', '弧形刀光'],
  },
  events: ['attack.slash', 'attack.melee', 'attack.heavy'],
  timing: 'once',
  duration: 0.42,
  peakAgeSec: 0.12,
  // Straight, uncurled sparks leave the far rim at full speed.
  // Include their flight beyond the outer edge of the crescent.
  extent: 2.05,
  extentMax: 5.6,
  elemental: true,
  params: {
    reach: { default: 1.3, min: 0.6, max: 3, about: 'Radius of the swing in units; the sparks fly out and the glints grow in proportion.' },
    sweep: { default: 2.5, min: 0.8, max: 5.5, about: 'Angle the blade covers, in radians; a longer sweep sheds more sparks.' },
    width: { default: 0.55, min: 0.15, max: WIDEST, about: 'Thickness of the crescent at its middle. So that every swing stays a blade, the top of the range is eased in under what the swing allows (0.6 of the reach, 0.6 of the radius a hooked end comes in to, and 0.28 of the length of the path): 1.2 is the thickest it allows, and every step up still thickens it. A thinner blade sheds finer sparks.' },
    curl: { default: 0, min: 0, max: 0.6, about: 'How far the end of the swing hooks in toward the attacker: 0 is a round crescent, 0.6 ends at 40% of the reach.' },
    sparks: { default: 12, min: 3, max: 36, about: 'Sparks shed by a swing of the default reach and sweep; longer swings shed more in proportion.' },
    spread: { default: 0.9, min: 0, max: 3, about: 'Width in radians of the cone the sparks leave the blade in: 0 is a tidy fringe straight out, 3 a ragged spray.' },
    fling: { default: 1, min: 0.4, max: 1.6, about: 'How fast, and so how far, the sparks fly off the blade.' },
    glints: { default: 6, min: 2, max: 18, about: 'Star-like glints that twinkle along the path just behind the blade, for a swing of the default reach and sweep: 2 a few, 18 a cloud. Longer swings leave more, bigger ones bigger glints.' },
  },
  variants: {
    heavy: { about: 'A heavy two-handed swing: a bigger, thicker crescent that sweeps slower and throws more sparks.', scale: 1.3, speed: 0.75, params: { width: 1, sparks: 22, fling: 1.3 } },
    flick: { about: 'A quick dagger flick: a short, narrow, fast arc with only a few sparks.', speed: 1.6, params: { sweep: 1.78, width: 0.4, sparks: 6, glints: 2 } },
    savage: { about: 'A beast\'s savage swipe: a hooked red slash that leaves no glints behind.', colors: ['#ff4a3d', '#b81c2e'], params: { curl: 0.5, width: 0.4 }, parts: { glints: { off: true } } },
    spectral: { about: 'A ghostly blade: a pale violet crescent with no sparks, trailing a cloud of white glints.', colors: ['#b9a8ff', '#5b3dff', '#ffffff'], opacity: 0.85, parts: { sparks: { off: true } }, params: { glints: 18 } },
    reaper: { about: 'A reaper\'s sweep: the blade swings almost a full circle round the attacker.', params: { sweep: 5.5, reach: 1.5, sparks: 16 } },
  },
  source: 'weapon-impacts/wide-sweep-ribbon',
  build(fx) {
    const { reach, curl } = fx.p;
    const sweep = fx.p.sweep;
    const a0 = sweep / 2;
    const a1 = -a0;
    /** The swing's radius at place s along it (0 where it starts, 1 where it ends), as a share of its full radius. */
    const hook = (s: number): number => 1 - curl * s;
    /** A path round the swing at its (hooked) radius, pushed out from it by `out(u)` units. */
    const arc = (out: (u: number) => number) => (s: number, u: number): [number, number] => {
      const a = lerp(a0, a1, s);
      const ru = reach * hook(s) + out(u);
      return [Math.cos(a) * ru, Math.sin(a) * ru];
    };
    const head = ramp(0, 1, ease.outQuint);
    const tail = keys([0, 0], [0.25, 0], [1, 1]);
    // Flat themes cannot fade (a fade shrinks there), and pixel themes hold each drawing for a twelfth of a second:
    // there every particle is gone as the blade closes, so nothing is left hanging after it.
    const soft = fx.look.edge > 0.2;
    const pixel = fx.look.theme.pixel > 0;
    const gone = soft ? 0.4 : 0.3;

    // The crescent body, then a hot edge riding its outside. Both keep their width through the strike, then thin to
    // nothing as the tail closes in, so the swing leaves as a narrowing sliver rather than a fading smudge. The edge
    // sits out from the centre line by a share of the body's width at the same moment, so it stays on the body at
    // any reach and width, and the two thin together. The blade is held under 0.6 of its reach, 0.6 of the radius its
    // hooked end comes in to (wider, the hook folds the blade over itself into a half-disc), and 0.28 of the length of
    // its path, so every mix of reach, sweep, curl and width is still a long, thin slash, not a lens or a blob. Up to
    // 0.7 of that limit the width is as asked; above it the rest of the width's range is eased in under the limit, so
    // every width still draws a different blade.
    const limit = Math.min(0.6 * reach * (1 - curl), 0.28 * reach * sweep);
    const knee = 0.7 * limit;
    const asked = fx.p.width;
    const w = asked <= knee ? asked : Math.min(asked, knee + ((limit - knee) * (asked - knee)) / Math.max(1e-6, WIDEST - knee));
    const BODY = 0.34;
    const EDGE = 0.3;
    const bodyWidth = keys([0, w], [0.5, w * 0.75], [0.86, 0]);
    // Colours, each with its own job. The main colour is the blade. The second is its trailing end in soft light
    // (where the two blend cleanly), the sparks in flat themes and the colour the glints cool to. The hot core, which a
    // list's third colour takes, is the edge, the blade's tip and the sparks' hot heads in soft light, and the glints
    // as they appear. Flat themes paint the blade in the main colour alone, since a flat blend of two far-apart colours
    // turns to mud. No part paints the theme's contrast colour (accent): on a slash it read as stray dots of another
    // effect.
    //
    // A part given colours of its own (one colour, a list or stops, alone or on top of a recolour of the whole effect:
    // fx.recoloured(part, true)) is painted in its first colour wherever it would paint the hot core, which one colour
    // makes nearly white, and in its second where it would cool: so it shows as the colour asked along most of it, and
    // each colour of a list of its own is seen. Each part then paints, from its start to its end:
    //   blade   soft: second, main, main (else second, main, core); flat: main alone, as ever
    //   edge    second, main, main, main: the start of the swing only, early on (else main, core, core)
    //   sparks  main, main, second over their life (else core then main in soft light, the second in flat themes)
    //   glints  main, then second (else core, then second)
    const own = (part: string): boolean => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');
    fx.ribbon({
      name: 'blade', dur: BODY, path: arc(() => 0), head, tail, width: bodyWidth,
      color: soft ? ['secondary', 'primary', hot('blade')] : 'primary', alpha: fall(0.7), glow: 0.7, segments: 28,
    });
    // The edge: pale, so over a light backdrop in a theme that inks no outlines (pixel) it rides on a line of the deep
    // colour a little wider than itself, or it would all but vanish into the backdrop.
    const edgePath = arc((u) => 0.31 * bodyWidth(Math.min(1, (u * EDGE) / BODY)));
    const edgeTail = keys([0, 0], [0.35, 0], [1, 1]);
    const edgeWidth = (extra: number) => keys([0, w * 0.22 + extra], [0.45, w * 0.22 + extra], [0.85, 0]);
    if (!soft && fx.look.outline <= 0 && fx.look.backdrop === 'light') {
      fx.ribbon({ name: 'edge', dur: EDGE, path: edgePath, head, tail: edgeTail, width: edgeWidth(0.05 + 0.08 * w), color: 'secondary', alpha: fall(0.65), glow: 0, segments: 28 });
    }
    fx.ribbon({
      name: 'edge', dur: EDGE, path: edgePath, head, tail: edgeTail, width: edgeWidth(0),
      color: own('edge') ? ['secondary', 'primary', 'primary', 'primary'] : ['primary', 'core', 'core'], alpha: fall(0.65), glow: 1, segments: 28,
    });

    // Sparks and glints are shed from the path behind the blade's leading end, never ahead of it: the path is cut
    // into short pieces at the blade's own (hooked) radius, and each piece sheds its share from when the leading end
    // has passed it until it passes the next. The leading end (outQuint over the body's time) reaches place s at:
    const reached = (s: number): number => BODY * (1 - (1 - Math.min(s, 0.96)) ** 0.2);
    const pieces = Array.from({ length: PIECES }, (_, i) => {
      const s0 = i / PIECES;
      const s1 = (i + 1) / PIECES;
      const at = reached(s1);
      return { from: lerp(a0, a1, s0), to: lerp(a0, a1, s1), at, emit: Math.max(0.02, reached(s1 + 1 / PIECES) - at), hooked: hook((s0 + s1) / 2) };
    });
    /** Piece i's share of `total` particles, rounded so that the shares add up. */
    const share = (total: number, i: number): number => Math.round((total * (i + 1)) / PIECES) - Math.round((total * i) / PIECES);

    // Sparks fly a distance in proportion to the swing, their size follows the reach and the blade's width gently,
    // and their number follows the length of the blade's path (a little denser on short ones), so a short, small or
    // thin swing stays a slash rather than a spark spray. They stretch along their flight as far as the shape they
    // are drawn as allows, less in flat themes, where an inked spark born on the blade would stand on it like a thorn,
    // and not at all in pixel themes, where a stretched block is a strip; flat themes draw them a little bigger instead,
    // as chips. They leave from the blade's outer edge and slow quickly, keeping the hot fringe close to the
    // moving edge even with a wide swing. At full fling, the longest flight is about 0.53 of the reach.
    const k = reach / 1.3;
    const ks = Math.sqrt(k) * Math.min(1.25, Math.max(0.6, Math.sqrt(w / 0.55)));
    const along = ((reach * sweep) / 3.25) ** 0.7;
    const fling = fx.p.fling;
    const stretch = pixel ? 0 : (STRETCH[fx.look.sprites.spark] ?? 0) * (soft ? 1 : FLAT_STRETCH);
    const sparks = Math.max(3, Math.round(fx.p.sparks * along));
    const glints = Math.max(2, Math.round(fx.p.glints * along));
    pieces.forEach((p, i) => {
      const n = share(sparks, i);
      if (n === 0) return;
      const last = Math.max(0.1, gone - p.at - p.emit);
      fx.sprites({
        name: 'sparks', sprite: 'spark', count: n * fx.intensity, at: p.at, emit: p.emit, life: [Math.min(0.14, last * 0.6), Math.min(0.3, last)],
        from: { shape: 'arc', r: reach * p.hooked + 0.4 * w, a0: p.from, a1: p.to }, spread: fx.p.spread,
        speed: [2 * k * fling, 6 * k * fling], drag: 14, size: pixel ? [0.035 * ks, 0.055 * ks] : soft ? [0.045 * ks, 0.08 * ks] : [0.065 * ks, 0.11 * ks],
        aspect: [1 + 1.5 * stretch, 1 + 3.5 * stretch], sizeOver: fall(0.3), color: own('sparks') ? ['primary', 'primary', 'secondary'] : soft ? ['core', 'primary'] : 'secondary', glow: 1,
      });
    });
    // Glints twinkle along the path just after the blade has passed: they swell in, drift outward and shrink away.
    // Their size follows the reach, so a big swing leaves big glints. Soft light draws a glint as a thin star of
    // light, which needs to be larger to read as much as a flat theme's solid one.
    // Flat themes, where the second colour has no blend to show in, cool them to it sooner.
    const gs = Math.sqrt(k) * (soft ? 1.9 : 1);
    pieces.forEach((p, i) => {
      const n = share(glints, i);
      if (n === 0) return;
      const at = p.at + 0.03;
      const last = Math.max(0.08, gone - at - p.emit);
      fx.sprites({
        name: 'glints', sprite: 'flare', count: n * fx.intensity, at, emit: p.emit, life: [Math.min(0.15, last * 0.65), Math.min(0.24, last)],
        from: { shape: 'arc', r: reach * 1.05 * p.hooked, a0: p.from, a1: p.to }, speed: [0.6 * k, 1.6 * k], drag: 3,
        size: [0.06 * gs, 0.11 * gs], sizeOver: keys([0, 0.3], [0.2, 1], [0.55, 0.8], [1, 0]), color: soft ? [hot('glints'), 'secondary'] : [hot('glints'), 'secondary', 'secondary'], glow: 0.8,
      });
    });

    // No camera shake: this plays on the swing, hit or miss. The impact effect the game plays on contact carries it.
    fx.sound('slash');
  },
});
