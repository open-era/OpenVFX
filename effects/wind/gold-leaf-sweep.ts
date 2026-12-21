import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, MarkShape, Particle } from '../../core/index.ts';
import { goldLeaf } from '../../shapes/gold-leaf.ts';

type Params =
  | 'area'
  | 'height'
  | 'density'
  | 'windSpeed'
  | 'leafSize'
  | 'tumble'
  | 'swirl'
  | 'streaks'
  | 'streakWidth'
  | 'glints';

/** Seconds the gust takes to sweep across the screen and leave it empty. */
const DURATION = 3;

function make(fx: Fx<Params>, calm: boolean): void {
  const { area, height, density, windSpeed, leafSize, tumble, swirl, streaks, streakWidth, glints } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const crisp = !soft;
  // Flat styles draw a crisp pointed petal mark; soft styles round a stretched diamond into a glowing leaf.
  const leafMark: MarkShape = crisp ? 'petal' : 'diamond';
  const halfW = area / 2;
  const halfH = height / 2;
  const calmK = calm ? 0.62 : 1;
  const swirlK = swirl * (calm ? 0.35 : 1);
  const tumbleK = tumble * (calm ? 0.35 : 1);
  const softBoost = 1 + 0.22 * fx.look.edge;
  const leafSz = leafSize * softBoost;
  const aspect: readonly [number, number] = crisp ? [1.05, 1.4] : [1.85, 2.4];
  const nearSize: readonly [number, number] = crisp
    ? [0.34 * leafSz, 0.54 * leafSz]
    : [0.26 * leafSz, 0.42 * leafSz];
  const farSize: readonly [number, number] = crisp
    ? [0.19 * leafSz, 0.3 * leafSz]
    : [0.14 * leafSz, 0.22 * leafSz];
  const leafGlow = soft ? 0.36 : 0.1;
  const streakGlow = soft ? 0.32 : 0.1;

  // Soft edges of the swept field: leaves and glints fade (or shrink in flat styles) at its border, so nothing pops.
  const rightBand = Math.min(1.35, Math.max(0.45, halfW * 0.42));
  const sideBand = Math.min(1.05, Math.max(0.4, halfH * 0.4));
  const edgeVis = (p: Particle): number =>
    ease.smooth(clamp01((p.x + halfW + 0.3) / 0.95))
    * ease.smooth(clamp01((halfW - p.x) / rightBand))
    * ease.smooth(clamp01((halfH - p.y) / sideBand))
    * ease.smooth(clamp01((p.y + halfH) / sideBand));

  // Leaves turn face-to-edge as they tumble, so each one flutters between a broad blade and a thin sliver.
  const leafEach = (p: Particle): void => {
    const vis = edgeVis(p);
    const flip = tumbleK <= 0
      ? 1
      : 0.36 + 0.64 * Math.abs(Math.cos(p.age * (2.1 + 1.3 * p.r[1]) * tumbleK + p.r[2] * TAU));
    p.aspect *= 0.45 + 0.55 * flip;
    if (flat) {
      if (vis < 0.1) {
        p.alpha = 0;
        p.size = 0;
      } else {
        p.size *= 0.32 + 0.68 * vis;
      }
    } else {
      p.alpha *= vis;
    }
  };

  const glintEach = (p: Particle): void => {
    const vis = edgeVis(p);
    if (flat) {
      if (vis < 0.1) {
        p.alpha = 0;
        p.size = 0;
      } else {
        p.size *= 0.3 + 0.7 * vis;
      }
    } else {
      p.alpha *= vis;
    }
  };

  // Sweep timing: how long the gust takes to cross the field sets leaf life and the emission window.
  const crossT = Math.min(2.1, Math.max(0.5, area / (Math.max(4, windSpeed) * 1.05)));
  const lifeBase = Math.min(1.7, Math.max(0.8, crossT * 1.42));
  const nearLife: readonly [number, number] = [lifeBase * 0.9, lifeBase * 1.08];
  const farLife: readonly [number, number] = [lifeBase * 0.92, lifeBase * 1.12];
  const leafEmit = Math.min(0.94, Math.max(0.25, fx.duration - 0.12 - lifeBase * 1.12));
  const glintLife: readonly [number, number] = [Math.max(0.5, lifeBase * 0.5), Math.max(0.8, lifeBase * 0.95)];
  const glintEmit = Math.min(0.9, Math.max(0.2, fx.duration - 0.08 - glintLife[1]));

  // 1. farLeaves: small, slower leaves that give the sweep its depth and turn deep as they drift away.
  fx.sprites({
    name: 'farLeaves',
    sprite: leafMark,
    count: Math.max(1, Math.round(50 * density * fx.intensity * calmK)),
    at: 0.02,
    emit: leafEmit,
    life: farLife,
    from: { shape: 'box', w: 0.35, h: height * 0.8, at: [-halfW + 0.2, 0.03 * height] },
    dir: 0.02 + 0.04 * swirlK,
    spread: 0.46,
    speed: [windSpeed * calmK * 0.78, windSpeed * calmK * 1.04],
    gravity: 1.8,
    drag: 0.1,
    wobble: { amp: 0.14 + 0.16 * swirlK, freq: 1.25 },
    rot: [0, TAU],
    spin: [-2.2 * tumbleK, 2.2 * tumbleK],
    size: farSize,
    aspect,
    color: ['gold', 'secondary', 'secondary'],
    alpha: flat ? 1 : 0.9,
    alphaOver: fade(0.08, 0.3),
    glow: leafGlow * 0.8,
    each: leafEach,
  });

  // 2. streaks: slender ribbons of wind staggered across the sweep, leading the leaves across the screen.
  const streakN = Math.max(1, Math.round(streaks));
  for (let i = 0; i < streakN; i += 1) {
    const lane = streakN === 1 ? 0.5 : i / (streakN - 1);
    const amp = height * (0.03 + 0.045 * swirlK);
    const wBase = (i % 2 === 1 ? 0.42 : 0.56) * streakWidth * (calm ? 0.8 : 1);
    const pad = amp + 0.26 + 0.5 * wBase + 0.04 * height * swirlK;
    const room = Math.max(0, halfH - pad);
    const yBase = Math.max(-room, Math.min(room, (lane - 0.5) * height * 0.95 + fx.rand.range(-0.06, 0.06) * height));
    const phase = fx.rand.range(0, TAU);
    const freq = fx.rand.range(2.9, 4.5) * (i % 2 === 1 ? -1 : 1);
    const tilt = fx.rand.range(-0.08, 0.08) * Math.min(height, 8) * swirlK;
    const at = 0.02 + (i / streakN) * 0.9 + fx.rand.range(0, 0.04);
    const dur = Math.max(0.4, Math.min(crossT * 1.45 + 0.2, fx.duration - at - 0.05));
    fx.ribbon({
      name: 'streaks',
      at,
      dur,
      segments: 48,
      path: (s, u) => [
        (-0.5 + s) * (area - 0.7),
        yBase + amp * Math.sin(s * freq + phase + (u - 0.5) * 1.7) + tilt * (u - 0.5),
      ],
      head: (u) => clamp01(u * 1.25),
      tail: (u) => clamp01((u - 0.38) * 1.25),
      width: (u) => wBase * Math.sin(Math.PI * clamp01(u)) ** 0.6,
      taper: (s) => Math.sin(Math.PI * s) ** 0.6,
      color: i % 2 === 1 ? ['secondary', 'accent', 'gold', 'accent'] : ['accent', 'gold', 'accent'],
      glow: streakGlow,
    });
  }

  // 3. leaves: the main stream of larger golden leaves tumbling across the screen.
  fx.sprites({
    name: 'leaves',
    sprite: leafMark,
    count: Math.max(1, Math.round(32 * density * fx.intensity * calmK)),
    at: 0.05,
    emit: leafEmit,
    life: nearLife,
    from: { shape: 'box', w: 0.32, h: height * 0.8, at: [-halfW + 0.2, 0.05 * height] },
    dir: 0.02 + 0.04 * swirlK,
    spread: 0.42,
    speed: [windSpeed * calmK * 0.86, windSpeed * calmK * 1.16],
    gravity: 2.3,
    drag: 0.1,
    wobble: { amp: 0.16 + 0.2 * swirlK, freq: 1.05 },
    rot: [0, TAU],
    spin: [-3.4 * tumbleK, 3.4 * tumbleK],
    size: nearSize,
    aspect,
    color: ['core', 'gold', 'gold'],
    alpha: flat ? 1 : 0.95,
    alphaOver: fade(0.06, 0.28),
    glow: leafGlow,
    each: leafEach,
  });

  // 4. heroLeaves: a few large veined leaves sweeping past in front, so the stream clearly reads as golden leaves.
  const heroSpan = Math.max(1.2, area - 2.2);
  const heroCount = Math.max(2, Math.round((calm ? 3 : 6) * Math.min(1.6, 0.55 + 0.45 * density)));
  const heroDur = Math.min(1.9, Math.max(0.7, crossT * 1.25));
  const heroBand = Math.min(height * 0.15, 1.7) * (0.35 + 0.65 * swirlK);
  const heroPad = Math.min(1.1 * leafSize, halfH * 0.5);
  const heroRoom = Math.max(0.2, halfH - heroPad - heroBand);
  for (let i = 0; i < heroCount; i += 1) {
    const lane = (i + 0.5) / heroCount;
    const baseY = Math.max(-heroRoom, Math.min(heroRoom,
      (lane - 0.5) * 2 * heroRoom + fx.rand.range(-0.14, 0.14) * heroRoom));
    const phase = fx.rand.range(0, TAU);
    const size0 = (0.92 + 0.34 * fx.rand.next()) * leafSize * (calm ? 0.85 : 1);
    const at0 = 0.03 + (i / heroCount) * 0.82 + fx.rand.range(0, 0.05);
    const dur0 = Math.max(0.6, Math.min(heroDur + fx.rand.range(0, 0.18), fx.duration - at0 - 0.05));
    const rot0 = fx.rand.range(-0.5, 0.5) + 0.08;
    const turn = fx.rand.range(-0.7, 0.7) * tumbleK * TAU;
    const flipRate = tumbleK <= 0 ? 0 : (0.75 + 0.5 * fx.rand.next()) * tumbleK;
    const flipPhase = fx.rand.range(0, TAU);
    const curl = fx.rand.range(-0.24, 0.24);
    fx.shape(goldLeaf, {
      name: 'heroLeaves',
      at: at0,
      dur: dur0,
      color: 'gold',
      color2: 'secondary',
      color3: 'core',
      size: (u) => size0 * Math.sin(Math.PI * clamp01(u)) ** 0.3,
      pos: (u) => [
        (-0.5 + u) * heroSpan,
        baseY + heroBand * Math.sin(Math.PI * u) + heroBand * 0.4 * Math.sin(u * TAU * 1.15 + phase),
      ],
      rot: (u) => rot0 + turn * u + 0.5 * swirlK * Math.sin(u * TAU * 1.2 + phase),
      p: {
        curl,
        roll: (u) => 0.36 + 0.64 * Math.abs(Math.cos(u * TAU * flipRate + flipPhase)),
        vein: 1,
      },
      glow: soft ? 0.36 : 0.08,
    });
  }

  // 5. glints: sparkling motes of gold light carried along with the gust.
  if (glints > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      count: Math.max(1, Math.round(30 * glints * fx.intensity * calmK)),
      at: 0.04,
      emit: glintEmit,
      life: glintLife,
      from: { shape: 'box', w: 0.4, h: height * 0.8, at: [-halfW + 0.25, 0.05 * height] },
      dir: 0.02 + 0.04 * swirlK,
      spread: 0.5,
      speed: [windSpeed * calmK * 0.82, windSpeed * calmK * 1.12],
      gravity: 1.2,
      drag: 0.12,
      wobble: { amp: 0.06 + 0.2 * swirlK, freq: 1.6 },
      size: [0.05 * (1 + 0.9 * fx.look.edge), 0.095 * (1 + 0.9 * fx.look.edge)],
      color: ['accent', 'core', 'accent'],
      alpha: flat ? 1 : 0.9,
      alphaOver: fade(0.12, 0.35),
      glow: soft ? 0.7 : 0.15,
      each: glintEach,
    });
  }

  fx.sound('whoosh', { at: 0.03, pitch: 0.84, volume: 0.6 });
  fx.sound('wind', { at: 0.08, pitch: 1.06, volume: 0.48 });
}

