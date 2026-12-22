import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { orchardFrostRing, orchardSmudgePot } from '../../shapes/smoke-frost-smoke-orchard.ts';

type Params =
  | 'emberCount'
  | 'glowWarmth'
  | 'kindleSpeed'
  | 'plumeHeight'
  | 'windLean'
  | 'potSize'
  | 'smokePuffs'
  | 'frostRadius';

const DURATION = 1.55;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const emberN = Math.max(4, Math.round(fx.p.emberCount * fx.intensity));
  const warmth = fx.p.glowWarmth;
  const kindleSpd = fx.p.kindleSpeed;
  const plumeH = fx.p.plumeHeight;
  const lean = fx.p.windLean;
  const potR = fx.p.potSize * (0.88 + 0.12 * k);
  const puffN = Math.round(fx.p.smokePuffs * fx.intensity);
  const frostR = fx.p.frostRadius * (0.9 + 0.1 * k);

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Time when the oily rag kindling catches strongly (faster at high kindleSpeed)
  const catchT = Math.max(0.14, Math.min(0.48, 0.34 / kindleSpd));
  const potY = -0.46;
  const lipY = potY + potR * 0.66;

  const kindleCurve = (t: number): number => {
    const riseEnd = Math.min(0.85, catchT + 0.28 / kindleSpd);
    if (t <= 0.04) return 0.08;
    if (t < riseEnd) return 0.08 + 0.92 * ease.out((t - 0.04) / Math.max(0.1, riseEnd - 0.04));
    if (t < 1.06) return 1 - 0.14 * ((t - riseEnd) / Math.max(0.1, 1.06 - riseEnd));
    return Math.max(0, 0.86 * (1 - (t - 1.06) / 0.36));
  };

  // 1. Rime-frosted orchard turf ring warming beneath the smudge pot
  const groundDur = 1.46;
  fx.shape(orchardFrostRing, {
    name: 'frostGround',
    space: 'ground',
    dur: groundDur,
    pos: [0, potY - potR * 0.56],
    size: frostR * 1.12,
    color: 'secondary',
    color2: hot('frostGround'),
    color3: 'accent',
    alpha: flat ? 1 : fade(0.08, 0.24),
    glow: 0.34,
    p: {
      reveal: keys([0, 0.18], [0.1, 1], [0.72, 1], [0.95, 0], [1, 0]),
      warmth: (u) => kindleCurve(u * groundDur) * warmth,
    },
  });

  // 2. Tapered tin smudge pot with creeping kindling glow through draft vents & chimney throat
  const potDur = 1.44;
  fx.shape(orchardSmudgePot, {
    name: 'smudgePot',
    dur: potDur,
    pos: [0, potY],
    size: potR * 1.06,
    color: 'primary',
    color2: hot('smudgePot'),
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.15], [0.08, 1], [0.74, 1], [0.96, 0], [1, 0]),
    glow: 0.52,
    p: {
      kindle: (u) => kindleCurve(u * potDur),
      warmth,
      scale: keys([0, 0.72], [0.09, 1], [0.74, 1], [0.96, 0], [1, 0]),
    },
  });

  // 3. Sculptural leaning ribbon of orchard smoke rising from the chimney & curling out over the grass
  const ribAt = Math.max(0.07, catchT * 0.5);
  const ribDur = Math.max(0.78, 1.45 - ribAt);
  const mainSmokeCols: readonly Role[] = own('smokeRibbon') ? ['primary', 'secondary'] : ['secondary', 'primary'];
  fx.ribbon({
    name: 'smokeRibbon',
    at: ribAt,
    dur: ribDur,
    segments: calm ? 16 : 26,
    color: mainSmokeCols,
    glow: 0.52,
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.9], [0.68, 0.74], [0.95, 0], [1, 0]),
    width: (u) => {
      const env = u < 0.18 ? ease.out(u / 0.18) : u > 0.74 ? Math.max(0, 1 - (u - 0.74) / 0.24) : 1;
      return (0.22 + 0.12 * (plumeH / 1.65)) * (0.88 + 0.12 * k) * env;
    },
    taper: (s) => (0.28 + 0.95 * Math.pow(s, 0.55)) * Math.sin(s * Math.PI * 0.88 + 0.12),
    head: ramp(0.08, 1, ease.outCubic),
    tail: keys([0, 0], [0.48, 0], [0.96, 1], [1, 1]),
    path: (s, u) => {
      const riseY = lipY + s * plumeH * (0.76 + 0.28 * ease.out(u));
      const leanX = Math.pow(s, 1.35) * lean * 1.18 * (0.68 + 0.42 * u);
      const sway = calm ? 0 : Math.sin(s * Math.PI * 2.3 - u * 5.0) * (0.09 + 0.14 * s) * (0.6 + 0.4 * lean);
      return [leanX + sway, riseY];
    },
  });

  // Warm ember-lit underside edge along the leaning smoke ribbon
  const warmSmokeCols: readonly Role[] = own('smokeRibbon') ? ['primary', 'secondary'] : ['accent', hot('smokeRibbon')];
  fx.ribbon({
    name: 'smokeRibbon',
    at: ribAt + 0.04,
    dur: Math.max(0.68, ribDur - 0.08),
    segments: calm ? 12 : 20,
    color: warmSmokeCols,
    glow: 0.72,
    alpha: flat ? 1 : keys([0, 0], [0.16, Math.min(0.92, 0.52 + 0.32 * warmth)], [0.64, 0.52], [0.94, 0], [1, 0]),
    width: (u) => {
      const env = u < 0.2 ? ease.out(u / 0.2) : u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.26) : 1;
      return (0.095 + 0.06 * warmth) * (0.88 + 0.12 * k) * env;
    },
    taper: (s) => Math.sin(s * Math.PI) * (0.4 + 0.6 * (1 - s * 0.4)),
    head: ramp(0.1, 0.94, ease.outCubic),
    tail: keys([0, 0], [0.46, 0], [0.94, 1], [1, 1]),
    path: (s, u) => {
      const riseY = lipY + s * plumeH * 0.85 * (0.72 + 0.3 * ease.out(u));
      const leanX = Math.pow(s, 1.32) * lean * 1.02 * (0.68 + 0.42 * u) + 0.08;
      const sway = calm ? 0 : Math.sin(s * Math.PI * 2.1 - u * 4.8 + 0.7) * (0.07 + 0.11 * s);
      return [leanX + sway, riseY - 0.04];
    },
  });

  // 4. Kindling throat sparks (buoyant rise) & popping cinders (real positive gravity for forces & floor)
  const riseEmbers = Math.max(3, Math.round(emberN * 0.52));
  const fallEmbers = Math.max(3, emberN - riseEmbers);
  const emberCols: readonly Role[] = own('kindlingEmbers') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'];

  fx.sprites({
    name: 'kindlingEmbers',
    at: Math.max(0.05, catchT * 0.45),
    emit: Math.min(0.55, 0.42 / kindleSpd + 0.14),
    sprite: 'spark',
    count: riseEmbers,
    from: { shape: 'disc', r: potR * 0.2, at: [0, lipY + 0.02] },
    life: [0.38, 0.68],
    dir: Math.PI * 0.5 - Math.min(0.48, lean * 0.28),
    spread: 0.85,
    speed: [1.15 * (0.75 + 0.35 * kindleSpd), 2.75 * (0.75 + 0.35 * kindleSpd)],
    drag: 1.75,
    gravity: calm ? -0.5 : -1.55,
    rot: 'velocity',
    size: [0.055 * (0.8 + 0.22 * warmth), 0.115 * (0.8 + 0.22 * warmth)],
    aspect: [2.4, 4.8],
    sizeOver: keys([0, 0.45], [0.2, 1], [0.8, 0.62], [1, 0]),
    alpha: 1,
    alphaOver: flat ? 1 : fade(0.12, 0.4),
    color: emberCols,
    glow: 0.95,
  });

  // Popping heavy cinders arcing out of the smudge pot throat and falling onto the frosty grass
  const cinderCols: readonly Role[] = own('kindlingEmbers') ? ['primary', 'secondary'] : ['accent', 'primary', 'core'];
  fx.sprites({
    name: 'kindlingEmbers',
    at: catchT,
    emit: 0.28,
    sprite: 'shard',
    count: fallEmbers,
    from: { shape: 'ring', r: potR * 0.22, at: [0, lipY + 0.03] },
    life: [0.38, 0.66],
    dir: Math.PI * 0.5 - Math.min(0.38, lean * 0.2),
    spread: 1.55,
    speed: [2.1 * (0.8 + 0.25 * warmth), 4.15 * (0.8 + 0.25 * warmth)],
    drag: 1.2,
    gravity: calm ? 4.4 : 7.8,
    spin: calm ? 0 : [-8, 8],
    size: [0.06 * (0.8 + 0.2 * warmth), 0.118 * (0.8 + 0.2 * warmth)],
    aspect: [1.4, 2.6],
    sizeOver: keys([0, 0.65], [0.16, 1], [0.78, 0.7], [1, 0]),
    alpha: 1,
    alphaOver: flat ? 1 : fall(0.3, ease.out),
    color: cinderCols,
    glow: 0.9,
  });

  // 5. Billowing orchard smoke puffs & drifting spring frost blossom petals (0 for none)
  if (puffN > 0) {
    const smokeCount = Math.max(2, Math.round(puffN * 0.62));
    const petalCount = Math.max(2, puffN - smokeCount);
    const puffCols: readonly Role[] = own('smokePlume') ? ['primary', 'secondary'] : ['secondary', 'primary'];

    fx.sprites({
      name: 'smokePlume',
      at: ribAt + 0.04,
      emit: 0.38,
      sprite: 'puff',
      count: smokeCount,
      from: { shape: 'disc', r: potR * 0.22, at: [0.04, lipY + 0.08] },
      life: [0.42, 0.68],
      dir: Math.PI * 0.5 - Math.min(0.75, lean * 0.42),
      spread: 0.65,
      speed: [0.85 * (0.75 + 0.28 * plumeH), 1.95 * (0.75 + 0.28 * plumeH)],
      drag: 1.75,
      gravity: calm ? -0.4 : -1.05,
      spin: calm ? 0 : [-2.2, 2.2],
      size: [0.14, 0.28],
      sizeOver: keys([0, 0.32], [0.28, 1], [0.82, 0.88], [1, 0]),
      alpha: flat ? 1 : 0.68,
      alphaOver: flat ? 1 : keys([0, 0], [0.16, 1], [0.7, 0.52], [1, 0]),
      color: puffCols,
      glow: 0.28,
    });

    const petalCols: readonly Role[] = own('smokePlume') ? ['primary', 'secondary'] : ['primary', 'core', 'accent'];
    fx.sprites({
      name: 'smokePlume',
      at: ribAt + 0.08,
      emit: 0.36,
      sprite: 'petal',
      count: petalCount,
      from: { shape: 'line', from: [-0.35, lipY + 0.35], to: [lean * 0.95, lipY + plumeH * 0.65] },
      life: [0.4, 0.66],
      dir: -Math.PI * 0.35,
      spread: 1.2,
      speed: [0.4, 1.15],
      drag: 2.3,
      gravity: calm ? 1.0 : 1.85,
      spin: calm ? 0 : [-4, 4],
      size: [0.065, 0.125],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.8, 0.75], [1, 0]),
      alpha: 1,
      alphaOver: flat ? 1 : fade(0.16, 0.38),
      color: petalCols,
      glow: 0.55,
    });
  }

  // 6. Warm dusk lantern light radiating from the kindled smudge pot across the frost ring
  fx.light({
    name: 'kindleLight',
    dur: 1.44,
    pos: [0, lipY],
    radius: frostR * 1.45 + 0.4 * warmth,
    color: 'accent',
    intensity: (u) => kindleCurve(u * 1.44) * (0.65 + 0.55 * warmth) * fx.intensity,
  });

  // Layered orchard kindling foley (all sounds preserved in reduced motion)
  fx.signal('catch', catchT);
  fx.sound('charge', { at: 0.02, pitch: 0.78 + 0.18 * kindleSpd, volume: 0.42 });
  fx.sound('whoosh', { at: catchT, pitch: 0.92, volume: 0.62 });
  fx.sound('sparkle', { at: catchT + 0.06, pitch: 1.18, volume: 0.48 });
  if (!calm) {
    fx.feel({ at: catchT, shake: 0.07 * fx.intensity, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'smoke.frost-smoke-orchard',
  title: 'Frost Smoke Orchard',
  category: 'smoke',
  kind: 'vapour',
  objects: ['frostGround', 'smudgePot'],
  source: 'frost-smoke-orchard/smudge-pot-kindling-glow',
  use: 'Play at a smudge pot or hearth on a frosty night when kindling catches and sends its first leaning smoke ribbon over the ground.',
  find: {
    en: ['smudge pot', 'frost smoke', 'orchard', 'kindling glow', 'smoke ribbon', 'dusk embers', 'blossom haze', 'chimney'],
    zh: ['防霜烟炉', '霜烟果园', '引火微光', '袅袅青烟', '黄昏余烬', '花雾', '烟囱升烟'],
  },
  events: ['spawn', 'item.drop', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 4.15,
  params: {
    emberCount: {
      default: 34,
      min: 6,
      max: 72,
      about: 'Number of rising throat sparks and arcing kindling cinders popped from the smudge pot.',
    },
    glowWarmth: {
      default: 1.0,
      min: 0.3,
      max: 1.9,
      about: 'Intensity of the kindling throat glow, draft-vent heat and warm reflection on the frost.',
    },
    kindleSpeed: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'How rapidly the kindling glow creeps up the oily rag and catches into smoke.',
    },
    plumeHeight: {
      default: 1.65,
      min: 0.85,
      max: 2.5,
      about: 'Vertical climb height of the leaning smudge-smoke ribbon above the pot chimney.',
    },
    windLean: {
      default: 0.95,
      min: 0.2,
      max: 1.75,
      about: 'How far sideways the first ribbon of orchard smoke leans out over the frosty grass.',
    },
    potSize: {
      default: 0.68,
      min: 0.4,
      max: 1.05,
      about: 'Scale of the tapered tin orchard smudge pot and chimney stack.',
    },
    smokePuffs: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Billowing smoke puffs and drifting orchard blossom petals; 0 for none.',
    },
    frostRadius: {
      default: 1.35,
      min: 0.7,
      max: 2.05,
      about: 'Radius of the rime-frosted orchard turf ring warming around the pot base.',
    },
  },
  variants: {
    duskOrchard: {
      about: 'Classic twilight smudge pot with deep amber kindling, slate smoke ribbon and cool frost.',
      colors: ['#f97316', '#64748b', '#fbbf24', '#fff7ed'],
      params: { glowWarmth: 1.3, windLean: 1.25, plumeHeight: 1.9 },
    },
    bitterFrost: {
      about: 'Deep midnight freeze with wide glittering rime ring, pale cyan smoke and icy blue sparks.',
      colors: ['#38bdf8', '#6366f1', '#e879f9', '#f0f9ff'],
      params: { frostRadius: 1.9, smokePuffs: 40, glowWarmth: 0.75, windLean: 1.45 },
    },
    quickCatch: {
      about: 'Fast hot flare-up of a freshly oiled pot with rapid kindling and dense ember shower.',
      speed: 1.35,
      intensity: 1.2,
      colors: ['#ef4444', '#f59e0b', '#facc15', '#ffffff'],
      params: { kindleSpeed: 1.7, emberCount: 64, glowWarmth: 1.75 },
    },
    ribbonOnly: {
      about: 'Minimalist smudge pot and single leaning smoke ribbon with billowing puff clouds off.',
      colors: ['#10b981', '#0ea5e9', '#a3e635', '#ecfdf5'],
      params: { smokePuffs: 0, windLean: 1.55, plumeHeight: 2.1, potSize: 0.82 },
    },
    windblownFire: {
      about: 'A crosswind bends a trail of grey smoke to the right above glowing fire embers.',
      speed: 0.84,
      glow: 0.55,
      colors: ['#615d5c', '#aaa49e', '#ff6829', '#ffcc73'],
      params: { windLean: 1.75, plumeHeight: 1.32, smokePuffs: 36, emberCount: 15, glowWarmth: 0.7, frostRadius: 0.7 },
      parts: {
        frostGround: { off: true },
        smudgePot: { off: true },
        kindlingEmbers: { colors: ['#ff551a', '#ffbd48'], size: 1.3 },
        smokePlume: { colors: ['#968d84', '#615e60'], size: 1.8 },
      },
    },
    dawnPulse: {
      about: 'A peach dawn glow pulses through a rising plume of icy blue mist.',
      colors: ['#bcefff', '#6cb8ee', '#ff8d71', '#ffe4ab'],
      speed: 1.12,
      glow: 1.2,
      params: {
        plumeHeight: 1.95, windLean: 0.32, smokePuffs: 42, glowWarmth: 1.75,
        kindleSpeed: 1.4, frostRadius: 1.25, potSize: 0.4, emberCount: 12,
      },
      parts: {
        frostGround: { off: true },
        smudgePot: { off: true },
        kindlingEmbers: { colors: ['#bdeaff', '#e6fbff'], size: 0.65 },
        smokeRibbon: { size: 1.7 },
        smokePlume: { colors: ['#ff956d', '#ffce9c'], size: 2 },
      },
    },
    blossomNight: {
      about: 'Slow dreamlike spring orchard glow with rose-gold warmth, large kettle pot and petals.',
      speed: 0.78,
      colors: ['#fb7185', '#a78bfa', '#fcd34d', '#fff1f2'],
      params: { potSize: 0.96, smokePuffs: 44, kindleSpeed: 0.65, windLean: 0.6 },
    },
    frostedBrazier: {
      about: 'A frost-rimmed brazier sends up wide rolling billows of pale smoke instead of the single narrow wisp.',
      speed: 0.88,
      intensity: 1.2,
      colors: ['#fb923c', '#cbd5e1', '#7dd3fc', '#f0f9ff'],
      params: {
        smokePuffs: 48, plumeHeight: 2.2, windLean: 0.4, potSize: 0.9,
        frostRadius: 1.88, emberCount: 10, glowWarmth: 1.45, kindleSpeed: 1.25,
      },
      parts: {
        smokeRibbon: { off: true },
        smokePlume: { colors: ['#f1f5f9', '#9aa7b8'], size: 2.6 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
