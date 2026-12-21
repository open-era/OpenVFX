import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { lanternLightCast, sandGlyphBed, sandGlyphTile, sandLantern } from '../../shapes/lantern-sand-glyphs.ts';

type Param =
  | 'count'
  | 'spacing'
  | 'tileSize'
  | 'dropHeight'
  | 'stepTime'
  | 'lightRadius'
  | 'glowStrength'
  | 'dustCount'
  | 'moteCount';

/** Total play length in seconds. All layers finish before this. */
const DURATION = 3.0;
/** When the first lantern in the row lights, in seconds. */
const START = 0.08;
/** The row holds its lit glyphs until here, then fades out before the end. */
const FADE_START = 2.42;
const FADE_END = 2.88;

interface TilePlan {
  index: number;
  x: number;
  ty: number;
  ly: number;
  glyph: number;
  phase: number;
  tiltStart: number;
  tiltRest: number;
  swayPhase: number;
  t0: number;
  tLand: number;
}

function curve<T>(f: (t: number) => T): (u: number) => T {
  return (u) => f(u * DURATION);
}

const fadeP = (t: number): number => clamp01((t - FADE_START) / (FADE_END - FADE_START));

/** Absolute height of a tile at time t: drops from above under an accelerating fall, then sinks a hair into the sand. */
function tilePosY(plan: TilePlan, t: number, dropH: number, fallDur: number, tileHalf: number): number {
  if (t <= plan.t0) return plan.ty + dropH;
  if (t < plan.tLand) {
    const p = (t - plan.t0) / fallDur;
    return plan.ty + dropH * (1 - p * p);
  }
  return plan.ty - 0.035 * tileHalf * ease.outCubic(clamp01((t - plan.tLand) / 0.32));
}

/** Scale envelope of a tile: pops in as it starts to fall and leaves by shrinking (flat) or fading by size (soft). */
function tileEnvelopeAt(plan: TilePlan, t: number, flat: boolean): number {
  const appear = ease.outCubic(clamp01((t - plan.t0) / 0.09));
  const fp = fadeP(t);
  const vanish = flat ? 1 - ease.inCubic(fp) : 1 - 0.22 * ease.in(fp);
  return Math.max(0, appear * vanish);
}

/** Brightness of a tile's carved glyph: dark carving until landing, then hot and gently breathing. */
function glyphGlowAt(plan: TilePlan, t: number, glowStrength: number): number {
  const ramp = ease.outCubic(clamp01((t - plan.tLand) / 0.16));
  const flick = 1 + 0.05 * Math.sin(t * 17 + plan.phase);
  const fp = fadeP(t);
  return Math.max(0, ramp * (0.72 + 0.42 * glowStrength) * flick * (1 - 0.3 * fp));
}

/** How lit a glyph tablet is: its stone stays dim in shadow until its own lantern lands on it. */
function tileLitAt(plan: TilePlan, t: number): number {
  const ramp = ease.outCubic(clamp01((t - plan.tLand) / 0.2));
  return Math.max(0, ramp * (1 - 0.35 * fadeP(t)));
}

/** How strongly a lantern is burning at time t: 0 before its turn, a quick catch, a gentle flicker, dim at the end. */
function lanternLitAt(plan: TilePlan, t: number): number {
  const ignite = ease.outCubic(clamp01((t - (plan.t0 - 0.03)) / 0.2));
  const dim = 1 - ease.in(fadeP(t));
  const flick = 1 + 0.045 * Math.sin(t * 17 + plan.phase);
  return Math.max(0, ignite * dim * flick);
}

/** Scale envelope of the halo and light around a lantern, with a fast flare as it catches. */
function haloEnvAt(plan: TilePlan, t: number): number {
  const d = t - plan.t0;
  if (d <= 0) return 0;
  const up = ease.outCubic(clamp01(d / 0.2));
  const flare = 1 + 0.2 * Math.exp(-d * 6);
  const flick = 1 + 0.04 * Math.sin(t * 15 + plan.phase);
  const down = 1 - ease.in(fadeP(t));
  return up * flare * flick * down;
}

