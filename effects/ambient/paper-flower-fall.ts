import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paperFlower } from '../../shapes/paper-flower-fall.ts';

type Controls = 'count' | 'size' | 'area' | 'fall' | 'unfold' | 'petalCount' | 'sway' | 'spin' | 'scatter';

// Four seconds: a whole number of drawings in every stepped theme (60 at 15 fps, 48 at 12 fps).
const PERIOD = 4;

/** Shared builder for the normal and the calm reduced-motion version. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { count, size, area, fall, unfold, petalCount, sway, spin, scatter } = fx.p as Record<Controls, number>;
  const petals = Math.max(3, Math.round(petalCount));
  const k = Math.pow(fx.intensity, 0.25);
  const blossomScale = size * k;
  const hw = area * 0.5;
  const hh = fall * 0.5;
  const swayAmp = sway * (calm ? 0.28 : 1);
  const spinAmp = spin * (calm ? 0.12 : 1);
  // Every standing layer shrinks cleanly shut over the release, so flat themes leave no ghost.
  const close = { size: (u: number) => 1 - ease.smooth(clamp01(u / 0.86)) };
  const sizeOver = keys([0, 0.8], [0.18, 1], [0.78, 1], [1, 0.36]);

  // Paper blossoms drift down through the air: each starts as a folded bud above the frame and opens as it falls.
  // Counts are capped so intensity 3 never runs past the draw-item budget.
  const blossoms = Math.min(12, Math.max(1, Math.round(count * Math.sqrt(fx.intensity))));
  const phase0 = fx.rand.next();
  const flowers = Array.from({ length: blossoms }, (_, i) => ({
    phase: (phase0 + (i + fx.rand.range(0.12, 0.88)) / blossoms) % 1,
    x0: fx.rand.range(-0.78, 0.78) * hw,
    depth: fx.rand.range(-1, 1),
    varSize: fx.rand.range(0.9, 1.12),
    swayF: fx.rand.range(1.05, 1.55),
    swayP: fx.rand.next(),
    spinF: fx.rand.range(0.72, 1.2),
    spinP: fx.rand.next(),
    rockP: fx.rand.next(),
    rotP: fx.rand.next(),
    lean: fx.rand.range(-0.35, 0.35),
    twist: fx.rand.range(0.08, 0.2),
  }));
  // Far blossoms draw first, then nearer ones in front of them.
  flowers.sort((a, b) => a.depth - b.depth);

  for (const f of flowers) {
    const depthScale = 0.86 + 0.24 * (0.5 + 0.5 * f.depth);
    const scaleF = blossomScale * f.varSize * depthScale;
    const pOf = (u: number): number => {
      const t = u + f.phase;
      return t - Math.floor(t);
    };
    const env = (p: number): number => ease.smooth(clamp01(p / 0.1)) * ease.smooth(clamp01((1 - p) / 0.15));
    const open = (u: number): number => ease.smooth(clamp01((pOf(u) - 0.08) / unfold));
    const rock = (u: number): number => Math.sin(TAU * (spinAmp * 0.8 * f.spinF * pOf(u) + f.rockP));
    const tumble = (u: number): number => Math.cos(TAU * (spinAmp * 0.55 * f.spinF * pOf(u) + f.spinP));
    const width = (u: number): number => {
      const p = pOf(u);
      return scaleF * env(p) * (0.72 + 0.28 * open(u)) * (0.8 + 0.2 * Math.abs(tumble(u)));
    };
    const height = (u: number): number => {
      const p = pOf(u);
      return scaleF * env(p) * (0.72 + 0.28 * open(u)) * (0.84 + 0.16 * Math.abs(rock(u)));
    };
    fx.shape(paperFlower, {
      name: 'blossoms', dur: PERIOD, close,
      pos: (u: number) => {
        const p = pOf(u);
        return [
          f.x0 + swayAmp * Math.sin(TAU * (f.swayF * p + f.swayP)),
          hh - 2 * hh * p + 0.055 * scaleF * Math.cos(TAU * (f.swayF * p + f.swayP)),
        ];
      },
      size: [width, height],
      rot: (u: number) => f.rotP * 0.6 + f.lean * pOf(u) + 0.34 * rock(u) + 0.12 * Math.sin(TAU * (f.swayF * pOf(u) + f.rotP)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16,
      p: { open, petals, twist: f.twist },
    });
  }

  // Loose paper petals shed from the unfolding blossoms, drifting down through a wide 3D volume.
  fx.field({
    name: 'petals', sprite: 'diamond', rate: Math.max(1, scatter * fx.intensity),
    life: [1.2, 2],
    from: { shape: 'box', w: area * 0.94, h: 0.6, at: [0, hh - 0.5] },
    from3d: { shape: 'box', w: area * 0.94, h: 0.6, d: 2.2, at: [0, hh - 0.5, 0.2] },
    dir: -Math.PI / 2, spread: 1.1,
    speed: [0.12, 0.5], gravity: 1.35, drag: 1.5, gravityZ: 0.12,
    flow: { strength: 0.42, z: 0.22, scale: 0.85, scroll: 0.55 },
    size: [0.075 * k, 0.135 * k], sizeOver: keys([0, 0], [0.16, 1], [0.8, 1], [1, 0.4]),
    aspect: [0.55, 0.9], rot: [-Math.PI, Math.PI], spin: [-2.8, 2.8],
    alphaOver: fade(0.12, 0.35), color: ['core', 'primary', 'secondary', 'accent'], glow: 0.22,
    close,
  });

  // Tiny paper dust and fibre motes drifting through the whole fall, catching the light.
  fx.field({
    name: 'motes', sprite: 'mote', rate: Math.max(1, 8 * count * fx.intensity),
    life: [1, 2],
    from: { shape: 'box', w: area, h: fall * 0.9, at: [0, 0] },
    from3d: { shape: 'box', w: area, h: fall * 0.9, d: 2.6, at: [0, 0, 0] },
    dir: -Math.PI / 2, spread: 0.9,
    speed: [0.03, 0.18], gravity: 0.28, drag: 1, gravityZ: 0.06,
    flow: { strength: 0.5, z: 0.25, scale: 0.9, scroll: 0.6 },
    size: [0.06 * k, 0.095 * k], sizeOver,
    aspect: [0.75, 1.25], spin: [-2.4, 2.4],
    alphaOver: fade(0.2, 0.45), color: ['core', 'accent', 'primary'], glow: 0.85,
    close,
  });

  // Soft breeze that stops cleanly when the effect stops.
  fx.sound('wind', { loop: true, pitch: 1.42, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.paper-flower-fall', category: 'ambient', title: 'Unfolding paper flower fall',
  use: 'Paper blossoms tumble down and unfold from folded buds into open flowers: play it across a drifting scene and stop it when the scene ends.',
  find: {
    en: ['unfolding paper flower falling', 'paper blossom drifting down', 'origami flower unfurling', 'folded paper petals fluttering down', 'unfold a paper lotus in the air'],
    zh: ['飘落的折纸花', '纸花展开飘落', '折纸花朵飘落绽放', '纸上花朵飘落'],
  },
  events: ['ambient.dust'], kind: 'motes', objects: [],
  timing: 'loop', duration: PERIOD, attack: 0.18, release: 1,
  extent: 4, extentMax: 5.7,
  params: {
    count: { default: 5, min: 2, max: 8, about: 'Number of paper flowers drifting down at once.' },
    size: { default: 0.95, min: 0.6, max: 1.15, about: 'Half-size of each paper blossom in units.' },
    area: { default: 5.6, min: 3.6, max: 8, about: 'Width of the drifting fall in units.' },
    fall: { default: 5.6, min: 4.2, max: 8, about: 'Height of the falling drift in units.' },
    unfold: { default: 0.42, min: 0.18, max: 0.75, about: 'Share of each fall during which petals open from a folded bud.' },
    petalCount: { default: 6, min: 5, max: 8, about: 'Number of paper petals around each blossom.' },
    sway: { default: 0.55, min: 0.15, max: 1.1, about: 'Side-to-side sway of each blossom as it falls.' },
    spin: { default: 1, min: 0.25, max: 2.2, about: 'How quickly blossoms rock and turn over as they fall.' },
    scatter: { default: 20, min: 4, max: 36, about: 'Loose paper petals shed per second.' },
  },
  variants: {
    sakura: {
      about: 'Soft pink seven-petal blossoms in a gentle flurry of loose petals.',
      colors: ['#ffc2dd', '#ff7aae', '#fff0f6'], speed: 0.85,
      params: { size: 0.68, petalCount: 7, count: 7, scatter: 28, sway: 0.8, unfold: 0.34 },
    },
    lotus: {
      about: 'A few broad slow golden blossoms opening wide in a calm drift.',
      colors: ['#ffd9a0', '#e07a5f', '#fff3cd'], speed: 0.78,
      params: { size: 1.08, count: 4, area: 6.6, fall: 6.2, unfold: 0.62, sway: 0.35, spin: 0.5, scatter: 8 },
    },
    paperSnow: {
      about: 'Small crisp ice-blue five-petal flowers tumbling fast through a busy paper flurry.',
      colors: ['#cde4ff', '#6d8fd6', '#ffffff'], speed: 1.2,
      params: { petalCount: 5, size: 0.72, count: 8, spin: 2, scatter: 34, unfold: 0.3, sway: 0.4 },
    },
    festival: {
      about: 'Warm gold and red blossoms opening quickly for a bright celebration fall without paper dust.',
      colors: ['#ffd166', '#e85d75', '#fff4d6'], speed: 1.1,
      params: { size: 0.95, count: 6, unfold: 0.26, scatter: 24, petalCount: 7, spin: 1.5 },
      parts: { motes: { off: true } },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
  reduced(fx) {
    make(fx, true);
  },
});
