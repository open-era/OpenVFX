import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { brakeCaliper, stoneWheel, ventedRotor } from '../../shapes/spinning-stone-brake.ts';

type BrakeParam =
  | 'radius'
  | 'turns'
  | 'brake'
  | 'vents'
  | 'heat'
  | 'brakeSweep'
  | 'facet'
  | 'sparkCount'
  | 'sparkSpeed'
  | 'grit'
  | 'smoke';

const DURATION = 2.6;
const REACH = 1.5;

function buildStoneBrake(fx: Fx<BrakeParam>, calm: boolean): void {
  const { radius, turns, brake, vents, heat: heatPower, brakeSweep, facet, sparkCount, sparkSpeed, grit, smoke } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = R * REACH;
  const brakeFrac = clamp01(brake);
  const stopAt = DURATION * brakeFrac;
  const seed = fx.rand.next();
  const paper = fx.look.backdrop === 'light' ? 0.5 : 1;

  const spinTurns = calm ? Math.min(0.4, turns * 0.24) : turns;
  // Angular speed falls linearly to zero exactly as the brake reaches its stop.
  const turn = (u: number): number => {
    const p = clamp01(u / brakeFrac);
    return TAU * spinTurns * (2 * p - p * p);
  };
  // Quick bite, steady through braking, gentle cool-down once the stone rests.
  const heatCurve = (u: number): number => {
    const bite = ease.outCubic(clamp01(u / 0.08));
    const cool = 1 - 0.45 * ease.inOut(clamp01((u - brakeFrac) / Math.max(0.08, 1 - brakeFrac)));
    return bite * cool * (1 + 0.045 * Math.sin(u * 15 + seed * TAU));
  };
  // Shrink the machine to nothing before the end so flat themes leave no ghost.
  const alive = (u: number): number => {
    if (u <= 0.87) return 1;
    if (u >= 0.985) return 0;
    return 1 - ease.in(clamp01((u - 0.87) / 0.115));
  };

  // Wide heat pool and a tight incandescent bloom at the bite point.
  const haloSize = (u: number) => R * (1.55 + 0.25 * heatPower * heatCurve(u)) * alive(u);
  fx.shape(glow, {
    name: 'brakeGlow',
    dur: DURATION,
    pos: [0, 0],
    size: haloSize,
    color: 'gold',
    color2: 'core',
    alpha: u => clamp01(0.42 * heatCurve(u) * (0.55 + 0.45 * heatPower) * paper),
    glow: 0.85,
    p: { radius: 1, power: 2 },
  });
  const bloomSize = (u: number) => R * (0.52 + 0.17 * heatPower) * (0.75 + 0.25 * heatCurve(u)) * alive(u);
  fx.shape(glow, {
    name: 'brakeGlow',
    dur: DURATION,
    pos: [R * 1.0, 0],
    size: bloomSize,
    color: 'core',
    color2: 'gold',
    alpha: u => clamp01(0.64 * heatCurve(u) * (0.5 + 0.5 * heatPower) * paper),
    glow: 1,
    p: { radius: 1, power: 2.4 },
  });

  // Vented steel rotor ring turning with the stone, glowing on the fixed contact side.
  fx.shape(ventedRotor, {
    name: 'brakeRotor',
    dur: DURATION,
    size: u => H * alive(u),
    rot: turn,
    color: 'accent',
    color2: 'secondary',
    color3: 'gold',
    glow: 0.4,
    p: {
      reach: REACH,
      turn,
      seed,
      slots: Math.max(2, Math.round(vents)),
      heat: u => heatCurve(u) * heatPower,
    },
  });

  // Carved stone wheel, spinning down to rest against the brake.
  fx.shape(stoneWheel, {
    name: 'stoneWheel',
    dur: DURATION,
    size: u => H * alive(u),
    rot: turn,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: { reach: REACH, turn, seed, facet },
  });

  // Fixed glowing caliper clamped across the stone rim and rotor ring.
  fx.shape(brakeCaliper, {
    name: 'brakeCaliper',
    dur: DURATION,
    size: u => H * alive(u),
    color: 'gold',
    color2: 'secondary',
    color3: 'core',
    glow: 0.7,
    p: {
      reach: REACH,
      seed,
      span: brakeSweep * 0.5,
      slots: Math.max(2, Math.round(vents)),
      heat: u => heatCurve(u) * heatPower,
    },
  });

  // Sparks thrown from the contact point, thinning out as the stone slows.
  const sparkTotal = Math.max(1, Math.round(sparkCount * fx.intensity * (calm ? 0.3 : 1)));
  const sparkBursts = calm ? 3 : 6;
  const sparkWeights = Array.from({ length: sparkBursts }, (_, i) =>
    Math.pow(1 - (sparkBursts > 1 ? (i / (sparkBursts - 1)) * 0.82 : 0), 1.4));
  const sparkWeightSum = sparkWeights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < sparkBursts; i += 1) {
    const f = sparkBursts > 1 ? i / (sparkBursts - 1) : 0;
    const at = stopAt * (0.02 + 0.84 * f);
    const lifeMax = Math.min(0.62, Math.max(0.18, DURATION - at - 0.1));
    const count = Math.max(1, Math.round((sparkTotal * (sparkWeights[i] ?? 1)) / sparkWeightSum));
    const speed = sparkSpeed * k * (calm ? 0.52 : 1) * (1 - 0.62 * f);
    fx.sprites({
      name: 'sparks',
      at,
      emit: 0.06,
      count,
      sprite: 'spark',
      from: { shape: 'point', at: [R * 1.02, 0.02] },
      dir: 1.0 - 0.16 * f,
      spread: 1.15,
      speed: [speed * 0.55, speed],
      drag: 2.6,
      gravity: 5.6,
      life: [Math.min(0.22, lifeMax * 0.6), lifeMax],
      size: [0.06 * k, 0.105 * k],
      aspect: [2.4, 5.0],
      sizeOver: u => 1 - 0.5 * u * u,
      alphaOver: keys([0, 1], [0.55, 1], [1, 0]),
      velocityStretch: 0.55,
      color: ['core', 'gold', 'primary'],
      glow: 1,
    });
  }

  // Stone chips ground off at the contact, falling away under gravity.
  const gritTotal = Math.max(0, Math.round(grit * fx.intensity * (calm ? 0.35 : 1)));
  if (gritTotal > 0) {
    const gritBursts = calm ? 2 : 3;
    for (let i = 0; i < gritBursts; i += 1) {
      const f = gritBursts > 1 ? i / (gritBursts - 1) : 0;
      const at = stopAt * (0.04 + 0.74 * f);
      const lifeMax = Math.min(0.72, Math.max(0.26, DURATION - at - 0.1));
      const count = Math.max(1, Math.round((gritTotal * (1 - 0.5 * f)) / gritBursts));
      fx.sprites({
        name: 'stoneGrit',
        at,
        emit: 0.04,
        count,
        sprite: 'shard',
        from: { shape: 'point', at: [R * 0.97, -0.02] },
        dir: 0.78,
        spread: 1.1,
        speed: [0.65 * k, 2.1 * k],
        drag: 1.4,
        gravity: 6.5,
        life: [Math.min(0.32, lifeMax * 0.55), lifeMax],
        size: [0.07 * k, 0.13 * k],
        aspect: [1.2, 2.0],
        spin: [-7, 7],
        sizeOver: u => 1 - 0.4 * u,
        alphaOver: keys([0, 1], [0.4, 1], [1, 0]),
        color: ['accent', 'secondary', 'primary'],
        glow: 0.1,
      });
    }
  }

  // Heat wisps drifting up off the hot brake.
  const smokeTotal = Math.max(0, Math.round(smoke * fx.intensity * (calm ? 0.3 : 1)));
  if (smokeTotal > 0) {
    const puffs = calm ? 2 : 3;
    for (let i = 0; i < puffs; i += 1) {
      const f = puffs > 1 ? i / (puffs - 1) : 0;
      const at = stopAt * (0.06 + 0.42 * f);
      const lifeMax = Math.min(1.05, Math.max(0.4, DURATION - at - 0.1));
      const count = Math.max(1, Math.round((smokeTotal * (1 - 0.25 * f)) / puffs));
      fx.sprites({
        name: 'smoke',
        at,
        emit: 0.2,
        count,
        sprite: 'puff',
        from: { shape: 'point', at: [R * 1.04, 0.08] },
        dir: Math.PI / 2 + 0.2,
        spread: 0.95,
        speed: [0.5 * k, 1.25 * k],
        drag: 0.85,
        gravity: -1.6,
        life: [Math.min(0.45, lifeMax * 0.6), lifeMax],
        size: [0.15 * k, 0.26 * k],
        sizeOver: keys([0, 0.55], [0.35, 1.3], [1, 0.65]),
        alphaOver: keys([0, 0], [0.16, 0.72], [1, 0]),
        color: ['secondary', 'primary'],
        glow: 0.25,
      });
    }
  }

  fx.feel({ at: stopAt, shake: calm ? 0 : 0.12, zoom: calm ? 0 : 0.012 });
  fx.sound('whoosh', { pitch: 0.7, volume: 0.42 });
  fx.sound('hiss', { at: 0.05, pitch: 0.82, volume: 0.36 });
  fx.sound('click', { at: stopAt, pitch: 0.58, volume: 0.5 });
  fx.signal('stopped', stopAt);
}