/** Scale envelope of a lantern body: appears at the start and leaves cleanly at the end. */
function lanternEnvAt(plan: TilePlan, t: number, flat: boolean): number {
  const inn = ease.outCubic(clamp01((t - 0.02) / 0.22));
  const fp = fadeP(t);
  const vanish = flat ? 1 - ease.inCubic(fp) : 1 - 0.16 * ease.in(fp);
  return Math.max(0, inn * vanish);
}

function buildLanterns(fx: Fx<Param>, calm: boolean): void {
  const { count: countRaw, spacing, tileSize, dropHeight, stepTime, lightRadius, glowStrength, dustCount, moteCount } = fx.p;
  const count = Math.max(2, Math.min(4, Math.round(countRaw)));
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const mirror = fx.rand.next() > 0.5 ? 1 : -1;
  const rowTilt = fx.rand.range(-0.02, 0.02);
  const dropH = (calm ? 0.22 : 1) * dropHeight * k;
  const fallDur = 0.32 * Math.sqrt(Math.max(0.2, dropHeight) / 0.8) * (calm ? 1.3 : 1);
  const tileY = -0.62 * k;
  const lampY = 1.02 * k;
  const spacingX = spacing * k;
  const tileHalf = tileSize * k;
  const lampHalf = tileSize * 1.15 * k;
  const rowHalf = ((count - 1) / 2) * spacingX;

  // ---- Plan the row: each lantern and its glyph tablet, seeded placement, tilt and glyph mark.
  const plans: TilePlan[] = [];
  for (let i = 0; i < count; i += 1) {
    const slot = i - (count - 1) / 2;
    const x = mirror * slot * spacingX + fx.rand.range(-0.045, 0.045) * k;
    const ty = tileY + fx.rand.range(-0.055, 0.055) * k + rowTilt * x;
    const ly = lampY + fx.rand.range(-0.07, 0.08) * k;
    const glyph = Math.floor(fx.rand.next() * 4);
    const phase = fx.rand.range(0, TAU);
    const tiltStart = calm ? fx.rand.range(-0.025, 0.025) : fx.rand.range(-0.15, 0.15);
    const tiltRest = fx.rand.range(-0.04, 0.04);
    const swayPhase = fx.rand.range(0, TAU);
    const t0 = START + i * stepTime;
    const tLand = t0 + fallDur;
    plans.push({ index: i, x, ty, ly, glyph, phase, tiltStart, tiltRest, swayPhase, t0, tLand });
  }

  // ---- 1. A rippled sand slab under the row, warming as the lanterns catch.
  const bedW = rowHalf + tileHalf * 1.42 + 0.22 * k;
  const bedH = tileHalf * 1.12 + 0.42 * k;
  const bedEnv = (t: number): number => {
    const inn = ease.outCubic(clamp01(t / 0.22));
    const out = flat ? 1 - ease.inCubic(fadeP(t)) : 1 - 0.25 * ease.in(fadeP(t));
    return Math.max(0, inn * out);
  };
  fx.shape(sandGlyphBed, {
    name: 'sandBed',
    at: 0,
    dur: DURATION,
    pos: [0, tileY],
    size: [curve((t) => bedW * bedEnv(t)), curve((t) => bedH * bedEnv(t))],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : curve((t) => clamp01(t / 0.22) * (1 - ease.in(fadeP(t)))),
    glow: soft ? 0.16 : 0.03,
    p: {
      ripples: 0.8 + 0.25 * glowStrength,
      wash: curve((t) => 0.25 + 0.55 * clamp01(t / 2.0) * (1 - 0.55 * fadeP(t))),
      drift: curve((t) => t * 0.1),
    },
  });

  // ---- 2. Each lantern's cast light (halo, ground pool and shaft) in one quad per slot, behind the tablets.
  for (const plan of plans) {
    const haloR = 0.52 * lightRadius * (0.7 + 0.3 * glowStrength) * k;
    const poolRX = tileHalf * 1.42 + 0.22 * lightRadius * k;
    const poolRY = poolRX * 0.58;
    const beamBotW = tileHalf * (0.72 + 0.28 * lightRadius);
    const beamTopW = beamBotW * 0.16;
    const quadHalfW = Math.max(poolRX, haloR, beamBotW) * 1.18;
    const topExtent = plan.ly + haloR;
    const botExtent = plan.ty - poolRY;
    const midY = (topExtent + botExtent) / 2;
    const quadHalfH = Math.max(0.2, ((topExtent - botExtent) / 2) * 1.16);
    const topY = plan.ly - 0.34 * lampHalf;
    const bt = (topY - midY) / quadHalfH;
    const bbAt = (t: number): number => {
      const y = tilePosY(plan, t, dropH, fallDur, tileHalf) + tileHalf * 0.35;
      const uvY = (y - midY) / quadHalfH;
      return Math.max(-0.9, Math.min(bt - 0.08, uvY));
    };
    fx.shape(lanternLightCast, {
      name: 'lanternLight',
      at: 0,
      dur: DURATION,
      pos: [plan.x, midY],
      size: [quadHalfW, quadHalfH],
      alpha: curve((t) => clamp01(haloEnvAt(plan, t) * (flat ? 5 : 1))),
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: soft ? 0.5 : 0.06,
      p: {
        hy: (plan.ly - midY) / quadHalfH,
        hrx: haloR / quadHalfW,
        hry: haloR / quadHalfH,
        py: (plan.ty - midY) / quadHalfH,
        prx: poolRX / quadHalfW,
        pry: poolRY / quadHalfH,
        bt,
        bb: curve((t) => bbAt(t)),
        btrx: beamTopW / quadHalfW,
        bbrx: beamBotW / quadHalfW,
        rays: Math.round(8 + glowStrength * 3),
        turn: curve((t) => plan.phase + t * 0.25),
        heat: curve((t) => 0.7 + 0.32 * lanternLitAt(plan, t)),
        core: 0.42,
        env: curve((t) => haloEnvAt(plan, t)),
      },
    });
  }

  // ---- 3. Carved sand glyph tablets falling into their slots and lighting up.
  for (const plan of plans) {
    fx.shape(sandGlyphTile, {
      name: 'glyphs',
      at: 0,
      dur: DURATION,
      pos: curve((t): Vec2 => [plan.x, tilePosY(plan, t, dropH, fallDur, tileHalf)]),
      rot: curve((t) => plan.tiltStart + (plan.tiltRest - plan.tiltStart) * ease.outCubic(clamp01((t - plan.t0) / fallDur))),
      size: [
        curve((t) => tileHalf * tileEnvelopeAt(plan, t, flat)),
        curve((t) => tileHalf * 0.86 * tileEnvelopeAt(plan, t, flat)),
      ],
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      alpha: flat ? 1 : curve((t) => clamp01((t - plan.t0) / 0.07) * (1 - ease.in(fadeP(t)))),
      glow: soft ? 0.28 : 0.04,
      p: {
        glyph: plan.glyph,
        glow: curve((t) => glyphGlowAt(plan, t, glowStrength)),
        lit: curve((t) => tileLitAt(plan, t)),
        round: 0.12,
      },
    });
  }

  // ---- 4. Hanging lantern bodies above the glyph row.
  for (const plan of plans) {
    const sway = calm ? 0.012 : 0.05;
    fx.shape(sandLantern, {
      name: 'lanterns',
      at: 0,
      dur: DURATION,
      pos: curve((t): Vec2 => [
        plan.x,
        plan.ly + 0.025 * k * Math.sin(t * 1.7 + plan.swayPhase) * lanternEnvAt(plan, t, flat),
      ]),
      rot: curve((t) => sway * Math.sin(t * 2.1 + plan.swayPhase)),
      size: curve((t) => lampHalf * lanternEnvAt(plan, t, flat)),
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      alpha: flat ? 1 : curve((t) => clamp01((t - 0.02) / 0.22) * (1 - ease.in(fadeP(t)))),
      glow: soft ? 0.1 : 0.02,
      p: { lit: curve((t) => lanternLitAt(plan, t)) },
    });
  }

  // ---- 5. Real lights, landing dust, rising motes, and the sounds of each lantern in turn.
  const dustBase = Math.max(4, Math.round(dustCount * fx.intensity));
  const puffCount = Math.max(2, Math.round(dustBase * 0.58));
  const grainCount = Math.max(1, Math.round(dustBase * 0.36));
  const moteTotal = Math.max(2, Math.round(moteCount * fx.intensity));
  for (const plan of plans) {
    const litSpan = Math.max(0.2, FADE_END - plan.t0);
    fx.light({
      name: 'lanternLight',
      at: plan.t0,
      dur: litSpan,
      pos: [plan.x, plan.ly],
      color: 'accent',
      radius: (tileHalf * 2.2 + 0.9 * lightRadius) * k,
      intensity: (u) => {
        const t = plan.t0 + u * litSpan;
        return clamp01(lanternLitAt(plan, t)) * (0.7 + 0.4 * glowStrength) * 0.85;
      },
    });
    fx.sprites({
      name: 'sandDust',
      at: plan.tLand,
      emit: 0.06,
      sprite: 'puff',
      count: puffCount,
      life: [0.26, 0.42],
      from: { shape: 'ring', r: tileHalf * 0.86, at: [plan.x, plan.ty - tileHalf * 0.12] },
      speed: [0.32 * k, 0.95 * k],
      drag: 3.2,
      gravity: 1.25 * k,
      size: [0.05 * k, 0.11 * k],
      sizeOver: flat ? keys([0, 0], [0.16, 1], [0.7, 0.82], [0.92, 0], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.7, 0.82], [1, 0]),
      rot: [0, TAU],
      spin: calm ? 0 : [-1.4, 1.4],
      color: ['accent', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.62,
      alphaOver: flat ? 1 : fade(0.12, 0.36),
      glow: soft ? 0.14 : 0.02,
    });
    fx.sprites({
      name: 'sandDust',
      at: plan.tLand + 0.01,
      emit: 0.05,
      sprite: 'shard',
      count: grainCount,
      life: [0.24, 0.4],
      from: { shape: 'ring', r: tileHalf * 0.82, at: [plan.x, plan.ty - tileHalf * 0.15] },
      speed: [0.38 * k, 1.1 * k],
      drag: 2.7,
      gravity: 1.7 * k,
      size: [0.035 * k, 0.07 * k],
      aspect: [1.0, 1.45],
      rot: [0, TAU],
      spin: calm ? 0 : [-3.2, 3.2],
      sizeOver: flat ? keys([0, 0], [0.15, 1], [0.68, 0.8], [0.9, 0], [1, 0]) : keys([0, 0.28], [0.18, 1], [0.7, 0.82], [1, 0]),
      color: ['primary', 'accent', 'secondary'],
      alpha: flat ? 1 : 0.72,
      alphaOver: flat ? 1 : fade(0.1, 0.34),
      glow: soft ? 0.16 : 0.03,
    });
    fx.sprites({
      name: 'motes',
      at: plan.tLand + 0.03,
      emit: 0.24,
      sprite: 'spark',
      count: moteTotal,
      life: [0.28, 0.46],
      from: { shape: 'box', w: tileHalf * 1.15, h: tileHalf * 0.55, at: [plan.x, plan.ty + 0.06 * k] },
      dir: Math.PI / 2,
      spread: 0.85,
      speed: [0.25 * k, 0.7 * k],
      drag: 1.4,
      gravity: -0.55 * k,
      wobble: { amp: calm ? 0.03 : 0.12, freq: 2.2 },
      size: [0.038 * k, 0.072 * k],
      aspect: [1.1, 1.7],
      sizeOver: flat ? keys([0, 0], [0.18, 1], [0.66, 0.82], [0.9, 0], [1, 0]) : keys([0, 0.2], [0.22, 1], [0.7, 0.84], [1, 0]),
      color: ['core', 'primary', 'accent'],
      alpha: flat ? 1 : 0.85,
      alphaOver: flat ? 1 : fade(0.12, 0.34),
      glow: soft ? 0.72 : 0.12,
    });
    fx.sound('tick', { at: plan.t0, pitch: 0.92 + plan.index * 0.07, volume: 0.28 });
    fx.sound('chime', { at: plan.tLand, pitch: 0.84 + plan.index * 0.1, volume: 0.5 });
    fx.sound('sparkle', { at: plan.tLand + 0.02, pitch: 0.95 + plan.index * 0.08, volume: 0.26 });
    fx.feel({ at: plan.tLand, shake: calm ? 0 : 0.028 * (0.5 + dropHeight * 0.55) });
  }

  fx.sound('shimmer', { at: FADE_START, pitch: 1.0, volume: 0.24 });
  const last = plans[plans.length - 1];
  if (last) fx.signal('lit', last.tLand);
}

