import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sheddingCurtain } from '../../shapes/shedding-curtain.ts';

type Params = 'span' | 'height' | 'folds' | 'wave' | 'rays' | 'lean' | 'rate' | 'gravity' | 'cone' | 'size';

/** Half-height of the curtain quad at scale 1; the hem sits at HEM_Y of it. */
const H = 3.7;
const HEM_Y = -0.42;
/** How far the folded hem rises and falls across the curtain, in uv units, with the side slant. */
const HEM_SLOPE = 0.13;

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function aurora(fx: Fx<Params>, calm: boolean): void {
  const { span, height, folds, wave, rays, lean, rate, gravity, cone, size: grain } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const coarse = fx.look.theme.pixel > 0;
  const phase = TAU * fx.rand.next();
  // Fast out, slow settle is for bursts; the curtain turn is steady, with a breathing speed on the sky.
  const turn = (u: number) => (calm ? 0.09 * Math.sin(TAU * u) : TAU * u + 0.34 * Math.sin(TAU * u));
  // A standing curtain fades over the release; flat themes have no see-through paint, so they draw it away by shrinking.
  const close = flat
    ? {
      p: { reach: keys([0, 1], [0.38, 0.44], [0.65, 0]) },
      size: keys([0, 1], [0.23, 0.94], [0.5, 0.48], [0.66, 0]),
    }
    : { alpha: keys([0, 1], [0.42, 0.28], [0.82, 0]) };
  const closeSpark = flat ? { size: keys([0, 1], [0.33, 0], [1, 0]) } : { alpha: keys([0, 1], [0.5, 0], [1, 0]) };

  const curtainSize = [span * k, H * k] as const;
  const common = { phase, turn, folds, wave, rays, lean, height, flat: flat ? 1 : 0 };
  // The far bank folds against the near one, so the two weave past each other like distant and close drapery.
  fx.shape(sheddingCurtain, {
    name: 'farVeil', size: curtainSize, close, color: 'accent', color2: 'secondary',
    color3: fx.recoloured('farVeil') ? 'primary' : 'good',
    alpha: flat ? 1 : 0.63, glow: 0.65,
    p: {
      ...common, phase: phase + 2.1, turn: (u: number) => -turn(u), depth: 1,
      folds: 0.74 * folds, wave: 0.76 * wave, height: 0.84 * height,
    },
  });
  const painted = fx.recoloured('curtain');
  fx.shape(sheddingCurtain, {
    name: 'curtain', size: curtainSize, close,
    color: painted ? 'primary' : 'good',
    color2: painted ? 'secondary' : flat ? 'good' : 'primary',
    color3: painted || flat ? 'accent' : 'secondary',
    glow: 0.78, p: common,
  });
  fx.shape(sheddingCurtain, {
    name: 'fringe', size: curtainSize, close,
    color: fx.recoloured('fringe') ? 'primary' : 'good',
    color2: 'core', glow: 0.86,
    p: { ...common, hem: 1 },
  });

  // Shed sparkles and larger star glints peel off together along the rippling hem in five 3D emitters.
  // Each emitter has a planar footprint (box or disc) for screen hosts and a sphere at its own depth for floor views.
  const hemHalf = H * k * (wave + 0.14);
  const open = fade(0.1, 0.35);
  const glintRate = rate * 0.24;
  const sheds = 5;
  const depths = [-0.55, 0.32, -0.12, 0.58, -0.34];
  const twist = calm || coarse ? 0 : 1;
  for (let i = 0; i < sheds; i += 1) {
    const xn = -0.78 + (i * 1.56) / (sheds - 1);
    const x = xn * span * k;
    const y = (HEM_Y + HEM_SLOPE * xn) * H * k;
    const z = (depths[i] ?? 0) * k;
    fx.sprites({
      name: 'sparkles', sprite: 'mote',
      rate: (rate / sheds) * fx.intensity,
      life: [0.75, 1.5],
      from: { shape: 'box', at: [x, y], w: 0.46 * span * k, h: 2 * hemHalf },
      flight: { from3d: { shape: 'sphere', at: [x, y, z], r: 0.62 * k }, dragZ: 0.5, flowZ: 0.16 },
      dir: -Math.PI / 2,
      spread: cone,
      speed: [0.3, 1.45],
      gravity,
      drag: 0.55,
      size: [0.08 * grain * k, 0.14 * grain * k],
      color: ['core', 'primary', 'accent', 'secondary'],
      alphaOver: open,
      glow: 1,
      close: closeSpark,
      each(spark) {
        const flash = 0.5 + 0.5 * Math.cos(TAU * (spark.u * 2.4 + spark.r[0]));
        spark.size *= 0.62 + 0.46 * flash;
        spark.alpha *= 0.55 + 0.45 * flash;
      },
    });
    fx.sprites({
      name: 'glints', sprite: 'flare',
      rate: (glintRate / sheds) * fx.intensity,
      life: [0.75, 1.5],
      from: { shape: 'disc', at: [x, y], r: 0.4 * k },
      flight: { from3d: { shape: 'sphere', at: [x, y, z], r: 0.46 * k }, dragZ: 0.55, flowZ: 0.16 },
      dir: -Math.PI / 2,
      spread: cone * 0.92,
      speed: [0.3, 1.5],
      gravity: gravity * 1.08,
      drag: 0.45,
      size: [0.15 * grain * k, 0.26 * grain * k],
      rot: [-0.35 * twist, 0.35 * twist],
      spin: [-1.1 * twist, 1.1 * twist],
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: fade(0.1, 0.4),
      glow: 1,
      close: closeSpark,
      each(spark) {
        const flash = 0.5 + 0.5 * Math.cos(TAU * (spark.u * 2.2 + spark.r[0]));
        spark.size *= 0.62 + 0.5 * flash;
        spark.alpha *= 0.68 + 0.32 * flash;
      },
    });
  }

  fx.sound('portal', { loop: true, pitch: 0.7, volume: 0.1 });
}

