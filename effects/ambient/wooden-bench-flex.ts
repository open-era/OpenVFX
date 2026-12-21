import { defineEffect } from '../../core/index.ts';
import { woodenBench } from '../../shapes/wooden-bench.ts';

const TAU = Math.PI * 2;
const duration = 8 / 3;

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Keys = 'length' | 'flex' | 'beats' | 'ripple' | 'grain' | 'slats' | 'backHeight' | 'dust';

/** The bench and its gentle flex, shared by the full and the reduced-motion play. */
function bench(fx: Builder, calm: boolean) {
  const { length, flex, beats, ripple, grain, slats, backHeight, dust } = fx.p as Record<Keys, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, 1);
  const nBeats = Math.max(1, Math.round(beats));
  const nSlats = Math.max(2, Math.round(slats));
  const soft = fx.look.edge > 0.2 ? 1 : 0;
  const flexNorm = Math.min(1, (flex + ripple) / 0.22);
  const bow = (u: number) => (calm ? 0.62 : 0.5 - 0.5 * Math.cos(TAU * nBeats * u));
  const bend = (u: number) => -flex * bow(u);
  const lag = (u: number) => (calm ? 0.62 : 0.5 - 0.5 * Math.cos(TAU * (nBeats * u - 0.14)));
  const backBend = (u: number) => -flex * 0.55 * lag(u);
  const hump = -ripple * (calm ? 0.5 : 0.85);
  const humpX = (u: number) => (calm ? 0.26 * length : 0.52 * length * Math.sin(TAU * (u + phase)));
  const strain = (u: number) => flexNorm * (calm ? 0.6 : 0.25 + 0.75 * bow(u));
  const p = { bend, backBend, hump, humpX, strain, grain, slats: nSlats, backTop: -0.15 + backHeight, plank: 0.16, soft };
  const cy = 0.95;
  const close = { size: (u: number) => Math.max(0, 1 - u * u) };
  const box = { size: [length * k, k] as [number, number], pos: [0, cy * k] as [number, number], close, glow: 0 };
  fx.shape(woodenBench, {
    name: 'shadow', pos: [0, 0.015 * k], size: [length * 1.02 * k, 0.22 * k], close, glow: 0,
    color: 'secondary', p: { detail: 4, soft },
  });
  fx.shape(woodenBench, { ...box, name: 'legs', color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, detail: 2 } });
  fx.shape(woodenBench, { ...box, name: 'backrest', color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, detail: 1 } });
  fx.shape(woodenBench, { ...box, name: 'seat', color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, detail: 0 } });
  fx.shape(woodenBench, { ...box, name: 'flex', color: 'core', color2: 'secondary', p: { ...p, detail: 3 }, glow: 0.4 });
  const n = Math.round(dust);
  if (n > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: n * fx.intensity / duration, life: [1 / 3, 2 / 3],
      from: { shape: 'box', w: 1.72 * length * k, h: 0.12 * k, at: [0, 0.70 * k] },
      dir: Math.PI / 2, spread: 1.5, speed: [0.35, 0.85], gravity: 0.9, drag: 0.4,
      size: [0.03, 0.056], sizeOver: (u: number) => 0.7 + 0.3 * Math.sin(Math.PI * u),
      alphaOver: (u: number) => Math.min(1, u * 6, (1 - u) * 3),
      color: ['core', 'primary', 'secondary'], glow: 0.55,
      close: { size: (u: number) => Math.max(0, 1 - u * 3) },
    });
  }
  fx.sound('click', { at: duration * 0.5 / nBeats, pitch: 0.42, volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.wooden-bench-flex',
  title: 'Flexing wooden bench',
  category: 'ambient',
  use: 'Place on the ground under a long wooden bench so its seat bows and springs back gently under a resting weight or soft breeze.',
  find: {
    en: ['long wooden bench flexes gently', 'wooden bench bowing gently', 'creaking park bench sway', 'bench flexing under weight', 'long bench bending softly'],
    zh: ['长木长椅轻缓弯曲', '长木凳微微下沉', '木长椅轻晃', '公园长椅小小变形'],
  },
  events: ['world.quake', 'ambient.dust'],
  timing: 'loop', duration, release: 0.5,
  extent: 2.45, extentMax: 2.9, center: [0, 0.85],
  kind: 'deform', objects: ['seat', 'backrest', 'legs'],
  params: {
    length: { default: 2.4, min: 1.6, max: 2.8, about: 'Half-length of the bench seat in units.' },
    flex: { default: 0.14, min: 0.04, max: 0.24, about: 'How far the middle of the seat bows down at the deepest flex, in units.' },
    beats: { default: 2, min: 1, max: 4, about: 'Gentle flexes per loop, rounded to a whole number.' },
    ripple: { default: 0.06, min: 0, max: 0.12, about: 'Depth of a small hump that rolls along the seat, in units; 0 leaves a smooth bow.' },
    grain: { default: 0.65, min: 0.15, max: 1, about: 'Strength of the wood grain and knots in the boards.' },
    slats: { default: 3, min: 2, max: 5, about: 'Number of horizontal slats in the backrest, rounded to a whole number.' },
    backHeight: { default: 0.9, min: 0.45, max: 1.05, about: 'Height of the backrest above the seat in units.' },
    dust: { default: 12, min: 0, max: 28, about: 'Wood-dust motes drifting off the seat each loop; 0 for none.' },
  },
  variants: {
    weathered: {
      about: 'Sun-bleached silver-grey planks on a longer four-slat bench with heavier dust.',
      colors: ['#c3cecb', '#57666c', '#f2fffa'],
      speed: 0.85, params: { length: 2.7, slats: 4, backHeight: 1, grain: 0.85, dust: 20 },
    },
    creaky: {
      about: 'A dark worn walnut bench that bows deep and slow with one heavy rolling hump.',
      colors: ['#c5763a', '#43210f', '#ffd28a'],
      speed: 0.65, params: { flex: 0.23, ripple: 0.11, beats: 1, grain: 0.9, dust: 4 },
    },
    compact: {
      about: 'A short low pine bench that bounces quicker and throws a few loose motes.',
      colors: ['#e2a955', '#7d4c1c', '#ffe6ae'],
      speed: 1.25, params: { length: 1.65, backHeight: 0.5, slats: 2, flex: 0.07, beats: 4, ripple: 0.02, dust: 8 },
    },
    backless: {
      about: 'A simple backless honey-oak bench that ripples along its seat with a full dust cloud.',
      colors: ['#e6a84d', '#7a4a17', '#ffe8b0'],
      params: { flex: 0.11, ripple: 0.07, beats: 3, dust: 22 }, parts: { backrest: { off: true } },
    },
  },
  build(fx) { bench(fx, false); },
  reduced(fx) { bench(fx, true); },
});
