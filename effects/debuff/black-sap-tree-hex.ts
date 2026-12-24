import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { hexbarkAshTrunk, hexbarkRootMiasma, hexbarkWardHalo } from '../../shapes/debuff-black-sap-tree-hex.ts';

type Param =
  | 'stripeWidth'
  | 'creepSpeed'
  | 'barkTone'
  | 'trunkHeight'
  | 'wardHeight'
  | 'rootSpread'
  | 'beadRate'
  | 'sporeRate';

/** One breath: 5/3 s is an exact integer number of frames at both 12 fps (pixel) and 15 fps (toon), so stepped themes loop seamlessly. */
const PERIOD = 5 / 3;
const ATTACK = 0.28;
const RELEASE = 0.45;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Smoothly collapses standing sustained layers on stop, snapping cleanly in flat themes before tiny pixel scraps form. */
function closeScale(flat: boolean): (e: number) => number {
  return (e: number) => {
    const sc = 1 - ease.in(Math.min(1, e / 0.72));
    return flat && sc < 0.34 ? 0 : sc;
  };
}

/** Shared builder for normal and reduced-motion plays. `calm` keeps the full creeping hex-sap trunk & audio without frantic flutter. */
function make(fx: Fx<Param>, calm: boolean): void {
  const sw = fx.p.stripeWidth;
  const creep = fx.p.creepSpeed;
  const tone = fx.p.barkTone;
  const H = fx.p.trunkHeight;
  const wardY = fx.p.wardHeight;
  const rootR = fx.p.rootSpread;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const veinColors: readonly Role[] = fx.look.backdrop === 'light' ? ['primary', 'accent', 'secondary'] : ['core', 'primary', 'accent'];
  const beadColors: readonly Role[] = ['primary', 'secondary', 'accent'];
  const sporeColors: readonly Role[] = fx.look.backdrop === 'light' ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'];

  const breathe = pulse(1);
  const closeOut = closeScale(flat);
  const shrinkOut = { size: keys([0, 1], [0.36, 0]) };

  const trunkW = H * 0.86;
  const rootY = -H * 0.66;
  const wardWorldY = wardY * H;
  // Integer creep cycles per period so the sustained texture wave loops with zero seam
  const creepCycles = Math.max(1, Math.round(creep));

  // ---- 1. Ground-hugging dark-sap root puddle spreading beneath the clawed ash roots ----
  fx.shape(hexbarkRootMiasma, {
    name: 'rootPool',
    loop: false,
    dur: ATTACK,
    pos: [0, rootY],
    size: (u) => rootR * (0.45 + 0.55 * ease.outBack(u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0.14 : 0.64,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.45 + 0.55 * ease.out(u)) : 0),
    p: { phase: 0, px },
  });
  fx.shape(hexbarkRootMiasma, {
    name: 'rootPool',
    at: ATTACK,
    pos: [0, rootY],
    size: rootR,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0.14 : 0.64,
    alpha: flat ? 1 : (u) => 0.88 + 0.12 * (calm ? 0.5 : breathe(u)),
    p: { phase: calm ? 0 : (u) => (u * creepCycles) % 1, px },
    close: flat ? { size: closeOut } : { size: closeOut, alpha: keys([0, 1], [0.76, 0]) },
  });

  // ---- 2. Young ash trunk with ragged creeping hex-sap stripe halted by the bound pale ward cloth ----
  fx.shape(hexbarkAshTrunk, {
    name: 'ashTrunk',
    loop: false,
    dur: ATTACK,
    pos: [0, 0],
    size: [
      (u) => trunkW * (0.68 + 0.32 * ease.outBack(u)),
      (u) => H * (0.68 + 0.32 * ease.outBack(u)),
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.12 : 0.56,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.5 + 0.5 * ease.out(u)) : 0),
    p: { stripeW: sw, climb: ramp(0.15, 0.92, ease.outCubic), barkTone: tone, wardY, phase: 0, px },
  });
  fx.shape(hexbarkAshTrunk, {
    name: 'ashTrunk',
    at: ATTACK,
    pos: [0, 0],
    size: [trunkW, H],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.12 : 0.56,
    alpha: flat ? 1 : (u) => 0.94 + 0.06 * (calm ? 0.5 : breathe(u)),
    p: {
      stripeW: sw,
      climb: (u) => 0.88 + 0.12 * (calm ? 0.5 : breathe(u)),
      barkTone: tone,
      wardY,
      phase: calm ? 0 : (u) => (u * creepCycles) % 1,
      px,
    },
    close: flat ? { size: closeOut } : { size: closeOut, alpha: keys([0, 1], [0.78, 0]) },
  });

  // ---- 3. Protective ward-cloth tension seal pulsing where the climbing curse presses against the ribbon ----
  fx.shape(hexbarkWardHalo, {
    name: 'wardSeal',
    at: ATTACK,
    pos: [0, wardWorldY],
    size: [trunkW * 0.92, H * 0.28],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0.18 : 0.88,
    alpha: flat ? keys([0, 0], [0.12, 1], [0.58, 1], [0.64, 0], [1, 0]) : keys([0, 0], [0.18, 0.78], [0.78, 0], [1, 0]),
    p: { prog: keys([0, 0], [0.8, 1], [1, 1]), px },
    close: flat ? { size: closeOut } : { size: closeOut, alpha: keys([0, 1], [0.7, 0]) },
  });
  fx.shape(hexbarkWardHalo, {
    name: 'wardSeal',
    when: 'stop',
    dur: RELEASE * 0.72,
    pos: [0, wardWorldY],
    size: [
      (u) => trunkW * (0.95 + 0.25 * ease.out(u)),
      (u) => H * (0.28 + 0.12 * ease.out(u)),
    ],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0.18 : 0.88,
    alpha: flat ? keys([0, 1], [0.72, 1], [0.8, 0]) : keys([0, 0.82], [1, 0]),
    p: { prog: ramp(0.15, 1, ease.outCubic), px },
  });

  // ---- 4. Twin glossy hex-sap tendrils creeping upward along the ragged edges of the blackened band ----
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'sapVeins',
      at: ATTACK,
      segments: 24,
      path: (s, u): Vec2 => {
        const y = -H * 0.58 + s * (wardWorldY - 0.06 * H - -H * 0.58);
        const uvY = y / Math.max(H, 0.5);
        const bend = 0.045 * Math.sin(uvY * 3.1 + 0.35) * trunkW;
        const shaftW = (0.28 - 0.06 * Math.max(0, Math.min(1, (uvY + 0.56) / 1.06))) * trunkW;
        const jag = (0.042 * Math.sin(uvY * 26 + 0.9) + 0.022 * Math.cos(uvY * 49 - 1.4)) * trunkW;
        const writhe = calm ? 0 : Math.sin((u * creepCycles + s * 1.5) * Math.PI * 2 + side) * 0.025 * trunkW;
        return [bend + side * (shaftW * sw + jag) + writhe, y];
      },
      head: (u) => (calm ? 0.95 : 0.82 + 0.18 * breathe(u)),
      tail: 0.04,
      width: (0.055 + 0.045 * sw) * (flat ? 1.2 : 1),
      taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
      color: veinColors,
      alpha: flat ? 1 : 0.86,
      glow: flat ? 0.16 : 0.88,
      close: {
        size: closeOut,
        alpha: flat ? keys([0, 1], [0.58, 1], [0.62, 0]) : keys([0, 1], [0.76, 0]),
      },
    });
  }

  // ---- 5. Glossy black-sap beads swelling on the ragged stripe and dripping downward onto the roots under real gravity ----
  const beadSize = pix ? keys([0, 0.55], [0.22, 1], [0.72, 0.7], [1, 0]) : keys([0, 0.3], [0.22, 1], [0.74, 0.55], [1, 0]);
  fx.sprites({
    name: 'sapBeads',
    sprite: 'drop',
    rate: fx.p.beadRate * k,
    life: [0.34, 0.62],
    from: { shape: 'box', w: trunkW * Math.max(0.32, sw * 1.15), h: (wardWorldY - rootY) * 0.72, at: [0, (rootY + wardWorldY) * 0.48] },
    dir: DOWN,
    spread: 0.55,
    speed: [0.22, 0.72],
    gravity: 3.1,
    drag: 1.25,
    size: [0.065, 0.115],
    sizeOver: beadSize,
    alphaOver: pix ? undefined : fade(0.1, 0.36),
    color: beadColors,
    glow: flat ? 0.16 : 0.76,
    close: shrinkOut,
  });
  fx.sprites({
    name: 'sapBeads',
    when: 'stop',
    sprite: 'drop',
    count: fx.p.beadRate * 0.35 * k,
    emit: 0.06,
    life: [0.14, 0.2],
    from: { shape: 'box', w: trunkW * sw, h: H * 0.5, at: [0, 0] },
    dir: DOWN,
    spread: 0.65,
    speed: [0.3, 0.85],
    gravity: 3.1,
    drag: 1.5,
    size: [0.06, 0.1],
    sizeOver: keys([0, 1], [0.65, 0.82], [1, 0]),
    alphaOver: pix ? undefined : fade(0.06, 0.32),
    color: beadColors,
    glow: flat ? 0.16 : 0.72,
  });

  // ---- 6. Eerie cursed sap-sheen motes & ward glints rising gently where the hex meets the bound cloth ----
  const sporeSize = pix ? keys([0, 0.55], [0.2, 1], [0.7, 0.65], [1, 0]) : keys([0, 0.25], [0.22, 1], [0.72, 0.52], [1, 0]);
  fx.sprites({
    name: 'curseSpores',
    sprite: 'flare',
    rate: fx.p.sporeRate * k,
    life: [0.34, 0.58],
    from: { shape: 'box', w: trunkW * 0.95, h: 0.24 * H, at: [0, wardWorldY - 0.06 * H] },
    dir: UP,
    spread: 1.2,
    speed: [0.24, 0.68],
    gravity: -0.95,
    drag: 1.55,
    size: [0.07, 0.125],
    sizeOver: sporeSize,
    alphaOver: pix ? undefined : fade(0.12, 0.38),
    rot: [-0.4, 0.4],
    spin: calm ? 0 : [-1.2, 1.2],
    color: sporeColors,
    glow: flat ? 0.2 : 0.94,
    close: shrinkOut,
  });

  // ---- 7. Moody dark-sap & ward-cloth glow anchored on the trunk ----
  fx.light({
    name: 'light',
    loop: false,
    dur: ATTACK + 0.2,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0.2], [0.4, 1.0], [1, 0]),
    radius: H * 1.9 + rootR,
  });
  fx.light({
    name: 'light',
    at: ATTACK,
    pos: [0, wardWorldY * 0.45],
    color: 'primary',
    intensity: (u) => 0.62 + 0.3 * (calm ? 0.5 : breathe(u)),
    radius: H * 1.7 + rootR,
    close: { alpha: keys([0, 1], [0.82, 0]) },
  });

  // ---- Creeping sap hiss, eerie curse hum, and crisp ward-cloth release ----
  if (!calm) {
    fx.feel({ at: 0.05, shake: 0.1 });
  }
  fx.sound('portal', { at: 0, pitch: 0.72, volume: 0.46 });
  fx.sound('charge', { at: ATTACK, pitch: 0.65 * Math.sqrt(creep), volume: 0.34 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.22, volume: 0.42 });
}

