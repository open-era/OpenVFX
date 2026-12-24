import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { feltHeelSeal, muffledHushArc } from '../../shapes/earth-muffled-footfall-dust-hex.ts';

type Param =
  | 'puffCount'
  | 'puffSpread'
  | 'settleTime'
  | 'heelScale'
  | 'dustSize'
  | 'hexDepth'
  | 'ashCount'
  | 'hexGlints';

/** One muffled footstep-and-settle cycle: 5/3 s aligns cleanly with 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 5 / 3;
/** Opening impact grow duration in seconds. */
const GROW = 0.25;
/** Release duration in seconds after stop(). */
const RELEASE = 0.55;

/** Clean release shrink curve: quiet hush settle into the stone floor with zero flat-theme ghosts. */
function closeIn(e: number): number {
  if (e < 0.14) return 1 + 0.04 * ease.out(e / 0.14);
  return 1.04 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.5)));
}

/** Shared builder for full and reduced motion (`calm`: softens dust burst speed and hush oscillation). */
function buildHex(fx: Fx<Param>, calm: boolean): void {
  const { puffCount, puffSpread, settleTime, heelScale, dustSize, hexDepth, ashCount, hexGlints } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  const hotFor = (part: string, fallback: Role): Role =>
    fx.recoloured(part, true) || onLight ? fallback : 'core';

  const sealW = 0.98 * heelScale * (0.76 + 0.24 * puffSpread) * k;
  const sealH = 0.48 * heelScale * (0.76 + 0.24 * puffSpread) * k;
  const sealY = -0.24 * heelScale * k;

  const haloW = 1.08 * heelScale * (0.72 + 0.28 * puffSpread) * k;
  const haloH = 0.62 * heelScale * k;
  const haloY = -0.04 * heelScale * k;

  const flatClose = flat
    ? { size: (e: number) => (closeIn(e) < 0.28 ? 0 : closeIn(e)), alpha: (e: number) => (closeIn(e) < 0.28 ? 0 : 1) }
    : { size: closeIn };
  const shrinkOut = { size: keys([0, 1], [0.36, 0]) };

  // ---- 1. Felt-soled heel imprint & dusty stone seal (`heelPrint`): cushioned heel pad pressed into dry stone
  // with concentric muffled dust waves and silence-hex ticks that expand on impact and settle back into the floor.
  const sealP = { settle: settleTime, spread: puffSpread, hex: hexDepth, solid: flat ? 1 : 0 };
  fx.shape(feltHeelSeal, {
    name: 'heelPrint',
    loop: false,
    dur: GROW,
    pos: [0, sealY],
    size: [(u) => sealW * (0.35 + 0.65 * ease.outCubic(u)), (u) => sealH * (0.35 + 0.65 * ease.outCubic(u))],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.94 * ease.out(u)) : 0),
    glow: soft ? 0.34 : 0,
    p: sealP,
  });
  fx.shape(feltHeelSeal, {
    name: 'heelPrint',
    at: GROW,
    pos: [0, sealY],
    size: [sealW, sealH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : 0.94,
    glow: soft ? 0.34 : 0,
    p: sealP,
    close: flatClose,
  });

  // ---- 2. Sound-dampening silence-hex arch (`hushHalo`): twin hushed acoustic suppression arcs hovering above
  // the landed heel, lifting softly on the step beat and sinking quietly as the dust settles.
  const haloP = { settle: calm ? settleTime * 0.45 : settleTime, hex: hexDepth, solid: flat ? 1 : 0 };
  fx.shape(muffledHushArc, {
    name: 'hushHalo',
    loop: false,
    dur: GROW,
    pos: [0, haloY],
    size: [(u) => haloW * (0.35 + 0.65 * ease.outCubic(u)), (u) => haloH * (0.35 + 0.65 * ease.outCubic(u))],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.88 * ease.out(u)) : 0),
    glow: soft ? 0.56 : 0,
    p: haloP,
  });
  fx.shape(muffledHushArc, {
    name: 'hushHalo',
    at: GROW,
    pos: [0, haloY],
    size: [haloW, haloH],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: flat ? 1 : 0.88,
    glow: soft ? 0.56 : 0,
    p: haloP,
    close: flatClose,
  });

  // ---- 3. Lifting & settling felt-heel dust puffs (`heelDust`): lush pale dust clouds lifting around the landed
  // heel, spreading outward (`puffSpread`), and settling smoothly back down onto the stone floor under real downward
  // gravity scaled inversely by `settleTime` (so `gravity: 0` visibly floats them -> forces-kept).
  const themePuff = pixel ? 0.56 : soft ? 1.58 : 0.86;
  const pScale = (dustSize / Math.sqrt(chunk)) * themePuff * Math.sqrt(k);
  const puffOver = flat
    ? keys([0, 0.36], [0.22, 1.1], [0.68, 0.92], [0.76, 0.52], [0.78, 0])
    : keys([0, 0.32], [0.22, 1.18], [0.7, 1.08], [1, 0.28]);
  const puffAlpha = flat ? fade(0, 0) : keys([0, 0], [0.14, 0.92], [0.66, 0.82], [1, 0]);

  const dustLifeMin = Math.min(1.15, Math.max(0.4, 0.58 * settleTime));
  const dustLifeMax = Math.min(PERIOD - 0.08, Math.max(0.56, 0.96 * settleTime));
  const settleGrav = (calm ? 1.35 : 2.35) / Math.max(0.55, settleTime);
  const spreadSpeed = (0.76 + 0.72 * puffSpread) * (calm ? 0.58 : 1);

  // Initial landing cloud burst around the felt heel.
  fx.sprites({
    name: 'heelDust',
    loop: false,
    sprite: 'puff',
    at: 0.02,
    count: Math.max(6, Math.round(puffCount * 0.85)) * n,
    emit: 0.14,
    life: [dustLifeMin, dustLifeMax],
    from: { shape: 'ring', r: 0.38 * puffSpread * heelScale * k, at: [0, sealY + 0.1 * k] },
    dir: Math.PI * 0.5,
    spread: 1.9,
    speed: [0.65 * spreadSpeed, 1.4 * spreadSpeed],
    drag: 2.2,
    gravity: settleGrav,
    wobble: calm ? undefined : { amp: 0.04, freq: 1.5 },
    size: [0.22 * pScale, 0.36 * pScale],
    sizeOver: puffOver,
    rot: pixel ? 0 : [0, TAU],
    spin: calm || pixel ? 0 : [-0.8, 0.8],
    alpha: flat ? 1 : 0.94,
    alphaOver: puffAlpha,
    color: flat ? 'primary' : ['primary', 'primary', 'secondary'],
    glow: soft ? 0.42 : 0,
    close: shrinkOut,
  });

  // Sustained reactive dust puffs lifting and settling back down across the stone floor while held.
  fx.sprites({
    name: 'heelDust',
    sprite: 'puff',
    rate: puffCount * 1.05 * n,
    life: [dustLifeMin, dustLifeMax],
    from: { shape: 'box', w: sealW * 1.48, h: sealH * 0.72, at: [0, sealY + 0.12 * k] },
    dir: Math.PI * 0.5,
    spread: 1.7,
    speed: [0.58 * spreadSpeed, 1.28 * spreadSpeed],
    drag: 2.1,
    gravity: settleGrav,
    wobble: calm ? undefined : { amp: 0.04, freq: 1.6 },
    size: [0.2 * pScale, 0.34 * pScale],
    sizeOver: puffOver,
    rot: pixel ? 0 : [0, TAU],
    spin: calm || pixel ? 0 : [-0.8, 0.8],
    alpha: flat ? 1 : 0.9,
    alphaOver: puffAlpha,
    color: flat ? ['primary', 'secondary'] : ['primary', 'secondary', 'secondary'],
    glow: soft ? 0.38 : 0,
    close: shrinkOut,
  });

  // ---- 4. Fine stone ash & dry floor grit (`stoneAsh`): pale mineral dust motes lifted into the hushed air
  // and settling gently back onto the flagstones under real gravity.
  if (ashCount >= 0.5) {
    const ashHot = hotFor('stoneAsh', 'accent');
    const ashSize: readonly [number, number] = pixel ? [0.044, 0.068] : flat ? [0.052, 0.082] : [0.058, 0.092];
    const ashOver = flat
      ? keys([0, 0.45], [0.22, 1], [0.72, 0.72], [0.76, 0])
      : bump(0.25);

    fx.sprites({
      name: 'stoneAsh',
      sprite: 'mote',
      rate: ashCount * n,
      life: [Math.min(1.0, 0.5 * settleTime), Math.min(PERIOD - 0.1, 0.85 * settleTime)],
      from: { shape: 'box', w: sealW * 1.65, h: 0.48 * heelScale * k, at: [0, sealY + 0.22 * k] },
      dir: Math.PI * 0.5,
      spread: 1.7,
      speed: [0.42 * spreadSpeed, 0.95 * spreadSpeed],
      drag: 1.8,
      gravity: (calm ? 1.1 : 2.1) / Math.max(0.55, settleTime),
      wobble: calm ? undefined : { amp: 0.05, freq: 1.8 },
      size: ashSize,
      sizeOver: ashOver,
      alphaOver: flat ? fade(0, 0) : fade(0.15, 0.35),
      color: flat ? 'accent' : [ashHot, 'accent', 'primary'],
      glow: soft ? 0.72 : 0,
      close: shrinkOut,
    });
  }

  // ---- 5. Muted silence-hex perimeter glints (`hexGlints`): delicate acoustic dampening sparks flickering along
  // the outer hush ring and sinking softly back toward the stone floor.
  if (hexGlints >= 0.5) {
    const glintHot = hotFor('hexGlints', 'accent');
    const gScale = 0.7 + 0.32 * hexDepth;
    const glintSize: readonly [number, number] = pixel
      ? [0.046 * gScale, 0.07 * gScale]
      : flat
        ? [0.054 * gScale, 0.084 * gScale]
        : [0.066 * gScale, 0.108 * gScale];
    const glintOver = flat
      ? keys([0, 0.35], [0.25, 1], [0.72, 0.65], [0.76, 0])
      : bump(0.28);

    fx.sprites({
      name: 'hexGlints',
      sprite: 'flare',
      rate: hexGlints * n,
      life: [0.42, 0.68],
      from: { shape: 'arc', r: haloW * 0.68, a0: 0.12, a1: Math.PI - 0.12, at: [0, sealY + 0.14 * k] },
      dir: Math.PI * 1.5,
      spread: 1.1,
      speed: calm ? [0.15, 0.35] : [0.25, 0.62],
      drag: 2.2,
      gravity: calm ? 0.9 : 1.7,
      rot: pixel ? 0 : [0, TAU],
      spin: calm || pixel ? 0 : [-2.0, 2.0],
      size: glintSize,
      sizeOver: glintOver,
      alphaOver: flat ? fade(0, 0) : fade(0.14, 0.35),
      color: flat ? 'accent' : [glintHot, 'accent', 'primary'],
      glow: soft ? 0.86 : 0,
      close: shrinkOut,
    });
  }

  // ---- 6. Hushed stone light & muted footfall audio cues.
  fx.light({
    name: 'hushLight',
    at: GROW,
    pos: [0, sealY + 0.2 * k],
    color: 'primary',
    intensity: (u) => {
      const pulse = 0.5 - 0.5 * Math.cos(u * TAU);
      return (calm ? 0.38 : 0.52) + (calm ? 0.2 : 0.42) * Math.min(1.5, hexDepth) * pulse;
    },
    radius: (2.0 + 0.7 * puffSpread) * k,
  });

  fx.sound('whoosh', { at: 0, pitch: 0.58, volume: 0.38 });

  // ---- 7. Clean stop/release settling sigh (`when: 'stop'`): a brief low puff of dust settling flat back into
  // the floor while the felt imprint and hush halo draw away cleanly before RELEASE ends.
  const stopShrink = keys([0, 1], [0.65, 0.85], [1, 0]);
  fx.sprites({
    name: 'heelDust',
    when: 'stop',
    sprite: 'puff',
    count: Math.max(5, Math.round(puffCount * 0.35)) * n,
    emit: 0.08,
    life: [0.2, 0.28],
    from: { shape: 'box', w: sealW * 1.28, h: 0.16 * k, at: [0, sealY + 0.2 * k] },
    dir: Math.PI * 1.5,
    spread: 1.4,
    speed: calm ? [0.22, 0.55] : [0.42, 0.92],
    drag: 2.6,
    gravity: 2.4,
    size: [0.15 * pScale, 0.24 * pScale],
    sizeOver: stopShrink,
    alphaOver: flat ? fade(0, 0) : fade(0.05, 0.35),
    color: flat ? 'secondary' : ['primary', 'secondary'],
    glow: soft ? 0.25 : 0,
  });
  fx.sound('sweep', { when: 'stop', at: 0.02, pitch: 0.62, volume: 0.32 });
}

