import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { iceLavaFissure, lavaFissureSeam, lavaFissureSteam } from '../../shapes/ice-steaming-lava-fissure.ts';

type Params = 'length' | 'width' | 'jag' | 'glow' | 'steam' | 'steamHeight' | 'embers' | 'chips' | 'blisters';

/** Two seconds is a whole number of drawings in both stepped themes (15 and 12 a second). */
const PERIOD = 2;
const RELEASE = 0.65;
/** The split opens over this many seconds before the held state takes over. */
const OPEN = 0.28;

/** Both normal and reduced-motion plays share one builder; `calm` slows the flow and calms the wobble. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const L = fx.p.length;
  const W = fx.p.width;
  const jag = fx.p.jag;
  const glowAmt = fx.p.glow;
  const steamRate = fx.p.steam;
  const steamH = fx.p.steamHeight;
  const emberRate = fx.p.embers;
  const chipRate = fx.p.chips;
  const blisterRate = fx.p.blisters;

  // Quad around the jagged split: the geometry inside the shaders spans uv.x -0.94..0.94 and uv.y -1..1.
  const halfX = L * 0.5 * 1.06 + 0.1;
  const halfY = W * 1.25 + 0.12;

  // Per-play phases so each seed curls its steam differently.
  const phaseA = fx.rand.angle();
  const phaseB = fx.rand.angle();
  const phaseC = fx.rand.angle();

  // Breathing of the melt: identical at u = 0 and u = 1 so the loop has no seam.
  const heatAt = (u: number): number => glowAmt * (0.92 + 0.12 * Math.sin(TAU * u + 0.7));
  const heatOpen = (u: number): number => glowAmt * 0.997 * ease.out(u);
  const openAt = (u: number): number => 1 + 0.04 * Math.sin(TAU * u);
  const openRamp = (u: number): number => ease.outCubic(Math.min(1, u));

  const seamClose = {
    alpha: keys([0, 1], [0.55, 1], [0.86, 0], [1, 0]),
    p: {
      open: keys([0, 1], [0.28, 1], [0.78, 0], [1, 0]),
      heat: keys([0, 1], [0.25, 1], [0.70, 0], [1, 0]),
    },
  };

  // ---- 1. Ice fissure lips: the split tears open, then holds and breathes before closing shut on stop.
  fx.shape(iceLavaFissure, {
    name: 'fissure',
    loop: false,
    dur: OPEN,
    pos: [0, 0],
    size: [halfX, halfY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.08 : 0,
    p: { open: openRamp, jag, heat: heatOpen, rim: 1 },
  });
  fx.shape(iceLavaFissure, {
    name: 'fissure',
    at: OPEN,
    pos: [0, 0],
    size: [halfX, halfY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.08 : 0,
    p: { open: openAt, jag, heat: heatAt, rim: 1 },
    close: seamClose,
  });

  // ---- 2. Molten lava seam filling the split, with flowing crust islands and a white-hot heart.
  fx.shape(lavaFissureSeam, {
    name: 'lava',
    loop: false,
    dur: OPEN,
    pos: [0, 0],
    size: [halfX, halfY],
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.38 : 0,
    p: { open: openRamp, jag, heat: heatOpen, flow: calm ? 0.35 : 1 },
  });
  fx.shape(lavaFissureSeam, {
    name: 'lava',
    at: OPEN,
    pos: [0, 0],
    size: [halfX, halfY],
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.38 : 0,
    p: { open: openAt, jag, heat: heatAt, flow: calm ? 0.35 : 1 },
    close: seamClose,
  });

  // ---- 3. Lava blisters: small bright bubbles swelling and popping along the molten seam.
  if (blisterRate > 0) {
    fx.sprites({
      name: 'lava',
      at: OPEN + 0.05,
      sprite: 'mote',
      rate: blisterRate * k,
      life: [0.5, 1.0],
      from: { shape: 'box', w: L * 0.78, h: W * 0.44, at: [0, 0.04] },
      dir: Math.PI / 2,
      spread: 0.28,
      speed: calm ? [0.05, 0.22] : [0.1, 0.45],
      gravity: -0.35,
      drag: 0.8,
      size: [0.045, 0.095],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.72, 1.25], [0.9, 0.5], [1, 0]),
      alphaOver: keys([0, 0.9], [0.08, 1], [0.8, 0.85], [1, 0]),
      color: ['core', 'accent', 'secondary'],
      glow: 1,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }
  // ---- 4. Steam: billowing plumes plus rising puffs boiling out of the seam.
  if (steamRate > 0) {
    const amount = Math.min(1.25, steamRate / 18);
    // The plume body spans uv.y -0.81..0.90 of its quad (visible height 1.71 * half-height).
    const colH = steamH / 1.71;
    const colW = 1.12 * (0.85 + 0.20 * steamH) * (0.72 + 0.28 * amount);
    const cols: readonly [number, number, number][] = [
      [-L * 0.22, phaseA, 0.92],
      [L * 0.21, phaseB, 0.82],
      [0, phaseC, 1.05],
    ];
    for (const [cx, phase, mul] of cols) {
      const lh = colH * mul;
      fx.shape(lavaFissureSteam, {
        name: 'steam',
        at: OPEN,
        pos: [cx, 0.05 + 0.81 * lh],
        size: [colW * mul, lh],
        material: 'steam',
        color: 'light',
        color2: 'core',
        color3: 'accent',
        glow: soft ? 0.16 : 0,
        p: { phase, amount: amount * mul, sway: 1, curl: calm ? 0.42 : 1 },
        close: { size: keys([0, 1], [0.25, 1], [0.75, 0], [1, 0]) },
      });
    }

    fx.sprites({
      name: 'steam',
      at: OPEN + 0.04,
      sprite: 'puff',
      rate: steamRate * k,
      life: [0.55, 1.0],
      from: { shape: 'line', from: [-L * 0.4, 0.06], to: [L * 0.4, 0.06] },
      dir: Math.PI / 2,
      spread: 0.62,
      speed: calm
        ? [0.32 * (steamH / 1.9), 0.66 * (steamH / 1.9)]
        : [0.55 * (steamH / 1.9), 1.15 * (steamH / 1.9)],
      gravity: -2.0 * (steamH / 1.9),
      drag: 1.15,
      wobble: calm ? undefined : { amp: 0.12, freq: 2.4 },
      size: [0.15, 0.30],
      sizeOver: keys([0, 0.2], [0.2, 1], [0.66, 1.5], [1, 1.75]),
      alphaOver: fade(0.14, 0.44),
      material: 'steam',
      color: ['accent', 'core', 'light'],
      glow: soft ? 0.2 : 0,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    // A last puff of steam vents upward as the ice slams shut on stop.
    fx.sprites({
      name: 'steam',
      when: 'stop',
      at: 0.03,
      sprite: 'puff',
      count: Math.max(4, Math.round(Math.min(24, steamRate * 0.7))) * k,
      emit: 0.1,
      life: [0.28, 0.42],
      from: { shape: 'line', from: [-L * 0.36, 0.08], to: [L * 0.36, 0.08] },
      dir: Math.PI / 2,
      spread: 0.8,
      speed: [0.8 * steamRise(steamH), 1.5 * steamRise(steamH)],
      gravity: -1.4,
      drag: 1.4,
      size: [0.11, 0.2],
      sizeOver: keys([0, 0.55], [0.22, 1], [1, 0]),
      alphaOver: fade(0.12, 0.4),
      material: 'steam',
      color: ['accent', 'core', 'light'],
      glow: soft ? 0.16 : 0,
    });
  }

  // ---- 5. Embers: glowing lava sparks thrown off the seam and drifting upward.
  if (emberRate > 0) {
    fx.sprites({
      name: 'embers',
      at: OPEN + 0.05,
      sprite: 'spark',
      rate: emberRate * k,
      life: [0.5, 1.0],
      from: { shape: 'box', w: L * 0.8, h: W * 0.4, at: [0, 0.08] },
      dir: Math.PI / 2,
      spread: 0.55,
      speed: calm ? [0.5, 1.0] : [0.8, 1.7],
      gravity: -1.6 * (steamH / 1.9),
      drag: 0.55,
      wobble: calm ? undefined : { amp: 0.1, freq: 3.2 },
      size: [0.05, 0.1],
      aspect: [1.7, 2.8],
      rot: 'velocity',
      sizeOver: bump(0.22),
      alphaOver: fade(0.1, 0.38),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  // ---- 6. Ice chips: a crack burst as the split opens, then a trickle tumbling back off the rim.
  if (chipRate > 0) {
    fx.sprites({
      name: 'chips',
      loop: false,
      at: 0.05,
      dur: 0.16,
      sprite: 'shard',
      count: Math.max(1, Math.round(chipRate * 0.9 * k)),
      emit: 0.16,
      life: [0.5, 1.0],
      from: { shape: 'box', w: L * 0.76, h: W * 0.3, at: [0, 0.1] },
      dir: Math.PI / 2,
      spread: 1.15,
      speed: calm ? [1.2, 2.4] : [2.2, 4.4],
      gravity: 8.5,
      drag: 0.35,
      size: [0.07, 0.14],
      aspect: [1.15, 1.8],
      rot: [-3.14159, 3.14159],
      spin: calm ? [-2, 2] : [-8, 8],
      sizeOver: keys([0, 0.5], [0.12, 1], [0.72, 0.85], [0.95, 0], [1, 0]),
      alphaOver: fade(0.04, 0.3),
      color: ['primary', 'accent', 'secondary'],
      glow: 0.35,
    });
    fx.sprites({
      name: 'chips',
      at: OPEN + 0.1,
      sprite: 'shard',
      rate: chipRate * 0.3 * k,
      life: [0.4, 0.5],
      from: { shape: 'line', from: [-L * 0.42, 0.14], to: [L * 0.42, 0.14] },
      dir: Math.PI / 2,
      spread: 0.85,
      speed: calm ? [0.5, 1.0] : [0.9, 1.8],
      gravity: 5.5,
      drag: 0.3,
      size: [0.045, 0.09],
      aspect: [1.15, 1.7],
      rot: [-3.14159, 3.14159],
      spin: calm ? [-1.5, 1.5] : [-6, 6],
      sizeOver: keys([0, 0.5], [0.18, 1], [0.74, 0.82], [0.96, 0], [1, 0]),
      alphaOver: fade(0.1, 0.35),
      color: ['primary', 'accent', 'secondary'],
      glow: 0.3,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- 7. Ground glow and light: molten light pooling around the fissure on the ice.
  if (soft) {
    fx.shape(glow, {
      name: 'glow',
      space: 'ground',
      at: OPEN * 0.5,
      pos: [0, 0.05],
      size: [L * 0.62 + 0.2, Math.max(0.95, W * 1.9)],
      color: 'accent',
      color2: 'core',
      glow: 0.85,
      alpha: (u) => Math.min(0.9, 0.42 * glowAmt) * (0.82 + 0.18 * Math.sin(TAU * u + 0.7)),
      p: { radius: 0.95, power: 1.9 },
      close: { alpha: keys([0, 1], [0.30, 1], [0.80, 0], [1, 0]) },
    });
  }
  fx.light({
    name: 'glow',
    at: OPEN,
    pos: [0, 0.16],
    color: 'accent',
    intensity: (u) => Math.min(2.2, 1.0 * glowAmt) * (0.88 + 0.12 * Math.sin(TAU * u + 0.7)),
    radius: L * 0.55 + 1.3,
    close: { alpha: keys([0, 1], [0.30, 1], [0.80, 0], [1, 0]) },
  });

  // ---- 8. Sound and camera feel.
  fx.sound('fire', { at: 0.04, volume: 0.42, pitch: 0.62 });
  fx.sound('hiss', { loop: true, volume: 0.3, pitch: 0.85 });
  fx.sound('pop', { when: 'stop', volume: 0.34, pitch: 0.9 });
  fx.sound('wind', { when: 'stop', volume: 0.32, pitch: 0.68 });
  if (!calm) fx.feel({ at: 0.04, shake: 0.14, zoom: 0.015 });
}

/** Scale a sprite speed by how high the steam columns climb. */
function steamRise(steamH: number): number {
  return 0.55 + 0.45 * (steamH / 1.9);
}

