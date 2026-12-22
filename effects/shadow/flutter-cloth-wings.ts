import { defineEffect, type Fx, TAU } from '../../core/index.ts';
import { clothWings } from '../../shapes/shadow-flutter-cloth-wings.ts';

type Param = 'span' | 'depth' | 'sweep' | 'beats' | 'lift' | 'flutter' | 'folds' | 'trim';

function build(fx: Fx<Param>) {
  const { span, depth, sweep, beats, lift, flutter, folds, trim } = fx.p as Record<Param, number>;
  const motion = fx.reduced ? 0.15 : 1;
  const rate = fx.reduced ? 1 : Math.round(beats);
  const size = Math.sqrt(fx.intensity);
  const layer = {
    dur: fx.duration, glow: 0, size: [span * size, 1.85 * size],
    close: { size: (u: number) => Math.max(0, 1 - 1.22 * u) ** 2 },
  } as const;
  const cloth = {
    phase: fx.rand.range(0, TAU), motion, depth, sweep, folds, trim,
    beat: (u: number) => TAU * rate * u,
    wave: (u: number) => TAU * (rate + 1) * u,
    strokeSize: lift * motion, ripple: flutter * motion,
  };
  // Sweep left and right panels symmetrically back from the shoulders into a 3D V-dihedral.
  for (const side of [-1, 1] as const) {
    const facing = [side * 0.52, 0.2, 1] as const;
    fx.shape(clothWings, { ...layer, name: 'panels', facing, pos: [0, 0, 0], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...cloth, side, dyed: fx.recoloured('panels') ? 1 : 0 } });
    fx.shape(clothWings, { ...layer, name: 'folds', facing, pos: [0, 0, 0.012], color: 'accent', color2: 'primary',
      p: { ...cloth, side, part: 1, dyed: fx.recoloured('folds') ? 1 : 0 } });
    fx.shape(clothWings, { ...layer, name: 'binding', facing, pos: [0, 0, 0.022], color: 'accent', color2: 'primary',
      p: { ...cloth, side, part: 2 } });
  }
  fx.sound('whoosh', { loop: true, volume: 0.11, pitch: 0.86 });
}

export default defineEffect({
  id: 'shadow.flutter-cloth-wings', category: 'shadow', title: 'Fluttering dark fabric wings',
  use: 'Anchor the two billowing cloth wings between a gliding character’s shoulders and stop them on landing.',
  find: {
    en: ['fluttering dark fabric wings', 'flapping black cloth wings', 'billowing cape wings', 'shadow silk glider', 'rippling wing panels'],
    zh: ['飘动的黑布翅膀', '暗色布翼扇动', '披风双翼', '暗影丝绸滑翔翼', '随风起伏的布翼'],
  },
  events: ['buff.speed'], kind: 'strips', objects: [], elemental: true,
  timing: 'loop', duration: 2, release: 0.55, extent: 2.55, extentMax: 3.3,
  params: {
    span: { default: 2.55, min: 1.85, max: 3.3, about: 'Reach of each cloth wing from the shoulder in units.' },
    depth: { default: 0.72, min: 0.45, max: 0.83, about: 'Amount of loose cloth hanging below the leading seam.' },
    sweep: { default: 0.48, min: 0.29, max: 0.57, about: 'Resting upsweep of the outer corners.' },
    beats: { default: 3, min: 1, max: 5, about: 'Whole wing beats in each two-second cycle.' },
    lift: { default: 0.24, min: 0.075, max: 0.29, about: 'Travel of the tips above and below their resting height.' },
    flutter: { default: 0.115, min: 0.03, max: 0.15, about: 'Strength of the travelling ripples along the hem.' },
    folds: { default: 3.7, min: 2, max: 6, about: 'Number of gathered folds across each panel.' },
    trim: { default: 0.024, min: 0.012, max: 0.05, about: 'Width of the contrasting binding along both edges.' },
  },
  variants: {
    mourningVeil: { about: 'Deep violet velvet hangs in slow, heavy folds for a solemn descent.',
      colors: ['#584370', '#17132b', '#c7b2e2'], params: { depth: 0.83, beats: 1, folds: 2.4, lift: 0.1, sweep: 0.32 } },
    crimsonPennants: { about: 'Short scarlet panels whip quickly with a thick gold border.',
      colors: ['#db2548', '#490b31', '#ffcc70'], params: { span: 1.9, trim: 0.048, beats: 5, flutter: 0.15, folds: 5.6 } },
    glider: { about: 'Long narrow sails stretch taut for a steady glide.',
      params: { span: 3.25, depth: 0.45, lift: 0.075, flutter: 0.04, beats: 2, sweep: 0.3 }, parts: { folds: { off: true } } },
  },
  build, reduced: build,
});