export default defineEffect({
  id: 'earth.muffled-footfall-dust-hex',
  title: 'Muffled Footfall Dust Hex',
  category: 'earth',
  kind: 'vapour',
  objects: ['heelPrint'],
  use: 'A felt-soled heel lands on dry stone under a silence curse, lifting a soft spreading cloud of pale dust and muted hush rings that settle gently back into the floor. Place at the walker\'s feet and stop when the step ends.',
  find: {
    en: [
      'muffled footfall',
      'dust hex',
      'silence curse',
      'felt heel',
      'soft footstep',
      'stealth dust',
      'hushed step',
      'stone floor dust',
      'padded boot',
      'quiet footstep',
    ],
    zh: ['消音脚步尘咒', '静音足印', '毡底扬尘', '石板浮尘', '沉默诅咒', '轻步落尘'],
  },
  events: ['debuff.silence', 'debuff.slow', 'slide'],
  timing: 'reactive',
  duration: PERIOD,
  attack: GROW,
  release: RELEASE,
  extent: 1.65,
  center: [0, 0.02],
  // At max heelScale 1.5, puffSpread 1.65, dustSize 1.6, settleTime 1.55, all layers stay comfortably inside 2.65.
  extentMax: 2.65,
  elemental: true,
  params: {
    puffCount: {
      default: 14,
      min: 4,
      max: 32,
      about: 'Number of soft pale dust puffs lifted around the felt heel and held in the muffled hex.',
    },
    puffSpread: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'How far outward across the dry stone floor the dust cloud and silence-hex rings spread.',
    },
    settleTime: {
      default: 1,
      min: 0.55,
      max: 1.55,
      about: 'How long the lifted dust cloud hangs in the hushed air before settling back onto the floor, in seconds.',
    },
    heelScale: {
      default: 1.05,
      min: 0.65,
      max: 1.5,
      about: 'Scale of the padded felt boot-heel imprint and concentric silence-hex floor seal, in units.',
    },
    dustSize: {
      default: 1,
      min: 0.55,
      max: 1.6,
      about: 'Size of each soft dust puff lifting and settling around the landed heel.',
    },
    hexDepth: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Brightness and weight of the overhead sound-dampening silence-hex arch and rune ticks.',
    },
    ashCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Fine stone ash grains lifting around the boot and settling back onto the flagstones per second; 0 for none.',
    },
    hexGlints: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Muted silence-hex sparks flickering along the hushed perimeter per second; 0 for none.',
    },
  },
  variants: {
    cloisterAsh: {
      about: 'Dry abbey flagstone hush: pale chalk-grey dust puffs, slow settling ash and quiet slate-blue silence runes.',
      colors: ['#c9ced6', '#4a5260', '#9ec5ff'],
      params: { settleTime: 1.4, puffSpread: 1.25, ashCount: 24, hexDepth: 1.2 },
    },
    velvetCurse: {
      about: 'Heavy arcane silence hex: deep plum-and-violet dampening rings, bright lavender hex sparks and compact puffs.',
      colors: ['#a875ff', '#3a2259', '#f2b8ff'],
      speed: 1.15,
      params: { hexDepth: 1.75, hexGlints: 22, puffSpread: 1.35, dustSize: 0.78, ashCount: 0 },
      parts: { stoneAsh: { off: true } },
    },
    sandstoneCrypt: {
      about: 'Warm dusty desert tomb step: wide ochre-sand clouds billowing outward and settling slowly with heavy grit.',
      colors: ['#d9b882', '#6b5336', '#fff0c2'],
      speed: 0.85,
      params: { puffCount: 28, puffSpread: 1.5, dustSize: 1.4, settleTime: 1.45, ashCount: 30, hexGlints: 0 },
      parts: { hexGlints: { off: true } },
    },
    tiptoeWhisper: {
      about: 'A tight, almost weightless tiptoe hush: tiny rapid dust ring settling almost instantly on bare stone.',
      colors: ['#9aa8b8', '#3c4654', '#d6ecff'],
      speed: 1.25,
      params: { heelScale: 0.75, puffCount: 6, puffSpread: 0.65, settleTime: 0.6, dustSize: 0.65, hexDepth: 0.55 },
    },
  },
  source: 'muffled-footfall-dust-hex/felt-heel-dust-puff',
  build(fx) {
    buildHex(fx, false);
  },
  reduced(fx) {
    buildHex(fx, true);
  },
});
