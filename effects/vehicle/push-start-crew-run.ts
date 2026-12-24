import { bump, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { shoveArc, tyreRollArc } from '../../shapes/vehicle-push-start-crew-run.ts';

type Param =
  | 'shoveForce'
  | 'dustCount'
  | 'strideLength'
  | 'crewCount'
  | 'dustSize'
  | 'gritCount'
  | 'driftBack'
  | 'laneWidth';

/** Total play length in seconds: punchy shoulder shove, twin wheel roll, two staggered strides of heel dust, then clean clear. */
const DURATION = 0.72;

/** Shared builder for full and reduced motion (`calm`: removes sudden jolt, calms spray speed while keeping the push). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { shoveForce, dustCount, strideLength, dustSize, gritCount, driftBack, laneWidth } = fx.p;
  const crew = Math.round(fx.p.crewCount);
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  const hotFor = (part: string, fallback: Role): Role =>
    fx.recoloured(part, true) || onLight ? fallback : 'core';

  const halfLane = 0.56 * laneWidth * k;
  const rollDist = strideLength * 0.62 * k;

  // ---- 1. Forward shoulder-plant shove wave (`shoveWave`): kinetic push arcs breaking the car's weight free
  // along +x right at the rear bumper as the crew members lean in together.
  fx.shape(shoveArc, {
    name: 'shoveWave',
    dur: calm ? 0.38 : 0.34,
    pos: (u) => [0.22 + rollDist * 0.45 * ease.outCubic(u), 0],
    size: [(0.82 + 0.34 * shoveForce) * k, (0.76 + 0.4 * laneWidth) * k],
    color: 'primary',
    color2: 'secondary',
    color3: hotFor('shoveWave', 'accent'),
    alpha: flat ? 1 : fall(0.25, ease.out),
    glow: soft ? 0.78 : 0,
    p: { force: shoveForce, spread: laneWidth, solid: flat ? 1 : 0 },
  });

  // ---- 2. Staggered crew heel-drive grooves (`heelGrooves`): `crewCount` parallel scuff streaks carved into the
  // warm tarmac behind the bumper as each crew member plants a heel and drives forward into their stride.
  const grooveW = (flat ? 0.12 : 0.11) * (0.78 + 0.22 * shoveForce) * k;
  const grooveDur = 0.48;
  const grooveHead = ramp(0, 1, ease.outCubic);
  const grooveTail = keys([0, 0], [0.54, 0], [1, 1]);
  const grooveWidth = keys([0, grooveW * 0.9], [0.45, grooveW], [0.9, 0]);
  const grooveTaper = (s: number): number => 0.3 + 0.7 * Math.sin(Math.min(1, s) * Math.PI * 0.85);

  for (let i = 0; i < crew; i += 1) {
    const frac = crew === 1 ? 0.5 : i / (crew - 1);
    const ty = lerp(-halfLane, halfLane, frac);
    const stagger = (i % 2 === 0 ? 0 : 0.035) + Math.abs(frac - 0.5) * 0.035;
    const xStart = -0.35 - 0.45 * strideLength * k - (i % 2 === 0 ? 0 : 0.12);
    const xEnd = 0.2 + 0.42 * strideLength * k - (i % 2 === 0 ? 0 : 0.08);
    const wig = (i % 2 === 0 ? 1 : -1) * (calm ? 0.01 : 0.03);
    fx.ribbon({
      name: 'heelGrooves',
      at: stagger,
      dur: grooveDur,
      path: (s, u) => [lerp(xStart, xEnd, s), ty + Math.sin(s * Math.PI * 3.5 + i) * wig * (1 - 0.5 * u)],
      head: grooveHead,
      tail: grooveTail,
      width: grooveWidth,
      taper: grooveTaper,
      color: flat ? 'secondary' : ['secondary', 'secondary', 'primary'],
      alpha: flat ? 1 : fall(0.7),
      glow: soft ? 0.54 : 0,
      segments: 18,
    });
  }

  // ---- 3. Twin rolling rear-wheel torque arcs (`wheelSpin`): two bold spinning tread arcs rolling forward along
  // +x on the outer lanes as the low racing car's rear tyres begin to turn off the warm tarmac.
  const wheelSize = (0.38 + 0.14 * shoveForce) * k;
  const wheelY = Math.max(0.32, halfLane * 0.82);
  for (const side of [-1, 1] as const) {
    fx.shape(tyreRollArc, {
      name: 'wheelSpin',
      at: 0.04,
      dur: 0.5,
      pos: (u) => [0.34 + rollDist * ease.outCubic(u), side * wheelY],
      size: [wheelSize * 1.16, wheelSize * 0.84],
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      alpha: flat ? 1 : fade(0.14, 0.32),
      glow: soft ? 0.78 : 0,
      p: { turns: calm ? 0.5 : 1.1 + 0.7 * shoveForce, solid: flat ? 1 : 0 },
    });
  }

  // ---- 4. Kicked heel dust puffs (`heelPuffs`): two rhythmic strides of tarmac dust puffs kicking up from under
  // each crew heel and drifting backward toward the pit wall (-x) with buoyant negative gravity.
  const themePuff = pixel ? 0.6 : soft ? 1.24 : 0.92;
  const pScale = (dustSize / Math.sqrt(chunk)) * themePuff * Math.sqrt(k);
  const puffGlow = soft ? 0.52 * Math.min(1, Math.sqrt(12 / Math.max(1, dustCount * dustSize))) : 0;
  const puffOver = flat
    ? keys([0, 0.38], [0.18, 1.16], [0.64, 1.02], [0.76, 0.64], [0.765, 0])
    : keys([0, 0.3], [0.18, 1.2], [0.66, 1.12], [1, 0.35]);
  const puffAlpha = flat ? fade(0, 0) : keys([0, 0], [0.1, 0.95], [0.62, 0.86], [1, 0]);
  const puffHot = hotFor('heelPuffs', 'primary');
  const stride1 = Math.max(2, Math.round(dustCount * 0.58));
  const stride2 = Math.max(2, Math.round(dustCount * 0.42));

  // First heel-plant stride: dust kicks up at the starting stance and drifts back toward the pit wall (-x).
  fx.sprites({
    name: 'heelPuffs',
    sprite: 'puff',
    at: 0.03,
    count: stride1 * n,
    emit: 0.11,
    life: [0.34, 0.48],
    from: { shape: 'box', w: 0.52 * k, h: halfLane * 2.15, at: [-0.24 * k, 0] },
    dir: Math.PI - 0.12,
    spread: 0.95,
    speed: calm ? [0.65 * driftBack, 1.35 * driftBack] : [1.45 * driftBack, 3.05 * driftBack],
    drag: 2.2,
    gravity: calm ? -0.9 : -1.75,
    size: [0.25 * pScale, 0.42 * pScale],
    sizeOver: puffOver,
    rot: pixel ? 0 : [0, TAU],
    spin: calm || pixel ? 0 : [-1.1, 1.1],
    wobble: calm ? undefined : { amp: 0.05, freq: 1.8 },
    color: flat ? 'primary' : [puffHot, 'primary', 'secondary'],
    alpha: flat ? 1 : 0.94,
    alphaOver: puffAlpha,
    glow: puffGlow,
  });

  // Second driving stride further forward along +x as the car begins to roll, leaving a trailing drift of pit-wall dust.
  fx.sprites({
    name: 'heelPuffs',
    sprite: 'puff',
    at: 0.16,
    count: stride2 * n,
    emit: 0.11,
    life: [0.3, 0.4],
    from: { shape: 'box', w: 0.56 * k, h: halfLane * 2.05, at: [-0.04 + rollDist * 0.72, 0] },
    dir: Math.PI - 0.08,
    spread: 1.0,
    speed: calm ? [0.6 * driftBack, 1.25 * driftBack] : [1.3 * driftBack, 2.75 * driftBack],
    drag: 2.1,
    gravity: calm ? -0.8 : -1.55,
    size: [0.23 * pScale, 0.38 * pScale],
    sizeOver: puffOver,
    rot: pixel ? 0 : [0, TAU],
    spin: calm || pixel ? 0 : [-1.0, 1.0],
    color: flat ? 'secondary' : ['primary', 'secondary', 'secondary'],
    alpha: flat ? 1 : 0.9,
    alphaOver: puffAlpha,
    glow: puffGlow * 0.85,
  });

  // ---- 5. Tarmac grit spray (`tarmacGrit`): crisp grit & gravel chips flung backward off the crew heels and
  // dropping back onto the pit apron under real downward gravity (so `gravity: 0` floats them -> forces-kept).
  if (gritCount >= 1) {
    const gritHot = hotFor('tarmacGrit', 'accent');
    const gritSize: readonly [number, number] = pixel ? [0.058, 0.085] : flat ? [0.068, 0.106] : [0.075, 0.12];
    const gritSizeOver = flat
      ? keys([0, 0.5], [0.2, 1], [0.7, 0.65], [0.705, 0])
      : bump(0.22);
    const kick = (0.72 + 0.55 * shoveForce) * (0.72 + 0.28 * driftBack);

    fx.sprites({
      name: 'tarmacGrit',
      sprite: 'shard',
      at: 0.03,
      count: gritCount * n,
      emit: 0.18,
      life: [0.24, 0.42],
      from: { shape: 'box', w: 0.68 * k, h: halfLane * 2.05, at: [-0.04 + rollDist * 0.3, -0.04] },
      dir: Math.PI * 0.76,
      spread: 0.92,
      speed: calm ? [1.15 * kick, 2.3 * kick] : [2.3 * kick, 4.8 * kick],
      drag: 2.3,
      gravity: 11.5,
      size: gritSize,
      aspect: pixel ? 1 : [1.18, 1.8],
      rot: pixel ? 0 : [0, TAU],
      spin: calm || pixel ? 0 : [-8, 8],
      sizeOver: gritSizeOver,
      alphaOver: flat ? fade(0, 0) : fall(0.45),
      color: flat ? 'accent' : [gritHot, 'accent', 'primary'],
      glow: soft ? 0.92 : 0,
    });
  }

  // ---- 6. Paddock light, grounded shove jolt, and pit-lane start sounds.
  fx.light({
    name: 'pitLight',
    dur: 0.38,
    pos: [0.2, 0],
    color: 'primary',
    intensity: keys([0, 0], [0.14, calm ? 0.75 : 1.25], [1, 0]),
    radius: 3.0 * k,
  });

  fx.feel(calm ? { hitstop: 20 } : { shake: 0.14, hitstop: 25, zoom: 0.02 });
  fx.sound('heavy', { pitch: 0.88, volume: 0.72 });
  fx.sound('whoosh', { at: 0.1, pitch: 0.84, volume: 0.65 });
}

export default defineEffect({
  id: 'vehicle.push-start-crew-run',
  title: 'Push Start Crew Run',
  category: 'vehicle',
  kind: 'spray',
  objects: [],
  use: 'Four pit-crew members plant their shoulders into a racing car bumper on warm tarmac, kicking staggered heel dust and grit back toward the pit wall as the wheels roll forward. Place behind the rear bumper facing travel.',
  find: {
    en: [
      'push start',
      'pit crew',
      'crew run',
      'racing car start',
      'tarmac dust',
      'heel grit',
      'wheel launch',
      'bumper shove',
      'pit lane dust',
      'vehicle launch',
    ],
    zh: ['推车起步', '车队助推', '维修区起跑', '柏油扬尘', '赛车推发', '脚跟扬尘'],
  },
  events: ['dash', 'footstep', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  center: [-0.08, 0.04],
  // At max strideLength 2.1, driftBack 1.8, shoveForce 1.85, laneWidth 1.65, dustSize 1.65, everything stays inside 3.6.
  extentMax: 3.6,
  elemental: true,
  params: {
    shoveForce: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'Strength of the crew shoulder plant: scales the forward shove wave, grit kick speed, and wheel torque.',
    },
    dustCount: {
      default: 14,
      min: 4,
      max: 32,
      about: 'How many tarmac dust puffs kick up from under the crew heels and drift back toward the pit wall.',
    },
    strideLength: {
      default: 1.2,
      min: 0.5,
      max: 2.1,
      about: 'Forward distance the crew strides and the car rolls off the start line, in units.',
    },
    crewCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of staggered crew heel-drive tracks pushing across the rear bumper; rounded to a whole number.',
    },
    dustSize: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'Size of the tarmac dust puffs drifting back toward the pit wall.',
    },
    gritCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'How many sharp tarmac grit chips kick backward off the driving heels; 0 for none.',
    },
    driftBack: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'How far back toward the pit wall the kicked heel dust puffs drift.',
    },
    laneWidth: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'Spread across the rear bumper between the outer crew heels and rear wheels, in units.',
    },
  },
  variants: {
    pitLaneLaunch: {
      about: 'Full four-man dry tarmac push: warm paddock amber dust, brisk grit spray and a strong forward roll.',
      colors: ['#ffb84d', '#b85c28', '#ffe999'],
      params: { shoveForce: 1.45, dustCount: 22, gritCount: 22, strideLength: 1.65 },
      shake: 1.4,
    },
    wetApronSlip: {
      about: 'A slick rain-soaked pit lane push: cool silver-blue spray plumes, long wheel roll and wide mist drift.',
      colors: ['#68c9ff', '#2e5fb8', '#dff6ff'],
      params: { shoveForce: 0.9, dustSize: 1.35, driftBack: 1.55, gritCount: 10 },
    },
    heavySprint: {
      about: 'Six crew members driving hard on a wide endurance racer: dense dust clouds and long heel grooves.',
      speed: 0.85,
      params: { crewCount: 6, laneWidth: 1.55, shoveForce: 1.7, dustCount: 28, strideLength: 1.9, gritCount: 26 },
      shake: 1.8,
    },
    cleanRoll: {
      about: 'A light, tidy roll off the grid on swept tarmac: crisp forward wheel arcs and compact puffs with no loose grit.',
      colors: ['#a8b6c7', '#5a687a', '#e8f1fa'],
      speed: 1.2,
      params: { shoveForce: 0.75, dustCount: 8, dustSize: 0.75, strideLength: 0.85, gritCount: 0 },
      parts: { tarmacGrit: { off: true } },
    },
  },
  source: 'push-start-crew-run/push-start-crew-shoulder-plant',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