export default defineEffect({
  id: 'wind.gold-leaf-sweep',
  title: 'Golden leaves sweeping across the screen',
  category: 'wind',
  use: 'Play centred on the view when an autumn gust sweeps a stream of golden leaves from left to right across the whole screen.',
  find: {
    en: ['gold leaves sweeping across screen', 'golden leaves blowing across', 'autumn leaves gust', 'leaves swept by wind', 'fall leaves swirling past'],
    zh: ['金叶横扫屏幕', '金色树叶随风掠过', '秋叶横扫', '风卷金叶', '落叶飞过屏幕'],
  },
  events: ['dash'],
  timing: 'once',
  duration: DURATION,
  extent: 9.1,
  extentMax: 14,
  kind: 'motes',
  objects: [],
  params: {
    area: { default: 16, min: 5, max: 24, about: 'Width of the swept field in units, centred on the effect; 24 spans a whole 24 by 13.5 unit screen.' },
    height: { default: 8.5, min: 3.5, max: 13, about: 'Height of the band of leaves in units, from the lowest to the highest leaf.' },
    density: { default: 1, min: 0.35, max: 2.2, about: 'How many golden leaves blow across at once: 0.35 is a sparse drift, 2.2 a dense autumn gale.' },
    windSpeed: { default: 11.5, min: 9, max: 14, about: 'How fast the gust carries the leaves across, in units per second.' },
    leafSize: { default: 1, min: 0.55, max: 1.8, about: 'Size of each leaf relative to the default.' },
    tumble: { default: 1, min: 0, max: 2.2, about: 'How fast the leaves spin and flip in the gust; 0 holds them flat.' },
    swirl: { default: 1, min: 0, max: 2, about: 'How broadly the gust lifts, curls and rocks the leaves; 0 sweeps them almost straight.' },
    streaks: { default: 4, min: 1, max: 7, about: 'Number of wind streaks sweeping across the screen.' },
    streakWidth: { default: 1, min: 0.35, max: 1.8, about: 'Thickness of the wind streaks relative to the default.' },
    glints: { default: 1, min: 0, max: 2.2, about: 'Amount of golden glints sparkling in the gust; 0 for none.' },
  },
  variants: {
    autumnGale: {
      about: 'A fierce autumn gale hurls a dense, fast storm of amber leaves with thick sweeping streaks.',
      colors: ['#ffb02e', '#c2410c', '#ff7a00', '#fff1c7'],
      speed: 1.05,
      params: { density: 1.9, windSpeed: 13.5, swirl: 1.6, streaks: 6, streakWidth: 1.25, leafSize: 1.18, tumble: 1.4 },
    },
    calmBreeze: {
      about: 'A slow, sparse drift of a few large golden leaves rocking gently on a soft breeze.',
      speed: 0.85,
      params: { density: 0.5, windSpeed: 9.5, swirl: 0.85, streaks: 2, streakWidth: 0.7, glints: 0.4, leafSize: 1.25 },
    },
    blossom: {
      about: 'Pink cherry petals instead of golden leaves ride the same spring breeze.',
      colors: ['#ffb7d5', '#e85d8f', '#fff0f7'],
      params: { leafSize: 0.9, swirl: 1.45, tumble: 1.35, glints: 1.5 },
    },
    goldRush: {
      about: 'A bright, wide rush of many small sunlit leaves and long shining golden streaks.',
      colors: ['#ffe066', '#ffb300', '#fff7cc'],
      params: { density: 1.7, leafSize: 0.72, streaks: 7, streakWidth: 1.45, windSpeed: 12.5, tumble: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
