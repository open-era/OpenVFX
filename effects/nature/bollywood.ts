import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lehengaFlower, rooftopLine, rooftopSky, rooftopSlice } from '../../shapes/nature-bollywood.ts';

type Params = 'skylines' | 'spin' | 'cutTime' | 'rise' | 'petals' | 'skirt' | 'dupatta' | 'confetti' | 'frame' | 'sliceAngle';

/** One whole relay, in seconds: through every skyline and home again. A multiple of 1/3 s, so stepped styles loop exactly. */
const PERIOD = 6;
/** Half-height of the frame in units at frame 1. The frame is 1.6 times as wide as it is high. */
const HALF = 1.1;
const WIDTH = 1.6;
/** The radius of the skirt's quad over its petals' radius, so the petals' soft glow is never clipped. */
const ROOM = 1 / 0.8;

/** Skyline `k` of the relay: a fixed number for each, so the same skyline comes back every loop. */
const skyline = (k: number): number => k * 7.31 + 3.7;

/** Both versions share one builder; `calm` is the reduced-motion one: the skirt turns slowly and the cuts are plain. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.max(2, Math.min(6, Math.round(fx.p.skylines)));
  const beat = PERIOD / n;
  const H = HALF * fx.p.frame;
  const R = 0.5 * fx.p.skirt * Math.sqrt(H / HALF);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const petals = Math.max(4, Math.round(fx.p.petals / 2) * 2);
  const turns = Math.round(fx.p.spin);
  const dir = turns < 0 ? -1 : 1;
  const wipe = Math.min(0.9, fx.p.cutTime / beat);
  const centre: [number, number] = [0, -0.2 * H];

  // Where in the relay a moment is: which beat, how far into it, and how far the slice has crossed the frame.
  const beatOf = (u: number): number => Math.min(n - 1, Math.floor(u * n));
  const into = (u: number): number => u * n - beatOf(u);
  const cut = (u: number): number => (calm ? 1 : ease.outCubic(Math.min(1, into(u) / wipe)));
  const now = (u: number): number => skyline(beatOf(u));
  const was = (u: number): number => skyline(calm ? beatOf(u) : (beatOf(u) + n - 1) % n);
  // The skirt turns `spin` times a period, with a small snap of extra turn on every beat; `spin` is a whole number, so
  // it ends the period where it began.
  const turn = (u: number): number => TAU * turns * (calm ? 0.25 : 1) * u + (calm ? 0 : 0.35 * Math.sin(TAU * n * u));
  // A swell of the skirt at each beat, settling before the next.
  const swell = (u: number): number => 1 + (calm ? 0 : 0.14 * Math.exp(-6 * into(u))) * fx.input('energy', 1);
  const shut = flat ? { size: keys([0, 1], [0.7, 0.8], [1, 0]) } : undefined;
  const size: [number, number] = [WIDTH * H, H];
  const cutting = { ang: (fx.p.sliceAngle * Math.PI) / 180, cut, was, now, rise: fx.p.rise };

  const depth = fx.rand.range(0.32, 0.46) * R;
  const panel = (z: number) => ({ facing: 'upright' as const, pos: [0, 0, z * H] as const });
  fx.shape(rooftopSky, { ...panel(-0.18), name: 'frame', size, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.3, p: cutting, close: shut });
  fx.shape(rooftopLine, { ...panel(-0.14), name: 'roofs', size, color: 'secondary', color2: 'accent', glow: 0, p: cutting, close: shut });
  fx.shape(rooftopSlice, {
    ...panel(-0.12),
    name: 'slice', size, color: 'core', color2: 'accent', glow: 1, p: { ...cutting, width: 0.035 * (flat ? chunk : 1), tail: 0.3 }, close: shut,
  });

  fx.shape(lehengaFlower, {
    name: 'skirt', facing: 'upright', pos: [centre[0], centre[1], depth], size: (u) => R * ROOM * swell(u), color: 'primary', color2: 'accent', color3: 'core', glow: 0.6,
    p: { radius: 0.8, petals, turn, flare: 0.3, hub: 0.18, bloom: 1 }, close: shut,
  });
  // The dupatta: two scarves trailing from the skirt's rim as it spins, curling out behind the turn.
  for (const half of [0, 1]) {
    fx.ribbon({
      name: 'dupatta', color: ['core', 'accent', 'primary'], width: (u) => (0.16 + 0.1 * (swell(u) - 1)) * fx.p.dupatta * (flat ? chunk : 1), glow: 0.7,
      path: (s, u) => {
        const along = 1 - s;
        const a = turn(u) + half * Math.PI - dir * 2.6 * along;
        const r = R * (1.02 + 0.95 * along);
        return [centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a),
          depth * (1 + along * Math.sin(a + 3.6 * along))];
      },
      segments: 24, head: 1, tail: 0, close: { size: keys([0, 1], [0.5, 0.7], [0.85, 0]), alpha: keys([0, 1], [0.6, 0.8], [0.9, 0]) },
    });
  }
  // Petals thrown up on every beat: the layer repeats every beat, so it lands exactly on each cut.
  fx.sprites({
    name: 'confetti', sprite: 'mote', dur: beat, count: fx.p.confetti * fx.intensity, emit: 0.08, life: [0.5, 0.85],
    depthOffset: p => depth + R * (p.r[3] - 0.5) * p.u,
    from: { shape: 'ring', r: R * 0.9, at: centre }, speed: [1 * Math.sqrt(R / 0.6), 2.3 * Math.sqrt(R / 0.6)], gravity: 3.5, drag: 0.8,
    size: [0.05, 0.1], sizeOver: keys([0, 1], [0.7, 1], [1, 0.2]), rot: [0, TAU], spin: [-6, 6],
    color: ['primary', 'accent', 'core'], glow: 0.8, close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.sound('sparkle', { volume: 0.45 });
  fx.sound('sweep', { when: 'stop', volume: 0.45 });
}

export default defineEffect({
  id: 'nature.bollywood',
  title: 'Rooftop relay',
  category: 'nature',
  use: 'A dance number that hops from rooftop to rooftop on every beat: a spinning skirt in front of a framed skyline that is sliced to a new one on each drum hit. Play it as a victory or celebration beat, and stop it when the song ends.',
  find: {
    en: ['bollywood', 'dance', 'rooftop', 'skyline cut', 'beat cut', 'song sequence', 'spinning skirt', 'montage', 'celebration', 'indian cinema'],
    zh: ['宝莱坞', '舞蹈', '屋顶', '天际线', '节拍剪辑', '旋转裙摆', '庆祝'],
  },
  events: ['buff.luck', 'objective'],
  kind: 'orbit',
  timing: 'reactive',
  duration: PERIOD,
  release: 0.8,
  attack: 0.5,
  extent: 2.4,
  // The frame at its widest is 1.6 x 1.1 x 1.4 wide; confetti from the widest skirt flies a little past it.
  extentMax: 3.4,
  params: {
    skylines: { default: 5, min: 2, max: 6, about: 'Skylines the dancer is cut through each loop before she lands back home: one cut on every beat. Rounded to a whole number.' },
    spin: { default: 2, min: -4, max: 4, about: 'Whole turns the skirt makes each loop; negative turns it the other way, 0 holds it still. Rounded to a whole number.' },
    cutTime: { default: 0.2, min: 0.06, max: 0.6, about: 'Seconds the slice takes to cross the frame on each beat: 0.06 is a hard cut, 0.6 a slow wipe.' },
    rise: { default: 1, min: 0.5, max: 1.6, about: 'How tall the buildings are: 0.5 low flat roofs, 1.6 a tall skyline.' },
    petals: { default: 8, min: 4, max: 12, about: 'Petals round the skirt, rounded to an even number.' },
    skirt: { default: 1, min: 0.6, max: 1.5, about: 'Size of the skirt and the scarves that trail from it.' },
    dupatta: { default: 1, min: 0.4, max: 2, about: 'Width of the two scarves trailing from the skirt.' },
    confetti: { default: 12, min: 0, max: 36, about: 'Petals thrown up on every beat; 0 for none.' },
    frame: { default: 1, min: 0.7, max: 1.4, about: 'Size of the framed skyline; 1 is about 3.5 units wide.' },
    sliceAngle: { default: 66, min: 20, max: 160, about: 'Direction of the slice in degrees: 90 cuts straight across, lower leans it toward a diagonal sweep to the right.' },
  },
  variants: {
    monsoon: {
      about: 'A grey-blue rain-washed rooftop scene: slow wipes, low roofs, fewer petals.',
      colors: ['#5d8fc9', '#26364f', '#9cc3e8', '#e9f4ff'], params: { cutTime: 0.45, rise: 0.7, confetti: 4 }, speed: 0.8,
    },
    holi: {
      about: 'A burst of festival colour: a fast spin and a cloud of petals on every cut.',
      colors: ['#ff2f86', '#ffb000', '#18c8ff', '#fff5c8'], params: { spin: 3, confetti: 34, petals: 10 },
    },
    quickcut: {
      about: 'A fast montage: six skylines a loop, hard cuts and a quick spin.',
      params: { skylines: 6, cutTime: 0.07, spin: 3, confetti: 8 },
    },
    solo: {
      about: 'Just the dancer: the skirt, its scarves and the petals, with no frame or skyline behind her.',
      params: { skirt: 1.3, dupatta: 1.4 }, parts: { frame: { off: true }, roofs: { off: true }, slice: { off: true } },
    },
    nightfall: {
      about: 'A moonlit city: tall dark roofs under a deep violet sky, with a slow single turn.',
      colors: ['#7a5cff', '#1a1040', '#ffcf5a', '#fff4d6'], params: { rise: 1.5, spin: 1, cutTime: 0.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