export default defineEffect<BrakeParam>({
  id: 'earth.spinning-stone-brake',
  title: 'Spinning stone brake',
  category: 'earth',
  use: 'Play at a millstone or wheel prop when a glowing vented brake clamps on and brings its spin to a halt.',
  find: {
    en: ['spinning stone brake', 'glowing brake slows spinning stone', 'stone wheel grinding to a stop', 'vented steel brake rotor', 'hot brake on stone wheel'],
    zh: ['发光刹车让旋转石轮减速', '石轮摩擦刹车停下', '灼热制动盘减速', '通风钢制动器'],
  },
  events: ['charge.release', 'hit.blocked'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  extentMax: 3.9,
  kind: 'orbit',
  objects: ['brakeRotor', 'stoneWheel', 'brakeCaliper'],
  params: {
    radius: { default: 1.12, min: 0.82, max: 1.44, about: 'Radius of the spinning stone wheel in effect units.' },
    turns: { default: 1.8, min: 0.6, max: 3.6, about: 'Full turns the stone makes before the brake brings it to rest.' },
    brake: { default: 0.72, min: 0.45, max: 0.86, about: 'Fraction of the play spent braking before the stone stops.' },
    vents: { default: 12, min: 6, max: 20, about: 'Number of vent slots cut into the glowing steel rotor.' },
    heat: { default: 1, min: 0.35, max: 1.9, about: 'Heat and glow strength of the brake, slots and contact bloom.' },
    brakeSweep: { default: 1.0, min: 0.55, max: 1.55, about: 'Angular width of the caliper hugging the stone rim, in radians.' },
    facet: { default: 0.68, min: 0.25, max: 1, about: 'Depth of the carved wedges and grooves on the stone wheel.' },
    sparkCount: { default: 34, min: 6, max: 72, about: 'Sparks thrown off the hot contact over the whole brake.' },
    sparkSpeed: { default: 3.8, min: 1.8, max: 6.2, about: 'Launch speed of the sparks in effect units per second.' },
    grit: { default: 12, min: 0, max: 32, about: 'Stone chips ground off at the contact; 0 for none.' },
    smoke: { default: 12, min: 0, max: 24, about: 'Heat wisps rising off the hot brake; 0 for none.' },
  },
  variants: {
    grindstone: {
      about: 'A rough amber millstone throws heavy grit and sparks as it grinds to a halt.',
      colors: ['#ff9a3c', '#5a3a22', '#ffd76b', '#fff3cf'],
      params: { radius: 1.2, turns: 2.4, brake: 0.7, facet: 0.92, grit: 26, smoke: 12, sparkCount: 44, sparkSpeed: 3.8, vents: 14, heat: 1.15, brakeSweep: 0.95 },
    },
    nightBrake: {
      about: 'A blue-lit vented rotor spins down in the dark with sparse bright sparks.',
      colors: ['#6ec8ff', '#1c2a54', '#b9e8ff', '#f2fbff'],
      glow: 1.1,
      params: { radius: 1.06, turns: 2.9, brake: 0.64, vents: 18, heat: 1.25, sparkCount: 18, sparkSpeed: 4.2, grit: 5, smoke: 4, brakeSweep: 0.72, facet: 0.5 },
    },
    heavyStop: {
      about: 'A broad stone jams fast under a wide glowing caliper with a shower of heavy grit.',
      colors: ['#ff7a2f', '#3a2c33', '#ffc35a', '#fff0c8'],
      params: { radius: 1.38, turns: 1.1, brake: 0.48, brakeSweep: 1.42, vents: 8, heat: 1.75, sparkCount: 54, sparkSpeed: 2.6, grit: 30, smoke: 18, facet: 0.85 },
    },
    coldSteel: {
      about: 'A many-slotted steel rotor cools fast and vents a fine spray of sparks with little smoke.',
      colors: ['#c9d6e8', '#3d4b63', '#8fe8ff', '#ffffff'],
      params: { radius: 1.0, turns: 2.0, brake: 0.78, vents: 20, heat: 0.48, sparkCount: 34, sparkSpeed: 4.8, grit: 2, smoke: 0, brakeSweep: 0.62, facet: 0.45 },
    },
  },
  build(fx) {
    buildStoneBrake(fx, false);
  },
  reduced(fx) {
    buildStoneBrake(fx, true);
  },
});