export default defineEffect({
  id: 'ice.steaming-lava-fissure',
  title: 'Steaming lava fissure',
  category: 'ice',
  kind: 'vapour',
  objects: [],
  use: 'Play centred on a frozen lake or icy ground where molten lava splits the ice: glowing lava glows inside the jagged fissure while steam boils up, embers rise and ice chips crack off its lips. Stop it when the lava cools and the ice closes.',
  find: {
    en: [
      'lava steams inside ice fissure',
      'steaming lava fissure',
      'lava fissure',
      'ice fissure lava',
      'lava inside ice',
      'steam from ice crack',
      'frozen lava crack',
      'boiling steam crack',
      'molten ice rift',
      'lava steam vent',
    ],
    zh: ['冰缝岩浆蒸汽', '冰裂缝熔岩', '岩浆裂缝', '冰裂蒸汽', '熔岩冰隙', '蒸汽裂缝'],
  },
  events: ['debuff.burn', 'charge.gather', 'weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.9,
  center: [0, 0.9],
  extentMax: 4.6,
  elemental: true,
  params: {
    length: { default: 4.6, min: 2.4, max: 6.6, about: 'How long the ice fissure splits the ground along x, in units.' },
    width: { default: 0.72, min: 0.34, max: 1.15, about: 'How wide the split and its molten seam open across the ice, in units.' },
    jag: { default: 1, min: 0.2, max: 1.8, about: 'How sharply the ice fissure zigzags along its length: 0.2 nearly straight, 1.8 heavily fractured.' },
    glow: { default: 1, min: 0.25, max: 1.8, about: 'Strength of the molten light shining out of the fissure and spilling onto the ice.' },
    steam: { default: 18, min: 0, max: 42, about: 'Steam puffs boiling up out of the fissure per second; 0 for none.' },
    steamHeight: { default: 1.9, min: 0.7, max: 3.1, about: 'How high the steam columns and puffs climb above the fissure, in units.' },
    embers: { default: 12, min: 0, max: 34, about: 'Glowing lava sparks rising from the molten seam per second; 0 for none.' },
    chips: { default: 14, min: 0, max: 34, about: 'Ice chips cracking off the icy rim per second; 0 for none.' },
    blisters: { default: 10, min: 0, max: 26, about: 'Lava blisters swelling and popping along the seam per second; 0 for none.' },
  },
  variants: {
    moltenSurge: {
      about: 'A violent volcanic split: wide, blazing and heavily fractured, throwing a dense column of steam and many embers.',
      colors: ['#ff6a1c', '#3d0b04', '#ffe08a', '#fff6cf'],
      params: { length: 5.8, width: 1.05, jag: 1.55, glow: 1.6, steam: 32, steamHeight: 2.7, embers: 26, chips: 22, blisters: 20 },
    },
    frozenHiss: {
      about: 'A narrow hairline split in thick blue ice: a cool dim seam with thin slow steam and few sparks.',
      colors: ['#6fd8ff', '#143a66', '#e8fbff', '#ffffff'],
      params: { length: 4.2, width: 0.45, jag: 1.2, glow: 0.55, steam: 10, steamHeight: 1.4, embers: 4, chips: 8, blisters: 4 },
      speed: 0.8,
    },
    shortRift: {
      about: 'A compact, low and wide melt crack with short steam and clustered sparks for a small floor tile.',
      params: { length: 3.2, width: 0.9, jag: 0.75, steam: 24, steamHeight: 1.0, embers: 18, chips: 26, blisters: 16 },
      scale: 0.85,
    },
    toxicFumes: {
      about: 'A sickly green brimstone fissure: vivid yellow-green lava glowing under heavy fumes that curl high.',
      colors: ['#8dff3a', '#1f3a0a', '#e9ffb0', '#fffff0'],
      params: { glow: 1.25, steam: 36, steamHeight: 2.8, embers: 18, blisters: 14 },
      pitch: 1.15,
    },
    silentCrust: {
      about: 'A cooled crust of lava cracking open quietly with barely any steam and only a faint glow along the seam.',
      params: { glow: 0.35, steam: 5, steamHeight: 1.1, embers: 0, chips: 6, blisters: 2 },
      speed: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
