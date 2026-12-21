import { bump, defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bronzeSeamPlate } from '../../shapes/earth-bronze-statue-green-wake.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'spreadRate'
  | 'seamDepth'
  | 'patinaTint'
  | 'plateSize'
  | 'gleamArc'
  | 'flakeRate'
  | 'moteRate'
  | 'ringReach';

/** Seamless 2 s cycle: whole number of frames at 12, 15, 30 and 60 fps. */
const PERIOD = 2;
const ATTACK = 0.36;
const RELEASE = 0.55;
const UP = Math.PI / 2;
const ROOM = 1.2;
const PLATE_MARGIN = 1.32;

/**
 * Clean release close curve: swells subtly on stop, then draws cleanly to 0 before the end of RELEASE so flat and
 * pixel themes leave zero faint ghosts or stray checker dots.
 */
function closeIn(e: number): number {
  if (e < 0.16) return 1 + 0.05 * ease.out(e / 0.16);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.16) / 0.66)));
}

/**
 * Shared builder for normal and reduced-motion plays. `calm` reduces particle drift speed, removes the opening wake
 * tremor, and steadies the metallic sheen while keeping the creeping seam patina unmistakable.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const waves = Math.round(fx.p.spreadRate);
  const seam = fx.p.seamDepth;
  const patina = fx.p.patinaTint;
  const P = fx.p.plateSize * k;
  const ringR = fx.p.ringReach * k;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightSoft = soft && fx.look.backdrop === 'light';
  const hot: Role = lightSoft ? 'accent' : 'core';

  // Patina creep curve over one 2 s breath: 0 waves holds steady; 1..3 waves creep visibly out and ebb per period.
  const creepBase = waves <= 0 ? 0.52 : 0.18 + 0.05 * waves;
  const creepAt = (u: number): number => {
    if (waves <= 0) return creepBase;
    return Math.min(1, creepBase + 0.8 * pulse(waves)(u));
  };
  const breathe = pulse(1);
  const plateY = P * 0.36;
  const plinthY = -P * 0.56;
  const plateQuad = P * PLATE_MARGIN;
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };
  const closePlate = flat
    ? { size: (e: number) => (closeIn(e) < 0.18 ? 0 : closeIn(e)) }
    : { size: closeIn, alpha: keys([0, 1], [0.18, 1], [0.82, 0]) };

  // ---- 1. Ground Plinth Patina Ring (`patinaRing`): concentric oxidation waves spreading under the guardian.
  if (flat) {
    // Opening oxidation pulse.
    fx.shape(solidRing, {
      name: 'patinaRing', loop: false, space: 'ground', pos: [0, plinthY], dur: 0.72, size: ringR,
      color: 'primary', color2: 'accent', glow: 0,
      p: {
        radius: ramp(0.22, 0.88, ease.outCubic),
        width: keys([0, 0], [0.12, (pix ? 0.14 : 0.085) * Math.sqrt(chunk)], [0.68, (pix ? 0.09 : 0.05) * Math.sqrt(chunk)], [0.82, 0], [1, 0]),
      },
    });
    // Looping breath oxidation wave.
    fx.shape(solidRing, {
      name: 'patinaRing', at: ATTACK, space: 'ground', pos: [0, plinthY], size: ringR,
      color: 'primary', color2: 'accent', glow: 0,
      p: {
        radius: (u) => 0.24 + 0.68 * ease.out(Math.max(0, (u - 0.14) / 0.78)),
        width: keys([0, 0], [0.14, 0], [0.22, (pix ? 0.14 : 0.085) * Math.sqrt(chunk)], [0.76, (pix ? 0.09 : 0.05) * Math.sqrt(chunk)], [0.88, 0], [1, 0]),
      },
      close: { size: (e) => (closeIn(e) < 0.28 ? 0 : closeIn(e)) },
    });
  } else {
    fx.shape(ring, {
      name: 'patinaRing', loop: false, space: 'ground', pos: [0, plinthY], dur: 0.75, size: ringR * ROOM,
      color: 'primary', color2: 'accent', glow: 0.82,
      alpha: keys([0, 0], [0.16, 0.85], [1, 0]),
      p: { radius: ramp(0.22 / ROOM, 0.88 / ROOM, ease.outCubic), width: ramp(0.115 / ROOM, 0.026 / ROOM, ease.out), bloom: 0.68 },
    });
    fx.shape(ring, {
      name: 'patinaRing', at: ATTACK, space: 'ground', pos: [0, plinthY], size: ringR * ROOM,
      color: 'primary', color2: 'accent', glow: 0.78,
      alpha: keys([0, 0], [0.14, 0], [0.28, 0.74], [0.94, 0], [1, 0]),
      p: {
        radius: (u) => (0.22 + 0.68 * ease.out(Math.max(0, (u - 0.14) / 0.8))) / ROOM,
        width: ramp(0.095 / ROOM, 0.024 / ROOM, ease.out),
        bloom: 0.65,
      },
      close: { size: closeIn, alpha: keys([0, 1], [0.65, 0]) },
    });
  }

  // ---- 2. Riveted Bronze Guardian Plate (`plate`): opening unfold handing off cleanly to the sustained loop.
  fx.shape(bronzeSeamPlate, {
    name: 'plate', loop: false, dur: ATTACK, pos: [0, plateY], size: plateQuad,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.38 : 0,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.45 + 0.55 * ease.out(u)) : 0),
    p: {
      creep: (u) => creepBase * ease.outCubic(u),
      seam,
      patina,
      gleam: 0,
      open: (u) => 0.35 + 0.65 * ease.outBack(u),
    },
  });
  fx.shape(bronzeSeamPlate, {
    name: 'plate', at: ATTACK, pos: [0, plateY], size: plateQuad,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.38 : 0,
    alpha: 1,
    p: {
      creep: creepAt,
      seam,
      patina,
      gleam: calm ? 0.12 : (u) => u,
      open: (u) => 1 + (calm ? 0 : 0.025 * breathe(u)),
    },
    close: closePlate,
  });

  // ---- 3. Waking Shoulder Seam Arcs (`seamArcs`): twin luminous ribbons hugging outside the bronze shoulders.
  if (fx.p.gleamArc > 0.02) {
    const arcW = (0.055 + 0.045 * fx.p.gleamArc) * (flat ? Math.sqrt(chunk) : 1);
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'seamArcs', at: ATTACK,
        path: (s, u) => {
          const swell = calm ? 0 : 0.09 * breathe(u);
          const ang = -0.62 + s * 1.56;
          const rx = P * (0.76 + swell);
          const ry = P * (0.82 + swell * 0.6);
          return [side * (0.14 * P + Math.cos(ang) * rx), plateY + Math.sin(ang) * ry];
        },
        head: 1,
        tail: 0,
        width: (u) => arcW * (0.62 + 0.38 * breathe(u)),
        taper: (s) => Math.sin(s * Math.PI),
        color: ['primary', 'accent', hot],
        alpha: flat ? 1 : (u) => 0.62 + 0.32 * breathe(u),
        glow: soft ? 0.92 : 0,
        segments: 14,
        close: flat
          ? { size: keys([0, 1], [0.24, 0]), alpha: keys([0, 1], [0.239, 1], [0.24, 0]) }
          : { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.45, 0]) },
      });
    }
  }

  // ---- 4. Shedding Verdigris Flakes (`flakes`): crusted patina chips crumbling downward under real gravity.
  if (fx.p.flakeRate >= 1) {
    const flakeSize: readonly [number, number] = pix ? [0.085, 0.135] : [0.068, 0.115];
    const flakeSizeOver = flat
      ? keys([0, 0.45], [0.18, 1], [0.74, 0.72], [1, 0])
      : keys([0, 0.3], [0.16, 1], [0.78, 0.75], [1, 0.1]);
    // Sustained stream (max life 1.0 divides PERIOD = 2 exactly for a seamless loop, and stays well inside bounds).
    fx.sprites({
      name: 'flakes', sprite: 'shard', at: ATTACK, rate: fx.p.flakeRate * n, life: [0.55, 1.0],
      from: { shape: 'box', w: P * 1.05, h: P * 0.85, at: [0, plateY + 0.06 * P] },
      dir: -UP, spread: 0.9,
      speed: calm ? [0.1, 0.24] : [0.18, 0.44],
      gravity: calm ? 1.0 : 2.0,
      drag: 1.75,
      size: flakeSize,
      aspect: [1.1, 1.8],
      sizeOver: flakeSizeOver,
      rot: [0, 6.28],
      spin: calm ? [-0.8, 0.8] : [-2.4, 2.4],
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.35),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.55 : 0,
      close: shrinkOut,
    });
    // Opening crack burst.
    fx.sprites({
      name: 'flakes', loop: false, sprite: 'shard', at: 0.05, emit: 0.14,
      count: Math.max(4, Math.round(fx.p.flakeRate * 0.45)) * n,
      life: [0.4, 0.65],
      from: { shape: 'box', w: P * 0.9, h: P * 0.8, at: [0, plateY] },
      dir: -UP, spread: 1.35,
      speed: calm ? [0.16, 0.38] : [0.28, 0.68],
      gravity: calm ? 1.0 : 2.0,
      drag: 1.75,
      size: flakeSize,
      sizeOver: flat ? keys([0, 0.5], [0.2, 1], [0.72, 0.6], [1, 0]) : bump(0.22),
      rot: [0, 6.28],
      spin: [-2.2, 2.2],
      alphaOver: flat ? fade(0, 0) : fade(0.06, 0.35),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.6 : 0,
    });
    // Crisp stop crumble finishing well before RELEASE.
    fx.sprites({
      name: 'flakes', when: 'stop', sprite: 'shard', emit: 0.08,
      count: Math.max(3, Math.round(fx.p.flakeRate * 0.3)) * n,
      life: [0.18, 0.28],
      from: { shape: 'box', w: P * 0.8, h: P * 0.65, at: [0, plateY] },
      dir: -UP, spread: 1.2,
      speed: [0.4, 0.85],
      gravity: calm ? 1.0 : 2.0,
      drag: 1.4,
      size: flakeSize,
      sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
      rot: [0, 6.28],
      alphaOver: flat ? fade(0, 0) : fade(0.05, 0),
      color: ['primary', 'accent'],
      glow: soft ? 0.65 : 0,
    });
  }

  // ---- 5. Rising Patina Motes & Bronze Gleam Flecks (`spores`): buoyant oxidized motes lifting off the seams.
  if (fx.p.moteRate >= 1) {
    const moteSize: readonly [number, number] = pix ? [0.08, 0.125] : [0.06, 0.11];
    const moteSizeOver = flat
      ? keys([0, 0.35], [0.18, 1], [0.75, 0.72], [1, 0])
      : keys([0, 0.25], [0.16, 1], [0.78, 0.75], [1, 0.15]);
    fx.sprites({
      name: 'spores', sprite: 'mote', at: ATTACK, rate: fx.p.moteRate * n, life: [0.6, 1.0],
      from: { shape: 'box', w: P * 1.05, h: P * 0.8, at: [0, plateY - 0.08 * P] },
      dir: UP, spread: 0.55,
      speed: calm ? [0.18, 0.38] : [0.28, 0.56],
      gravity: -(calm ? 0.45 : 0.9),
      drag: 1.45,
      wobble: { amp: 0.07, freq: 1.2 },
      size: moteSize,
      sizeOver: moteSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.36),
      color: [hot, 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
    // Release upward shimmer finishing cleanly inside RELEASE.
    fx.sprites({
      name: 'spores', when: 'stop', sprite: 'mote', emit: 0.08,
      count: Math.max(4, Math.round(fx.p.moteRate * 0.35)) * n,
      life: [0.2, 0.3],
      from: { shape: 'box', w: P * 0.85, h: P * 0.55, at: [0, plateY] },
      dir: UP, spread: 0.6,
      speed: [0.9, 1.5],
      drag: 1.6,
      size: moteSize,
      sizeOver: keys([0, 1], [0.68, 0.88], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fade(0.05, 0),
      color: [hot, 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 6. Breathing Verdigris Aura Light, Subtle Wake Feel & Metallic Sounds.
  fx.light({
    name: 'light', loop: false, dur: ATTACK + 0.35, pos: [0, plateY], color: 'primary',
    intensity: keys([0, 0], [0.25, 1.05], [1, 0]),
    radius: P * 2.6 + 0.8,
  });
  fx.light({
    name: 'light', at: ATTACK, pos: [0, plateY], color: 'primary',
    intensity: (u) => 0.55 + 0.32 * breathe(u),
    radius: P * 2.4 + 0.6,
  });
  if (!calm) {
    fx.feel({ shake: 0.07, zoom: 0.015 });
  }
  fx.sound('heavy', { volume: 0.42, pitch: 0.72 });
  fx.sound('rise', { at: 0.14, volume: 0.34, pitch: 0.85 });
  fx.sound('sparkle', { when: 'stop', volume: 0.38, pitch: 0.92 });
}

export default defineEffect({
  id: 'earth.bronze-statue-green-wake',
  title: 'Bronze Statue Green Wake',
  category: 'earth',
  kind: 'creep',
  objects: ['plate'],
  source: 'bronze-statue-green-wake/varnholt-seam-verdigris',
  use: 'A bronze guardian stirs to life as pale verdigris patina creeps out of its welded seams and flakes drift off: hold while awakened and stop when it stills.',
  find: {
    en: ['bronze statue', 'verdigris', 'patina', 'green wake', 'riveted bronze', 'seam patina', 'golem wake', 'oxidized metal', 'statue awakening'],
    zh: ['青铜雕像', '铜绿', '锈斑蔓延', '雕像苏醒', '焊缝铜锈', '石像唤醒'],
  },
  events: ['buff.defense', 'debuff.petrify'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.55,
  center: [0, 0.25],
  // At max params (plateSize 1.85, ringReach 1.95, flakeRate 34, moteRate 38), plate, rings and particles stay within 3.65 units.
  extentMax: 3.65,
  elemental: true,
  params: {
    spreadRate: { default: 1, min: 0, max: 3, about: 'Patina creep waves pulsing outward from the bronze seams per 2 s cycle; 0 holds a steady bloom. Rounded to a whole number.' },
    seamDepth: { default: 1.0, min: 0.45, max: 1.75, about: 'Depth and width of the welded bronze joints, riveted bosses and glowing hairline cracks.' },
    patinaTint: { default: 1.0, min: 0.35, max: 1.7, about: 'Richness and reach of the crusted verdigris patina lace across the bronze plate: 0.35 bare bronze, 1.7 heavy crust.' },
    plateSize: { default: 1.28, min: 0.72, max: 1.85, about: 'Half-size of the riveted bronze guardian plate, in units.' },
    gleamArc: { default: 1.0, min: 0, max: 1.8, about: 'Thickness of the luminous seam-wake arcs hugging the bronze shoulders; 0 for none.' },
    flakeRate: { default: 14, min: 0, max: 34, about: 'Crusted verdigris patina flakes crumbling downward from the seams per second under gravity; 0 for none.' },
    moteRate: { default: 16, min: 0, max: 38, about: 'Glowing patina dust motes and metallic flecks drifting upward per second; 0 for none.' },
    ringReach: { default: 1.42, min: 0.65, max: 1.95, about: 'Radius of the oxidation ring spreading across the plinth beneath the statue, in units.' },
  },
  variants: {
    agedVerdigris: {
      about: 'Ancient harbour guardian: pale mint-green patina lace creeping richly over deep weathered bronze with drifting flakes.',
      colors: ['#5ee6b8', '#6b4426', '#c4ffea', '#f2fff9'],
      params: { patinaTint: 1.55, seamDepth: 1.3, flakeRate: 24, spreadRate: 1 },
      speed: 0.85,
    },
    gildedAwake: {
      about: 'Burnished temple colossus stirring: polished warm bronze showing wide golden seams, crisp arcs and brisk rising flecks.',
      colors: ['#69e8b8', '#c27a34', '#ffe270', '#fffbe6'],
      params: { patinaTint: 0.55, seamDepth: 1.55, gleamArc: 1.5, moteRate: 30, spreadRate: 2 },
    },
    seaSaltCrust: {
      about: 'Tide-beaten coastal sentinel: thick turquoise salt-patina crusted across a wide riveted plate with heavy flaking.',
      colors: ['#38d9c8', '#2c5364', '#a8fff3', '#edfffd'],
      params: { plateSize: 1.65, patinaTint: 1.65, flakeRate: 32, ringReach: 1.7 },
      speed: 0.8,
    },
    quietRelic: {
      about: 'A still museum relic barely stirring: compact bronze plate with a steady patina film and no seam arcs or falling flakes.',
      scale: 0.82,
      params: { spreadRate: 0, patinaTint: 0.85, gleamArc: 0, flakeRate: 0, moteRate: 10 },
      parts: { seamArcs: { off: true }, flakes: { off: true } },
    },
    forgeEmber: {
      about: 'Molten core waking beneath dark oxidized bronze: blazing copper-amber seams pulsing swiftly with rising sparks.',
      colors: ['#52c48c', '#4a2f22', '#ff8236', '#fff2cc'],
      params: { spreadRate: 3, seamDepth: 1.65, moteRate: 34, flakeRate: 20 },
      speed: 1.25,
    },
    warmGoldPulse: {
      about: 'Burnished gold statue pulsing with warm amber light, golden shoulder arcs and gently rising warmth motes.',
      colors: ['#ffba38', '#b87a14', '#ffe57f', '#fff8d6'],
      params: { spreadRate: 2, patinaTint: 0.9, seamDepth: 1.2, plateSize: 1.38, gleamArc: 1.25, flakeRate: 0, moteRate: 28, ringReach: 1.5 },
      parts: { flakes: { off: true } },
      glow: 1.25,
      speed: 0.9,
    },
    brassPatinaFront: {
      about: 'Bright polished brass guardian with a vivid green oxidation front pulsing outward across the metal from every seam.',
      colors: ['#2bbf63', '#e0b23e', '#9aff8a', '#f4ffe4'],
      params: { spreadRate: 3, patinaTint: 1.05, seamDepth: 1.0, plateSize: 1.45, flakeRate: 10, moteRate: 18, ringReach: 1.55 },
      speed: 1.05,
    },
    crimsonSeamPress: {
      about: 'Heavy compressed dark metal plate glowing along deep crimson seams with red stress arcs, falling shards and rising sparks.',
      colors: ['#e61919', '#252328', '#ff3324', '#ffd6cc'],
      params: { spreadRate: 2, patinaTint: 0.36, seamDepth: 1.75, plateSize: 1.48, gleamArc: 1.3, flakeRate: 28, moteRate: 30, ringReach: 0.8 },
      parts: { patinaRing: { off: true } },
      stretch: [1.2, 0.85],
      intensity: 1.18,
      glow: 1.3,
      speed: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
