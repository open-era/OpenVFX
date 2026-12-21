import { bump, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

type Params = 'length' | 'gap' | 'tilt' | 'jag' | 'drift' | 'glow' | 'pulse' | 'glints' | 'frost' | 'chips';

/** One breath of the light and one sway of the lips; a whole number of drawings in every stepped theme. */
const PERIOD = 3;

/** How the crack narrows to a point at each end: 1 across the middle, 0 at the tips. */
const point = (s: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.7;

/** Both versions share this builder; `calm` is reduced motion: the lips hold still, the light does not breathe. */
function crevasse(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const length = p.length;
  const turn = (p.tilt * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const a = fx.rand.next();
  const b = fx.rand.next();
  const c = fx.rand.next();
  const breathe = calm ? 0 : p.pulse;
  const sway = calm ? 0 : p.drift;
  const k = Math.sqrt(fx.intensity);

  // The seam's centre line: a jagged run across the ice, turned by `tilt`, made from three fixed waves of the play's chance.
  const wiggle = (s: number): number =>
    p.jag * (0.09 * Math.sin(TAU * (1.7 * s + a)) + 0.05 * Math.sin(TAU * (4.3 * s + b)) + 0.02 * Math.sin(TAU * (9.1 * s + c)));
  const place = (x: number, y: number): Vec2 => [x * cos - y * sin, x * sin + y * cos];
  const centre = (s: number, off = 0): Vec2 => place((s - 0.5) * length, wiggle(s) + off);
  const from = place(-length * 0.45, 0);
  const to = place(length * 0.45, 0);
  const line = { shape: 'line' as const, from, to };
  // The lips drift a little further apart and back each turn.
  const open = (u: number): number => p.gap * (1 + 0.14 * sway * Math.sin(TAU * u));
  const lit = (u: number): number => 1 + 0.3 * breathe * Math.sin(TAU * u + 1);
  const shut = { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) };

  // ---- The dark gap, deep blue, and the light gathered inside it.
  fx.ribbon({
    name: 'seam', path: (s) => centre(s), width: open, taper: point, color: 'secondary', alpha: 1, glow: 0.2, close: shut,
  });
  if (!flat) {
    fx.ribbon({
      name: 'light', path: (s) => centre(s), width: (u) => open(u) * 2.4, taper: point, color: 'accent', alpha: (u) => 0.18 * lit(u) * p.glow,
      glow: 1, close: { alpha: keys([0, 1], [0.6, 0]) },
    });
  }
  fx.ribbon({
    name: 'light', path: (s) => centre(s), width: (u) => open(u) * 0.34 * lit(u) * p.glow ** 0.5, taper: point,
    color: ['primary', 'accent', 'primary'], alpha: (u) => Math.min(1, 0.75 + 0.25 * lit(u)), glow: 1, close: shut,
  });
  fx.light({ name: 'light', color: 'primary', intensity: (u) => 1.1 * p.glow * lit(u), radius: length * 0.5, pos: place(0, 0), close: { alpha: keys([0, 1], [0.6, 0]) } });

  // ---- The two lips: bright thin edges that drift apart and back.
  for (const side of [1, -1]) {
    fx.ribbon({
      name: 'lips', path: (s, u) => centre(s, (side * open(u) * point(s)) / 2), width: 0.07 * Math.sqrt(fx.look.chunk), taper: point,
      color: ['accent', 'core', 'accent'], alpha: 0.95, glow: 0.7, close: shut,
    });
  }

  // ---- Frost sifting up out of the cold gap, and glints on the lips.
  if (!calm) {
    fx.sprites({
      name: 'frost', sprite: 'mote', rate: p.frost * fx.intensity, life: [0.9, 1.5], from: line, dir: Math.PI / 2, spread: 1.6,
      speed: [0.05, 0.3], gravity: -0.5, drag: 0.4, size: [0.04, 0.08], sizeOver: (u) => 0.6 + 0.7 * ease.out(u),
      color: ['core', 'accent'], alpha: 0.8, alphaOver: fade(0.2, 0.6), glow: 0.6, close: { size: keys([0, 1], [0.4, 0]) },
    });
  }
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: p.glints * fx.intensity, life: [0.5, 1], from: line, speed: 0,
    size: [0.1, 0.2], sizeOver: bump(0.4), alphaOver: bump(0.4), spin: calm ? 0 : [-2, 2], color: ['core', 'accent'], glow: 1,
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  // ---- It opens with a crack: ice chips thrown up and falling back. When it ends, a last puff of frost as it shuts.
  fx.sprites({
    name: 'chips', loop: false, at: 0.15, sprite: 'shard', count: p.chips * k, life: [0.35, 0.7], from: line, dir: Math.PI / 2, spread: 1.3,
    speed: [1.4, 4.2], drag: 1, gravity: 9, size: [0.05, 0.1], aspect: [1.2, 2.2], rot: [0, TAU], spin: calm ? 0 : [-8, 8],
    sizeOver: fall(0.3), color: ['primary', 'accent', 'core'], glow: 0.7,
  });
  fx.sprites({
    name: 'frost', when: 'stop', at: 0.05, sprite: 'mote', count: p.frost * 1.5 * k, life: [0.25, 0.45], from: line, dir: Math.PI / 2, spread: 1.4,
    speed: [0.6, 1.6], drag: 3, gravity: -0.5, size: [0.05, 0.09], sizeOver: fall(0.3), color: ['core', 'accent'], glow: 0.8,
  });

  fx.sound('rise', { volume: 0.5, pitch: 0.7 });
  fx.sound('sparkle', { when: 'stop', volume: 0.4 });
  if (!calm) fx.feel({ at: 0.15, shake: 0.08 });
}

export default defineEffect({
  id: 'light.polar',
  title: 'Crevasse seam',
  category: 'light',
  kind: 'rim',
  objects: [],
  source: 'polar/crevasse-seam',
  use: 'A glacier or ice sheet splits: play it centred on the spot where a dark seam opens, with cold blue light gathering in it, and stop it when the ice closes.',
  find: {
    en: ['crevasse', 'ice crack', 'glacier', 'ice seam', 'frozen crack', 'polar', 'ice fissure', 'blue ice light', 'frozen lake crack'],
    zh: ['冰裂缝', '冰川', '冰缝', '极地', '冰面裂开', '蓝冰'],
  },
  events: [],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.7,
  attack: 0.9,
  extent: 3,
  extentMax: 5.6,
  params: {
    length: { default: 5, min: 2, max: 9, about: 'Length of the seam in units.' },
    gap: { default: 0.7, min: 0.2, max: 1.4, about: 'How wide the gap lies open across its middle, in units.' },
    tilt: { default: -8, min: -30, max: 30, about: 'Angle of the seam in degrees; 0 lies flat, negative leans it down to the right.' },
    jag: { default: 1, min: 0, max: 2, about: 'How crooked the seam runs: 0 is a straight cut, 2 a wild zigzag.' },
    drift: { default: 1, min: 0, max: 2, about: 'How far the lips sway apart and back each 3 seconds; 0 holds them still.' },
    glow: { default: 1, min: 0.3, max: 2, about: 'Strength of the blue light inside the gap: 0.3 is a dim seep, 2 a blaze.' },
    pulse: { default: 1, min: 0, max: 2, about: 'How deeply the light breathes in and out each 3 seconds; 0 holds it steady.' },
    glints: { default: 6, min: 0, max: 16, about: 'Glints twinkling on the lips each second; 0 for none.' },
    frost: { default: 8, min: 0, max: 24, about: 'Specks of frost rising from the seam each second; 0 for none.' },
    chips: { default: 12, min: 0, max: 30, about: 'Ice chips thrown up as the seam opens; 0 for none.' },
  },
  variants: {
    glacier: {
      about: 'A deep glacial blue seam, wide and slow, with the light blazing from far below.',
      colors: ['#3aa8ff', '#0a3a8a', '#d8f4ff'], params: { gap: 1.2, glow: 1.6, drift: 0.6, length: 6.5 },
    },
    aurora: {
      about: 'A green and violet light welling out of the crack, breathing slowly, as under an aurora.',
      colors: ['#5dffb0', '#6a3dff', '#f0ffd8'], params: { glow: 1.5, pulse: 1.8, glints: 12, tilt: -18 },
    },
    thin: {
      about: 'A hairline crack in a frozen pond, short and crooked, with only a faint glow.',
      params: { gap: 0.25, length: 3, jag: 1.6, glow: 0.5, chips: 5, frost: 3 }, volume: 0.6,
    },
    magma: {
      about: 'A glowing orange rift in cooling crust, with a heaving, wide gap and sparks of heat.',
      colors: ['#ff7a1f', '#7a1500', '#ffe9a8'], params: { gap: 1.1, glow: 1.8, pulse: 1.5, chips: 22 }, pitch: 0.8,
    },
    faceSplit: {
      about: 'A vertical glowing crimson seam that parts and pulses down the centre, for a face or mask splitting open.',
      colors: ['#ff244c', '#1f030d', '#ffe0b8'],
      params: { length: 4.2, gap: 0.42, tilt: 0, jag: 0.35, drift: 1.8, glow: 2, pulse: 1.5, glints: 8, frost: 0, chips: 0 },
      parts: {
        seam: { rotation: 1.5708 },
        light: { rotation: 1.5708, glow: 1.2 },
        lips: { rotation: 1.5708 },
        glints: { rotation: 1.5708, size: 0.85 },
        frost: { off: true },
        chips: { off: true },
      },
    },
    seamReflection: {
      about: 'A crisp glass light reflection split and offset along a straight dark seam with sharp specular glints.',
      colors: ['#cceeff', '#07101c', '#ffffff'],
      params: { length: 5, gap: 0.32, tilt: 18, jag: 0, drift: 0, glow: 1.15, pulse: 1.4, glints: 12, frost: 0, chips: 0 },
      parts: {
        light: { offset: [0.55, 0.2], stretch: [0.72, 0.65], opacity: 0.85 },
        lips: { size: 1.2, glow: 1.15 },
        glints: { size: 1.15 },
        frost: { off: true },
        chips: { off: true },
      },
      volume: 0.35,
    },
    zipFlicker: {
      about: 'Blue-white pinpricks flicker along a thin, straight zip seam between two dark edges.',
      colors: ['#49bdff', '#101629', '#e5fcff'], speed: 3, volume: 0.15,
      params: { length: 5.6, gap: 0.2, tilt: 0, jag: 0, drift: 0, glow: 0.75, pulse: 2, glints: 16, frost: 0, chips: 0 },
      parts: {
        lips: { size: 0.45, opacity: 0.45 },
        light: { opacity: 0.8 },
        glints: { size: 1.1, stretch: [0.65, 1.9] },
      },
    },
    deepFade: {
      about: 'Blue light that stays bright along the rim and fades down into the dark depths of the crevasse.',
      colors: { primary: '#5cc0ff', secondary: '#020c28', accent: '#0b4fe0', core: '#f0fbff' },
      speed: 0.75, volume: 0.7,
      params: { length: 5.4, gap: 1.05, drift: 0.4, glow: 0.82, pulse: 0.2, glints: 3, frost: 5, chips: 8 },
      parts: {
        seam: { colors: { secondary: '#010617' }, size: 1.08 },
        lips: { brightness: 1.35, glow: 1.4, size: 0.9 },
        light: { brightness: 0.68, glow: 0.68, opacity: 0.8, offset: [0, 0.32], stretch: [1, 0.5] },
        glints: { size: 0.8, opacity: 0.7 },
        frost: { size: 0.85, opacity: 0.75 },
      },
    },
  },
  build(fx) {
    crevasse(fx, false);
  },
  reduced(fx) {
    crevasse(fx, true);
  },
});
