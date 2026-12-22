import { bump, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { chromeKettle, wipeCloth } from '../../shapes/ambient-chores.ts';

type Params = 'sweepSpeed' | 'glossWidth' | 'hazeDepth' | 'dust' | 'sparkles' | 'kettleSize' | 'slant' | 'shine' | 'clothSize';

/** Three whole seconds: a whole number of drawings at 12 and 15 a second, so the stepped themes loop exactly. */
const PERIOD = 3;
const RELEASE = 0.6;
// The kettle shape draws its kettle in a frame 1.2 times its own units; its cloth edge moves in those units.
const K = 1.2;
// Where the cloth's edge starts and ends, in the kettle's units. Both are well clear of the kettle (it spans about
// -1 to 0.9), even when the edge leans.
const FROM = -1.35;
const TO = 1.25;
// Where, as a share of the period, the sweep starts, how long it lasts at sweepSpeed 1, and where the dust comes back.
const START = 0.05;
const WIPE = 0.42;
const SETTLE = 0.87;
// Bursts of dust and sparkles the sweep is cut into, so they travel with the cloth.
const STEPS = 6;

function make(fx: Fx<Params>, calm: boolean): void {
  const kettle = 1.1 * fx.p.kettleSize;
  const k = Math.sqrt(fx.intensity);
  const win = Math.min(0.78 - START, WIPE / fx.p.sweepSpeed);
  const end = START + win;
  const tilt = fx.p.slant;
  const flat = fx.look.solid > 0;
  // Units on screen of one unit of the kettle shape's own frame.
  const unit = kettle / K;
  // How far across the sweep we are at layer time u: 0 before it, 1 after it, eased in and out.
  const along = (u: number): number => ease.smooth(Math.max(0, Math.min(1, (u - START) / win)));
  const front = (u: number): number => FROM + (TO - FROM) * along(u);

  const body = { tilt, gloss: fx.p.glossWidth * 1.6, haze: fx.p.hazeDepth, shine: fx.p.shine };
  const frontP = { front };
  // Everything standing shrinks shut over the release, so no flat theme leaves a ghost.
  const shut = { size: keys([0, 1], [0.8, 0]) };
  const settle = keys([0, 0], [SETTLE, 0], [1, 1]);

  // ---- The kettle: polished chrome, with the haze lying on it until the cloth has been over it.
  const worldFacing: Vec3 = [0, 0, 1];
  fx.shape(chromeKettle, {
    name: 'kettle', size: kettle, facing: worldFacing, pos: [0, 0, 0],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.25, close: shut,
    p: { mode: 0, ...body, front: FROM },
  });
  fx.shape(chromeKettle, {
    name: 'haze', size: kettle, facing: worldFacing, pos: [0, 0, 0.018 * kettle],
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: { mode: 2, ...body, ...frontP, settle }, close: shut,
  });
  fx.shape(chromeKettle, {
    name: 'gleam', size: kettle, facing: worldFacing, pos: [0, 0, 0.036 * kettle],
    color: 'primary', color2: 'core', glow: 1, close: shut,
    p: { mode: 1, ...body, ...frontP },
  });

  // ---- The cloth: it comes in at the left, drags across leaning with its pull and leaves at the right.
  const grow = 0.035;
  const presence = (u: number): number => {
    if (u < START - grow || u > end + grow) return 0;
    return ease.out(Math.min(1, (u - (START - grow)) / (2 * grow), (end + grow - u) / (2 * grow)));
  };
  const cloth = 0.52 * kettle * fx.p.clothSize;
  fx.shape(wipeCloth, {
    name: 'cloth', facing: worldFacing, color: 'accent', color2: 'core', color3: 'secondary', glow: 0, close: shut,
    size: (u) => cloth * presence(u),
    pos: (u): Vec3 => [(front(u) + 0.38) * unit, (calm ? 0 : 0.05 * Math.sin(u * TAU * 5)) * kettle, 0.16 * kettle],
    rot: -Math.atan(tilt),
    p: { fold: 3, wave: (u) => (calm ? 0 : u * TAU * 8) },
  });

  // ---- Dust knocked off by the cloth, and sparkles left in its wake. Both are cut into steps along the sweep.
  const line = (f: number, behind: number): { from: [number, number]; to: [number, number] } => {
    const x = (y: number): number => (f - behind + tilt * y) * unit;
    return { from: [x(-0.5), -0.5 * unit], to: [x(0.5), 0.5 * unit] };
  };
  for (let i = 0; i < STEPS; i += 1) {
    const at = START + (win * (i + 0.5)) / STEPS;
    const f = FROM + (TO - FROM) * ease.smooth((i + 0.5) / STEPS);
    const dustLine = line(f, -0.3);
    fx.sprites({
      name: 'dust', at: at * PERIOD, emit: 0.1, sprite: 'puff', count: (fx.p.dust / STEPS) * k, life: [0.55, 0.95],
      from: { shape: 'line', ...dustLine },
      depthOffset: (pt) => 0.14 * kettle + (pt.r[0] - 0.5) * 0.72 * kettle * (0.4 + 0.6 * pt.u),
      dir: Math.PI * 0.62, spread: 1.4, speed: [0.25 * kettle, 0.9 * kettle], drag: 2, gravity: 0.5,
      size: [0.05 * kettle, 0.11 * kettle], sizeOver: fall(0.25), alphaOver: fall(0.35), color: ['secondary', 'accent'], glow: 0.2,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
    const wake = line(f, 0.5);
    fx.sprites({
      name: 'sparkle', at: (at + 0.012) * PERIOD, emit: 0.1, sprite: 'flare', count: (fx.p.sparkles / STEPS) * k, life: [0.3, 0.55],
      from: { shape: 'line', ...wake },
      depthOffset: (pt) => 0.08 * kettle + (pt.r[0] - 0.5) * 0.44 * kettle,
      speed: [0, 0.15 * kettle], spin: calm ? 0 : [-3, 3],
      size: [0.07 * kettle, 0.15 * kettle], sizeOver: bump(0.35), alphaOver: bump(0.4), color: ['core', 'primary'], glow: 1,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }
  // The last glint when the game stops it: the polished kettle winks.
  fx.sprites({
    name: 'sparkle', when: 'stop', sprite: 'flare', count: fx.p.sparkles * 0.5 * k, life: [0.25, 0.45],
    from: { shape: 'disc', r: 0.5 * kettle, at: [-0.2 * kettle, 0.15 * kettle] },
    depthOffset: (pt) => 0.1 * kettle + (pt.r[0] - 0.5) * 0.42 * kettle,
    speed: [0, 0.3 * kettle],
    size: [0.1 * kettle, 0.2 * kettle], sizeOver: bump(0.35), alphaOver: flat ? 1 : bump(0.4), color: ['core', 'secondary'], glow: 1,
  });

  fx.sound('sweep', { at: START * PERIOD, volume: 0.5 });
  fx.sound('sparkle', { at: end * PERIOD, volume: 0.35 });
}

export default defineEffect({
  id: 'ambient.chores',
  title: 'Cloth sweep glint',
  category: 'ambient',
  use: 'A dusty chrome object being wiped clean: a cloth drags across it and leaves a bright mirror stripe, while the old haze stays dull until the cloth passes. Play it on a kettle, a car bonnet or a trophy while the player cleans.',
  find: {
    en: ['cleaning', 'polish', 'wipe', 'dusty kettle', 'chrome shine', 'cloth wipe', 'chores', 'housework', 'clean up', 'sweep glint'],
    zh: ['擦拭', '打扫', '抛光', '家务', '擦亮', '灰尘'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 2.0,
  extentMax: 3.4,
  source: 'chores/cloth-sweep-glint',
  params: {
    sweepSpeed: { default: 1, min: 0.6, max: 2.5, about: 'How fast the cloth drags across the kettle; 2.5 is a quick scrub, 0.6 a slow careful wipe.' },
    glossWidth: { default: 0.3, min: 0.08, max: 0.6, about: 'Width of the bright stripe behind the cloth before it settles into a plain mirror, as a share of the kettle.' },
    hazeDepth: { default: 0.85, min: 0.15, max: 1, about: 'How thick the dust haze lies on the metal before it is wiped; 0.15 is a light film.' },
    dust: { default: 14, min: 0, max: 30, about: 'Puffs of dust the cloth knocks off on each sweep; 0 for none.' },
    sparkles: { default: 12, min: 0, max: 26, about: 'Sparkles that wink on the clean metal behind the cloth on each sweep; 0 for none.' },
    kettleSize: { default: 1, min: 0.5, max: 1.7, about: 'Size of the kettle, cloth and everything round them.' },
    slant: { default: 0.3, min: -0.5, max: 0.5, about: 'How far the cloth leans as it is dragged, which slants the edge of the stripe; negative leans it the other way.' },
    shine: { default: 1, min: 0.3, max: 1.5, about: 'Strength of the bright stripe the cloth leaves.' },
    clothSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the cloth.' },
  },
  variants: {
    brass: {
      about: 'A warm brass kettle with a gentle haze, for an antique or a trophy being polished.',
      colors: ['#ffc247', '#c9791a', '#fff0b3'], params: { hazeDepth: 0.55, glossWidth: 0.4 },
    },
    filthy: {
      about: 'Thick grime and a slow, hard scrub that throws up clouds of dust, for a neglected object.',
      params: { hazeDepth: 1, dust: 30, sweepSpeed: 0.7, glossWidth: 0.15, sparkles: 6 },
    },
    mini: {
      about: 'A small kettle and a small cloth with a light touch, for an icon or a tiny prop.',
      params: { kettleSize: 0.55, clothSize: 0.8, dust: 5, sparkles: 5 }, volume: 0.7,
    },
    rush: {
      about: 'A quick, bright scrub with a wide, dazzling stripe and lots of sparkles, for a power-clean.',
      params: { sweepSpeed: 2.4, glossWidth: 0.55, shine: 1.5, sparkles: 26, slant: 0.5 }, pitch: 1.2,
    },
    quiet: {
      about: 'A calm wipe with no dust and no sparkles, only the cloth and the stripe, for a background chore.',
      params: { shine: 0.6, dust: 0, sparkles: 0 }, parts: { dust: { off: true }, sparkle: { off: true } }, volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