export default defineEffect({
  id: 'light.lantern-sand-glyphs',
  title: 'Lantern-lit sand glyphs',
  category: 'light',
  use: 'Play over a desert floor, shrine or puzzle panel as a row of lanterns lights up one by one and drops glowing sand glyph tablets into place.',
  find: {
    en: [
      'lanterns illuminate sand glyphs sequentially',
      'lantern lights sand glyphs one by one',
      'glowing sand glyph tiles drop into place',
      'desert lantern glyph sequence',
      'sand inscriptions lit by lanterns',
    ],
    zh: [
      '灯笼依次照亮沙地符文',
      '沙地发光符文石逐个落下',
      '沙漠灯笼点亮符文',
      '发光沙砖逐个亮起',
    ],
  },
  events: ['spawn', 'checkpoint', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 3.8,
  kind: 'glyph',
  objects: ['sandBed', 'glyphs', 'lanterns'],
  elemental: true,
  params: {
    count: { default: 4, min: 2, max: 4, about: 'How many lanterns hang in the row and how many sand glyph tablets drop beneath them.' },
    spacing: { default: 1.18, min: 0.86, max: 1.5, about: 'Horizontal distance between neighbouring lanterns and glyph slots, in units.' },
    tileSize: { default: 0.52, min: 0.34, max: 0.76, about: 'Half-width of each sand glyph tablet and its lantern, in units.' },
    dropHeight: { default: 0.85, min: 0.35, max: 1.4, about: 'How high above its slot each glyph tablet starts before dropping into the sand.' },
    stepTime: { default: 0.34, min: 0.2, max: 0.42, about: 'Seconds between one lantern catching and the next in the row.' },
    lightRadius: { default: 1.0, min: 0.7, max: 1.35, about: 'Spread of each lantern light pool, halo and shaft.' },
    glowStrength: { default: 1.0, min: 0.5, max: 1.5, about: 'Brightness and size of the lit glyph glow and lantern halo.' },
    dustCount: { default: 16, min: 6, max: 30, about: 'Sand puffs and grains kicked up around each glyph tablet as it lands.' },
    moteCount: { default: 8, min: 3, max: 16, about: 'Glowing motes that drift up from each lit glyph.' },
  },
  variants: {
    moonlit: {
      about: 'Cool blue moonlight lanterns light their sand glyphs slowly with a wide pale halo.',
      colors: ['#9ad8ff', '#34508c', '#6fb6ff', '#f2fbff'],
      speed: 0.82,
      params: { glowStrength: 1.28, lightRadius: 1.18, stepTime: 0.4 },
    },
    emberSand: {
      about: 'Smoky red-orange lanterns drop their glyph tiles quickly with heavy settling sand.',
      colors: ['#ff9a45', '#7a2b17', '#ff5e2a', '#ffe2b0'],
      params: { dropHeight: 1.25, dustCount: 28, stepTime: 0.3, glowStrength: 1.2 },
    },
    twinLamps: {
      about: 'Two large wide-spaced lanterns drop big glowing glyph slabs and hold them in warm gold.',
      colors: ['#ffd166', '#7b4a12', '#ffefb0', '#fffbe8'],
      params: { count: 2, tileSize: 0.7, spacing: 1.4, dropHeight: 1.05, lightRadius: 1.25, stepTime: 0.4 },
    },
    swiftChant: {
      about: 'Four small green lanterns ripple along a tight row of glyph tiles quickly with many motes.',
      colors: ['#7cff9a', '#1c6b43', '#b6ffd0', '#f2fff5'],
      params: { count: 4, spacing: 0.88, tileSize: 0.38, stepTime: 0.22, moteCount: 15, dustCount: 10 },
      speed: 1.12,
    },
  },
  build(fx) { buildLanterns(fx, false); },
  reduced(fx) { buildLanterns(fx, true); },
});
