import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { songNote } from '../../shapes/song-note.ts';

export default defineEffect({
  id: 'smoke.quenched-note',
  title: 'Quenched musical note',
  category: 'smoke',
  use: 'Play at the source of a cancelled song as its glowing note goes out in a splash and curls of steam.',
  find: {
    en: ['glowing note quenched rising steam', 'extinguish a musical note', 'silenced song', 'hot note fizzles into vapor', 'douse the melody'],
    zh: ['发光音符熄灭升起蒸汽', '音符遇水冒气', '旋律中断', '熄灭的音符', '歌声消散'],
  },
  events: ['hit.miss'],
  timing: 'once', duration: 1.6, extent: 1.68, extentMax: 2.35, center: [0, 0.57],
  kind: 'vapour', objects: [], elemental: true,
  params: {
    size: { default: 1, min: 0.7, max: 1.23, about: 'Size of the hot note and its halo.' },
    quench: { default: 0.39, min: 0.24, max: 0.54, about: 'Seconds the note rings before the water strikes.' },
    radius: { default: 1.12, min: 0.72, max: 1.48, about: 'Reach of the splash and its flying beads.' },
    count: { default: 15, min: 6, max: 28, about: 'Number of puffs in the steam plume.' },
    rise: { default: 1.86, min: 1.2, max: 2.38, about: 'Height of the curling steam above the note.' },
    curl: { default: 0.16, min: 0.06, max: 0.28, about: 'Sideways bend of each steam thread.' },
    thickness: { default: 1, min: 0.64, max: 1.4, about: 'Fullness of the vapor and width of the threads.' },
  },
  variants: {
    staccato: { about: 'A clipped high note with a quick, tight splash for a missed beat.', speed: 1.35, params: { quench: 0.25, size: 0.74, radius: 0.8, count: 8, rise: 1.35 } },
    scalding: { about: 'A molten orange note erupts into a dense plume for a powerful interruption.', colors: ['#ff7826', '#c6324e', '#ffd569'], params: { size: 1.18, radius: 1.42, count: 26, thickness: 1.32, rise: 2.22 } },
    frost: { about: 'An icy blue note dies slowly in fine twisted mist without flying drops.', colors: ['#4ab8ef', '#485cd2', '#99ffea'], speed: 0.8, parts: { drops: { off: true } }, params: { quench: 0.52, thickness: 0.72, curl: 0.24 } },
    quietFade: {
      about: 'A dim grey note that softly shrinks and slips away on its own, with no splash, steam or pop, for a missed beat.',
      colors: ['#b7c4d1', '#74838f', '#eef3f7'], speed: 0.8, intensity: 0.72, glow: 0.5, light: 0.45,
      params: { size: 0.92, quench: 0.3 },
      parts: {
        halo: { opacity: 0.55, size: 0.85, glow: 0.45, saturation: 0.55, brightness: 0.92, speed: 0.35 },
        note: { speed: 0.28 },
        ripple: { off: true }, drops: { off: true }, steam: { off: true }, wisps: { off: true },
      },
      sounds: { pop: false, whoosh: false }, volume: 0.6,
    },
  },
  build(fx) {
    const { size, quench, radius, count, rise, curl, thickness } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const note = size * k;
    const splash = radius * k;
    const steamTime = fx.duration - quench - 0.08;
    const height = rise * k;
    const heat = quench + 0.08;
    const cut = quench / (quench + 0.23);
    const swell = keys([0, 0.42], [0.24, 1.07], [0.48, 0.98], [0.86, 1.06], [1, 0]);
    if (!flat) {
      fx.shape(glow, {
        name: 'halo', dur: heat, size: u => note * 1.38 * swell(u), color: 'primary', color2: 'accent',
        alpha: 0.69, glow: 0.86, p: { radius: 0.95, power: 1.8 },
      });
    }
    for (const angle of [0.3, 0.83, 2.55, 3.04, 3.53, 5.82]) {
      const ray = Math.cos(angle) < 0 ? 0.66 : 0.74;
      fx.ribbon({
        name: 'halo', dur: heat, segments: 4,
        path: (s, u) => {
          const r = note * (ray + 0.13 * u + 0.26 * s);
          return [r * Math.cos(angle), r * Math.sin(angle)];
        },
        width: u => note * 0.09 * Math.sin(Math.PI * u), taper: s => 1 - s * 0.85,
        color: ['primary', 'core'], glow: 0.64,
      });
    }
    fx.light({ name: 'halo', dur: heat, radius: 1.65 * note, color: 'primary', intensity: u => 0.68 * swell(u) });
    const noteScale = keys([0, 0.4], [0.18, 1.07], [0.33, 1], [cut, 1], [cut + 0.08, 0.86], [1, 0]);
    fx.shape(songNote, {
      name: 'note', dur: quench + 0.23, color: 'primary', color2: 'secondary', color3: 'core',
      size: u => note * noteScale(u),
      rot: u => 0.11 * Math.sin(5 * u) - 0.1, glow: 0.38, p: { pair: 0, weight: 1.12 },
    });
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'ripple', at: quench, dur: 0.36, segments: 32,
        path: (s, u) => {
          const a = (s - 0.5) * Math.PI * (1 - 0.62 * u ** 3);
          const r = splash * (0.12 + 0.86 * ease.outCubic(u));
          return [side * r * Math.cos(a), 0.25 * r * Math.sin(a) - 0.17 * note];
        },
        width: u => splash * 0.093 * (1 - u * u), taper: s => Math.sin(Math.PI * s) ** 0.45,
        color: ['accent', 'core', 'accent'], glow: 0.32,
      });
      fx.sprites({
        name: 'drops', at: quench, emit: 0.085, count: 7 * fx.intensity, life: [0.25, 0.47],
        from: { shape: 'disc', r: 0.13 * note, at: [0, -0.17 * note] },
        sprite: 'spark', dir: Math.PI / 2 - side * 0.95, spread: 0.86, speed: [2.1 * splash, 3.85 * splash],
        gravity: 10 * splash, drag: 1.6, size: [0.044 * k, 0.085 * k], aspect: [1.2, 2.15],
        sizeOver: keys([0, 0.45], [0.16, 1], [0.58, 0.82], [1, 0]), color: ['core', 'accent', 'secondary'], glow: 0.35,
      });
    }
    const puff = k * thickness * (flat ? 0.125 : 0.265);
    fx.sprites({
      name: 'steam', sprite: 'puff', at: quench + 0.02, count: count * fx.intensity, emit: steamTime * 0.33,
      from: { shape: 'box', w: 0.51 * note, h: 0.17 * note }, life: [steamTime * 0.46, steamTime * 0.66],
      dir: Math.PI / 2, spread: 0.86, speed: [0.55 * height / steamTime, 1.06 * height / steamTime],
      gravity: -2.35 * height / (steamTime * steamTime), drag: 1.2, wobble: { amp: curl * k, freq: 1.04 },
      size: [0.58 * puff, puff], sizeOver: keys([0, 0.1], [0.26, 0.91], [0.61, 1.32], [0.82, 0.97], [1, 0]),
      alpha: flat ? 1 : 0.56, alphaOver: flat ? 1 : fade(0.21, 0.5), spin: [-1.4, 1.4], rot: [0, 6.28],
      color: ['accent', 'core', 'accent'], glow: 0.12,
    });
    for (const lane of [-1, 0, 1]) {
      const offset = fx.rand.range(-0.32, 0.32) + lane * 2.1;
      const life = steamTime * (lane === 0 ? 0.96 : 0.81);
      const h = height * (lane === 0 ? 1 : 0.77) * fx.look.gravity;
      fx.ribbon({
        name: 'wisps', at: quench + (lane + 1) * 0.042, dur: life, segments: 32,
        path: (s, u) => {
          const x = lane * note * (0.22 + 0.36 * s) + curl * k * Math.sin(10 * s - 3.1 * u + offset);
          return [x + 0.5 * fx.look.wind * (s * life) ** 2, s * h];
        },
        head: ramp(0.02, 1, ease.outCubic), tail: u => u ** 2.6,
        width: u => (lane === 0 ? 0.16 : 0.115) * thickness * k * Math.sin(Math.PI * u),
        taper: s => 0.18 + 0.82 * Math.sin(Math.PI * s), color: ['secondary', 'accent', 'core'], glow: 0.22,
      });
    }
    fx.sound('sparkle', { volume: 0.48, pitch: 1.15 });
    fx.sound('pop', { at: quench, volume: 0.54, pitch: 0.74 });
    fx.sound('whoosh', { at: quench + 0.04, volume: 0.26, pitch: 1.55 });
  },
});
