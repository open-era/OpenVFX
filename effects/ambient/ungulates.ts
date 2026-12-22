import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { antlerPair } from '../../shapes/ambient-antlers.ts';

// The two stags meet a little after the start: the antlers close the gap in `HIT` seconds and everything else keys
// off that moment.
const HIT = 0.11;
const LIFE = 0.9;

export default defineEffect({
  id: 'ambient.ungulates',
  title: 'Antler Lock',
  category: 'ambient',
  use: 'Two stags, bulls or rams clash head to head and lock antlers. Play it where their antlers meet, on the contact point.',
  find: {
    en: ['antler lock', 'antler clash', 'stag fight', 'deer fight', 'horn lock', 'rut', 'bone crack', 'head butt', 'elk clash'],
    zh: ['鹿角相抵', '鹿角缠斗', '角斗', '角力', '骨片飞溅'],
  },
  events: ['hit.heavy', 'hit.blocked'],
  timing: 'once',
  duration: LIFE,
  extent: 2.7,
  // At antlerSize 1.4 the quad is 3.6 units across, and with impact and the chip hang at their largest chips fly to 3.3.
  extentMax: 3.8,
  kind: 'debris', objects: ['antlers'],
  elemental: true,
  source: 'ungulates/antler-lock',
  params: {
    tines: { default: 4, min: 1, max: 6, about: 'How many tines each set of antlers has; 1 is a bare spike, 6 a crown.' },
    impact: { default: 1, min: 0.4, max: 2, about: 'How hard the antlers meet: the crack, the shudder, how fast the chips jump and how much dust is kicked up.' },
    antlerSize: { default: 1, min: 0.7, max: 1.4, about: 'Size of the two sets of antlers.' },
    tineLength: { default: 1, min: 0.6, max: 1.5, about: 'How long the tines are: 0.6 stubby, 1.5 long and reaching.' },
    clash: { default: 0.9, min: 0.3, max: 1, about: 'How far apart the antlers start: they close that gap in a blink and lock.' },
    chips: { default: 14, min: 4, max: 28, about: 'How many chips of pale bone jump from the contact.' },
    chipSize: { default: 1, min: 0.6, max: 1.8, about: 'How big each chip of bone is.' },
    hang: { default: 1, min: 0.6, max: 1.6, about: 'How long the chips hang in the air before they drop.' },
    dustSpread: { default: 1.4, min: 0.5, max: 3, about: 'How wide the dust kicked up at the stags feet spreads, in units.' },
    dust: { default: 8, min: 0, max: 24, about: 'How many puffs of dust are kicked up; 0 for none.' },
  },
  variants: {
    rut: {
      about: 'The rut: a crown of six tines each, a hard clash and a wide cloud of dust.',
      params: { tines: 6, impact: 1.6, dust: 18, dustSpread: 2.4, chips: 20 }, shake: 1.4,
    },
    fawns: {
      about: 'Young bucks sparring: short two-tine spikes, a soft knock and only a few small chips.',
      scale: 0.8, params: { tines: 2, impact: 0.5, chips: 6, chipSize: 0.7, dust: 3, tineLength: 0.8 },
    },
    frost: {
      about: 'Winter elk in the cold: icy blue antlers and bone-white chips hanging long in the still air, with no dust.',
      colors: ['#9fd8ff', '#4a8dff', '#e8f6ff', '#ffffff'], params: { hang: 1.6, chips: 22, dust: 0 }, parts: { dust: { off: true } },
    },
    ironwood: {
      about: 'Dark ironwood antlers on a charging bull moose: broad, a heavy hit, bronze chips and a low roll of dust.',
      colors: { primary: '#7a4a2a', secondary: '#4b2c18', accent: '#a8703d', core: '#f0d9b0' },
      params: { tineLength: 0.7, impact: 1.8, antlerSize: 1.25, dustSpread: 2.6, dust: 16, hang: 0.7 }, hitstop: 60,
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const S = 2.6 * fx.p.antlerSize * k;
    const f = fx.p.impact;
    const hit = HIT / LIFE;

    // The two sets of antlers stand upright on staggered depth planes, closing in to interlock in 3D.
    const antlerP = {
      gap: keys([0, 0.7 * fx.p.clash], [hit, 0], [1, 0]),
      tines: fx.p.tines,
      width: ramp(0.1, 0.07, ease.out),
      reach: fx.p.tineLength,
      shiver: (u: number) => (u < hit ? 0 : 0.045 * f * Math.sin((u - hit) * 70) * Math.exp(-(u - hit) * 14)),
      rake: 0.1,
    };
    const antlerAlpha = keys([0, 0.7], [hit * 0.5, 1], [0.6, 1], [1, 0]);
    fx.shape(antlerPair, {
      name: 'antlers', dur: LIFE, size: S, pos: [0, 0, -0.075 * S], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'core',
      alpha: antlerAlpha,
      p: { ...antlerP, side: 1 },
    });
    fx.shape(antlerPair, {
      name: 'antlers', dur: LIFE, size: S, pos: [0, 0, 0.075 * S], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'core',
      alpha: antlerAlpha,
      p: { ...antlerP, side: 2 },
    });

    // The crack: an upright white star and thin ring straddling the moment of contact.
    fx.shape(burst, {
      name: 'crack', at: HIT, dur: 0.16, pos: [0, 0, 0.04], facing: 'upright',
      size: ramp(0.35 * f * k, 0.95 * f * k, ease.outExpo), rot: fx.rand.angle(),
      color: 'core', color2: 'primary', alpha: fall(0.4), glow: 0.9,
      p: { spikes: 8, sharp: 2.4, inner: ramp(0.3, 0.1), jitter: 0.5 },
    });
    fx.shape(ring, {
      name: 'crack', at: HIT, dur: 0.24, pos: [0, 0, 0], facing: 'upright',
      size: 1.3 * f * k, color: 'accent', color2: 'core', alpha: fall(0.2, ease.out), glow: 0.8,
      p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.12, 0.02, ease.out) },
    });

    // Chips of pale bone: they jump away fast in 3D, stop in the air, hang, then drop and shrink.
    fx.sprites({
      name: 'chips', sprite: 'shard', at: HIT, count: fx.p.chips * fx.intensity, emit: 0.02, life: [0.5 * fx.p.hang, 0.8 * fx.p.hang],
      from: { shape: 'disc', r: 0.15 }, speed: [4 * f, 8.5 * f], drag: 7, gravity: 1.6,
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.15 } },
      size: [0.1 * fx.p.chipSize, 0.18 * fx.p.chipSize], aspect: [1, 1.8], rot: [0, 6.28], spin: [-3, 3],
      sizeOver: keys([0, 1], [0.7, 1], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.8,
    });

    // Dust thrown up at their feet, spreading sideways and forward/back along the ground.
    if (fx.p.dust >= 1) {
      fx.sprites({
        name: 'dust', sprite: 'puff', at: HIT + 0.02, count: fx.p.dust * f * fx.intensity, emit: 0.1, life: [0.4, 0.7],
        from: { shape: 'box', w: fx.p.dustSpread, h: 0.1, at: [0, -0.7 * S / 2.6] }, dir: Math.PI / 2, spread: 2.4,
        depthOffset: (p) => (p.r[3] - 0.5) * fx.p.dustSpread * 0.7 * (0.35 + 0.65 * p.u),
        speed: [0.4, 1.3 * f], drag: 2.5, gravity: -0.3, size: [0.09, 0.17], sizeOver: ramp(0.6, 1.4, ease.outCubic), rot: [0, 6.28],
        color: ['secondary', 'accent'], alphaOver: bump(0.2), alpha: 0.7, glow: 0.1,
      });
    }

    // Fine bone dust off the contact, drifting outward in depth.
    fx.sprites({
      name: 'flecks', sprite: 'mote', at: HIT, count: 10 * f * fx.intensity, emit: 0.05, life: [0.4, 0.7], from: { shape: 'disc', r: 0.2 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * f * (0.3 + 0.7 * p.u),
      speed: [1, 3.2 * f], drag: 4, gravity: -0.4, size: [0.05, 0.09], sizeOver: bump(0.25), color: ['core', 'primary'], glow: 0.8,
    });

    fx.shape(glow, {
      name: 'crack', at: HIT, dur: 0.14, pos: [0, 0, -0.05], facing: 'upright',
      size: 1.6 * f * k, color: 'core', color2: 'primary', alpha: fall(0.2), glow: 1, p: { power: 1.8 },
    });
    fx.light({ name: 'light', at: HIT, dur: 0.2, color: 'core', intensity: fall(0), radius: 3 * f });
    fx.feel({ shake: 0.2 * f, hitstop: 50 });
    fx.sound('hit', { at: HIT });
  },
});
