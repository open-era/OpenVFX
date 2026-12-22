import { defineEffect, ease, fade, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { sorrelSprout } from '../../shapes/nature-regen-buff-leaf-spiral.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'coilTurns' | 'ribbonWidth' | 'sproutSize' | 'spin' | 'leafCount' | 'glowWarmth' | 'motes';

/** Two-second loop: exact whole frames at both 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 2;
/** Opening unfurl duration in seconds before the seamless loop takes over. */
const OPEN = 0.35;
/** Release duration in seconds after stop(). */
const RELEASE = 0.65;
/** Extra margin around soft rings so outer glow is never clipped by quad edges. */
const ROOM = 1.24;

/** Closing size curve over release (0 at stop, 1 at end): brief lift then clean shrink to 0 before release ends. */
function closeShrink(e: number): number {
  if (e < 0.14) return 1 + 0.1 * ease.out(e / 0.14);
  return 1.1 * (1 - ease.inCubic(Math.min(1, (e - 0.14) / 0.68)));
}

/** Shared builder for full and reduced-motion versions (`calm` holds spin still and softens wobble/motion). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, coilTurns, ribbonWidth, sproutSize, glowWarmth } = fx.p;
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const omega = (TAU * spin) / PERIOD;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  // Unrecoloured, a sorrel regeneration spiral stays lush healing green (`good`) with warm sunlit `core` highlights;
  // when a game gives colours (for the whole effect or one part), `secondary` and `accent` take substantial shares so
  // every colour of a 2- or 3-colour list is clearly seen across neon, toon and pixel.
  const hot: Role = onDark ? 'core' : 'good';
  const own = (part: string, role: Role): Role => (fx.recoloured(part) ? role : 'good');
  const partHot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : hot);

  // One smooth breathing pulse per full loop turn (0 at u = 0 and u = 1, 1 at u = 0.5).
  const turnBreath = pulse(1);
  const introAlpha = flat ? 1 : fade(0.1, 0);
  const shrinkParticle = { size: keys([0, 1], [0.35, 0]) };
  const closeFlatClean = (e: number): number => {
    const v = closeShrink(e);
    return flat && v < 0.28 ? 0 : v;
  };

  // Spiral ribbon path: `strand` (0 or 1) creates two graceful opposing leaf ribbons winding outward around the
  // central sorrel sprout. Rotating by `spin * u` whole turns guarantees exact seamless wrapping at u = 0 and u = 1.
  const outerR = Math.max(radius, sproutSize * 1.15);
  const segs = Math.min(72, Math.round(24 * coilTurns + 14));
  const spiralPath = (strand: number, intro: boolean) => (s: number, u: number): Vec2 => {
    const rotTurns = intro
      ? spin * (u - 1) * (OPEN / PERIOD) - 0.22 * (1 - u) ** 2
      : spin * u;
    const ang = strand * Math.PI + s * TAU * coilTurns + TAU * rotTurns;
    const r = lerp(sproutSize * 0.34, outerR, s);
    return [Math.cos(ang) * r, Math.sin(ang) * r];
  };

  // ---- 1. Warm turn-glow pulse behind the sprout and spiral (once per full loop turn).
  const pulseR = radius * (0.94 + 0.14 * glowWarmth) * Math.min(k, 1.25);
  const pulseCol = own('pulse', 'secondary');
  const pulseCol2 = fx.recoloured('pulse') ? 'accent' : partHot('pulse');
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulse', at: OPEN, dur: PERIOD, size: pulseR,
      color: pulseCol, color2: pulseCol2, color3: 'secondary', glow: 0,
      p: {
        radius: (u) => 0.24 + 0.68 * ease.outCubic(Math.min(1, Math.max(0, (u - 0.16) / 0.62))),
        width: keys([0, 0], [0.16, 0], [0.22, Math.min(0.16, 0.095 * glowWarmth)], [0.74, 0]),
      },
      close: { size: closeFlatClean },
    });
  } else {
    fx.shape(glow, {
      name: 'pulse', at: OPEN, dur: PERIOD, size: radius * (0.9 + 0.32 * glowWarmth),
      color: pulseCol, color2: pulseCol2, color3: 'secondary', glow: 1,
      alpha: (u) => (0.1 + 0.36 * Math.min(1.6, glowWarmth) * turnBreath(u)),
      p: { power: 1.7 },
      close: { size: closeShrink, alpha: keys([0, 1], [0.8, 0]) },
    });
    fx.shape(ring, {
      name: 'pulse', at: OPEN, dur: PERIOD, size: pulseR * ROOM,
      color: pulseCol, color2: pulseCol2, color3: 'secondary', glow: 0.9,
      alpha: keys([0, 0], [0.16, 0], [0.3, Math.min(0.88, 0.58 * glowWarmth)], [0.84, 0]),
      p: {
        radius: (u) => (0.2 + 0.72 * ease.outCubic(Math.min(1, Math.max(0, (u - 0.16) / 0.68)))) / ROOM,
        width: ramp(0.11 / ROOM, 0.028 / ROOM, ease.out),
        bloom: 0.85,
      },
      close: { size: closeShrink },
    });
  }

  // ---- 2. Thin spiralling ribbons of soft green leaf winding around the chest sprout.
  const ribW = Math.min(ribbonWidth, radius * 0.26);
  const ribTaper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.7;
  const ribWidthLoop = (u: number): number => ribW * (0.9 + 0.2 * turnBreath(u));
  const rib1Col: Role | readonly Role[] = fx.recoloured('ribbons')
    ? (soft ? ['secondary', 'good', partHot('ribbons')] : ['secondary', 'good'])
    : (soft ? ['good', 'good', partHot('ribbons')] : 'good');
  const rib2Col: Role | readonly Role[] = fx.recoloured('ribbons')
    ? (soft ? ['accent', 'secondary', partHot('ribbons')] : ['accent', 'secondary'])
    : (soft ? ['good', 'good', partHot('ribbons')] : 'good');

  for (let strand = 0; strand < 2; strand += 1) {
    const col = strand === 0 ? rib1Col : rib2Col;
    fx.ribbon({
      name: 'ribbons', loop: false, dur: OPEN, path: spiralPath(strand, true),
      head: ramp(0, 1, ease.outCubic), tail: 0,
      width: (u) => ribW * 0.9 * (0.45 + 0.55 * ease.out(u)),
      taper: ribTaper, color: col, alpha: introAlpha, glow: soft ? 0.68 : 0.1, segments: segs,
    });
    fx.ribbon({
      name: 'ribbons', at: OPEN, dur: PERIOD, path: spiralPath(strand, false),
      head: 1, tail: 0, width: ribWidthLoop,
      taper: ribTaper, color: col, alpha: flat ? 1 : 0.92, glow: soft ? 0.68 : 0.1, segments: segs,
      close: {
        size: closeFlatClean,
        alpha: flat ? (e) => (closeFlatClean(e) <= 0 ? 0 : 1) : keys([0, 1], [0.4, 0.9], [0.82, 0]),
      },
    });
  }

  // ---- 3. Central turning three-leaf sorrel sprout emblem over the target's chest.
  const sproutQuad = sproutSize * (0.94 + 0.06 * Math.min(k, 1.35));
  const sproutRecol = fx.recoloured('sprout') ? 1 : 0;
  const sproutCol2: Role = fx.recoloured('sprout') ? 'secondary' : partHot('sprout');
  const introTurn = (u: number): number => spin * (u - 1) * (OPEN / PERIOD) - 0.22 * (1 - u) ** 2;
  const introSize = (u: number): number => sproutQuad * (0.4 + 0.6 * ease.outBack(u));

  fx.shape(sorrelSprout, {
    name: 'sprout', loop: false, dur: OPEN, size: introSize,
    color: 'good', color2: sproutCol2, color3: 'accent',
    alpha: introAlpha, glow: soft ? 0.45 : 0,
    p: { radius: 0.76, leaves: 3, spin: 0, turn: introTurn, pulse: 0.2, recol: sproutRecol, bloom: soft ? 0.75 * glowWarmth : 0 },
  });
  fx.shape(sorrelSprout, {
    name: 'sprout', at: OPEN, dur: PERIOD,
    size: (u) => sproutQuad * (1 + 0.09 * Math.min(1.4, glowWarmth) * turnBreath(u)),
    color: 'good', color2: sproutCol2, color3: 'accent',
    glow: soft ? 0.45 : 0,
    p: {
      radius: 0.76,
      leaves: 3,
      spin,
      turn: 1,
      pulse: (u) => Math.min(1, (0.2 + 0.8 * turnBreath(u)) * glowWarmth),
      recol: sproutRecol,
      bloom: soft ? 0.8 * glowWarmth : 0,
    },
    close: { size: closeFlatClean, p: { turn: (e) => 1 + (calm ? 0 : spin * 0.45 * e) } },
  });

  // ---- 4. Soft green sorrel leaves spiralling gently upward around the coil (longest life 1 s divides PERIOD = 2 s).
  if (fx.p.leafCount > 0) {
    const leafRate = fx.p.leafCount * fx.intensity;
    const leafCol: readonly Role[] = fx.recoloured('leaves')
      ? (onDark ? ['accent', 'good', 'secondary'] : ['accent', 'secondary'])
      : (onDark ? ['good', 'good', hot] : ['good']);
    const leafSizeOver = pix
      ? keys([0, 0.35], [0.16, 1], [0.75, 0.85], [1, 0])
      : keys([0, 0.3], [0.16, 1], [0.78, 0.82], [1, 0.2]);
    fx.sprites({
      name: 'leaves', sprite: 'petal', rate: leafRate, life: [0.65, 1],
      from: { shape: 'ring', r: radius * 0.76 },
      dir: Math.PI / 2, spread: 1.6, speed: [0.25, 0.82], gravity: -1.1, drag: 1.4,
      orbit: calm ? 0 : [omega * 0.75, omega * 1.25],
      size: pix ? [0.09, 0.14] : [0.1, 0.16],
      aspect: [1.3, 1.85],
      rot: [-0.8, 0.8], spin: calm ? 0 : [-2.2, 2.2],
      wobble: calm ? undefined : { amp: 0.1, freq: 1.8 },
      sizeOver: leafSizeOver,
      alphaOver: pix ? undefined : fade(0.12, 0.32),
      color: leafCol, glow: soft ? 0.55 : 0.1,
      close: shrinkParticle,
    });
    // Graceful final flutter of leaves drifting up when the buff stops.
    fx.sprites({
      name: 'leaves', when: 'stop', sprite: 'petal', count: Math.max(2, Math.round(fx.p.leafCount * 0.4 * fx.intensity)),
      emit: 0.12, life: [0.22, 0.34],
      from: { shape: 'ring', r: radius * 0.78 },
      dir: Math.PI / 2, spread: 2.2, speed: [1.0, 2.2], gravity: -1.3, drag: 2.0,
      size: pix ? [0.085, 0.13] : [0.09, 0.145], aspect: [1.3, 1.8],
      sizeOver: keys([0, 0.8], [0.2, 1], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: leafCol, glow: soft ? 0.55 : 0.1,
    });
  }

  // ---- 5. Warm sunlit regeneration motes lifting through the leaf spiral (longest life 1 s divides PERIOD = 2 s).
  if (fx.p.motes > 0) {
    const moteRate = fx.p.motes * fx.intensity;
    const moteCol: readonly Role[] = fx.recoloured('motes')
      ? (onDark ? ['core', 'accent', 'secondary'] : ['accent', 'secondary'])
      : (onDark ? [hot, 'good'] : ['good']);
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: moteRate, life: [0.5, 1],
      from: { shape: 'disc', r: radius * 0.88 },
      dir: Math.PI / 2, spread: 1.2, speed: [0.2, 0.65], gravity: -1.45, drag: 1.2,
      orbit: calm ? 0 : [omega * 0.55, omega * 1.05],
      size: pix ? [0.055, 0.085] : [0.055, 0.095],
      sizeOver: pix ? keys([0, 0.4], [0.16, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.25], [0.16, 1], [0.78, 0.8], [1, 0.2]),
      wobble: calm ? undefined : { amp: 0.09, freq: 1.6 },
      alphaOver: pix ? undefined : fade(0.12, 0.32),
      color: moteCol, glow: 1,
      close: shrinkParticle,
    });
  }

  // ---- 6. Warm breathing light and looping regeneration audio.
  fx.light({
    name: 'light', at: OPEN, dur: PERIOD, color: fx.recoloured() ? 'primary' : 'good',
    intensity: (u) => (0.5 + 0.55 * turnBreath(u)) * glowWarmth,
    radius: radius * 3.2,
    close: { alpha: keys([0, 1], [0.82, 0]) },
  });
  fx.sound('rise', { loop: false, volume: 0.45, pitch: 1.1 });
  fx.sound('heal', { loop: true, volume: 0.5 });
  fx.sound('sparkle', { when: 'stop', volume: 0.4, pitch: 1.15 });
}

export default defineEffect({
  id: 'nature.regen-buff-leaf-spiral',
  title: 'Regen Buff Leaf Spiral',
  category: 'nature',
  kind: 'vortex',
  objects: ['sprout'],
  use: 'A character has an active nature regeneration buff: play it over their chest and stop it when the buff expires.',
  find: {
    en: ['regen buff', 'leaf spiral', 'sorrel sprout', 'nature heal', 'regeneration', 'leaf aura', 'healing spiral', 'druid regen'],
    zh: ['回血叶旋', '自然再生', '叶片螺旋', '再生增益', '嫩芽光环', '持续治疗'],
  },
  events: ['buff.regen', 'heal'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 1.85,
  // At max radius (2.0), glowWarmth (1.9), and buoyant rising leaves/motes over 1 s life, stays within 4.1 units.
  extentMax: 4.1,
  params: {
    radius: { default: 1.15, min: 0.65, max: 2, about: 'Outer radius of the leaf spiral in units; 1.15 wraps comfortably around a character.' },
    coilTurns: { default: 1.6, min: 0.8, max: 2.8, about: 'How tightly the thin leaf ribbons wind around the central sorrel sprout, in full turns.' },
    ribbonWidth: { default: 0.16, min: 0.06, max: 0.28, about: 'Width of the spiralling leaf ribbons at their fullest, in units.' },
    sproutSize: { default: 0.72, min: 0.38, max: 1.15, about: 'Size of the turning sorrel sprout emblem at the centre, in units.' },
    spin: {
      default: 1, min: -2, max: 2,
      about: 'Whole turns the sprout and leaf spiral complete per 2 s loop; negative turns the other way, 0 holds steady. Rounded to a whole number.',
    },
    leafCount: { default: 12, min: 0, max: 32, about: 'Floating sorrel leaves spiralling upward per second; 0 for none.' },
    glowWarmth: { default: 1, min: 0.3, max: 1.9, about: 'Strength and reach of the warm glow pulse given off on each full turn.' },
    motes: { default: 10, min: 0, max: 28, about: 'Warm sunlit motes drifting upward through the leaf spiral per second; 0 for none.' },
  },
  variants: {
    goldenHerb: {
      about: 'A warm golden-amber herbal remedy: brighter turn pulses, wider ribbons and abundant rising sunlit motes.',
      colors: ['#a9e34b', '#5c940d', '#ffd43b', '#fff9db'],
      params: { coilTurns: 2.2, ribbonWidth: 0.2, glowWarmth: 1.65, motes: 22, leafCount: 16 },
      glow: 1.3,
    },
    cherryBlossom: {
      about: 'A springtime sakura petal spiral: rose-pink ribbons and petals swirling faster the other way.',
      colors: ['#ff87ab', '#c2255c', '#ffd6e0', '#fff0f6'],
      params: { spin: -2, coilTurns: 1.9, leafCount: 26, motes: 14 },
    },
    whisperSprout: {
      about: 'A quiet compact sprout buff: small gentle coil with a steady turning bud, soft motes and no floating leaves.',
      colors: ['#63e6be', '#12b886', '#c3fae8', '#e6fcf5'],
      params: { radius: 0.8, sproutSize: 0.55, coilTurns: 1.0, ribbonWidth: 0.09, leafCount: 0, motes: 12, glowWarmth: 0.65 },
      speed: 0.8,
    },
    shellGuide: {
      about: 'Two slender pearl and turquoise spirals unfurl over a shell, hold still for tracing and fade when stopped.',
      colors: ['#fff2ce', '#32afa8', '#e69962', '#fff9e6'],
      params: { radius: 1.4, coilTurns: 1.65, ribbonWidth: 0.1, sproutSize: 0.38, spin: 0, leafCount: 0, motes: 0 },
      parts: { sprout: { off: true }, pulse: { off: true }, light: { off: true } },
      speed: 0.65,
      glow: 0.35,
    },
    briarVortex: {
      about: 'A vigorous woodland tempest: large tightly coiled emerald-teal vortex with rapid spin and dense leaves.',
      colors: ['#20c997', '#087f5b', '#96f2d7', '#e6fcf5'],
      params: { radius: 1.75, coilTurns: 2.6, spin: 2, sproutSize: 0.95, leafCount: 28, glowWarmth: 1.4 },
    },
    petalWreath: {
      about: 'A glowing wreath of petals lifting skyward: a dense luminous ring of petals rises intact while the centre stays quiet.',
      colors: ['#f08c00', '#d9480f', '#fab005', '#ffa94d'],
      params: { radius: 1.1, spin: 0, coilTurns: 0.8, ribbonWidth: 0.06, sproutSize: 0.38, leafCount: 32, motes: 12, glowWarmth: 1.1 },
      parts: { sprout: { off: true }, pulse: { off: true }, leaves: { size: 1.25, density: 1.2 } },
      glow: 1.5,
    },
  },
  source: 'regen-buff-leaf-spiral/sorrel-sprout-chest-coil',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
