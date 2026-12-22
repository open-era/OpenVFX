import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { summonColumn, summonRings, summonRunes, summonStar, summonWave } from '../../shapes/summon.ts';

type Params = 'radius' | 'runes' | 'points' | 'spin' | 'lineWidth' | 'pillarHeight' | 'pillarWidth' | 'motes';

const DURATION = 1.8;
const ARRIVED = 1.0;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion versions (`calm` removes spin, rapid pulse and flash burst). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const spinTurns = calm ? 0 : fx.p.spin;
  const startAngle = fx.rand.angle();
  // Quad for the floor circle leaves margin for glow and the subtle outward expansion as it dissolves.
  const floorQuad = R * 1.28;
  const ringRadiusUv = 0.78;
  const starRadiusUv = ringRadiusUv * 0.62;
  const runeRadiusUv = ringRadiusUv * 0.79;
  // Flat themes need slightly bolder graphic line work so rings, star and runes read crisply on light and dark ground.
  const lineScale = fx.p.lineWidth * (soft ? 1.0 : 1.18 + 0.14 * chunk);

  const sigilDur = 1.72;
  // Shared rotation curve across circle, star and runes so all inscribed geometry turns together as one sigil.
  const circleRot = (u: number): number => {
    const t = u * sigilDur;
    if (spinTurns === 0) return startAngle;
    const accel = t < ARRIVED
      ? 0.45 * ease.in(t / ARRIVED)
      : 0.45 + 0.55 * ease.out((t - ARRIVED) / (sigilDur - ARRIVED));
    return startAngle + spinTurns * TAU * accel;
  };

  // Shared charge pulse: builds after drawing completes (0.5..1.0 s) with two ceremonial swells, peaks at arrival,
  // then drops off as the circle dissolves.
  const chargePulse = (u: number): number => {
    const t = u * sigilDur;
    if (t < 0.48) return 0;
    if (t < ARRIVED) {
      const p = (t - 0.48) / (ARRIVED - 0.48);
      const beat = calm ? 0.5 * p : 0.35 * (0.5 - 0.5 * Math.cos(p * TAU * 2));
      return Math.min(1, ease.in(p) * 0.85 + beat);
    }
    return Math.max(0, 1 - ease.out((t - ARRIVED) / 0.34));
  };

  // Outward dissolution: begins after the eruption peaks (1.10 s) and completes cleanly before 1.72 s.
  const outwardWipe = (u: number): number => {
    const t = u * sigilDur;
    if (t <= 1.1) return 0;
    return Math.min(1, ease.inOut((t - 1.1) / 0.58));
  };

  // ---- 1. Floor circle rings: draw themselves over 0.00..0.46 s, pulse, then dissolve outward.
  const drawRings = (u: number): number => ease.outCubic(Math.min(1, (u * sigilDur) / 0.46));
  const poolCurve = (u: number): number => {
    if (!soft) return 0;
    const t = u * sigilDur;
    const peak = 0.24;
    if (t < 0.34) return 0;
    if (t < ARRIVED) return peak * ease.in((t - 0.34) / (ARRIVED - 0.34));
    return peak * Math.max(0, 1 - ease.out((t - ARRIVED) / 0.42));
  };
  fx.shape(summonRings, {
    name: 'circle', space: 'ground', dur: sigilDur, size: floorQuad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.78,
    p: {
      radius: ringRadiusUv,
      width: 0.025 * lineScale,
      draw: drawRings,
      rot: circleRot,
      pulse: chargePulse,
      pool: poolCurve,
      wipe: outwardWipe,
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 2. Inner geometric star/polygon: chords draw sequentially over 0.22..0.62 s, then wipe outward.
  const drawStar = (u: number): number => {
    const t = u * sigilDur;
    if (t < 0.22) return 0;
    return ease.out(Math.min(1, (t - 0.22) / 0.4));
  };
  fx.shape(summonStar, {
    name: 'star', space: 'ground', dur: sigilDur, size: floorQuad,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.85,
    p: {
      radius: starRadiusUv,
      points: Math.round(fx.p.points),
      width: 0.02 * lineScale,
      draw: drawStar,
      rot: circleRot,
      pulse: chargePulse,
      wipe: outwardWipe,
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 3. Rim runes: bold procedural glyphs ignite sequentially over 0.34..0.72 s, pulse, then vanish outward.
  const drawRunes = (u: number): number => {
    const t = u * sigilDur;
    if (t < 0.34) return 0;
    return ease.out(Math.min(1, (t - 0.34) / 0.38));
  };
  fx.shape(summonRunes, {
    name: 'runes', space: 'ground', dur: sigilDur, size: floorQuad,
    color: 'secondary', color2: 'core', color3: 'primary', glow: 0.85,
    p: {
      radius: runeRadiusUv,
      count: Math.round(fx.p.runes),
      width: fx.p.lineWidth * (soft ? 1.05 : 1.25),
      draw: drawRunes,
      rot: circleRot,
      pulse: chargePulse,
      wipe: outwardWipe,
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 4. Arrival signal at 1.0 s: the game spawns the summoned creature here.
  fx.signal('arrived', ARRIVED);

  // ---- 5. Erupting column of light at 1.0 s: shoots up, flares, then pinches cleanly to zero width by 1.46 s.
  // Quad spans 1.136x the beam height (0.88 uv maps onto y = 0..pillarH) and 1.02*R*pillarWidth wide so glow never clips.
  const pillarH = fx.p.pillarHeight;
  const pillarHalfW = R * 1.02 * fx.p.pillarWidth;
  fx.shape(summonColumn, {
    name: 'pillar', at: ARRIVED - 0.02, dur: 0.48,
    pos: [0, pillarH * 0.5], size: [pillarHalfW, pillarH / 1.76],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.9,
    p: {
      rise: ramp(0.08, 1, ease.outExpo),
      width: keys([0, 0.19], [0.14, 0.44], [0.46, 0.37], [0.88, 0.04], [1, 0]),
      bands: calm ? 0.3 : 1,
      pulse: keys([0, 1], [0.35, 0.85], [1, 0.15]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 6. Arrival shockwave ring on the floor at 1.0 s: bright energy wave expands past the rim and thins to 0.
  fx.shape(summonWave, {
    name: 'ring', space: 'ground', at: ARRIVED, dur: 0.42,
    size: R * 1.48, color: 'primary', color2: 'core', glow: 0.9,
    p: {
      radius: ramp(0.24, 0.9, ease.outCubic),
      width: keys([0, 0.09], [0.22, 0.075], [0.85, 0.015], [1, 0]),
      bloom: soft ? 0.9 : 0,
    },
  });

  // ---- 7. Arrival flash: crisp starburst + soft core glow + scene lights (reduced motion keeps calm glow/light).
  if (!calm) {
    fx.shape(burst, {
      name: 'flash', at: ARRIVED - 0.01, dur: 0.24,
      pos: [0, 0.14], size: keys([0, R * 0.24], [0.26, R * 0.92 * k], [0.75, R * 0.62 * k], [1, 0]), rot: startAngle,
      color: 'accent', color2: 'core', alpha: soft ? fall(0.45, ease.out) : 1, glow: 0.95,
      p: { spikes: Math.max(6, Math.round(fx.p.points) * 2), sharp: 2.3, inner: ramp(0.32, 0.08), jitter: 0.25 },
    });
  }
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: ARRIVED - 0.02, dur: 0.38,
      pos: [0, 0.35], size: [R * 1.15, R * 1.05],
      color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0], [0.16, calm ? 0.55 : 0.88], [1, 0]),
      p: { radius: 1, power: 2.0 },
    });
  }
  fx.light({
    name: 'flash', dur: 1.65, pos: [0, 0.4], color: 'primary',
    intensity: keys([0, 0], [0.28, 0.45], [0.58, 1.05], [0.62, 2.2 * k], [0.76, 0.9], [1, 0]),
    radius: R * 3.8,
  });

  // ---- 8. Rising motes: gentle buoyant motes during charge-up and a lush rising plume as the circle fades outward.
  // Real negative gravity so Styling.gravity and Styling.wind physically affect them!
  const riseScale = pillarH / 3.4;
  const motePaint: readonly Role[] = ['core', 'primary', 'accent'];
  const buildMotes = Math.max(3, Math.round(fx.p.motes * 0.35 * fx.intensity));
  const afterMotes = Math.max(5, Math.round(fx.p.motes * 0.72 * fx.intensity));
  const shrinkOut = keys([0, 0.3], [0.14, 1], [0.76, 0.85], [1, 0]);

  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.4, emit: 0.54, count: buildMotes,
    life: [0.42, 0.66], from: { shape: 'ring', r: R * 0.86 },
    dir: UP, spread: 0.35, speed: [0.35 * riseScale, 0.85 * riseScale], gravity: -2.4 * riseScale, drag: 0.4,
    orbit: calm ? 0 : spinTurns * 1.4,
    size: [0.065, 0.115], sizeOver: shrinkOut, alphaOver: fade(0.1, 0.25),
    wobble: calm ? undefined : { amp: 0.08, freq: 1.6 },
    color: motePaint, glow: 1,
  });

  fx.sprites({
    name: 'motes', sprite: 'mote', at: ARRIVED - 0.02, emit: 0.32, count: afterMotes,
    life: [0.42, 0.48], from: { shape: 'disc', r: R * 0.94 },
    dir: UP, spread: 0.42, speed: [0.85 * riseScale, 1.95 * riseScale], gravity: -3.2 * riseScale, drag: 0.42,
    size: [0.08, 0.14], sizeOver: shrinkOut, alphaOver: fade(0.08, 0.24),
    wobble: calm ? undefined : { amp: 0.1, freq: 1.8 },
    color: motePaint, glow: 1,
  });

  // ---- 9. Eruption sparks: fast streaks rocketing up the column and arcing outward at 1.0 s.
  const sparkCount = Math.max(4, Math.round(fx.p.motes * 0.55 * fx.intensity));
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: ARRIVED, emit: 0.08, count: sparkCount,
    life: [0.24, 0.44], from: { shape: 'ring', r: R * 0.52 },
    dir: UP, spread: 0.85, speed: [2.8 * riseScale, 5.4 * riseScale], gravity: 4.2, drag: 1.8,
    size: [0.05, 0.085], aspect: [2.4, 4.4], sizeOver: fall(0.35), alphaOver: fade(0.06, 0.28),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // ---- Feel and sound: ceremony buildup, rune ignition chime, and arrival eruption.
  fx.feel({ at: ARRIVED, shake: 0.32, hitstop: 30, zoom: 0.04 });
  fx.sound('charge', { at: 0.02, volume: 0.55, pitch: 0.92 });
  fx.sound('sparkle', { at: 0.38, volume: 0.5, pitch: 1.08 });
  fx.sound('rise', { at: ARRIVED - 0.04, volume: 0.85, pitch: 1.0 });
  fx.sound('whoosh', { at: ARRIVED, volume: 0.65, pitch: 0.85 });
}

export default defineEffect({
  id: 'summon.magic-circle',
  title: 'Summoning circle',
  category: 'summon',
  kind: 'glyph',
  objects: [],
  use: 'A creature is summoned into the world: a floor circle scribes itself with an inner star and runes, charges up, erupts in a pillar of light on the arrived signal at 1 s, and dissolves outward. Place at the spawn point on the floor.',
  find: {
    en: ['summoning circle', 'magic circle', 'summon', 'ritual circle', 'conjure', 'pentagram', 'hexagram', 'spawn circle', 'arcane ritual'],
    zh: ['召唤阵', '魔法阵', '召唤法阵', '仪式法阵', '召唤特效', '六芒星阵'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  center: [0, 0.75],
  // At radius 2.5, pillarHeight 5.0, pillarWidth 1.7 and motes 64, the column and rising motes reach ~5.3 above y=0
  // and the ground shockwave reaches ~3.7 below y=0; from center [0, 0.75], 5.1 covers every corner.
  extentMax: 5.1,
  elemental: true,
  params: {
    radius: { default: 1.55, min: 0.75, max: 2.5, about: 'Radius of the summoning circle on the floor in units; 1.55 frames a standing creature.' },
    runes: { default: 12, min: 4, max: 20, about: 'Number of arcane runes inscribed around the rim; rounded to a whole number.' },
    points: { default: 6, min: 3, max: 8, about: 'Points on the inner geometric star: 3 a triangle, 5 a pentagram, 6 a hexagram, 8 an octagram.' },
    spin: { default: 0.45, min: -1.2, max: 1.2, about: 'Turns the inscribed circle rotates across the ceremony; negative turns the other way, 0 holds still.' },
    lineWidth: { default: 1, min: 0.55, max: 1.9, about: 'Thickness of the circle rings, star chords and rim runes.' },
    pillarHeight: { default: 3.3, min: 1.6, max: 5.0, about: 'Height of the light column that erupts on arrival, in units.' },
    pillarWidth: { default: 1, min: 0.45, max: 1.7, about: 'Width of the erupting light column relative to the circle radius.' },
    motes: { default: 30, min: 6, max: 64, about: 'Number of rising motes and eruption sparks lifted from the circle.' },
  },
  variants: {
    infernal: {
      about: 'A demonic summoning in crimson and ember gold: a five-pointed star turning in reverse with thick lines and a wide fiery column.',
      colors: ['#ff3b1f', '#8c0d00', '#ffd24a'],
      params: { points: 5, lineWidth: 1.45, pillarWidth: 1.35, spin: -0.75 },
    },
    celestial: {
      about: 'A radiant angelic arrival in gold and ivory: an eight-pointed star, eighteen runes and a tall slender beam with abundant motes.',
      colors: ['#ffd95a', '#c97b12', '#fff7d6'],
      params: { points: 8, runes: 18, pillarHeight: 4.7, pillarWidth: 0.7, motes: 48 },
    },
    necrotic: {
      about: 'A slow eldritch summoning in eerie emerald: a three-pointed sigil with diamond motes and no arrival flash.',
      colors: ['#39ff7a', '#0c5c2e', '#d6ff80'],
      shapes: { mote: 'diamond' },
      speed: 0.85,
      params: { points: 3, runes: 8, spin: -0.4, pillarWidth: 0.85 },
      parts: { flash: { off: true } },
    },
    compact: {
      about: 'A quick, small familiar summoning: half-scale circle, four-point sigil, shorter pillar and no outer shockwave ring.',
      speed: 1.25,
      params: { radius: 0.85, runes: 6, points: 4, pillarHeight: 2.2, pillarWidth: 0.65, motes: 16 },
      parts: { ring: { off: true } },
    },
    grand: {
      about: 'A massive boss summoning: wide circle with twenty runes, seven-pointed star, heavy glyphs and a towering storm of motes.',
      params: { radius: 2.1, runes: 20, points: 7, lineWidth: 1.4, pillarHeight: 4.5, pillarWidth: 1.35, motes: 52 },
      shake: 1.6,
    },
    rewind: {
      about: 'A failed summoning in blood red that runs backwards: the completed sigil draws back into itself and the shockwave and sparks pull inward as the cast ends.',
      colors: ['#ff3030', '#6e0d12', '#ffb3a0'],
      reverse: true,
      speed: 0.75,
      params: { lineWidth: 1.2, pillarWidth: 0.85 },
      parts: { pillar: { off: true }, flash: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
