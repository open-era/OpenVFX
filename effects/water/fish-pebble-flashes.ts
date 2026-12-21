import { defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { dartFish, flashField, pebbleBed } from '../../shapes/fish-pebble-flashes.ts';

type Params = 'span' | 'count' | 'pebbleSize' | 'fish' | 'sweep' | 'bow' | 'wag' | 'flashSize' | 'linger' | 'reach' | 'sparkles';

// The fish starts this late in the play, crosses in sweep * 0.62 of it, and its flashes fade in linger seconds.
const U0 = 0.035;

function make(fx: Fx<Params>): void {
  const { span, count, pebbleSize, fish, sweep, bow, wag, flashSize, linger, reach, sparkles } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const duration = fx.duration;
  const R = span * k;
  const seed = fx.rand.next();
  const ang = fx.rand.range(-0.42, 0.42);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const travelU = sweep * 0.62;
  const uEnd = U0 + travelU;
  const decayU = linger / duration;

  // Fish path in the bed's uv square: along the axis from -0.86 to 0.86, bowed sideways by bow.
  const at = (t: number, off: number): Vec2 => {
    const al = 0.86 * (2 * t - 1);
    const la = bow * Math.sin(Math.PI * t) + off;
    return [(al * ca - la * sa) * R, (al * sa + la * ca) * R];
  };
  const tOf = (u: number) => Math.max(0, Math.min(1, (u - U0) / travelU));
  const heading = (t: number) => {
    const dal = 1.72;
    const dla = bow * Math.PI * Math.cos(Math.PI * t);
    return Math.atan2(dal * sa + dla * ca, dal * ca - dla * sa);
  };
  const show = keys([0, 0], [0.022, 1], [Math.max(0.06, uEnd - 0.025), 1], [uEnd + 0.03, 0], [1, 0]);
  const wakeShow = keys([0, 0], [0.04, 1], [Math.max(0.06, uEnd - 0.015), 1], [uEnd + 0.055, 0], [1, 0]);

  // 1. The submerged pebble bed: two ground layers each scatter half the stones on a jittered golden-angle spray;
  //    every stone brightens as the fish's flash reaches it.
  for (const parity of [0, 1]) {
    fx.shape(pebbleBed, {
      name: 'pebbles', space: 'ground', dur: duration, pos: [0, 0], size: [R, R],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      alpha: keys([0, 0], [0.06, 1], [0.88, 1], [0.985, 0]),
      p: {
        seed, count: Math.round(count), pebble: pebbleSize, parity, ang, bow, sweep, reach, decay: decayU, scale: 1,
      },
    });
  }

  // 2. The flashes themselves: star glints and expanding rings on the stones, timed per stone in the shader.
  for (const parity of [0, 1]) {
    fx.shape(flashField, {
      name: 'flashes', space: 'ground', dur: duration, pos: [0, 0], size: [R, R],
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0.95,
      alpha: keys([0, 1], [0.9, 1], [0.965, 0]),
      p: { seed, count: Math.round(count), pebble: pebbleSize, parity, ang, bow, sweep, reach, decay: decayU, flare: flashSize },
    });
  }

  // 3. Paired bow waves trailing the fish across the shallow bed.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'wake', space: 'ground', dur: duration, segments: 20,
      path: (s, u) => {
        const head = tOf(u);
        const tr = Math.max(0, head - 0.34 * (1 - s));
        const spread = 0.2 * (0.18 + 0.82 * (1 - s)) * (1 + 0.1 * Math.sin(TAU * 3 * tr + side));
        return at(tr, side * spread);
      },
      width: u => 0.1 * k * wakeShow(u),
      alpha: u => wakeShow(u),
      taper: s => Math.pow(s, 0.72),
      color: ['secondary', 'primary', 'core'], glow: 0.45,
    });
  }

  // 4. The darting fish itself, lying on the water plane with a bright sheen sliding down its flank.
  fx.shape(dartFish, {
    name: 'fish', space: 'ground', dur: duration,
    pos: u => at(tOf(u), 0),
    rot: u => heading(tOf(u)),
    size: [u => fish * k * show(u), u => fish * k * show(u)],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.4,
    p: {
      bend: -bow * 0.28,
      beat: u => wag * Math.sin(TAU * 9 * u),
      fin: 0.18 + 0.55 * Math.min(1, Math.max(0, wag / 0.3)),
      sheen: u => 0.78 - 1.35 * u,
    },
  });

  // 5. Suspended silt motes in a shallow slab over the bed, catching the sun with a curl in three dimensions.
  const motes = Math.round(sparkles * fx.intensity);
  if (motes > 0) {
    fx.field({
      name: 'sparkles', space: 'ground', dur: duration, sprite: 'mote',
      count: motes, emit: duration * 0.82, life: [0.5, 1.15],
      from: { shape: 'box', w: 1.72 * R, h: 1.72 * R },
      from3d: { shape: 'box', w: 1.72 * R, h: 1.72 * R, d: 0.42, at: [0, 0, 0.14] },
      tilt: 0.85, spread: TAU, speed: [0.06, 0.34], drag: 1.1, gravity: 0,
      flow: { strength: 0.16, scale: 0.7, scroll: 0.9, z: 0.1 },
      size: [0.028 * k, 0.062 * k], sizeOver: u => 0.62 + 0.38 * Math.sin(Math.PI * u),
      aspect: [1, 1.45], spin: [-1.4, 1.4],
      color: ['core', 'accent', 'primary'], alphaOver: u => Math.sin(Math.PI * u), glow: 0.85,
    });
  }

  fx.sound('water', { at: 0.05, volume: 0.28, pitch: 1.12 });
  fx.sound('shimmer', { at: duration * (U0 + travelU * 0.55), volume: 0.17, pitch: 1.22 });
}

