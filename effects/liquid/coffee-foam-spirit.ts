import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { coffeeBrew, coffeeCup, foamSpirit, frothBed } from '../../shapes/coffee-foam-spirit.ts';

type Params = 'cupWidth' | 'foam' | 'spiritSize' | 'rise' | 'flicker' | 'sway' | 'bubbles' | 'wisps';

const smooth = (t: number): number => ease.smooth(clamp01(t));

export default defineEffect({
  id: 'liquid.coffee-foam-spirit',
  title: 'Foam spirit above coffee',
  category: 'liquid',
  use: 'Play on a cup of coffee or a frothy drink to show a small flickering foam spirit rising out of the froth and popping into bubbles.',
  find: {
    en: [
      'flickering foam spirit above coffee',
      'coffee foam ghost',
      'frothy spirit rising from a cup',
      'coffee froth apparition',
      'little foam ghost in a drink',
      'latte foam spirit',
      'magical cup conjures a spirit',
    ],
    zh: ['咖啡泡沫精灵', '咖啡奶泡幽灵', '咖啡杯上的泡沫鬼魂', '奶泡精灵', '咖啡杯上飘起的幽灵'],
  },
  events: ['spawn', 'pickup.powerup'],
  timing: 'once',
  duration: 3,
  extent: 1.1,
  center: [0, 0.44],
  extentMax: 1.3,
  kind: 'bubbles',
  objects: ['cup', 'coffee'],
  elemental: true,
  params: {
    cupWidth: { default: 1, min: 0.8, max: 1.25, about: 'Width of the cup, saucer and coffee surface.' },
    foam: { default: 1, min: 0.55, max: 1.4, about: 'Size and height of the froth mound on the coffee.' },
    spiritSize: { default: 1, min: 0.65, max: 1.35, about: 'Size of the foam spirit, from its round head to its wispy tail.' },
    rise: { default: 1, min: 0.72, max: 1.35, about: 'How high the spirit floats above the coffee.' },
    flicker: { default: 1, min: 0, max: 1.2, about: 'How strongly the apparition flickers in size and wobbling outline; 0 holds it steady.' },
    sway: { default: 0.22, min: 0, max: 0.5, about: 'Sideways sway of the hovering spirit and its tail; 0 keeps it centred.' },
    bubbles: { default: 10, min: 0, max: 24, about: 'Foam bubbles that rise as it forms and burst when it pops; 0 for none.' },
    wisps: { default: 8, min: 0, max: 22, about: 'Vapour wisps per second drifting up from the froth; 0 for none.' },
  },
  variants: {
    espresso: {
      about: 'A narrow dark crema shot with a small sharp amber ghost and a quick shower of bubbles.',
      colors: ['#c47a3e', '#5b2a15', '#ffd27a', '#fff3d6'],
      params: { cupWidth: 0.84, foam: 0.78, spiritSize: 0.82, rise: 0.95, flicker: 1.15, sway: 0.12, bubbles: 14, wisps: 6 },
      speed: 1.1,
    },
    latte: {
      about: 'A wide milky cup with a big slow fluffy spirit and plenty of froth bubbles.',
      colors: ['#e9a06c', '#a0523f', '#ffcf8f', '#fff7e6'],
      params: { cupWidth: 1.16, foam: 1.3, spiritSize: 1.18, rise: 1.05, flicker: 0.5, sway: 0.16, bubbles: 21, wisps: 12 },
      speed: 0.82,
    },
    phantom: {
      about: 'An eerie tall teal spirit that sways widely and pops into a shower of green bubbles.',
      colors: ['#58e0c0', '#1d5f6b', '#b6ff7a', '#e8fff4'],
      params: { foam: 0.9, spiritSize: 1.22, rise: 1.28, flicker: 1.2, sway: 0.46, bubbles: 16, wisps: 20 },
    },
    mini: {
      about: 'A tiny quick cup with a small frisky spirit and a spray of bubbles.',
      colors: ['#6ec8f5', '#3a3f9c', '#ff9ecf', '#f4fbff'],
      params: { cupWidth: 0.8, foam: 0.8, spiritSize: 0.72, rise: 0.85, flicker: 1.1, sway: 0.3, bubbles: 22, wisps: 4 },
      scale: 0.85,
      speed: 1.25,
    },
    glassPop: {
      about: 'A tall narrow glass of iced coffee with cool glassy highlights, a calm small foam spirit and a dense shower of popping bubbles.',
      colors: ['#5ec4d8', '#3f2416', '#ffe2b0', '#f2fdff'],
      params: { cupWidth: 0.82, foam: 0.72, spiritSize: 0.66, rise: 1.18, flicker: 0.45, sway: 0.06, bubbles: 24, wisps: 0 },
      parts: { bubbles: { size: 1.25, density: 1.5 }, wisps: { off: true } },
      speed: 1.15,
    },
  },
  build(fx) {
    const { cupWidth, foam, spiritSize, rise, flicker, sway, bubbles, wisps } = fx.p as Record<Params, number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const D = fx.duration;
    const R = 0.68 * cupWidth * k;
    const S = 0.50 * spiritSize * k;
    const phase = fx.rand.range(0, TAU);
    const seed2 = fx.rand.next();
    const move = calm ? 0.22 : 1;
    const soft = fx.look.edge > 0.2;

    // Whole cup and froth grow in at the start and fold away at the end, so nothing lingers.
    const view = (u: number) => smooth(u / 0.09) * (1 - smooth((u - 0.87) / 0.11));
    const swell = keys([0, 0.24], [0.15, 0.72], [0.30, 1.0], [0.64, 0.94], [0.72, 0.60], [0.86, 0.30]);
    const emerge = (u: number) => ease.outCubic(clamp01((u - 0.10) / 0.28));
    const vanish = (u: number) => 1 - ease.inCubic(clamp01((u - 0.67) / 0.11));
    const env = (u: number) => emerge(u) * vanish(u);
    const beat = (u: number) => 0.5 + 0.30 * Math.sin(6.0 * TAU * u + phase) + 0.20 * Math.sin(9.5 * TAU * u + phase * 1.7 + 0.6);
    const flick = (u: number) => 1 + flicker * 0.30 * move * (2 * beat(u) - 1);
    const hoverY = 0.80 * rise * k;
    const spiritPos = (u: number): [number, number] => {
      const e = emerge(u);
      const bob = 0.045 * move * Math.sin(TAU * (u * 2.2 + seed2));
      const x = sway * 0.42 * k * move * Math.sin(TAU * (u * 1.35 + phase / TAU)) * e * vanish(u);
      return [x, 0.14 * k + (hoverY - 0.14 * k) * e + bob * e * vanish(u)];
    };

    // Cup and saucer, dark brew with crema, and the froth mound that feeds the apparition.
    fx.shape(coffeeCup, {
      name: 'cup', dur: D, size: u => R * view(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    });
    fx.shape(coffeeBrew, {
      name: 'coffee', dur: D, size: u => R * view(u),
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.08,
      p: { swirl: u => phase + u * (calm ? 1.2 : 4.0), crema: 1 },
    });
    fx.shape(frothBed, {
      name: 'foam', dur: D, size: u => R * view(u),
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.12,
      p: { swell: u => Math.min(1.3, swell(u) * foam), churn: u => phase + u * (calm ? 2.0 : 8.0), bub: 1 },
    });

    // Soft halo behind the spirit in soft styles; a crisp broken ring in flat styles.
    if (soft) {
      fx.shape(glow, {
        name: 'halo', dur: D, pos: spiritPos,
        size: u => S * 1.25 * env(u) * (0.85 + 0.18 * flicker * move * (2 * beat(u) - 1)),
        color: 'primary', color2: 'secondary', glow: 0.8,
        alpha: u => env(u) * (calm ? 0.55 : 0.78) * (0.65 + 0.35 * beat(u)),
        p: { radius: 1, power: 2.2 },
      });
    } else {
      fx.shape(ring, {
        name: 'halo', dur: D, pos: spiritPos,
        size: u => S * 1.28 * env(u) * (0.86 + 0.24 * flicker * move * (2 * beat(u) - 1)),
        color: 'accent', color2: 'primary', glow: 0.4,
        p: { radius: 0.70, width: 0.11, bloom: 0 },
      });
    }

    // The flickering apparition itself, rising out of the froth and popping away.
    fx.shape(foamSpirit, {
      name: 'spirit', dur: D, pos: spiritPos,
      size: u => S * env(u) * flick(u),
      rot: u => move * 0.08 * Math.sin(TAU * (u * 1.6 + seed2)) * env(u),
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.32,
      p: {
        phase: u => phase + u * (calm ? 2.2 : 6.2),
        sway: 0.62 * (calm ? 0.35 : 1),
        flicker: flicker * (calm ? 0.35 : 1),
        bub: 1,
      },
    });

    // Foam bubbles: a few lifting off as it forms, then the burst that scatters it.
    const bubbleTotal = bubbles * fx.intensity;
    fx.sprites({
      name: 'bubbles', sprite: 'mote', at: 0.10 * D, count: Math.round(bubbleTotal * 0.55), emit: 0.18,
      life: [0.42, 0.72],
      from: { shape: 'disc', r: 0.38 * R, at: [0, 0.04 * R] },
      dir: Math.PI / 2, spread: 1.7, speed: [0.30 * k, 0.85 * k],
      gravity: -0.38, drag: 0.9,
      wobble: { amp: 0.06 * move, freq: 1.4 },
      size: [0.065 * k, 0.145 * k],
      sizeOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
      alphaOver: fade(0.12, 0.35),
      color: ['core', 'primary', 'accent'], glow: 1,
    });
    fx.sprites({
      name: 'bubbles', sprite: 'mote', at: 0.705 * D, count: Math.round(bubbleTotal * 1.6), emit: 0.12,
      life: [0.38, 0.66],
      from: { shape: 'disc', r: 0.20, at: [0, 0.80 * rise * k] },
      speed: [0.45 * k, 0.95 * k],
      gravity: -0.32, drag: 2.2,
      wobble: { amp: 0.05 * move, freq: 1.8 },
      size: [0.068 * k, 0.16 * k],
      sizeOver: keys([0, 0], [0.12, 1.1], [0.68, 0.8], [1, 0]),
      alphaOver: fade(0.08, 0.35),
      color: ['core', 'primary', 'accent'], glow: 1,
    });

    // Vapour wisps breathing off the froth while the spirit hovers.
    fx.sprites({
      name: 'wisps', sprite: 'puff', at: 0.10 * D, dur: 1.95, rate: wisps * fx.intensity,
      life: [0.48, 0.78],
      from: { shape: 'disc', r: 0.34 * R, at: [0, 0.05 * R] },
      dir: Math.PI / 2, spread: 1.1, speed: [0.22 * k, 0.68 * k],
      gravity: -0.34, drag: 0.8,
      wobble: { amp: 0.05 * move, freq: 1.2 },
      size: [0.06 * k, 0.13 * k],
      sizeOver: keys([0, 0], [0.2, 1], [0.75, 0.8], [1, 0]),
      alphaOver: fade(0.16, 0.35),
      color: ['core', 'primary', 'secondary'], glow: 0.7,
    });

    fx.sound('bubble', { at: 0.10 * D, volume: 0.32, pitch: 0.92 });
    fx.sound('rise', { at: 0.13 * D, volume: 0.24, pitch: 1.18 });
    fx.sound('sparkle', { at: 0.36 * D, volume: 0.26, pitch: 1.05 });
    fx.sound('pop', { at: 0.705 * D, volume: 0.42, pitch: 0.86 });
    fx.feel({ at: 0.705 * D, shake: 0.07, zoom: 0.02 });
  },
});
