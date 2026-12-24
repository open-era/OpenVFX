import { defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fatTyre, snowRut, studSnowFan } from '../../shapes/ice-fat-tyre-snow-bike.ts';

type Params =
  | 'sprayArc'
  | 'studCount'
  | 'snowDensity'
  | 'wheelRadius'
  | 'rollTurns'
  | 'sprayReach'
  | 'powderRate'
  | 'rutLength';

// Two seconds: exact whole frames at 15 fps (30) and 12 fps (24), so stepped themes loop seamlessly.
const PERIOD = 2;
const OPEN = 0.25;
const RELEASE = 0.55;

/** Closing size multiplier over the release: shrinks cleanly to zero as the wheel coasts to a stop. */
function closeScale(e: number): number {
  const t = Math.min(1, e / 0.8);
  return 1 - ease.in(t);
}

/** Shared builder for normal and reduced-motion versions so both read as the same studded snow bike wheel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const arc = fx.p.sprayArc;
  const studs = Math.round(fx.p.studCount);
  const snowRate = fx.p.snowDensity * fx.intensity;
  const wheelR = fx.p.wheelRadius;
  const turns = calm ? 0 : Math.round(fx.p.rollTurns);
  const reach = fx.p.sprayReach;
  const powderRate = fx.p.powderRate * fx.intensity;
  const rutLen = fx.p.rutLength;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Wheel sits slightly right so the rearward snow crystal fan and scrolling stud rut frame boldly across the cell.
  const wheelX = 0.56;
  const wheelY = 0.08;
  const groundY = wheelY - wheelR * 1.02;
  const contactX = wheelX - wheelR * 0.24;
  const contactY = groundY + 0.08;

  const shutSolid = flat
    ? { size: (e: number): number => (closeScale(e) < 0.25 ? 0 : closeScale(e)) }
    : { size: closeScale };

  // ---- 1. Packed snow trail surface and scrolling studded tread rut beneath the rolling fat tyre.
  const rutQuad = rutLen * 0.68 + 0.3;
  const rutX = wheelX - rutLen * 0.34;
  fx.shape(snowRut, {
    name: 'rut',
    at: OPEN,
    pos: [rutX, groundY],
    size: rutQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.38,
    p: {
      hx: Math.min(0.88, (rutLen * 0.58) / rutQuad),
      hy: Math.min(0.2, 0.18 / rutQuad),
      studs,
      turns,
      phase,
    },
    close: shutSolid,
  });

  // ---- 2. Rhythmic rooster-tail fan of white snow crystals kicked rearward by each passing metal stud.
  const fanQuad = reach * 0.76 + 0.34;
  const fanX = contactX - fanQuad * 0.66;
  const fanY = contactY + fanQuad * 0.56;
  const shutFan = flat
    ? { size: (e: number): number => (closeScale(e) < 0.42 ? 0 : closeScale(e)), p: { power: keys([0, 1], [0.45, 0]) } }
    : { size: closeScale, alpha: keys([0, 1], [0.75, 0]) };

  fx.shape(studSnowFan, {
    name: 'snowFan',
    at: OPEN,
    pos: [fanX, fanY],
    size: fanQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.82,
    p: {
      arc,
      reach: 1.48,
      studs,
      turns: calm ? 1 : turns,
      power: calm ? 0.68 : 1.05,
      phase,
    },
    close: shutFan,
  });

  // ---- 3. Wide studded fat-bike wheel: opens cleanly and rolls continuously with gleaming carbide studs.
  const tyreQuad = wheelR / 0.74 + 0.14;
  const tyreUv = wheelR / tyreQuad;

  fx.shape(fatTyre, {
    name: 'tyre',
    loop: false,
    dur: OPEN,
    pos: [wheelX, wheelY],
    size: (u) => tyreQuad * (0.52 + 0.48 * ease.outBack(u)),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.38,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.35 + 0.65 * ease.out(Math.min(1, u / 0.3))) : 0),
    p: { radius: tyreUv, studs, turns: 0, phase },
  });

  fx.shape(fatTyre, {
    name: 'tyre',
    at: OPEN,
    pos: [wheelX, wheelY],
    size: tyreQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.4,
    p: { radius: tyreUv, studs, turns, phase },
    close: shutSolid,
  });

  // ---- 4. Snow crystals flung outward and upward in a fan, falling back to the snow under real downward gravity.
  // Longest life 0.5 s divides PERIOD (2 s) cleanly so the stream repeats seamlessly.
  const crystalSizeOver = pix ? keys([0, 0.6], [0.16, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.4], [0.16, 1], [1, 0.18]);
  const crystalAlphaOver = pix ? undefined : fade(0.08, 0.32);
  const sprayDir = 2.42;

  fx.sprites({
    name: 'crystals',
    sprite: 'shard',
    rate: snowRate * 0.6,
    life: [0.3, 0.5],
    from: { shape: 'line', from: [contactX - 0.14, contactY - 0.04], to: [contactX + 0.1, contactY + 0.14] },
    dir: sprayDir,
    spread: arc,
    speed: calm ? [1.6, 2.6] : [2.8, 4.6],
    gravity: 7.4,
    drag: 1.0,
    size: [0.075, 0.125],
    aspect: [1.1, 1.8],
    rot: [0, TAU],
    spin: calm ? [-2, 2] : [-7, 7],
    sizeOver: crystalSizeOver,
    alphaOver: crystalAlphaOver,
    color: ['core', 'primary', 'accent'],
    glow: 0.88,
    close: { size: keys([0, 1], [0.28, 0]) },
  });

  fx.sprites({
    name: 'crystals',
    sprite: 'spark',
    rate: snowRate * 0.4,
    life: [0.26, 0.5],
    from: { shape: 'point', at: [contactX, contactY + 0.05] },
    dir: sprayDir + 0.08,
    spread: arc * 0.9,
    speed: calm ? [1.8, 2.8] : [3.0, 4.8],
    gravity: 6.8,
    drag: 1.1,
    size: [0.06, 0.1],
    aspect: [1.8, 3.2],
    rot: 'velocity',
    sizeOver: crystalSizeOver,
    alphaOver: crystalAlphaOver,
    color: ['core', 'accent', 'primary'],
    glow: 0.95,
    close: { size: keys([0, 1], [0.28, 0]) },
  });

  // ---- 5. Packed-snow powder puffs billowing behind the tyre and settling back to the trail.
  const puffSizeOver = pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.4], [0.22, 1], [1, 0.3]);
  fx.sprites({
    name: 'powder',
    sprite: 'puff',
    rate: powderRate,
    life: [0.32, 0.5],
    from: { shape: 'line', from: [contactX - 0.25, contactY], to: [contactX + 0.05, contactY + 0.16] },
    dir: 2.62,
    spread: arc * 0.72,
    speed: calm ? [1.0, 1.8] : [1.8, 3.2],
    gravity: 2.4,
    drag: 1.9,
    size: [0.12, 0.21],
    rot: [0, TAU],
    spin: [-2, 2],
    sizeOver: puffSizeOver,
    alphaOver: pix ? undefined : fade(0.12, 0.45),
    color: ['primary', 'secondary'],
    glow: 0.35,
    close: { size: keys([0, 1], [0.28, 0]) },
  });

  // ---- 6. Cold winter snow-spray glint lighting for lit hosts.
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [contactX - 0.3, contactY + 0.3],
    color: 'primary',
    intensity: (u) => 0.55 + 0.3 * pulse(Math.max(1, turns))(u),
    radius: (wheelR + reach) * 1.8,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Stop settle: a final brief spray of crystals dropping back onto the snow as the wheel halts.
  fx.sprites({
    name: 'crystals',
    when: 'stop',
    sprite: 'shard',
    count: Math.max(4, Math.round(fx.p.snowDensity * 0.28 * k)),
    emit: 0.06,
    life: [0.18, 0.28],
    from: { shape: 'point', at: [contactX, contactY + 0.05] },
    dir: sprayDir,
    spread: arc * 0.8,
    speed: [1.2, 2.2],
    gravity: 7.5,
    drag: 1.2,
    size: [0.055, 0.095],
    aspect: [1.1, 1.7],
    rot: [0, TAU],
    spin: [-6, 6],
    sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.25),
    color: ['core', 'primary', 'accent'],
    glow: 0.85,
  });

  // ---- Audio cues: crunching snow hiss loop, initial carve kick-up, and halt crunch.
  fx.sound('rain', { loop: true, volume: 0.34, pitch: 1.35 });
  fx.sound('whoosh', { at: 0.04, volume: 0.42, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', volume: 0.35, pitch: 0.85 });
}

export default defineEffect({
  id: 'ice.fat-tyre-snow-bike',
  title: 'Fat Tyre Snow Bike',
  category: 'ice',
  kind: 'spray',
  objects: ['tyre'],
  use: 'A wide studded fat-bike tyre rolls over packed snow, kicking repeating fans of ice crystals and powder behind the wheel; place at the rear wheel and stop when the bike halts.',
  find: {
    en: ['fat bike', 'snow bike', 'studded tyre', 'snow spray', 'tyre fan', 'winter bike', 'snow trail', 'ice studs'],
    zh: ['雪地肥胎车', '钉胎雪扇', '雪地车胎', '雪花飞溅', '冰钉车轮'],
  },
  events: ['slide', 'weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  center: [-0.22, 0.12],
  extentMax: 4.1,
  elemental: true,
  source: 'fat-tyre-snow-bike/studded-tyre-snow-fan',
  params: {
    sprayArc: {
      default: 0.72,
      min: 0.25,
      max: 1.25,
      about: 'Angular fan width of the snow crystal spray kicked up behind the tyre, in radians.',
    },
    studCount: {
      default: 14,
      min: 8,
      max: 20,
      about: 'Number of knobbly tread blocks and metal ice studs around the fat tyre rim; rounded to a whole number.',
    },
    snowDensity: {
      default: 28,
      min: 6,
      max: 56,
      about: 'Rate of snow crystals and frosty flecks flung off the metal studs per second.',
    },
    wheelRadius: {
      default: 0.95,
      min: 0.55,
      max: 1.25,
      about: 'Radius of the wide studded fat-bike wheel in units.',
    },
    rollTurns: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Whole rotations the studded tyre completes per 2 s loop; rounded to a whole number so the loop never jumps.',
    },
    sprayReach: {
      default: 1.55,
      min: 0.85,
      max: 2.35,
      about: 'How far rearward the rooster-tail snow crystal fan reaches behind the wheel, in units.',
    },
    powderRate: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Soft packed-snow powder puffs kicked up in the wake per second; 0 for none.',
    },
    rutLength: {
      default: 1.8,
      min: 0.9,
      max: 2.6,
      about: 'Length of the packed snow trail and scrolling stud-track rut beneath the tyre, in units.',
    },
  },
  variants: {
    deepPowder: {
      about: 'Carving through fresh backcountry powder: tall wide snow fan, heavy billowing plumes and dense flying crystals.',
      colors: ['#e8f7ff', '#4b6c8c', '#63d8ff'],
      params: { sprayArc: 1.15, sprayReach: 2.2, snowDensity: 50, powderRate: 30, wheelRadius: 1.05 },
    },
    blackIce: {
      about: 'Fast riding over hard glazed ice: twenty sharp studs spinning rapidly, crisp cobalt crystal sparks and no soft powder.',
      colors: ['#7ce8ff', '#2c3e5e', '#c9f6ff'],
      speed: 1.25,
      params: { studCount: 20, rollTurns: 4, sprayArc: 0.42, snowDensity: 36, powderRate: 0 },
    },
    duskTrail: {
      about: 'An alpine sunset fat-bike climb: warm amber-rose alpenglow snow spray over a slow-turning trail wheel.',
      colors: ['#ffbe85', '#523c63', '#ff6fa5'],
      speed: 0.75,
      params: { rollTurns: 1, studCount: 12, sprayArc: 0.85, powderRate: 18, rutLength: 2.3 },
    },
    slushSprint: {
      about: 'A spring-thaw slush sprint: oversized tyre throwing thick mint-teal crystal fans at high cadence across a long wet track.',
      colors: ['#75f5d4', '#395759', '#d6ff6b'],
      params: { wheelRadius: 1.15, rollTurns: 3, sprayReach: 2.0, snowDensity: 44, rutLength: 2.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
