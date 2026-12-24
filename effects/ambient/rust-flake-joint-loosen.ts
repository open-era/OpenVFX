import { clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { cuirassPlate, flakePile } from '../../shapes/ambient-rust-flake-joint-loosen.ts';

type Params =
  | 'flakeCurl'
  | 'scaleCount'
  | 'ochreTint'
  | 'plateSize'
  | 'fallSpread'
  | 'dustRate'
  | 'glintRate'
  | 'jointCreak';

// Two seconds: exact whole frames in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel) and cleanly
// divides 0.5 s / 1.0 s particle lifetimes so the sustained flaking loops without seam.
const PERIOD = 2;
const RELEASE = 0.55;

/** Smooth close curve on stop(): brief final joint shudder, then settles cleanly to zero before release ends. */
function closeSettle(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  return 1.04 * (1 - ease.in(clamp01((e - 0.12) / 0.68)));
}

/** Shared builder for full and reduced-motion plays. In reduced motion (`calm`), the iron plate holds steady without joint creak sway. */
function make(fx: Fx<Params>, calm: boolean): void {
  const curl = fx.p.flakeCurl;
  const tint = fx.p.ochreTint;
  const pSize = fx.p.plateSize;
  const spread = fx.p.fallSpread;
  const creak = fx.p.jointCreak;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const breathe = pulse(1);
  const hot = (part: string): Role => (fx.recoloured(part, true) || !onDark ? 'accent' : 'core');

  const openDur = 0.28;
  const closeShape = flat
    ? { size: (e: number) => (closeSettle(e) < 0.32 ? 0 : closeSettle(e)) }
    : { size: closeSettle };
  const shrinkOut = { size: keys([0, 1], [0.28, 0]) };

  // Half-extents for `fx.shape` (`size: [rx, ry]` spans [-rx, +rx] and [-ry, +ry]).
  const plateHalfW = 0.86 * pSize;
  const plateHalfH = 0.94 * pSize;
  const plateY = 0.26 * pSize;
  const floorY = -0.92 * pSize;

  // ---- 1. FloorDrift (ground scatter of fallen curled rust scales & oxide dust on the stone floor) ----
  const driftHalfW = (0.76 + 0.26 * spread) * pSize;
  const driftHalfH = (0.44 + 0.1 * spread) * pSize;
  const driftParams = {
    spread,
    tint,
    bloom: soft ? 0.45 : 0,
  };
  fx.shape(flakePile, {
    name: 'floorDrift',
    loop: false,
    dur: openDur,
    space: 'ground',
    pos: [0, floorY],
    size: [(u) => driftHalfW * (0.25 + 0.75 * ease.outCubic(u)), (u) => driftHalfH * (0.25 + 0.75 * ease.outCubic(u))],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => (u < 1 ? 1 : 0),
    glow: soft ? 0.3 : 0,
    p: driftParams,
  });
  fx.shape(flakePile, {
    name: 'floorDrift',
    at: openDur,
    space: 'ground',
    pos: [0, floorY],
    size: [driftHalfW, driftHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.3 : 0,
    p: driftParams,
    close: closeShape,
  });

  // ---- 2. Cuirass (weathered iron warden breastplate with curling rust scales exposing pale bare metal) ----
  const cuirassParams = {
    curl,
    tint,
    bloom: soft ? 0.65 : 0,
  };
  // Stiff mechanical creak sway: small stepped rotational shudder driven by `jointCreak`.
  const creakRot = (u: number): number =>
    calm ? 0 : 0.065 * creak * (Math.sin(u * TAU) + 0.32 * Math.sin(u * TAU * 3));

  fx.shape(cuirassPlate, {
    name: 'cuirass',
    loop: false,
    dur: openDur,
    pos: [0, plateY],
    size: [(u) => plateHalfW * (0.35 + 0.65 * ease.outBack(u)), (u) => plateHalfH * (0.35 + 0.65 * ease.outBack(u))],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => (u < 1 ? 1 : 0),
    glow: soft ? 0.42 : 0,
    p: { ...cuirassParams, phase: (u) => u * 0.2 },
  });
  fx.shape(cuirassPlate, {
    name: 'cuirass',
    at: openDur,
    pos: (u) => [0, plateY + (calm ? 0 : 0.025 * creak * pSize * Math.sin(u * TAU * 2))],
    size: [plateHalfW, plateHalfH],
    rot: creakRot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.42 : 0,
    p: {
      ...cuirassParams,
      phase: (u) => (calm ? 0.25 : u),
    },
    close: closeShape,
  });

  // ---- 3. RustScales (curled leaf-like rust flakes detaching from the chest plate and falling all the way to the floor) ----
  const scaleSizeOver = pix
    ? keys([0, 0.5], [0.16, 1], [0.78, 0.72], [1, 0])
    : keys([0, 0.3], [0.16, 1], [0.82, 0.74], [1, 0.14]);
  const particleAlphaOver = pix ? undefined : fade(0.08, 0.3);

  fx.sprites({
    name: 'rustScales',
    sprite: 'shard',
    rate: fx.p.scaleCount * fx.intensity,
    life: [0.55, 0.85],
    from: {
      shape: 'box',
      w: plateHalfW * 1.32,
      h: plateHalfH * 1.08,
      at: [0, plateY + 0.05 * pSize],
    },
    dir: -Math.PI * 0.5,
    spread: 1.2 * Math.min(1.5, 0.65 + 0.55 * spread),
    speed: [0.55 * spread, 1.45 * spread],
    gravity: 2.9,
    drag: 1.45,
    spin: calm ? [-1.5, 1.5] : [-6.0 * curl, 6.0 * curl],
    size: pix ? [0.054, 0.084] : flat ? [0.044, 0.074] : [0.074, 0.128],
    aspect: pix ? 1 : flat ? [1.05, 1.48] : [1.35, 2.15],
    sizeOver: scaleSizeOver,
    alphaOver: particleAlphaOver,
    color: tint > 1.2 ? ['primary', 'primary', 'accent'] : ['primary', 'accent', 'secondary'],
    glow: soft ? 0.65 : 0.06,
    close: shrinkOut,
  });
  // Crisp final rust-flake shed on stop().
  fx.sprites({
    name: 'rustScales',
    when: 'stop',
    sprite: 'shard',
    count: Math.min(14, Math.max(4, Math.round(fx.p.scaleCount * 0.45))) * k,
    emit: 0.05,
    life: [0.16, 0.24],
    from: { shape: 'box', w: plateHalfW * 1.05, h: plateHalfH * 0.85, at: [0, plateY] },
    dir: -Math.PI * 0.5,
    spread: 1.55,
    speed: [0.75, 1.65],
    gravity: 3.4,
    drag: 1.5,
    spin: [-5, 5],
    size: pix ? [0.05, 0.078] : flat ? [0.04, 0.066] : [0.068, 0.11],
    aspect: pix ? 1 : flat ? [1.05, 1.45] : [1.3, 2.0],
    sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0),
    color: ['primary', 'accent'],
    glow: soft ? 0.6 : 0.06,
  });

  // ---- 4. OxideDust (fine ochre rust dust wisps puffing outward from the loosening shoulder & waist plate joints) ----
  const dustSizeOver = pix
    ? keys([0, 0.45], [0.22, 1], [0.75, 0.65], [1, 0])
    : keys([0, 0.35], [0.25, 1], [0.8, 1.1], [1, 0.2]);

  if (fx.p.dustRate > 0) {
    fx.sprites({
      name: 'oxideDust',
      sprite: 'mote',
      rate: fx.p.dustRate * fx.intensity,
      life: [0.45, 0.5],
      from: {
        shape: 'ring',
        r: 0.66 * pSize,
        at: [0, plateY],
      },
      dir: Math.PI * 0.5,
      spread: 2.8,
      speed: [0.55 * spread, 1.3 * spread],
      gravity: -0.75,
      drag: 1.6,
      size: flat ? [0.048, 0.078] : [0.068, 0.125],
      sizeOver: dustSizeOver,
      alphaOver: particleAlphaOver,
      color: onDark ? ['primary', 'secondary', 'accent'] : ['primary', 'secondary'],
      glow: soft ? 0.55 : 0.05,
      close: shrinkOut,
    });
  }

  // ---- 5. BareGlints (faint metallic tick glints where bare iron flashes beneath a shed scale) ----
  const glintSizeOver = pix
    ? keys([0, 0.5], [0.16, 1], [0.74, 0.5], [1, 0])
    : keys([0, 0.25], [0.2, 1], [1, 0.1]);

  if (fx.p.glintRate > 0) {
    fx.sprites({
      name: 'bareGlints',
      sprite: 'spark',
      rate: fx.p.glintRate * fx.intensity,
      life: [0.26, 0.48],
      from: {
        shape: 'box',
        w: plateHalfW * 0.95,
        h: plateHalfH * 0.95,
        at: [0, plateY],
      },
      dir: Math.PI * 0.5,
      spread: 2.8,
      speed: [0.45, 1.15],
      gravity: 2.2,
      drag: 1.6,
      rot: 'velocity',
      size: pix ? [0.048, 0.076] : [0.055, 0.092],
      aspect: pix ? 1 : flat ? [1.2, 1.8] : [1.8, 2.8],
      sizeOver: glintSizeOver,
      alphaOver: particleAlphaOver,
      color: [hot('bareGlints'), 'accent', 'primary'],
      glow: soft ? 0.9 : 0.1,
      close: shrinkOut,
    });
  }

  // ---- Light, feel & sound ----
  fx.light({
    name: 'cuirass',
    at: openDur,
    pos: [0, plateY],
    color: 'accent',
    intensity: (u) => 0.62 + 0.22 * breathe(u),
    radius: 1.9 * pSize + 0.7,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });

  fx.feel({ at: 0, shake: Math.min(0.16, 0.045 * creak * k), zoom: 0.012 });
  fx.sound('pop', { at: 0, pitch: 0.82, volume: 0.42 });
  fx.sound('rain', { loop: true, pitch: 0.72, volume: 0.34 });
  fx.sound('sweep', { when: 'stop', pitch: 0.88, volume: 0.44 });
}

export default defineEffect({
  id: 'ambient.rust-flake-joint-loosen',
  title: 'Rust Flake Joint Loosen',
  category: 'ambient',
  kind: 'peel',
  objects: ['cuirass'],
  use: 'Thin rust scales lift and curl outward like dry leaves from a weathered iron warden cuirass, ticking loose to drift onto the stone floor and expose pale bare-metal patches beneath.',
  find: {
    en: ['rust flake', 'cuirass', 'iron warden', 'peeling rust', 'ochre scale', 'corroded armour', 'joint loosen', 'oxide dust'],
    zh: ['锈片剥落', '铁甲卷锈', '旧铠松动', '赭色锈鳞', '氧化铁屑', '金属露白'],
  },
  events: ['ambient.dust', 'debuff.petrify'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.15,
  center: [0, -0.05],
  extentMax: 3.15,
  elemental: true,
  source: 'rust-flake-joint-loosen/ochre-scale-curl-cuirass',
  params: {
    flakeCurl: {
      default: 1.0,
      min: 0.25,
      max: 2.0,
      about: 'How sharply the lifting rust scales curl outward like dry leaves from the iron cuirass before shedding.',
    },
    scaleCount: {
      default: 16,
      min: 4,
      max: 36,
      about: 'Rate of curling rust scales detaching from the breastplate and drifting to the stone floor per second.',
    },
    ochreTint: {
      default: 1.0,
      min: 0.25,
      max: 1.9,
      about: 'Coverage and warmth of the ochre rust crust versus pale exposed bare metal across the chest plate.',
    },
    plateSize: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Half-scale of the iron warden cuirass and stone-floor flake drift, in units.',
    },
    fallSpread: {
      default: 1.0,
      min: 0.4,
      max: 1.85,
      about: 'Horizontal flutter and drift spread of detaching rust scales as they tumble onto the flagstones.',
    },
    dustRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Fine rust dust wisps puffing out from the loosening plate joints per second; 0 for none.',
    },
    glintRate: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Faint metallic tick glints flashing where fresh bare metal shows beneath a shed scale per second; 0 for none.',
    },
    jointCreak: {
      default: 1.0,
      min: 0.2,
      max: 2.0,
      about: 'Amplitude of the stiff mechanical creak sway as the weathered chest plate loosens.',
    },
  },
  variants: {
    ancientOchre: {
      about: 'Deep burnt-ochre rust crust peeling heavily from a tall iron cuirass in thick dry flakes and warm dusty plumes.',
      colors: ['#e8742a', '#4a3028', '#ffe0a3'],
      params: { flakeCurl: 1.75, scaleCount: 30, ochreTint: 1.7, plateSize: 1.25, dustRate: 22 },
    },
    seaWallSalt: {
      about: 'Corroded coastal verdigris-and-amber patina flaking briskly in a salty breeze with wide fluttering spread and bright glints.',
      colors: ['#4fd4a8', '#2a4052', '#ffba5c'],
      speed: 1.25,
      params: { fallSpread: 1.7, scaleCount: 26, glintRate: 22, jointCreak: 1.6 },
    },
    bareSteel: {
      about: 'Mostly shed pale iron armour with thin lilac-silver scale ticks, sharp bare-metal patches and no dust puffs.',
      colors: ['#a8c4ff', '#3a3554', '#f0f6ff'],
      params: { ochreTint: 0.38, flakeCurl: 0.6, dustRate: 0, glintRate: 20 },
    },
    dormantWarden: {
      about: 'A slow silent sentinel shedding sparse crimson-bronze flakes with gentle sway and no metallic glints.',
      colors: ['#d65a47', '#38252b', '#f2b866'],
      speed: 0.78,
      params: { scaleCount: 8, plateSize: 0.82, glintRate: 0, jointCreak: 0.5 },
      parts: { floorDrift: { opacity: 0.85 } },
    },
    blisteredMetal: {
      about: 'Generic heat-blistered metal flakes and charred steel scales peeling off and tumbling loose with subtle dust and glints, without the cuirass or floor pile.',
      colors: ['#c46e42', '#7a8a9c', '#e6d8c5'],
      glow: 0.18,
      intensity: 1.25,
      params: { flakeCurl: 1.85, scaleCount: 34, ochreTint: 1.0, plateSize: 1.05, fallSpread: 1.25, dustRate: 10, glintRate: 10, jointCreak: 0.6 },
      parts: { cuirass: { off: true }, floorDrift: { off: true }, rustScales: { size: 1.65 }, oxideDust: { opacity: 0.65 } },
    },
    rustDrift: {
      about: 'Loose rust flakes drift slowly downward in wide dusty plumes with gentle curl and pale glints, without the cuirass or floor pile, for use on any rusty pipe or iron fitting.',
      colors: ['#d4682a', '#5c2d20', '#ffd08c'],
      speed: 0.62,
      glow: 0.2,
      intensity: 1.15,
      particleSize: 1.5,
      params: { flakeCurl: 0.85, scaleCount: 24, ochreTint: 1.5, plateSize: 1.15, fallSpread: 1.75, dustRate: 26, glintRate: 5, jointCreak: 0.7 },
      parts: { cuirass: { off: true }, floorDrift: { off: true } },
    },
    driedMudCrack: {
      about: 'Dry cracked mud crust flakes and curls off a dust-caked breastplate in heavy earthy clods and pale dirt puffs, with no metallic glints.',
      colors: ['#977450', '#3d332b', '#d8c6a6'],
      speed: 0.88,
      glow: 0.04,
      params: { flakeCurl: 1.85, scaleCount: 22, ochreTint: 1.65, fallSpread: 0.7, dustRate: 24, glintRate: 0, jointCreak: 0.3 },
      parts: { bareGlints: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
