import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { gravelBed, roostArc } from '../../shapes/earth-gravel-trap-runoff.ts';

type Param =
  | 'stoneCount'
  | 'sprayArc'
  | 'settleSpeed'
  | 'throwReach'
  | 'stoneSize'
  | 'rutSize'
  | 'dustCount'
  | 'gritSparks';

/** Total play duration in seconds. */
const DURATION = 0.84;

/** Build the gravel trap wheel-bite furrow, high arcing stone fan, skidding wakes and grit dust. */
function buildGravelRunoff(fx: Fx<Param>, calm: boolean): void {
  const arc = fx.p.sprayArc;
  const settle = fx.p.settleSpeed;
  const reach = fx.p.throwReach;
  const stoneS = fx.p.stoneSize;
  const rutS = fx.p.rutSize;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Per-part recolour helper so single-part recolours clearly show the requested colour.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const reachScale = reach / 2.35;
  const lifeScale = Math.min(1.18, Math.max(0.68, 1 / Math.sqrt(settle)));

  // ---- 1. Fanned tyre-churned gravel skid bed widening along +x (space: 'ground').
  const rutDur = Math.min(0.68, 0.58 * lifeScale);
  const rutEnv = (u: number): number => keys([0, 0.55], [0.12, 1], [0.74, 1], [1, 0])(u);
  fx.shape(gravelBed, {
    name: 'rutBed',
    space: 'ground',
    at: 0,
    dur: rutDur,
    pos: [0.55 * rutS * k, -0.04],
    size: (u) => rutS * k * rutEnv(u),
    color: 'primary',
    color2: own('rutBed') ? 'primary' : 'accent',
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.9], [0.72, 0.95], [1, 0]),
    glow: 0.42,
    p: {
      cut: ramp(0.2, 1, ease.outCubic),
      bloom: soft ? 0.65 : 0,
    },
  });

  // ---- 2. Leaping gravel roost wave arching forward-upward off the wheel bite along +x.
  const roostDur = Math.min(0.48, 0.42 * lifeScale);
  const roostW = reach * 0.58 * k;
  const roostH = (0.56 + 0.55 * arc) * k;
  fx.shape(roostArc, {
    name: 'roostWave',
    at: 0.01,
    dur: roostDur,
    pos: (u) => [(0.3 + 0.54 * reach * ease.outCubic(u)) * k, (0.28 + 0.34 * arc * ease.out(u)) * k],
    size: [
      (u) => roostW * keys([0, 0.3], [0.22, 1.04], [0.76, 1.14], [1, flat ? 0 : 1.0])(u),
      (u) => roostH * keys([0, 0.32], [0.24, 1.02], [0.76, 0.88], [1, flat ? 0 : 0.7])(u),
    ],
    color: 'primary',
    color2: hot('roostWave'),
    color3: own('roostWave') ? 'secondary' : 'accent',
    alpha: flat ? 1 : keys([0, 0.88], [0.45, 0.92], [1, 0]),
    glow: 0.62,
    p: {
      lift: ramp(0.24, Math.min(1, 0.5 + 0.48 * arc), ease.outCubic),
      thin: keys([0, 0], [0.5, 0.14], [0.88, 0.86], [1, 1]),
      bloom: soft ? 0.74 : 0,
    },
  });

  // ---- 3. Three diverging parabolic stone-skid wake ribbons arcing high and skidding across the bed.
  const wakeDur = Math.min(0.64, 0.52 * lifeScale);
  const wakeW = (flat ? 0.115 : 0.095) * k;
  const wakeWidth = keys([0, wakeW * 0.78], [0.3, wakeW], [0.72, wakeW * 0.42], [0.94, 0]);
  const wakeHead = calm ? ramp(0.08, 1, ease.outCubic) : ramp(0, 1, ease.outCubic);
  const wakeTail = keys([0, 0], [0.26, 0], [1, 1]);
  const wakeTaper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.5;

  const ribbonSpecs: readonly { elev: number; span: number; lat: number; paint: readonly Role[] }[] = [
    { elev: 1.0, span: 1.04, lat: 0.05, paint: ['accent', 'accent', hot('skidTrails')] },
    { elev: 0.64, span: 1.15, lat: -0.04, paint: ['secondary', 'secondary', hot('skidTrails')] },
    { elev: 0.32, span: 0.96, lat: 0.0, paint: ['accent', 'primary', hot('skidTrails')] },
  ];

  ribbonSpecs.forEach((spec, idx) => {
    const paint: readonly Role[] = own('skidTrails') ? ['secondary', 'primary', 'primary'] : spec.paint;
    const wakePath = (s: number, u: number): Vec2 => {
      const x = (0.04 + reach * spec.span * (0.94 + 0.12 * u) * ease.out(s)) * k;
      const apex = (0.44 + 0.86 * arc) * spec.elev / Math.sqrt(settle);
      const t = Math.min(1, s / 0.88);
      const yArc = 1.72 * apex * Math.sin(t * Math.PI) * (1 - t);
      return [x, (yArc + spec.lat) * k];
    };
    fx.ribbon({
      name: 'skidTrails',
      at: 0.02 + idx * 0.024,
      dur: wakeDur,
      path: wakePath,
      head: wakeHead,
      tail: wakeTail,
      width: wakeWidth,
      taper: wakeTaper,
      color: paint,
      alpha: flat ? 1 : fall(0.5, ease.out),
      glow: 0.8,
      segments: 24,
    });
  });

  // ---- 4. Fan of crushed gravel stones rising cleanly above the dust, dropping under gravity and skidding to rest.
  const totalStones = Math.round(fx.p.stoneCount * n);
  const loftStones = Math.max(4, Math.round(totalStones * 0.64));
  const skidStones = Math.max(4, totalStones - loftStones);
  const stoneLifeMax = Math.min(0.68, 0.58 * lifeScale);
  const stoneLifeMin = Math.max(0.28, stoneLifeMax * 0.56);
  const stoneSizeOver = keys([0, 0.55], [0.14, 1], [0.76, 0.88], [1, 0]);
  const stoneAlpha = pix ? undefined : fade(0.06, 0.24);
  const stonePaint: readonly Role[] = own('stones') ? ['primary', 'secondary'] : ['primary', 'secondary', 'secondary'];

  // High-arcing gravel fan clearly clearing the dust clouds before dropping back to the bed.
  fx.sprites({
    name: 'stones',
    sprite: 'shard',
    at: 0.01,
    emit: 0.08,
    count: loftStones,
    life: [stoneLifeMin, stoneLifeMax],
    from: { shape: 'box', w: 0.28 * rutS, h: 0.16, at: [0.08, 0.08] },
    dir: 0.46 + 0.36 * arc,
    spread: Math.min(1.65, 0.38 + 0.68 * arc),
    speed: calm ? [2.8 * reachScale, 4.8 * reachScale] : [4.4 * reachScale, 7.6 * reachScale],
    gravity: 11.4 * settle,
    drag: 1.05 + 0.45 * settle,
    size: [0.078 * stoneS, 0.142 * stoneS],
    aspect: pix ? [1, 1.2] : [1.15, 1.85],
    rot: [0, Math.PI * 2],
    spin: calm ? [-1.5, 1.5] : [-5.8, 5.8],
    sizeOver: stoneSizeOver,
    alphaOver: stoneAlpha,
    color: stonePaint,
    glow: 0.58,
  });

  // Low skidding stones skipping across the gravel bed surface before dragging to rest.
  fx.sprites({
    name: 'stones',
    sprite: 'shard',
    at: 0.05,
    emit: 0.09,
    count: skidStones,
    life: [stoneLifeMin, stoneLifeMax],
    from: { shape: 'line', from: [0.22 * reachScale, 0.02], to: [0.95 * reachScale, 0.06] },
    dir: 0.18 + 0.12 * arc,
    spread: 0.32 + 0.22 * arc,
    speed: calm ? [2.4 * reachScale, 4.2 * reachScale] : [3.8 * reachScale, 6.8 * reachScale],
    gravity: 6.4 * settle,
    drag: 2.2 + 0.8 * settle,
    size: [0.065 * stoneS, 0.115 * stoneS],
    aspect: pix ? [1, 1.2] : [1.2, 2.0],
    rot: [0, Math.PI * 2],
    spin: calm ? [-1.2, 1.2] : [-4.5, 4.5],
    sizeOver: stoneSizeOver,
    alphaOver: stoneAlpha,
    color: own('stones') ? ['primary', 'secondary'] : ['secondary', 'primary'],
    glow: 0.48,
  });

  // ---- 5. Billowing crushed-rock grit dust kicking up around the roost and rolling across the gravel surface.
  const dustTotal = Math.round(fx.p.dustCount * n);
  const puffBoost = soft ? 1.52 : 1.06;
  const puffLifeMax = Math.min(0.68, 0.6 * lifeScale);
  const puffLifeMin = Math.max(0.3, puffLifeMax * 0.56);
  fx.sprites({
    name: 'dustCloud',
    sprite: 'puff',
    at: 0.03,
    emit: 0.09,
    count: dustTotal,
    life: [puffLifeMin, puffLifeMax],
    from: { shape: 'line', from: [0.08, 0.06], to: [1.1 * reachScale, 0.14] },
    dir: 0.34 + 0.24 * arc,
    spread: 0.68 + 0.32 * arc,
    speed: calm ? [1.3 * reachScale, 2.5 * reachScale] : [2.2 * reachScale, 4.6 * reachScale],
    gravity: -0.95,
    drag: 2.3,
    size: [0.15 * puffBoost, 0.29 * puffBoost],
    sizeOver: keys([0, 0.34], [0.22, 1], [0.7, 0.86], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.32),
    spin: [-1.8, 1.8],
    wobble: { amp: calm ? 0.05 : 0.18, freq: 2.0 },
    color: own('dustCloud') ? ['primary', 'secondary'] : ['secondary', 'primary'],
    glow: 0.32,
  });

  // ---- 6. Crisp flint & mica grit flecks snapping off the kerb lip and tumbling gravel (real positive gravity).
  if (fx.p.gritSparks >= 1) {
    const sparkCount = Math.round(fx.p.gritSparks * n);
    fx.sprites({
      name: 'gritSparks',
      sprite: 'spark',
      at: 0.01,
      emit: 0.07,
      count: sparkCount,
      life: [0.2, Math.min(0.44, 0.38 * lifeScale)],
      from: { shape: 'disc', r: 0.22 * rutS, at: [0.06, 0.08] },
      dir: 0.48 + 0.34 * arc,
      spread: 0.8 + 0.5 * arc,
      speed: calm ? [2.6 * reachScale, 4.6 * reachScale] : [4.2 * reachScale, 7.6 * reachScale],
      gravity: 8.6 * settle,
      drag: 2.2,
      size: [0.055, 0.092],
      aspect: pix ? [1, 1.2] : [2.2, 4.0],
      sizeOver: keys([0, 0.5], [0.16, 1], [0.72, 0.65], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.24),
      color: own('gritSparks') ? ['primary', 'secondary'] : [hot('gritSparks'), 'accent', 'accent'],
      glow: 0.88,
    });
  }

  // ---- 7. Dynamic dust-glint light, gravel rumble feel and crunching sound.
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.4,
    pos: [0.55 * reachScale, 0.26],
    color: 'primary',
    intensity: keys([0, 1.15], [0.25, 0.85], [1, 0]),
    radius: (1.6 + reach) * k,
  });

  fx.feel({ at: 0.01, shake: 0.2, zoom: 0.02 });
  fx.sound('heavy', { at: 0, pitch: 1.15, volume: 0.72 });
  fx.sound('whoosh', { at: 0.04, pitch: 0.92, volume: 0.78 });
  fx.sound('sweep', { at: 0.14, pitch: 0.85, volume: 0.48 });
}

