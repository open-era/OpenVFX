import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { rankPillar } from '../../shapes/reward-level-up-pillar-burst.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'columnHeight'
  | 'columnWidth'
  | 'coreBrightness'
  | 'riseSpeed'
  | 'ringRadius'
  | 'crownSize'
  | 'sparkles'
  | 'afterglow';

const DURATION = 1.45;
const UP = Math.PI / 2;

/** Builds both normal and reduced-motion versions from one shared choreography so they never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const D = fx.duration;
  const H = fx.p.columnHeight;
  const W = fx.p.columnWidth;
  const core = fx.p.coreBrightness;
  const riseSpeed = fx.p.riseSpeed;
  const ringR = fx.p.ringRadius;
  const crownR = fx.p.crownSize;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Climb duration in normalised effect time (faster riseSpeed reaches the crown earlier).
  const climbU = Math.min(0.48, Math.max(0.16, 0.30 / riseSpeed));
  const peakTime = climbU * D;

  // ---- 1. Ground shock rings at the hero's boots: ignition ring + peak rank-up shockwave.
  if (flat) {
    fx.shape(solidRing, {
      name: 'baseRing', at: 0, dur: 0.52, space: 'ground', pos: [0, 0], size: ringR * k,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.18 * Math.min(chunk, 1.35), 0) },
    });
    fx.shape(solidRing, {
      name: 'baseRing', at: peakTime * 0.72, dur: Math.min(0.62, D - peakTime * 0.72 - 0.1), space: 'ground', pos: [0, 0],
      size: ringR * 1.18 * k, color: 'secondary', color2: 'accent', glow: 0,
      p: { radius: ramp(0.18, 0.94, ease.outCubic), width: ramp(0.16 * Math.min(chunk, 1.35), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'baseRing', at: 0, dur: 0.56, space: 'ground', pos: [0, 0], size: ringR * k,
      color: 'primary', color2: 'core', glow: 0.85, alpha: fall(0.24, ease.out),
      p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.18, 0.03, ease.out), bloom: 0.85 },
    });
    fx.shape(ring, {
      name: 'baseRing', at: peakTime * 0.72, dur: Math.min(0.66, D - peakTime * 0.72 - 0.1), space: 'ground', pos: [0, 0],
      size: ringR * 1.18 * k, color: 'secondary', color2: 'accent', glow: 0.85, alpha: fall(0.24, ease.out),
      p: { radius: ramp(0.18, 0.94, ease.outCubic), width: ramp(0.16, 0.03, ease.out), bloom: 0.85 },
    });
  }

  // ---- 2. Soft radiant column aura behind the shaft on glowing themes (shares `pillar` part name).
  if (soft) {
    fx.shape(glow, {
      name: 'pillar', at: 0, dur: 0.88 * D, pos: [0, H * 0.46], size: [W * 1.55 * k, H * 0.6 * k],
      color: 'secondary', color2: 'primary', glow: 0.72,
      alpha: (u) => Math.min(0.48, 0.28 + 0.14 * core) * keys([0, 0], [climbU * 0.9, 1], [0.68, 0.72], [1, 0])(u),
      p: { power: 1.85 },
    });
  }

  // ---- 3. Main rising rank light pillar: pulls smoothly up from the hero's boots, brightens, then narrows shut.
  const pillarEnd = 0.90;
  const pillarProgress = (u: number): number => ease.outCubic(Math.min(1, u / climbU));
  const pillarWidth = (u: number): number => {
    if (u >= pillarEnd) return 0;
    if (u < climbU) return 0.48 + 0.52 * ease.out(u / climbU);
    if (u < 0.60) return 1.0 + 0.08 * Math.sin(((u - climbU) / Math.max(0.1, 0.60 - climbU)) * Math.PI);
    const t = (u - 0.60) / (pillarEnd - 0.60);
    return (1 - t) * (1 - t);
  };
  fx.shape(rankPillar, {
    name: 'pillar', at: 0, dur: D, pos: [0, H * 0.5], size: [W * 1.15 * k, H * 0.56],
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.46 : 0,
    alpha: flat ? 1 : keys([0, 0.2], [0.07, 1], [0.78, 0.95], [pillarEnd, 0]),
    p: {
      progress: pillarProgress,
      width: pillarWidth,
      core,
      scroll: (u) => u * 14.0,
      calm: calm ? 1 : 0,
    },
  });

  // ---- 4. Rising elliptical halo collars lifting horizontally up the shaft from boots to crown.
  const collarCount = calm ? 1 : 2;
  for (let i = 0; i < collarCount; i += 1) {
    const tAt = (0.05 + i * 0.19) * D;
    const cDur = Math.min(0.62 / Math.sqrt(riseSpeed), D - tAt - 0.18);
    const cPos = (u: number): readonly [number, number] => [0, H * (0.1 + 0.82 * ease.outCubic(u))];
    const cW = W * (1.35 + i * 0.16) * k;
    const cH = cW * 0.36;
    if (flat) {
      fx.shape(solidRing, {
        name: 'rings', at: tAt, dur: cDur, pos: cPos, size: [cW, cH],
        color: 'accent', color2: 'core', glow: 0,
        p: { radius: ramp(0.58, 0.9, ease.out), width: keys([0, 0], [0.14, 0.18 * Math.min(chunk, 1.35)], [0.88, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'rings', at: tAt, dur: cDur, pos: cPos, size: [cW, cH],
        color: 'accent', color2: 'core', glow: 0.9, alpha: keys([0, 0], [0.15, 0.92], [0.94, 0]),
        p: { radius: ramp(0.55, 0.9, ease.out), width: ramp(0.18, 0.05, ease.out), bloom: 0.8 },
      });
    }
  }

  // ---- 5. Ascending fanfare ribbons coiling gracefully upward around the light column.
  const spiralCount = calm ? 1 : 2;
  const startPhase = fx.rand.angle();
  for (let i = 0; i < spiralCount; i += 1) {
    const tAt = (0.05 + i * 0.1) * D;
    const sDur = Math.min(0.76, D - tAt - 0.16);
    const baseA = startPhase + i * Math.PI;
    const turns = calm ? 0.35 : 1.55;
    fx.ribbon({
      name: 'spirals', at: tAt, dur: sDur,
      path: (s, u) => {
        const climb = s * (0.45 + 0.55 * ease.out(u));
        const a = baseA + (s * turns + u * (calm ? 0.2 : 1.3)) * TAU;
        const rad = W * (0.82 + 0.28 * Math.sin(s * Math.PI));
        return [Math.cos(a) * rad, H * (0.05 + 0.92 * climb)];
      },
      head: ramp(0.1, 1, ease.outCubic),
      tail: keys([0, 0], [0.24, 0], [1, 1]),
      width: (u) => 0.165 * Math.max(0.7, W) * k * keys([0, 0.45], [0.22, 1], [0.76, 0.72], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['secondary', 'accent', 'core'], alpha: 1, glow: soft ? 0.85 : 0.12, segments: 20,
    });
  }

  // ---- 6. Peak crown starburst blooming cleanly above the hero's head when the pillar reaches full height.
  const crownDur = Math.min(0.58, D - peakTime - 0.12);
  fx.shape(burst, {
    name: 'crown', at: peakTime * 0.88, dur: crownDur, pos: [0, H * 0.92],
    size: (u) => crownR * k * keys([0, 0.2], [0.22, 1.05], [0.68, 0.82], [1, 0])(u),
    rot: calm ? 0.2 : ramp(0, 0.95, ease.out),
    color: 'accent', color2: 'core', alpha: flat ? 1 : fall(0.45, ease.out), glow: soft ? 0.95 : 0.15,
    p: { spikes: 8, sharp: 2.1, inner: 0.34, jitter: 0.28 },
  });

  // ---- 7. Rising level-up star sparkles lifting along the shaft with buoyant negative gravity.
  const starSize = pix
    ? keys([0, 0.45], [0.2, 1], [0.72, 0.8], [1, 0])
    : keys([0, 0.3], [0.2, 1.08], [0.76, 0.85], [1, 0]);
  fx.sprites({
    name: 'sparkles', sprite: 'star', at: 0.04, emit: 0.5 * D, count: fx.p.sparkles * fx.intensity,
    life: [0.36, 0.56], from: { shape: 'box', w: W * 1.45, h: H * 0.55, at: [0, H * 0.35] },
    dir: UP, spread: 0.85, speed: [0.8 * riseSpeed, 1.8 * riseSpeed], drag: 0.9, gravity: -2.4,
    size: [0.11, 0.2], rot: [0, TAU], spin: calm ? 0 : [-4.5, 4.5],
    sizeOver: starSize, alphaOver: flat ? undefined : fade(0.1, 0.32),
    color: ['accent', 'accent', 'core'], glow: soft ? 0.95 : 0.15,
  });

  // ---- 8. Settling sparkle-rain afterglow motes drifting down around the hero with positive gravity.
  const moteSize = pix
    ? keys([0, 0.5], [0.18, 1], [0.7, 0.78], [1, 0])
    : keys([0, 0.35], [0.18, 1], [0.75, 0.82], [1, 0]);
  fx.sprites({
    name: 'afterglow', sprite: 'mote', at: Math.min(peakTime * 0.85, 0.42 * D), emit: 0.3 * D,
    count: fx.p.afterglow * fx.intensity, life: [0.34, 0.52],
    from: { shape: 'ring', r: W * 0.95, at: [0, H * 0.78] },
    dir: UP, spread: 2.8, speed: [0.9, 2.0], drag: 1.5, gravity: 4.6,
    size: [0.065, 0.125], sizeOver: moteSize, alphaOver: flat ? undefined : fade(0.08, 0.3),
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.88 : 0.12,
  });

  // ---- Light, heroic feel, and celebratory level-up fanfare sounds.
  fx.light({
    name: 'light', at: 0, dur: 0.9 * D, pos: [0, H * 0.52], color: 'primary',
    intensity: (u) => (0.8 + 0.55 * core) * keys([0, 0.2], [climbU, 1.3], [0.72, 0.7], [1, 0])(u),
    radius: H * 1.45,
  });

  fx.feel({ at: 0, shake: 0.1 });
  fx.feel({ at: peakTime, shake: 0.14, zoom: 0.03 });
  fx.sound('rise', { at: 0, volume: 0.65, pitch: 0.95 + 0.12 * Math.min(riseSpeed, 1.6) });
  fx.sound('sparkle', { at: peakTime, volume: 0.58, pitch: 1.12 });
  fx.sound('coin', { at: peakTime + 0.08, volume: 0.45, pitch: 1.2 });
}

export default defineEffect({
  id: 'reward.level-up-pillar-burst',
  title: 'Level-Up Pillar Burst',
  category: 'reward',
  kind: 'glow',
  objects: [],
  use: 'A hero levels up or earns a rank promotion: place at the character\'s boots where a bright light column climbs overhead, crowns with a starburst and settles in sparkle rain.',
  find: {
    en: ['level up', 'rank up', 'pillar burst', 'light column', 'hero levelup', 'ascension', 'promotion', 'fanfare', 'reward burst'],
    zh: ['升级光柱', '升级特效', '升阶', '圣光柱', '英雄升级', '光柱爆发'],
  },
  events: ['levelup', 'reward.big', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  center: [0, 1.35],
  // At columnHeight 4, columnWidth 1.25, ringRadius 2.1, crownSize 1.5 and sparkles 40, the peak crown and sparkles reach ~4.9 units from [0, 1.35].
  extentMax: 4.9,
  elemental: true,
  source: 'level-up-pillar-burst/rank-pillar-ignition',
  params: {
    columnHeight: { default: 2.6, min: 1.5, max: 4.0, about: 'Height the light pillar climbs above the hero\'s boots, in units.' },
    columnWidth: { default: 0.72, min: 0.38, max: 1.25, about: 'Half-width of the rising light shaft in units.' },
    coreBrightness: { default: 1.0, min: 0.3, max: 2.0, about: 'Width and brilliance of the hot inner core brightening up the shaft.' },
    riseSpeed: { default: 1.0, min: 0.55, max: 1.8, about: 'How rapidly the column climbs from boots to crown: 0.55 is stately, 1.8 snaps upward.' },
    ringRadius: { default: 1.25, min: 0.65, max: 2.1, about: 'Reach of the ground shock rings expanding from the hero\'s boots, in units.' },
    crownSize: { default: 0.85, min: 0.4, max: 1.5, about: 'Radius of the starburst blooming at the top of the pillar when it peaks, in units.' },
    sparkles: { default: 16, min: 0, max: 40, about: 'Twinkling stars rising along the pillar shaft; 0 for none.' },
    afterglow: { default: 14, min: 0, max: 36, about: 'Settling sparkle-rain motes drifting down after the peak; 0 for none.' },
  },
  variants: {
    goldenHero: {
      about: 'A radiant warm-gold and ivory RPG level-up column with a bright core, soaring stars and rich sparkle rain.',
      colors: ['#ffd84d', '#d97b16', '#5ce1ff', '#fffbe6'],
      params: { coreBrightness: 1.45, columnHeight: 3.1, sparkles: 26, afterglow: 22 },
    },
    mythicAscent: {
      about: 'A towering royal violet-and-gold promotion pillar climbing in a stately pull with wide boot rings and a grand crown burst.',
      colors: ['#a855ff', '#4c1d95', '#ffdd4a', '#ffffff'],
      speed: 0.78,
      params: { columnHeight: 3.7, columnWidth: 1.05, riseSpeed: 0.65, ringRadius: 1.85, crownSize: 1.35, sparkles: 34 },
    },
    quickRank: {
      about: 'A snappy, compact emerald skill-up flash for rapid upgrades with no spiral ribbons and no falling afterglow.',
      colors: ['#3dff9b', '#0d8a55', '#d6ff4d', '#f0fff6'],
      speed: 1.35,
      params: { columnHeight: 1.85, columnWidth: 0.52, riseSpeed: 1.7, crownSize: 0.55, afterglow: 0 },
      parts: { spirals: { off: true } },
    },
    solarFlame: {
      about: 'A blazing crimson-orange battle rank ignition with a broad fiery core and dense falling afterglow embers.',
      colors: ['#ff7a1a', '#b31b1b', '#ffe047', '#fff8d6'],
      params: { coreBrightness: 1.85, columnWidth: 1.1, riseSpeed: 1.45, afterglow: 32 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
