import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { quenchMetal } from '../../shapes/quench-metal.ts';

export default defineEffect({
  id: 'smoke.blade-steam-puffs',
  title: 'Blade steam puffs',
  category: 'smoke',
  use: 'Place at the middle of a wet blade as tiny steam clouds lift from separate hot spots along the steel.',
  find: {
    en: ['tiny steam puffs on blade', 'quenching a hot knife', 'steam rising from steel', 'sizzling sword edge'],
    zh: ['刀刃上的小团蒸汽', '淬火白汽', '热刀冒汽', '剑身水汽'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.35,
  extent: 1.55,
  extentMax: 2.15,
  center: [0, 0.28],
  kind: 'vapour',
  objects: ['metal'],
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of hot spots along the metal.' },
    radius: { default: 0.119, min: 0.08, max: 0.17, about: 'Size of the swelling steam clouds.' },
    rise: { default: 4.7, min: 2.6, max: 6.2, about: 'Buoyancy of the detached steam.' },
    spread: { default: 0.94, min: 0.54, max: 1.05, about: 'Fraction of the available edge that gives off steam.' },
    stagger: { default: 0.41, min: 0.18, max: 0.53, about: 'Seconds between the first and last release.' },
    length: { default: 1.38, min: 1.05, max: 1.68, about: 'Half length of the metal and its row of vents.' },
    depth: { default: 1, min: 0.74, max: 1.35, about: 'Thickness of the hot metal.' },
    mold: { default: 0, min: 0, max: 1, about: 'Use a recessed casting mold above half, or a blade at zero.' },
  },
  variants: {
    mold: {
      about: 'Small steam puffs vent from the cavity of a cooling casting mold.',
      params: { mold: 1, depth: 1.24, count: 6, radius: 0.1, spread: 0.87 },
      colors: ['#c49268', '#65465a', '#ffdd9e', '#fff6e6'],
    },
    frost: {
      about: 'Three slow curls of pale mist drift off a chilled short knife.',
      colors: ['#92eaff', '#4865ad', '#cafbff', '#f4ffff'],
      params: { count: 3, length: 1.1, rise: 2.8, radius: 0.15 }, speed: 0.78,
    },
    forge: {
      about: 'A quick dense rush of steam runs along a broad red-hot blade.',
      colors: ['#ff7b42', '#903c57', '#ffdb77', '#fff4d4'],
      params: { count: 7, depth: 1.3, stagger: 0.22, rise: 6, radius: 0.15 }, speed: 1.28,
    },
    leafMist: {
      about: 'Three separate pale mint mist puffs rise in a row with no blade, for misting plant leaves.',
      colors: ['#7fe0ae', '#2f6b53', '#c9ffe4', '#f4fff9'], objects: false,
      params: { count: 3, radius: 0.17, rise: 3, spread: 1.05, stagger: 0.26, length: 1.6 },
      parts: { steam: { size: 1.35 }, hiss: { size: 1.2 } }, speed: 0.72,
    },
    dousedEmbers: {
      about: 'A sudden dense white steam cloud blooms off glowing coals as water quenches them.',
      colors: ['#ff8a45', '#3a1a14', '#ffc46b', '#f6f3ec'],
      params: { mold: 1, count: 8, radius: 0.17, rise: 2.8, spread: 1, stagger: 0.18, length: 1.5, depth: 1.32 },
      parts: { steam: { size: 1.75, density: 1.5 }, hiss: { size: 1.35 } }, speed: 0.76,
    },
  },
  build(fx) {
    const { count, radius, rise, spread, stagger, length, depth, mold } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(count * k));
    const die = mold > 0.5;
    const puffSize = radius * k / fx.look.chunk;
    const metalEnvelope = fade(0.08, 0.35);
    const flat = fx.look.solid > 0;
    fx.shape(quenchMetal, {
      name: 'metal', dur: 1.22, size: flat ? u => length * metalEnvelope(u) : length,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { depth, die: die ? 1 : 0, gleam: ramp(-0.7, 1.1, ease.out) },
      alpha: flat ? 1 : metalEnvelope, glow: 0,
    });
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = length * ((die ? 0 : 0.075) + (t - 0.5) * spread * (die ? 0.98 : 1.04));
      const at = 0.075 + (t + 0.12 * Math.sin(3 * Math.PI * t)) * stagger;
      const r = puffSize * (1.12 + 0.16 * Math.cos(4.5 * Math.PI * t));
      const drift = i % 2 ? 1 : -1;
      const from = { shape: 'point', at: [x, 0.014 * length * depth] } as const;
      // A close hiss at the contact point gives way to a rising scalloped cap.
      fx.sprites({
        name: 'hiss', at, from, sprite: 'puff', count: 3, life: [0.21, 0.34],
        size: [0.42*r, 0.7*r], aspect: [1.2, 1.8], rot: Math.PI / 2,
        speed: [0.18, 0.38], dir: Math.PI / 2, spread: 0.45, gravity: -rise,
        sizeOver: keys([0, 0.15], [0.3, 1], [1, 0]), alphaOver: fade(0.1, 0.58),
        color: ['accent', 'core', 'primary'], glow: 0.12,
      });
      fx.sprites({
        name: 'steam', at: at + 0.035, from, sprite: 'puff', count: 5, emit: 0.066,
        life: [0.45, 0.62], size: [0.67*r, 1.12*r], gravity: -rise, drag: 1.2,
        dir: Math.PI / 2 + drift * 0.22, spread: 0.82, speed: [0.26, 0.62],
        sizeOver: keys([0, 0.16], [0.3, 0.85], [0.63, 1.24], [1, 0.22]),
        alphaOver: fade(0.16, 0.53), color: ['primary', 'core', 'core', 'accent'], glow: 0,
      });
    }
    fx.sound('whoosh', { at: 0.075, volume: 0.24 });
  },
});