export default defineEffect({
  id: 'earth.gravel-trap-runoff',
  title: 'Gravel Trap Run-Off',
  category: 'earth',
  kind: 'spray',
  objects: ['rutBed'],
  source: 'gravel-trap-runoff/gravel-trap-stone-spray',
  use: 'Wheels bite into a motorsport gravel trap, throwing a fan of crushed stones, skidding wakes and grit dust forward along +x before dropping and settling. Place at the wheel contact point.',
  find: {
    en: ['gravel trap', 'stone spray', 'gravel runoff', 'dirt roost', 'pebble skid', 'tyre gravel', 'motorsport gravel', 'rock spray'],
    zh: ['砂石缓冲区', '碎石飞溅', '砂砾扬尘', '赛车冲出赛道', '轮胎卷石', '砾石滑痕'],
  },
  events: ['land.heavy', 'break.stone', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  // At max params (throwReach 3.5, sprayArc 1.35, settleSpeed 0.55, rutSize 1.8), lofted stones and wide wakes stay
  // inside 4.8 units of center [1.1, 0.45].
  extentMax: 4.8,
  center: [1.1, 0.45],
  elemental: true,
  params: {
    stoneCount: { default: 28, min: 8, max: 56, about: 'Number of crushed gravel stones sprayed upward and skidding across the bed.' },
    sprayArc: { default: 0.72, min: 0.25, max: 1.35, about: 'Angular width and lift of the gravel stone spray fan in radians.' },
    settleSpeed: { default: 1, min: 0.55, max: 1.75, about: 'How fast the airborne stones drop back and skid to a stop: 0.55 hangs longer, 1.75 drops hard.' },
    throwReach: { default: 2.35, min: 1.3, max: 3.5, about: 'Forward reach of the gravel roost and skidding stone wake along +x, in units.' },
    stoneSize: { default: 1, min: 0.55, max: 1.7, about: 'Size of the flung crushed-rock stones: 0.55 fine grit, 1.7 chunky cobbles.' },
    rutSize: { default: 1.15, min: 0.65, max: 1.8, about: 'Size of the tyre-churned gravel skid bed in units.' },
    dustCount: { default: 18, min: 4, max: 38, about: 'Billowing fine crushed-rock dust puffs rising off the churned gravel bed.' },
    gritSparks: { default: 14, min: 0, max: 32, about: 'Mica and flint chip flecks snapping off the kerb and tumbling stones; 0 for none.' },
  },
  variants: {
    rallyRoost: {
      about: 'A heavy dusty rally roost: warm ochre clay dust, chunky stones, wide spray arc and strong rumble.',
      colors: ['#d99b4e', '#6e4520', '#ff5938', '#fff5d6'],
      shake: 1.8,
      params: { stoneCount: 44, stoneSize: 1.45, sprayArc: 1.15, dustCount: 32 },
    },
    wetShale: {
      about: 'A rain-soaked dark-slate gravel trap: cool blue-grey stones dropping fast and heavy with low spray and no sparks.',
      colors: ['#5c8eb8', '#22384f', '#8ce3ff', '#edfaff'],
      params: { settleSpeed: 1.65, sprayArc: 0.42, dustCount: 10, gritSparks: 0 },
    },
    kerbClip: {
      about: 'A fast high-speed chicane kerb clip: bright crimson-and-gold flash flinging a sleek narrow spray of fine grit.',
      colors: ['#ff4757', '#78202c', '#ffd32a', '#ffffff'],
      speed: 1.35,
      params: { sprayArc: 0.35, stoneSize: 0.72, throwReach: 3.0, gritSparks: 26 },
    },
    railSand: {
      about: 'A low burst of sandy grit scatters forward from the wheel–rail contact point.',
      colors: ['#e5b968', '#966032', '#f9d998', '#fff4d8'],
      speed: 1.2,
      glow: 0.16,
      shake: 0,
      density: 1.5,
      params: {
        stoneCount: 56, stoneSize: 0.8, sprayArc: 0.25, settleSpeed: 1.35,
        throwReach: 2.65, rutSize: 0.65, gritSparks: 0, dustCount: 12,
      },
      parts: {
        rutBed: { off: true }, roostWave: { off: true }, skidTrails: { off: true }, light: { off: true },
        dustCloud: { size: 0.68, colors: ['#b78a5e', '#ddba88'] },
      },
    },
    dustyTireTracks: {
      about: 'Dusty tire marks fade from the ground as a little sand drifts away.',
      colors: ['#c59f72', '#422f23', '#e7c79a', '#f7e2bc'],
      speed: 0.52,
      glow: 0,
      shake: 0,
      params: { rutSize: 1.8, sprayArc: 0.25, settleSpeed: 0.68, throwReach: 2.6, dustCount: 16, gritSparks: 0 },
      parts: {
        roostWave: { off: true }, skidTrails: { off: true }, stones: { off: true }, light: { off: true },
        rutBed: { size: 1.3 },
        dustCloud: { size: 0.69, colors: ['#ceb28e', '#b39775'] },
      },
    },
    moonlitTireTracks: {
      about: 'Silver tire tracks catch the moonlight and linger on dark pavement.',
      colors: ['#0c1220', '#d3e0f1', '#36425a', '#ffffff'],
      speed: 0.3,
      glow: 0,
      shake: 0,
      params: { rutSize: 1.8, settleSpeed: 0.65, gritSparks: 0, dustCount: 10, sprayArc: 0.25, throwReach: 2 },
      parts: {
        roostWave: { off: true }, skidTrails: { off: true }, stones: { off: true },
        light: { off: true }, rutBed: { size: 1.52 },
        dustCloud: { size: 0.65, colors: ['#62738c', '#33445c'] },
      },
    },
    duskChalk: {
      about: 'A dry pale limestone trap at dusk: slow wide lavender-amber dust veil lingering high with no ground rut decal.',
      colors: ['#e0b8ff', '#5e3d7a', '#ffbe6b', '#fff8eb'],
      speed: 0.76,
      params: { settleSpeed: 0.65, dustCount: 34, stoneCount: 14 },
      parts: { rutBed: { off: true } },
    },
    sunlitPebbles: {
      about: 'A bright sunlit fan of golden pebbles arcs high and skids clear with no skid dust or ribbon trails and glinting mica grit.',
      colors: ['#ffd98a', '#c4863a', '#fff6d2', '#ffffff'],
      speed: 0.78,
      glow: 1.1,
      shake: 0.7,
      params: {
        stoneCount: 56, stoneSize: 1.65, sprayArc: 1.05, settleSpeed: 0.68,
        throwReach: 2.6, rutSize: 0.9, dustCount: 4, gritSparks: 28,
      },
      parts: { dustCloud: { off: true }, skidTrails: { off: true } },
    },
  },
  build(fx) {
    buildGravelRunoff(fx, false);
  },
  reduced(fx) {
    buildGravelRunoff(fx, true);
  },
});
