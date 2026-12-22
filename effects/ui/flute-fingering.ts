import { defineEffect, keys } from '../../core/index.ts';
import { buildFluteSolid, fluteKey, fluteNote, fluteTouches, fluteTube, fluteWell } from '../../shapes/flute-fingering.ts';

// Each step counts open holes from the foot. The low note covers all six.
const phrase = [0, 2, 4, 3, 5, 2, 0];
const intervals = [0, 2, 4, 5, 7, 9];

export default defineEffect({
  id: 'ui.flute-fingering',
  title: 'Flute fingering',
  category: 'ui',
  use: 'Place at the centre of a music puzzle to show which flute holes to cover as each note sounds.',
  find: {
    en: ['flute holes blink with melody', 'flute fingering lights', 'woodwind finger chart', 'play a tune', 'rhythm game flute prompt'],
    zh: ['笛孔随旋律闪烁', '长笛指法提示', '吹笛子', '音符节奏指引'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: 3.2,
  extent: 2.5,
  extentMax: 3.05,
  kind: 'glow',
  objects: ['flute', 'holes'],
  params: {
    length: { default: 2.35, min: 1.95, max: 2.9, about: 'Half length of the pipe and its fixed row of six holes.' },
    bore: { default: 0.49, min: 0.4, max: 0.63, about: 'Thickness of the flute at the lip plate.' },
    radius: { default: 0.088, min: 0.066, max: 0.1, about: 'Finger hole radius as a fraction of the half length.' },
    binding: { default: 0.033, min: 0.018, max: 0.048, about: 'Width of the paired bands at the joints.' },
    notes: { default: 7, min: 4, max: 8, about: 'Number of notes fitted into the phrase.' },
    sustain: { default: 0.9, min: 0.55, max: 1, about: 'Fraction of each beat for which covered holes stay lit.' },
    lift: { default: 0.61, min: 0.29, max: 0.93, about: 'Height reached by the note above its fingering.' },
    noteSize: { default: 0.32, min: 0.22, max: 0.45, about: 'Size of each musical note.' },
  },
  variants: {
    piccolo: { about: 'A short silver pipe for a brisk eight-note exercise.', params: { length: 1.97, bore: 0.4, notes: 8, sustain: 0.64 }, speed: 1.2, colors: ['#71bad1', '#344465', '#ecffff'] },
    bamboo: { about: 'A wide bamboo flute with heavy bindings for a slow call.', params: { bore: 0.62, binding: 0.047, notes: 4, lift: 0.83 }, colors: ['#e9ad54', '#793721', '#ffed97'], speed: 0.8 },
    practice: { about: 'Large sustained fingering lights without floating notation for a first lesson.', parts: { notation: { off: true } }, params: { radius: 0.1, sustain: 1, notes: 5 }, colors: ['#56cc91', '#184665', '#ffcd60'] },
  },
  build(fx) {
    const { length, bore, radius, binding, notes, sustain, lift, noteSize } = fx.p as Record<
      'length' | 'bore' | 'radius' | 'binding' | 'notes' | 'sustain' | 'lift' | 'noteSize', number>;
    const k = Math.sqrt(fx.intensity);
    const span = length * k;
    const r = Math.min(radius * length, bore * 0.52) * k;
    const tube = bore * k;
    const body = keys([0, 0], [0.045, 1], [0.88, 1], [0.962, 0]);
    const row = { first: -0.346, gap: 0.201, split: 0.042 };
    const x = (i: number) => span * (row.first + row.gap * i + (i >= 3 ? row.split : 0));
    const grain = fx.rand.next();
    const liftY = tube * 0.96;
    const faceZ = tube * 0.56;
    fx.mesh({
      name: 'flute', dur: fx.duration, geometry: buildFluteSolid(span, tube, binding),
      pos: [0, 0, liftY], rot: 0, variation: 0, size: body,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0, fallback: 'none',
    });
    fx.shape(fluteTube, {
      name: 'flute', dur: fx.duration, facing: 'upright', pos: [0, liftY, 0],
      size: [u => span * Math.sqrt(body(u)), u => tube * body(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { binding, grain },
    });
    fx.shape(fluteWell, {
      name: 'holes', dur: fx.duration, facing: 'upright',
      pos: u => [0, liftY, (faceZ + 0.015) * body(u)],
      size: [u => span * Math.sqrt(body(u)), u => tube * body(u)],
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0,
      p: { row: 1, ...row, holeR: u => (r / span) * Math.sqrt(Math.max(0.01, body(u))), aspect: u => span / (tube * Math.sqrt(Math.max(0.01, body(u)))) },
    });

    const count = Math.round(notes);
    const beat = (fx.duration * 0.84) / count;
    const calm = fx.reduced;
    const blink = keys([0, 0], [0.14, 1], [0.68, 1], [1, 0]);
    const mark = keys([0, 0], [0.21, 1], [0.63, 0.93], [1, 0]);
    for (let j = 0; j < count; j++) {
      const open = j === count - 1 ? 0 : j === 6 ? 1 : phrase[j]!;
      const at = 0.145 + beat * j;
      const drift = (fx.rand.next() - 0.5) * 0.42;
      const noteZ = (fx.rand.next() - 0.5) * 0.55;
      const finger = 5 - open;
      fx.sound('chime', { at, pitch: 0.79 * 2 ** (intervals[open]! / 12), volume: 0.43 });
      for (let i = 0; i <= finger; i++) {
        fx.shape(fluteKey, {
          name: 'fingering', at, dur: beat * sustain, facing: 'upright', pos: [x(i), liftY, faceZ + 0.032],
          size: u => 1.8 * r * blink(u) * (calm ? 1.1 : 1.26 + 0.18 * (1 - u) ** 3),
          color: 'core', color2: 'accent', color3: 'primary', glow: calm ? 0 : 0.28,
          p: { attack: u => calm || fx.look.solid > 0 ? 0 : (1 - u) ** 2 },
        });
      }
      fx.shape(fluteTouches, {
        name: 'touches', at, dur: beat * sustain, facing: 'upright', pos: [0, liftY - tube * 0.91, faceZ * 0.6],
        size: [span, u => r * 0.5 * blink(u)],
        color: 'primary', color2: 'accent', glow: 0,
        p: { ...row, last: finger, radius: u => 0.5 * r / span * Math.max(0.01, blink(u)) },
      });
      fx.shape(fluteNote, {
        name: 'notation', at, dur: beat * 1.05, facing: 'upright',
        pos: u => [x(finger) + k * drift * (calm ? 0 : u),
          liftY + tube * 0.6 + k * (noteSize * 0.75 + lift * (calm ? 0.27 : 1 - (1 - u) ** 2)),
          noteZ + k * drift * 0.4 * (calm ? 0 : u)],
        size: u => k * noteSize * mark(u), rot: u => calm ? 0 : drift * (1 - 2 * u),
        color: 'accent', color2: 'primary', glow: 0.12,
      });
    }
  },
});
