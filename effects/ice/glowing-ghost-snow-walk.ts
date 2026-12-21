import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { snowGhostWalker, snowPrintTrail } from '../../shapes/glowing-ghost-snow-walk.ts';

type Param = 'size' | 'steps' | 'strideTime' | 'prints' | 'snow' | 'gust' | 'trail' | 'aura';

/** Ground line of the walk in effect units (feet stand on y = 0). */
const GROUND = 0;
const DURATION = 2.6;

function walk(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.55 : 1;
  const H = p.size * k; // figure height in units (half-height of its quad is H)
  const steps = Math.max(1, Math.round(p.steps));
  const reach = 0.34 * (calm ? 0.55 : 1); // half stride in half-height units
  const quadY = 1.04; // quad half-height over H
  const stepLen = 2 * reach * quadY * H * 0.98; // distance the body covers per footfall so planted feet hold
  const travel = stepLen * Math.max(0.5, steps - 0.5);
  const phase0 = fx.rand.next();
  // Footfall timestamps spaced over the walking window (leaving a short settle after the last step).
  const pace = p.strideTime / motion;
  const firstStep = 0.34;
  const lastStep = DURATION - 0.46;
  const stepGap = steps > 1 ? Math.min(pace, (lastStep - firstStep) / (steps - 1)) : 0;
  const endStep = firstStep + stepGap * (steps - 1);

  // Horizontal position: cruise between the eased ends; the planted foot holds while it carries the body.
  const walkStart = firstStep - stepGap * 0.5;
  const walkEnd = endStep + stepGap * 0.5;
  const place = (age: number): number => -travel * 0.45 + travel * ease.smooth(clamp01((age - walkStart) / Math.max(1e-3, walkEnd - walkStart)));
  // One half-cycle (one footfall) lasts stepGap: cycle 0 and 0.5 are footfalls, on alternating feet.
  const cycle = (u: number) => (stepGap > 0 ? (u * DURATION - firstStep) / (2 * stepGap) : 0);
  const enter = (u: number) => ease.outCubic(clamp01(u / 0.1));
  const leave = (u: number) => clamp01((1 - u) / 0.12);
  const shroud = (u: number) => enter(u) * leave(u);

  fx.shape(snowGhostWalker, {
    name: 'ghost',
    dur: DURATION,
    pos: (u) => [place(u * DURATION), GROUND + H * 0.98],
    size: [H * 1.06, H * quadY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.62 : 0.36,
    alpha: (u) => (flat ? 1 : enter(u) * Math.min(1, leave(u) * 1.7)),
    p: {
      cycle,
      stride: reach,
      trail: p.trail,
      gust: p.gust * motion,
      fade: flat ? shroud : 1,
      solid: flat ? 1 : 0,
    },
  });

  // The luminous pool the spirit throws on the snow beneath it, and a real light for lit hosts.
  if (p.aura > 0) {
    fx.shape(glow, {
      name: 'aura',
      dur: DURATION,
      space: 'ground',
      pos: (u) => [place(u * DURATION), GROUND + 0.04 * H],
      size: [u => H * (0.95 + 0.35 * p.aura) * enter(u) * leave(u), u => H * (0.32 + 0.12 * p.aura) * enter(u) * leave(u)],
      color: 'primary',
      color2: 'accent',
      glow: soft ? 0.9 : 0,
      alpha: (u) => (flat ? 0 : 0.48 * p.aura * enter(u) * leave(u)),
      p: { radius: 0.92, power: 1.7 },
    });
    fx.light({
      name: 'aura',
      dur: DURATION,
      pos: [0, 0.02],
      color: 'primary',
      radius: H * 2.4,
      intensity: (u) => fx.intensity * p.aura * 0.9 * enter(u) * leave(u),
    });
  }

  // Glowing footprints pressed into the snow where each landing foot touches down, one per footfall.
  const printCount = Math.max(2, Math.min(8, Math.round(p.prints)));
  const footfallX = (i: number) => place(Math.min(DURATION, firstStep + stepGap * i)) + 0.5 * stepLen;
  const firstPrintX = footfallX(0);
  const printGap = steps > 1 ? Math.max(0.24 * H, footfallX(1) - firstPrintX) : stepLen;
  const printFront = (u: number) => {
    const age = u * DURATION;
    return Math.min(printCount, Math.max(0, (age - firstStep) / Math.max(1e-4, stepGap) + 1));
  };
  const foot = 0.52 * H; // half-length of one footprint in units
  const printLateral = 0.5 * foot;
  const printSpan = 0.5 * (printCount - 1) * printGap;
  const printHalfH = Math.max(printLateral + foot * 1.05, foot * 1.05) * 1.2;
  fx.shape(snowPrintTrail, {
    name: 'footprints',
    dur: DURATION,
    space: 'ground',
    pos: [firstPrintX + printSpan, GROUND + 0.02],
    size: [printSpan + 1.3 * foot, printHalfH],
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? 0.7 : 0.3,
    alpha: (u) => (flat ? 1 : Math.min(1, leave(u) * 2.4) * 0.95),
    p: {
      count: printCount,
      front: printFront,
      cool: Math.max(2.2, (DURATION - firstStep) / Math.max(0.2, stepGap)),
      gap: printGap,
      lateral: printLateral,
      foot,
      fade: (u) => (flat ? 1 : Math.min(1, leave(u) * 2.4)),
      solid: flat ? 1 : 0,
    },
  });

  // Kicked-up snow: cold motes thrown up at each footfall, falling back under real gravity.
  if (p.snow > 0) {
    const kicks = Math.max(1, Math.min(6, steps - 1));
    const perKick = Math.max(3, Math.round((p.snow * 7 * Math.sqrt(fx.intensity)) / Math.sqrt(kicks)));
    for (let i = 0; i < kicks; i++) {
      const at = firstStep + stepGap * (steps > 1 ? (i * (steps - 1)) / Math.max(1, kicks) : 0);
      const fxAt = place(Math.min(DURATION, at));
      const side = i % 2 ? 1 : -1;
      const life = Math.min(0.95, DURATION - at - 0.02);
      if (life >= 0.12) fx.sprites({
        name: 'snowKick',
        sprite: 'mote',
        at,
        count: perKick,
        emit: 0.04,
        life: [life * 0.5, life],
        from: { shape: 'box', w: 0.34 * H, h: 0.04, at: [fxAt + side * 0.06 * H, GROUND + 0.02] },
        dir: Math.PI / 2 - side * 0.45,
        spread: 0.85,
        speed: [0.5 * H, 1.5 * H],
        gravity: 3.6 * H,
        drag: 0.9,
        size: [0.035 * H, 0.075 * H],
        sizeOver: keys([0, 0.15], [0.5, 1], [0.75, 0.7], [1, 0]),
        alphaOver: fade(0.08, 0.4),
        color: ['core', 'primary', 'secondary'],
        glow: 0.85,
      });
    }
    // Loose snow drifting down over the whole path, as real falling specks.
    const flakes = Math.max(5, Math.round(p.snow * 8 * Math.sqrt(fx.intensity)));
    fx.sprites({
      name: 'snowfall',
      sprite: 'mote',
      count: flakes,
      emit: 1.5,
      life: [0.7, 1.5],
      from: { shape: 'box', w: travel * 1.15, h: 0.2 * H, at: [place(DURATION * 0.5), GROUND + H * 1.1] },
      dir: -Math.PI / 2,
      spread: 0.3,
      speed: [0.15 * H, 0.5 * H],
      gravity: 0.9 * H,
      drag: 0.2,
      wobble: { amp: 0.04 * H, freq: 1.1 },
      size: [0.03 * H, 0.058 * H],
      sizeOver: keys([0, 0.2], [0.4, 1], [0.8, 0.75], [1, 0]),
      alphaOver: fade(0.14, 0.42),
      color: ['accent', 'primary', 'core'],
      glow: 0.6,
    });
  }

  // Footfall sounds, on the steps the walker actually takes.
  for (let i = 0; i < steps; i++) {
    const at = firstStep + stepGap * i;
    if (at < DURATION - 0.1) fx.sound('step', { at, pitch: 1.02 + 0.08 * ((i % 2) ? 1 : -1), volume: 0.16 });
  }
  fx.sound('wind', { at: 0.1, pitch: 0.82, volume: 0.12 });
}

export default defineEffect({
  id: 'ice.glowing-ghost-snow-walk',
  title: 'Glowing ghost walking on snow',
  category: 'ice',
  kind: 'figure',
  objects: [],
  elemental: true,
  use: 'Place on a snowfield where a luminous hooded spirit strides across the snow, leaving glowing footprints and kicked-up snow.',
  find: {
    en: ['glowing ghost walking on snow', 'luminous spirit striding in snow', 'ghost walk snow footprints', 'spectral walker on snow', 'winter ghost crossing'],
    zh: ['雪地行走的发光幽灵', '雪地上的幽灵', '发光的幽灵走过雪地', '雪原亡灵', '雪地幽灵脚印'],
  },
  events: ['spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.85],
  extent: 2.9,
  extentMax: 6.2,
  params: {
    size: { default: 1.05, min: 0.6, max: 1.4, about: 'Height of the luminous walker in effect units.' },
    steps: { default: 5, min: 2, max: 8, about: 'Number of visible strides the spirit takes across the snow.' },
    strideTime: { default: 0.62, min: 0.36, max: 0.95, about: 'Seconds one leg cycle lasts; smaller gives quicker, shorter steps.' },
    prints: { default: 5, min: 2, max: 8, about: 'How many glowing footprints remain in the snow behind the walker.' },
    snow: { default: 1, min: 0, max: 2, about: 'Amount of snow kicked up at each step and drifting in the air; 0 for none.' },
    gust: { default: 1, min: 0, max: 2, about: 'Strength of the wind that drags the robe and sways the trailing wisps; 0 for none.' },
    trail: { default: 1, min: 0.2, max: 1.8, about: 'How far the robe hem and wisps stream behind the spirit.' },
    aura: { default: 1, min: 0, max: 1.6, about: 'Brightness and reach of the cold glow the spirit throws on the snow; 0 for none.' },
  },
  variants: {
    smallWisp: {
      about: 'A small quick spirit flits across with short steps, a cool blue sheen and just a few footprints.',
      colors: ['#7fdcff', '#1f5fc4', '#eafcff'], scale: 0.95, speed: 1.2, params: { size: 1.02, steps: 7, prints: 5, snow: 1.2, aura: 1.0 },
    },
    heavyShade: {
      about: 'A large slow phantom in deep violet takes long heavy strides with many footprints and thick drifting snow.',
      colors: ['#b489ff', '#4d2a91', '#efe4ff'], speed: 0.78, params: { size: 1.2, steps: 4, prints: 8, snow: 1.7, trail: 1.5, gust: 1.4 },
    },
    blizzard: {
      about: 'An icy cyan spirit is half lost in a blizzard of snow, its footprints blowing wide and its glow faint.',
      colors: ['#c9f6ff', '#2f8fd0', '#ffffff'], params: { snow: 2, gust: 2, trail: 1.7, aura: 0.6, prints: 6 },
      parts: { footprints: { opacity: 0.85 } },
    },
  },
  build(fx) {
    walk(fx, false);
  },
  reduced(fx) {
    walk(fx, true);
  },
});
