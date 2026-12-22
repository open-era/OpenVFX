import { bump, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { aircraftWingFrost, rimeFeatherFan } from '../../shapes/ice-wing-frost-crackle.ts';

type Params =
  | 'crystalCount'
  | 'growthRate'
  | 'frostTint'
  | 'wingSize'
  | 'plateSize'
  | 'rimeReach'
  | 'needleRate'
  | 'mistRate';

/** 3 s is a whole number of drawings at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 3;
const RELEASE = 0.55;
const ATTACK = 0.24;
/** Flat themes: solid opening length so standing loops never draw half faded in. */
const OPEN = 0.25;

function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const count = Math.max(2, Math.min(6, Math.round(fx.p.crystalCount)));
  const waves = calm ? 1 : Math.max(1, Math.round(fx.p.growthRate));
  const tint = fx.p.frostTint;
  const W = fx.p.wingSize;
  const pSize = fx.p.plateSize;
  const reach = fx.p.rimeReach;

  // Per-play random frost phase and subtle wing angle variation so each seed feels freshly frozen.
  const basePhase = fx.rand.angle();
  const wingRot = 0.14 + fx.rand.range(-0.04, 0.04);
  const cosR = Math.cos(wingRot);
  const sinR = Math.sin(wingRot);

  // Wing geometry in local coordinates before wingRot.
  const wingHalfW = 1.56 * W;
  const wingHalfH = 1.04 * W;
  const halfSpanUnits = 0.84 * wingHalfW;

  // Map wing-local (lx, ly) into effect world coordinates.
  const toWorld = (lx: number, ly: number): Vec2 => [lx * cosR - ly * sinR, lx * sinR + ly * cosR];

  // Leading edge point along normalized span s in [0, 1].
  const leadLocal = (s: number): Vec2 => {
    const lx = (-1 + 2 * s) * halfSpanUnits;
    const ly = (0.58 * (1 - s) + 0.34 * s) * wingHalfH;
    return [lx, ly];
  };

  // Trail edge point along normalized span s in [0, 1].
  const trailLocal = (s: number): Vec2 => {
    const lx = (-1 + 2 * s) * halfSpanUnits;
    const ly = (-0.56 * (1 - s) - 0.18 * s) * wingHalfH;
    return [lx, ly];
  };

  const growOpen = (u: number): number => 0.25 + 0.75 * ease.outBack(u);

  // Clean close envelopes over RELEASE: seam ribbon & crystal plates clear first, then wing panel shrinks cleanly.
  // Flat ribbons cut alpha to 0 once width reaches 0 so zero empty vertices remain at end of release.
  const wingClose = flat
    ? { size: keys([0, 1], [0.22, 1.03], [0.60, 0]) }
    : { size: keys([0, 1], [0.64, 0.94]), alpha: keys([0, 1], [0.64, 0]) };
  const plateClose = flat
    ? { size: keys([0, 1], [0.12, 1.12], [0.42, 0]) }
    : { size: keys([0, 1], [0.15, 1.12], [0.54, 0]), alpha: keys([0, 1], [0.52, 0]) };
  const seamClose = flat
    ? { size: keys([0, 1], [0.34, 0]), alpha: keys([0, 1], [0.34, 1], [0.35, 0]) }
    : { size: keys([0, 1], [0.50, 0]), alpha: keys([0, 1], [0.50, 0]) };

  const waveAt = (u: number): number => (calm ? basePhase : basePhase + u * waves * TAU);

  // ---- 1. wingPanel: parked swept aluminum aircraft wing with panel seams and creeping feathery rime.
  if (flat) {
    fx.shape(aircraftWingFrost, {
      name: 'wingPanel',
      space: 'ground',
      loop: false,
      dur: OPEN,
      pos: [0, 0, 0.035],
      rot: wingRot,
      size: [(u) => wingHalfW * growOpen(u), (u) => wingHalfH * growOpen(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { reach: (u) => reach * (0.25 + 0.75 * ease.outCubic(u)), wave: basePhase, tint, bloom: 0 },
      close: wingClose,
    });
  }
  fx.shape(aircraftWingFrost, {
    name: 'wingPanel',
    space: 'ground',
    at: flat ? OPEN : 0,
    pos: [0, 0, 0.035],
    rot: wingRot,
    size: [wingHalfW, wingHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.34 : 0,
    p: {
      reach: (u) => Math.min(1, reach * (0.68 + 0.32 * (0.5 + 0.5 * Math.sin(waveAt(u))))),
      wave: waveAt,
      tint,
      bloom: soft ? 0.62 : 0,
    },
    close: wingClose,
  });

  // ---- 2. rimeSeam: bright frosty ribbon creeping along the leading edge and fanning down the central rib seam.
  const seamW = (pixel ? 0.088 : flat ? 0.08 : 0.075) * (0.78 + 0.22 * W);
  // Leading edge rime lace raised slightly above the wing skin.
  fx.ribbon({
    name: 'rimeSeam',
    space: 'ground',
    at: flat ? OPEN : 0,
    segments: 22,
    path: (s, u): Vec3 => {
      const [lx, ly] = leadLocal(0.04 + s * 0.88);
      const jitter = calm ? 0 : Math.sin(s * 18 - waveAt(u)) * 0.018 * W;
      const [wx, wy] = toWorld(lx, ly + jitter);
      return [wx, wy, 0.085 + 0.025 * Math.sin(s * Math.PI) * W];
    },
    width: (u) => seamW * (0.82 + 0.18 * Math.sin(waveAt(u))),
    taper: (s) => Math.sin(s * Math.PI) ** 0.65,
    color: ['accent', 'accent', 'core'],
    alpha: flat ? 1 : 0.88,
    glow: soft ? 0.84 : 0,
    close: seamClose,
  });

  // Chordwise seam frost lace branching down the main panel rib (s = 0.56).
  fx.ribbon({
    name: 'rimeSeam',
    space: 'ground',
    at: flat ? OPEN : 0,
    segments: 14,
    path: (s): Vec3 => {
      const [lx0, ly0] = leadLocal(0.56);
      const [lx1, ly1] = trailLocal(0.56);
      const t = s * Math.min(0.92, 0.28 + reach * 0.65);
      const [wx, wy] = toWorld(lx0 + (lx1 - lx0) * t, ly0 + (ly1 - ly0) * t);
      return [wx, wy, 0.075 + 0.02 * (1 - s) * W];
    },
    width: (u) => seamW * 0.72 * (0.78 + 0.22 * Math.cos(waveAt(u))),
    taper: (s) => (1 - s * 0.78) * Math.sin(Math.min(1, s * 6) * (Math.PI / 2)),
    color: ['accent', 'primary', 'core'],
    alpha: flat ? 1 : 0.82,
    glow: soft ? 0.78 : 0,
    close: seamClose,
  });

  // ---- 3. frostPlates: bold fanned feathery 6-branch hoarfrost crystal rosettes perched along the wing seams.
  const basePlateR = 0.43 * pSize * (0.76 + 0.24 * W);
  for (let i = 0; i < count; i += 1) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const spanS = 0.14 + frac * 0.70;
    const [lx0, ly0] = leadLocal(spanS);
    const [lx1, ly1] = trailLocal(spanS);
    // Alternate between leading-edge crust and deeper along the panel seam as rimeReach allows.
    const chordFrac = (i % 2 === 0 ? 0.08 : 0.26 + 0.26 * reach);
    const localX = lx0 + (lx1 - lx0) * chordFrac;
    const localY = ly0 + (ly1 - ly0) * chordFrac;
    const worldPos = toWorld(localX, localY);
    const plateR = basePlateR * (i % 2 === 0 ? 1.08 : 0.88);
    const phaseOff = frac * TAU;
    const rotStatic = wingRot + i * 0.52;

    const spreadAt = (u: number): number => {
      const pulse = calm ? 0.80 : 0.46 + 0.34 * (0.5 + 0.5 * Math.sin(waveAt(u) - phaseOff));
      return Math.min(0.82, pulse);
    };
    const shimmerAt = (u: number): number => (calm ? 0.55 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(waveAt(u) - phaseOff)));

    const plateZ = 0.07 + (i % 2 === 0 ? 0.025 : 0.01);
    if (flat) {
      fx.shape(rimeFeatherFan, {
        name: 'frostPlates',
        space: 'ground',
        loop: false,
        dur: OPEN,
        pos: (u): Vec3 => [worldPos[0] * growOpen(u), worldPos[1] * growOpen(u), plateZ],
        rot: rotStatic,
        size: (u) => plateR * growOpen(u),
        color: 'accent',
        color2: 'primary',
        color3: 'core',
        glow: 0,
        p: { spread: spreadAt(0), shimmer: shimmerAt(0), tint, bloom: 0 },
        close: plateClose,
      });
    }
    fx.shape(rimeFeatherFan, {
      name: 'frostPlates',
      space: 'ground',
      at: flat ? OPEN : 0,
      pos: [worldPos[0], worldPos[1], plateZ],
      rot: rotStatic,
      size: plateR,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      alpha: 1,
      glow: soft ? 0.72 : 0,
      p: {
        spread: spreadAt,
        shimmer: shimmerAt,
        tint,
        bloom: soft ? 0.88 : 0,
      },
      close: plateClose,
    });
  }

  fx.light({
    name: 'frostPlates',
    pos: toWorld(0, 0.12 * wingHalfH),
    color: 'accent',
    radius: 2.4 * W,
    intensity: (u) => 0.55 + 0.25 * Math.sin(waveAt(u)),
    close: { alpha: keys([0, 1], [0.52, 0]) },
  });

  // ---- 4. needles: sharp crackling ice-needle glints snapping off the freezing seams under real gravity.
  // Max life 0.75 s divides PERIOD 3 s evenly (4x).
  const [e0x, e0y] = toWorld(...leadLocal(0.08));
  const [e1x, e1y] = toWorld(...leadLocal(0.88));
  const nRate = fx.p.needleRate * fx.intensity * (calm ? 0.5 : 1);
  fx.sprites({
    name: 'needles',
    space: 'ground',
    sprite: 'spark',
    rate: nRate,
    life: [0.30, 0.75],
    from: { shape: 'line', from: [e0x, e0y], to: [e1x, e1y] },
    depthOffset: (p) => (0.06 + p.r[3]! * 0.16 + Math.sin(p.u * Math.PI) * 0.36) * W,
    dir: Math.PI / 2 + wingRot,
    spread: 2.2,
    speed: [0.25, 1.15],
    drag: 2.6,
    gravity: 2.2,
    size: [0.055 * (pixel ? 0.75 : 1), 0.09 * (pixel ? 0.75 : 1)],
    aspect: pixel ? 1 : [2.0, 3.6],
    sizeOver: flat ? keys([0, 0.3], [0.24, 1], [0.70, 0.5], [0.71, 0]) : bump(0.28),
    color: ['core', 'accent', 'primary'],
    alphaOver: flat ? fade(0, 0) : fade(0.08, 0.35),
    glow: soft ? 0.92 : 0,
    close: { size: keys([0, 1], [0.38, 0]) },
  });

  // Crisp frost crackle shatter burst along the wing when stopped.
  fx.sprites({
    name: 'needles',
    space: 'ground',
    when: 'stop',
    sprite: 'shard',
    count: Math.max(4, Math.round((8 + count * 2) * k)),
    life: [0.20, 0.38],
    from: { shape: 'line', from: [e0x, e0y], to: [e1x, e1y] },
    depthOffset: (p) => (0.06 + p.r[3]! * 0.18 + Math.sin(p.u * Math.PI) * 0.48) * W,
    dir: Math.PI / 2 + wingRot,
    spread: 2.6,
    speed: [0.8, 2.2],
    drag: 3.0,
    gravity: 3.4,
    size: [0.075 * (pixel ? 0.7 : 1), 0.13 * (pixel ? 0.7 : 1)],
    aspect: pixel ? [1, 1.4] : [1.4, 2.5],
    rot: pixel ? 0 : [0, TAU],
    spin: calm || pixel ? 0 : [-6, 6],
    sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.72, 0.5], [0.73, 0]) : fall(0.35),
    color: ['core', 'primary', 'accent'],
    alphaOver: flat ? fade(0, 0) : fall(0.4),
    glow: soft ? 0.8 : 0,
  });

  // ---- 5. frostMist: cold night-air ice specks settling gently down onto the parked wing under real gravity.
  // Max life 1.0 s divides PERIOD 3 s evenly (3x).
  if (fx.p.mistRate >= 1) {
    const mRate = fx.p.mistRate * fx.intensity * (calm ? 0.5 : 1);
    fx.sprites({
      name: 'frostMist',
      space: 'ground',
      sprite: 'mote',
      rate: mRate,
      life: [0.5, 1.0],
      from: { shape: 'box', w: wingHalfW * 1.85, h: 0.95 * W, at: [0, 0.42 * W] },
      depthOffset: (p) => (0.55 - p.u * 0.46 + p.r[3]! * 0.25) * W,
      dir: -Math.PI / 2,
      spread: 1.2,
      speed: [0.12, 0.48],
      drag: 1.6,
      gravity: 1.35,
      wobble: calm ? undefined : { amp: 0.14, freq: 2.5 },
      size: [0.055, 0.088],
      sizeOver: flat ? keys([0, 0.3], [0.22, 1], [0.70, 0.5], [0.71, 0]) : keys([0, 0.3], [0.22, 1], [0.68, 0.85], [1, 0]),
      color: ['accent', 'secondary'],
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.36),
      glow: soft ? 0.82 : 0,
      close: { size: keys([0, 1], [0.36, 0]) },
    });
  }

  // ---- Sound & gentle feel.
  fx.sound('sparkle', { at: 0, pitch: 1.42, volume: 0.42 });
  fx.sound('shield', { loop: true, pitch: 1.55, volume: 0.18 });
  fx.sound('pop', { when: 'stop', pitch: 1.32, volume: 0.48 });

  if (!calm) {
    fx.feel({ at: 0, zoom: 0.012 });
    fx.feel({ when: 'stop', shake: 0.05 });
  }
}