export default defineEffect({
  id: 'debuff.black-sap-tree-hex',
  title: 'Black Sap Tree Hex',
  category: 'debuff',
  kind: 'creep',
  objects: ['ashTrunk', 'wardSeal'],
  use: 'Show a dark-folklore blight creeping up a cursed trunk or warded target as a ragged glossy sap stripe climbs from the roots until halted by a bound pale cloth.',
  find: {
    en: ['black sap', 'tree hex', 'bark curse', 'creeping blight', 'sap drip', 'ward cloth', 'dark rot', 'corrupted tree'],
    zh: ['黑液诅咒', '树皮咒纹', '枯萎黑斑', '树干诅咒', '树液滴落', '封印布条'],
  },
  events: ['debuff.curse', 'debuff.poison', 'debuff.slow'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.35,
  extentMax: 3.8,
  elemental: true,
  source: 'black-sap-tree-hex/hexbark-ash-stripe-creep',
  params: {
    stripeWidth: {
      default: 0.44,
      min: 0.2,
      max: 0.72,
      about: 'Width of the ragged vertical hex-sap stripe creeping up the ash trunk, as a share of trunk width.',
    },
    creepSpeed: {
      default: 1,
      min: 0.5,
      max: 2,
      about: 'How rapidly the glossy sap sheen pulses and climbs up the blackened bark stripe toward the bound ward cloth.',
    },
    barkTone: {
      default: 1,
      min: 0.45,
      max: 1.55,
      about: 'Contrast and tone of the uncursed ash bark grain framing the dark creeping sap stripe.',
    },
    trunkHeight: {
      default: 1.48,
      min: 0.95,
      max: 1.95,
      about: 'Half-height of the gnarled ash trunk and root flare, in units.',
    },
    wardHeight: {
      default: 0.28,
      min: 0.08,
      max: 0.42,
      about: 'Height along the upper trunk where the bound pale ward cloth halts the climbing hex stripe.',
    },
    rootSpread: {
      default: 1.25,
      min: 0.72,
      max: 1.85,
      about: 'Radius of the creeping dark-sap pool spreading around the ash roots, in units.',
    },
    beadRate: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Heavy glossy sap beads welling up on the ragged stripe edge and dripping downward under gravity per second; 0 for none.',
    },
    sporeRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Eerie cursed sap-sheen motes and ward glints lifting gently off the bound cloth seal per second; 0 for none.',
    },
  },
  variants: {
    ashenGrove: {
      about: 'Classic cursed grey ash trunk: glossy indigo-violet sap creep halted by a bright ivory-gold ward cloth with steady dripping beads.',
      colors: ['#8b5cf6', '#5c5866', '#f6e4a8'],
      params: { stripeWidth: 0.48, barkTone: 1.15, beadRate: 22, sporeRate: 14 },
    },
    crimsonBlight: {
      about: 'Virulent scarlet heartrot hex: wide blazing crimson sap band creeping rapidly up dark charcoal bark with heavy dripping beads.',
      colors: ['#ff3b5c', '#3d333c', '#ffd166'],
      params: { stripeWidth: 0.68, creepSpeed: 1.9, barkTone: 0.65, beadRate: 34 },
    },
    marshWither: {
      about: 'Venomous mire-green swamp curse: toxic emerald sap veins climbing high up a tall trunk with dense rising curse spores.',
      colors: ['#32f28a', '#3a4a42', '#d4ff66'],
      params: { trunkHeight: 1.78, wardHeight: 0.4, rootSpread: 1.65, sporeRate: 26 },
    },
    frostHollow: {
      about: 'Frozen winter-bark hex: narrow glacial cyan frost-sap creep halted low by a warm rose-silver ward cloth and crisp glints.',
      colors: ['#5ceeff', '#465878', '#ff9cd6'],
      params: { stripeWidth: 0.26, wardHeight: 0.12, barkTone: 1.4, sporeRate: 20 },
    },
    silentBark: {
      about: 'Pure gnarled ash trunk, creeping ragged stripe and bound ward cloth with dripping beads, rising spores and ward halo switched off.',
      colors: ['#a870ff', '#524c60', '#ffe380'],
      params: { stripeWidth: 0.56, beadRate: 0, sporeRate: 0 },
      parts: { sapBeads: { off: true }, curseSpores: { off: true }, wardSeal: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