export default defineEffect({
  id: 'water.fish-pebble-flashes',
  title: 'Fish flashes off pebbles',
  category: 'water',
  use: 'Place over a sunlit shallows or riverbed when a darting fish throws its flashing light onto the submerged stones.',
  find: {
    en: ['fish flashes reflected off pebbles', 'sun glints skipping over river stones', 'shimmering fish light on riverbed', 'flashes playing across submerged pebbles', 'darting fish in shallow water'],
    zh: ['鱼身闪光映在卵石上', '水中鱼影反光', '浅滩鱼跃闪光', '河床卵石上的闪光', '游鱼反光碎影'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 3,
  extent: 3.25,
  extentMax: 4.6,
  kind: 'glints',
  objects: ['fish', 'pebbles'],
  elemental: true,
  params: {
    span: { default: 2.3, min: 1.8, max: 2.95, about: 'Half-size of the square of riverbed holding the pebbles.' },
    count: { default: 11, min: 5, max: 16, about: 'Number of pebbles scattered on the bed.' },
    pebbleSize: { default: 1, min: 0.68, max: 1.18, about: 'Scale of each pebble relative to its cell.' },
    fish: { default: 0.98, min: 0.75, max: 1.3, about: 'Half-size of the fish box; nose to tail runs almost twice this.' },
    sweep: { default: 0.74, min: 0.48, max: 0.86, about: 'Share of the play the fish takes to dart across the bed.' },
    bow: { default: 0.38, min: -0.35, max: 0.65, about: 'How far the fish path bows sideways across the bed.' },
    wag: { default: 0.26, min: 0.08, max: 0.45, about: 'Sideways flex of the fish tail and spread of its fins.' },
    flashSize: { default: 0.85, min: 0.5, max: 1.2, about: 'Size of the star glints that spring off the stones.' },
    linger: { default: 0.72, min: 0.4, max: 1, about: 'Seconds each stone keeps glowing after the fish passes.' },
    reach: { default: 1, min: 0.55, max: 1.5, about: 'How far beside the fish its flash reaches across the stones.' },
    sparkles: { default: 26, min: 0, max: 60, about: 'Silt motes drifting in the water above the bed; 0 for none.' },
  },
  variants: {
    sunlitShoal: {
      about: 'Bright midday light flashes across a dense shoal of pale warm pebbles with plenty of sparkling silt.',
      colors: ['#ffb347', '#8a5a2b', '#ffe9a8', '#fffdf2'],
      params: { count: 16, pebbleSize: 1.02, reach: 1.3, flashSize: 1.05, sparkles: 42, linger: 0.78 },
    },
    twilight: {
      about: 'Cool blue evening light sends slow, tight flashes across dark stones with no sparkling silt.',
      colors: ['#6fc3ff', '#1d3b63', '#b8ecff', '#f6fbff'], speed: 0.85,
      params: { reach: 0.72, flashSize: 0.72, sparkles: 0, linger: 0.95, bow: 0.2 },
    },
    dart: {
      about: 'A quick sharp dart with a strong bent path and short, intense flashes.',
      speed: 1.25,
      params: { sweep: 0.5, bow: 0.58, flashSize: 1.12, linger: 0.5, sparkles: 18, wag: 0.4 },
    },
    murk: {
      about: 'A murky pond with fewer, larger stones catching dim, wide flashes.',
      colors: ['#7d9c8a', '#243b33', '#d8e4c8', '#f4fff2'],
      params: { count: 7, pebbleSize: 1.15, flashSize: 0.9, reach: 0.85, sparkles: 12, bow: 0.1 },
    },
  },
  build: make,
});