export default defineEffect({
  id: 'light.aurora-shedding-sparkles',
  title: 'Aurora shedding sparkles',
  category: 'light',
  use: 'Hang in the night sky above the horizon for waving aurora curtains that shed twinkling sparkles down toward the ground.',
  find: {
    en: ['northern lights shedding sparkles', 'aurora shedding sparkles', 'northern lights with falling sparkles',
      'aurora dropping glitter', 'sparkling polar lights', 'aurora sparkle shower', 'falling sparkles from northern lights'],
    zh: ['北极光洒落闪烁星光', '极光飘落星光', '北极光掉落火花', '极光落星', '闪烁的极光'],
  },
  events: ['weather.storm'],
  timing: 'loop', duration: 3, attack: 0.5, release: 0.9,
  center: [0, -0.9], extent: 6, extentMax: 8.1,
  kind: 'spray', objects: [],
  params: {
    span: { default: 4.6, min: 3, max: 6.2, about: 'Half the width of the aurora curtain in world units.' },
    height: { default: 1.1, min: 0.55, max: 1.45, about: 'How far the rays climb above the lower hem.' },
    folds: { default: 2.2, min: 0.8, max: 3.4, about: 'Number of broad folds across the curtain.' },
    wave: { default: 0.24, min: 0.08, max: 0.36, about: 'Vertical swing of the ripples along the hem.' },
    rays: { default: 46, min: 14, max: 80, about: 'Density of fine rays running through the folds.' },
    lean: { default: 0.09, min: -0.22, max: 0.26, about: 'Sideways slant of the rays, negative to lean left.' },
    rate: { default: 120, min: 30, max: 240, about: 'Sparkles shed from the curtain each second.' },
    gravity: { default: 2.2, min: 1, max: 3.4, about: 'Downward pull on the shed sparkles.' },
    cone: { default: 2.6, min: 0.6, max: 3.4, about: 'Width of the fan the shed sparkles leave in, in radians.' },
    size: { default: 1, min: 0.6, max: 1.5, about: 'Size of the shed sparkles.' },
  },
  variants: {
    emerald: {
      about: 'Emerald curtains with violet tips pour a dense shower of bright falling sparkles.',
      colors: ['#38f590', '#219eb1', '#9667ff', '#f2fff8'],
      params: { folds: 1.4, height: 1.18, rays: 58, rate: 160, size: 1.12, wave: 0.28 }, speed: 0.8,
    },
    roseStorm: {
      about: 'Rose and indigo folds race the sky and fling embers down in a fast magnetic storm.',
      colors: ['#ff538a', '#9035d6', '#6092ff', '#ffe9f1'],
      params: { folds: 3, wave: 0.32, cone: 3.2, gravity: 2.6, lean: -0.18, rate: 140 }, speed: 1.45,
    },
    duskVeil: {
      about: 'A low, still blue veil drifts sparse glitter slowly down a quiet twilight sky.',
      colors: ['#5cd6ff', '#514dc0', '#e798fd', '#eef8ff'],
      params: { height: 0.62, wave: 0.11, rays: 20, rate: 48, gravity: 1, size: 0.72, cone: 1.4 },
      parts: { fringe: { off: true } }, speed: 0.55,
    },
    starCascade: {
      about: 'A wide, tall curtain over a tight cascade of oversized star sparkles.',
      colors: ['#a7ff5c', '#2fa89b', '#ffe066', '#fffbe8'],
      params: { span: 5.6, height: 1.3, folds: 2.8, size: 1.45, rate: 72, cone: 1.1 }, speed: 1.1,
    },
  },
  build(fx) { aurora(fx, false); },
  reduced(fx) { aurora(fx, true); },
});
