import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { finchQuill, flutterFinch } from '../../shapes/flutter-finches.ts';

type Control = 'count' | 'size' | 'spread' | 'beats' | 'climb' | 'feathers' | 'quillSize' | 'down';

function flutter(fx: Fx<Control>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  // Keep the silhouettes distinct in dense flights; extra intensity fills out the down.
  const birds = Math.min(7, Math.max(2, Math.round(p.count * k)));
  const quills = Math.min(8, Math.max(1, Math.round(p.feathers * k)));
  const lead = fx.rand.sign();
  const open = fade(0.15, 0.27);
  const plume = fade(0.16, 0.31);

  // A curl of air carries the quills around the vacancy between the two flights.
  for (let i = 0; i < quills; i++) {
    const side = i % 2 ? -lead : lead;
    const lane = (i + 0.5) / quills;
    const phase = fx.rand.angle();
    const reach = (0.17 + 0.71 * lane) * p.spread * k;
    const size = p.quillSize * k * fx.rand.range(0.84, 1.14);
    const orbit = (u: number) => phase + (calm ? 0.7 : 5.6) * u;
    fx.shape(finchQuill, {
      name: 'feathers', at: 0.14 + 0.5 * lane, dur: fx.rand.range(1.21, 1.53),
      color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
      size: u => size * plume(u),
      pos: u => [side * reach * (calm ? 0.75 : 0.19 + 0.81 * ease.out(u)) + 0.14 * k * Math.sin(orbit(u)),
        k * (-0.89 + 0.52 * lane + (calm ? 0.11 : 0.42) * Math.cos(orbit(u)))],
      rot: u => side * (0.45 + 1.1 * Math.sin(orbit(u))),
      p: { turn: u => 0.52 + 0.48 * Math.abs(Math.cos(orbit(u) * 1.28)) },
    });
  }

  // Neighbours leave on opposite strokes. The higher pair flies through the gap first.
  for (let i = 0; i < birds; i++) {
    const side = i % 2 ? -lead : lead;
    const tier = Math.floor(i / 2);
    const lane = (tier + 0.5) / Math.ceil(birds / 2);
    const phase = fx.rand.angle();
    const dur = fx.rand.range(1.39, 1.61);
    const size = p.size * k * fx.rand.range(0.91, 1.06);
    const beat = (u: number) => phase + TAU * p.beats * dur * u;
    const path = (u: number) => calm ? 0.53 + 0.19 * u : 0.42 * ease.outCubic(u) + 0.58 * u;
    const reach = p.spread * (0.31 + 0.78 * lane + (tier % 2 ? 0.078 : -0.047));
    const lift = p.climb * (1.16 - 0.9 * lane + (i % 2 ? -0.056 : 0.028));
    fx.shape(flutterFinch, {
      name: 'birds', at: 0.086 * (i % 2) + lane * 0.42, dur,
      size: u => size * open(u),
      pos: u => [side * k * (0.25 + reach * path(u)),
        k * (0.12 - 0.44 * lane + lift * path(u) + (calm ? 0 : 0.065 * Math.cos(beat(u))))],
      rot: u => side * (0.42 - 0.35 * lane + (calm ? 0 : 0.12 * Math.cos(beat(u)))),
      color: tier % 2 ? 'accent' : 'primary', color2: 'secondary', color3: tier % 2 ? 'primary' : 'accent',
      p: {
        side, wrist: u => calm ? 0.72 : Math.sin(beat(u)),
        tip: u => calm ? 0.61 : 0.19 + 0.8 * Math.sin(beat(u) - 0.63),
      },
    });
  }

  fx.sprites({
    name: 'down', sprite: 'mote', at: 0.19, emit: 0.65, count: p.down * fx.intensity,
    life: [0.63, 1.23], dir: Math.PI / 2, spread: 3.05, speed: calm ? [0.3, 0.9] : [0.8, 2.9],
    gravity: 2.75, drag: 2.2, size: [0.03, 0.056], aspect: [1.2, 1.95], rot: [-2.4, 2.4],
    sizeOver: keys([0, 0.23], [0.19, 1], [0.58, 0.79], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.23,
  });
  fx.sound('sweep', { at: 0.04, pitch: 1.55, volume: 0.35 });
  fx.sound('whoosh', { at: 0.28, pitch: 1.76, volume: 0.21 });
}

export default defineEffect({
  id: 'nature.flutter-finches',
  title: 'Fluttering finches and feathers',
  category: 'nature',
  use: 'Play above disturbed grass or a branch to send small birds fluttering apart in a swirl of loose feathers.',
  find: {
    en: ['small birds fluttering with feathers', 'startled finches', 'flock of sparrows', 'flapping wings', 'birds shedding down'],
    zh: ['小鸟扑扇翅膀', '羽毛纷飞', '惊起一群麻雀', '雀鸟振翅', '绒羽飘散'],
  },
  events: ['charge.release', 'levelup'],
  timing: 'once', duration: 2.25, center: [0, 0.46], extent: 2.45, extentMax: 3.25,
  kind: 'flock', objects: ['birds'],
  params: {
    count: { default: 5, min: 2, max: 7, about: 'How many finches take flight together.' },
    size: { default: 0.58, min: 0.41, max: 0.73, about: 'Size of each finch including its beating wings.' },
    spread: { default: 1.91, min: 1.34, max: 2.52, about: 'Sideways reach of the flock and the quills in its wake.' },
    beats: { default: 3.65, min: 1.8, max: 5, about: 'Wing strokes per second in full motion.' },
    climb: { default: 1.96, min: 1.28, max: 2.55, about: 'How far the leaders climb above the perch.' },
    feathers: { default: 7, min: 3, max: 8, about: 'Number of split feathers turning in the draft.' },
    quillSize: { default: 0.39, min: 0.26, max: 0.5, about: 'Half length of the loose feathers.' },
    down: { default: 19, min: 6, max: 36, about: 'Number of tiny tufts of down shaken loose.' },
  },
  variants: {
    sweethearts: {
      about: 'Two rose finches climb slowly together for a pair bonding.',
      params: { count: 2, size: 0.73, spread: 1.36, beats: 2.3, feathers: 3 },
      colors: ['#ff718d', '#803458', '#ffda92'], speed: 0.82,
    },
    goldfinches: {
      about: 'A busy flight of tiny goldfinches scatters across a meadow.',
      params: { count: 7, spread: 2.5, size: 0.43, beats: 4.6, climb: 2.5, down: 8 },
      colors: ['#ffc326', '#493458', '#fff2ac'], speed: 1.17,
    },
    snowPlumes: {
      about: 'Large icy quills and soft down hang in the air after the flock has gone.',
      parts: { birds: { off: true } }, params: { feathers: 8, quillSize: 0.46, down: 33 },
      colors: ['#bcf3ff', '#588bcf', '#e8eaff'], speed: 0.73,
    },
    steelPlumage: {
      about: 'Steel-blue birds beat their wings fast and fan big silver and brass feather plates wide outward.',
      parts: { feathers: { size: 1.32, brightness: 1.06 }, down: { off: true } },
      params: { count: 6, size: 0.66, spread: 2.52, beats: 4.6, climb: 1.7, feathers: 8, quillSize: 0.5, down: 6 },
      colors: ['#cfdcec', '#3c4d69', '#ffd970'], speed: 1.12,
    },
    perchTogether: {
      about: 'A brown flock of sparrows comes back down out of the air and settles on the perch together.',
      reverse: true, speed: 0.82, colors: ['#9c6b3a', '#3a2a1e', '#ecd6ae'],
      params: { count: 5, spread: 1.66, climb: 1.78, beats: 3.4, feathers: 5, down: 14 },
    },
    reedRoost: {
      about: 'A green and straw-colored marsh flock spirals down slowly and settles into the reeds.',
      reverse: true, speed: 0.7, colors: ['#8fa65a', '#33452c', '#e8d48a'],
      parts: { feathers: { size: 0.85 }, down: { size: 0.88 } },
      params: { count: 7, size: 0.48, spread: 2.5, beats: 2.8, climb: 2.4, feathers: 6, quillSize: 0.36, down: 14 },
    },
  },
  build: fx => flutter(fx, false),
  reduced: fx => flutter(fx, true),
});