export default defineEffect({
  id: 'ice.wing-frost-crackle',
  title: 'Wing Frost Crackle',
  category: 'ice',
  kind: 'creep',
  use: 'Thin white rime creeps back from the leading edge of a parked aircraft wing in settling night air, fanning into feathery frost plates along the panel seams until cleared.',
  find: {
    en: ['wing frost', 'rime', 'hoarfrost', 'ice crystals', 'frost crackle', 'aircraft wing', 'freezing', 'feathery ice', 'frost spread', 'winter'],
    zh: ['机翼结霜', '霜花', '冰晶', '雾凇', '结冰蔓延', '羽毛冰晶', '机翼', '冬夜'],
  },
  events: ['debuff.freeze', 'weather.snow', 'debuff.slow'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.05,
  center: [0, 0.02],
  // At max wingSize 1.4, plateSize 1.65, crystalCount 6, needleRate 26, mistRate 24.
  extentMax: 3.1,
  elemental: true,
  source: 'wing-frost-crackle/rime-feather-spread-wing',
  params: {
    crystalCount: { default: 4, min: 2, max: 6, about: 'Number of feathery hoarfrost crystal rosettes blooming along the wing seams; rounded to a whole number.' },
    growthRate: { default: 2, min: 1, max: 4, about: 'Freezing crackle waves pulsing across the wing seams each 3 s period; rounded to a whole number.' },
    frostTint: { default: 1, min: 0.2, max: 1.8, about: 'How strongly the crystalline frost tint colours the feathery rime plates over the wing metal.' },
    wingSize: { default: 1, min: 0.68, max: 1.4, about: 'Overall span and chord scale of the parked aircraft wing.' },
    plateSize: { default: 1, min: 0.55, max: 1.65, about: 'Size of the fanned feathery hoarfrost crystal plates along the seams.' },
    rimeReach: { default: 0.72, min: 0.3, max: 1.0, about: 'How far back from the leading edge the rime coat spreads across the wing chord.' },
    needleRate: { default: 10, min: 2, max: 26, about: 'Crackling ice-needle glints snapping off the freezing seams per second.' },
    mistRate: { default: 10, min: 0, max: 24, about: 'Cold night-air frost specks settling down onto the wing per second; 0 for none.' },
  },
  variants: {
    hoarfrostDawn: {
      about: 'Dense feathery cyan-white hoarfrost covering the whole wing chord with six broad crystal fans and brisk crackling needles.',
      colors: ['#7ce8ff', '#273854', '#e6f8ff', '#ffffff'],
      params: { crystalCount: 6, rimeReach: 0.98, plateSize: 1.45, frostTint: 1.35, needleRate: 20, mistRate: 18 },
    },
    blackIceGlaze: {
      about: 'Deep midnight-indigo wing metal with a thin, glassy rime crust along the leading edge and no settling mist.',
      colors: ['#4a7dff', '#1a233d', '#94c4ff', '#e8f5ff'],
      params: { crystalCount: 2, rimeReach: 0.38, plateSize: 0.68, frostTint: 1.6, growthRate: 1, mistRate: 0 },
    },
    arcticGale: {
      about: 'Fast-pulsing crystalline pale-violet and silver rime whipped sideways by a biting hangar draught.',
      colors: ['#c7b8ff', '#353257', '#73f0ff', '#ffffff'],
      params: { growthRate: 4, crystalCount: 5, needleRate: 24, mistRate: 22 },
      wind: 2.4,
      speed: 1.25,
    },
    bareWingFrost: {
      about: 'Subtle metal rime and sparse settling frost with no leading-edge seam ribbon, for a quiet hangar idle.',
      params: { crystalCount: 3, plateSize: 0.85, needleRate: 5, mistRate: 6 },
      parts: { rimeSeam: { off: true } },
      speed: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
