import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { tuftedRug } from '../../shapes/tufted-rug.ts';
import { emberCinder, emberLight } from '../../shapes/ember-on-rug.ts';

type Controls = 'emberSize' | 'rugWidth' | 'rugDepth' | 'poolSize' | 'hold' | 'falloff' | 'flicker' | 'sparks' | 'smoke';

/** Last share of the play over which the rug, glow and ember close away. */
const CLOSE_FROM = 0.86;

export default defineEffect({
  id: 'ambient.ember-on-rug',
  title: 'Ember dimming on a rug',
  category: 'ambient',
  use: 'Place at the centre of a rug where a stray ember has landed and its orange glow slowly cools in the pile.',
  find: {
    en: [
      'orange ember dimming on rug',
      'ember cooling on a rug',
      'glowing coal dimming on carpet',
      'smoldering cinder on a woven mat',
      'fading ember light on rug',
    ],
    zh: ['地毯上逐渐变暗的橙色余烬', '地毯上的炭火余烬渐灭', '余烬在地毯上冷却变暗', '橙色火星在地毯上熄暗'],
  },
  events: ['land'],
  timing: 'once',
  duration: 3.2,
  extent: 2.2,
  extentMax: 2.5,
  center: [0, 0.45],
  elemental: true,
  kind: 'glow',
  objects: ['rug'],
  params: {
    emberSize: { default: 0.4, min: 0.24, max: 0.56, about: 'Half-width of the charred ember lump in units.' },
    rugWidth: { default: 2, min: 1.4, max: 2.55, about: 'Half-width of the woven rug including its tassels.' },
    rugDepth: { default: 0.55, min: 0.4, max: 0.72, about: 'Front-to-back half-depth of the rug in perspective.' },
    poolSize: { default: 1.05, min: 0.55, max: 1.65, about: 'Half-width of the pool of light the ember throws on the rug.' },
    hold: { default: 0.1, min: 0, max: 0.35, about: 'Share of the play the ember holds full heat before it starts to cool; 0 starts dimming at once.' },
    falloff: { default: 1.45, min: 0.75, max: 2.5, about: 'How steeply the ember loses its heat after the hold.' },
    flicker: { default: 0.35, min: 0, max: 1, about: 'How strongly the glow gutters while it cools; 0 holds a steady light.' },
    sparks: { default: 16, min: 4, max: 34, about: 'Number of tiny sparks that lift off the ember and die.' },
    smoke: { default: 0.55, min: 0, max: 1, about: 'Thickness of the rising smoke wisps; 0 for none.' },
  },
  variants: {
    hearthCoal: {
      about: 'A big orange ember smoulders slowly on a broad rug under heavy smoke and a wide pool of light.',
      colors: ['#ff9a2e', '#c43a14', '#ffc84a', '#fff4c0'],
      params: { emberSize: 0.47, rugWidth: 2.3, poolSize: 1.35, hold: 0.2, falloff: 1.1, smoke: 1, sparks: 8, flicker: 0.25 },
    },
    blueCoal: {
      about: 'A cold blue ember flickers sharply on a slate rug and throws many small sparks as it dims fast.',
      colors: ['#79c8ff', '#243a8c', '#b9ecff', '#f2fbff'],
      params: { emberSize: 0.34, poolSize: 0.85, hold: 0.04, falloff: 2.2, sparks: 26, smoke: 0.15, flicker: 0.75 },
      speed: 1.15,
    },
    runnerRug: {
      about: 'A narrow hallway runner holds a small, tucked ember that dies in a weak pool of light.',
      colors: ['#ffb37a', '#5c3b3b', '#d9c7a8', '#fff6e6'],
      params: { emberSize: 0.28, rugWidth: 2.5, rugDepth: 0.4, poolSize: 0.7, hold: 0.03, falloff: 1.9, sparks: 6, smoke: 0.35, flicker: 0.1 },
    },
    lastGlow: {
      about: 'A tiny guttering ember barely lights the rug before its thin smoke slips away.',
      colors: ['#ffcf7a', '#7b3b2a', '#ff9d4d', '#fff6da'],
      params: { emberSize: 0.26, poolSize: 0.68, hold: 0.28, falloff: 0.9, sparks: 5, smoke: 0.2, flicker: 0.92 },
    },
  },
  build(fx) {
    const { emberSize, rugWidth, rugDepth, poolSize, hold, falloff, flicker, sparks, smoke } = fx.p as Record<Controls, number>;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const k = Math.sqrt(fx.intensity);
    const D = fx.duration;
    const phase = fx.rand.angle();
    const yarn = fx.rand.next();
    const emberPos: [number, number] = [fx.rand.range(-0.05, 0.05), fx.rand.range(-0.01, 0.03)];
    const emberR = emberSize * k;

    // Heat starts at 1 after `hold` of the play and reaches 0 at CLOSE_FROM, then the scene closes away.
    const cool = (u: number) => clamp01((u - hold) / Math.max(0.08, CLOSE_FROM - hold));
    const rest = (u: number) => Math.pow(1 - cool(u), falloff);
    const flickerAt = (u: number) => {
      if (flicker <= 0) return 1;
      const t = u * D;
      const f = 0.58 * Math.sin(t * 9.1 + phase) + 0.42 * Math.sin(t * 15.7 + phase * 1.9 + 0.8);
      return Math.max(0.18, 1 + flicker * 0.4 * f);
    };
    const heat = (u: number) => Math.min(1, rest(u) * flickerAt(u));
    const close = (u: number) => ease.smooth(clamp01((0.965 - u) / 0.105));
    const poolScale = (u: number) => rest(u) * (0.94 + 0.06 * flickerAt(u));

    // ---- The woven rug the ember lies on, drawn first as the backdrop it burns into.
    fx.shape(tuftedRug, {
      name: 'rug',
      size: [rugWidth, rugDepth],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: close,
      p: { yarn, nap: 0.05 },
    });

    // ---- The warm pool of light the ember throws onto the pile, shrinking and cooling with it.
    fx.shape(emberLight, {
      name: 'glow', pos: emberPos,
      size: [u => poolSize * k * poolScale(u), u => poolSize * 0.36 * k * poolScale(u)],
      color: 'secondary', color2: 'primary', color3: 'core',
      alpha: flat ? close : (u: number) => clamp01(rest(u) * flickerAt(u)) * close(u),
      glow: 0.3,
      p: { power: 1.6 },
    });
    // Soft styles also get a round halo above the pool; flat styles draw only their solid marks.
    if (!flat) {
      fx.shape(glow, {
        name: 'glow', pos: emberPos,
        size: [
          u => (poolSize * 0.55 + emberR * 0.5) * (0.35 + 0.65 * rest(u)),
          u => (poolSize * 0.38 + emberR * 0.5) * (0.35 + 0.65 * rest(u)),
        ],
        color: 'primary', color2: 'accent',
        alpha: (u: number) => clamp01(rest(u) * flickerAt(u)) * 0.22 * close(u),
        glow: 0.9,
        p: { radius: 1, power: 1.8 },
      });
    }

    // ---- Thin smoke curling up from the hot coal while it still has heat to give.
    const smokeCount = smoke > 0 ? Math.max(1, Math.round(26 * smoke * fx.intensity)) : 0;
    if (smokeCount > 0) {
      fx.sprites({
        name: 'smoke', sprite: 'puff',
        count: smokeCount, at: 0.06, emit: 1.6,
        life: [0.8, 1.15],
        from: { shape: 'disc', at: emberPos, r: emberR * 0.4 },
        dir: Math.PI / 2, spread: 0.7,
        speed: [0.28, 0.65],
        gravity: -0.85, drag: 0.8,
        size: [0.13 * (0.8 + 0.4 * smoke) * k, 0.24 * (0.8 + 0.4 * smoke) * k],
        sizeOver: keys([0, 0.45], [0.2, 1], [1, 0]),
        aspect: [1.05, 1.5],
        rot: [0, TAU], spin: [-0.6, 0.6],
        color: ['primary', 'secondary'],
        alpha: flat ? 1 : 0.6,
        alphaOver: pix ? undefined : keys([0, 0], [0.14, 1], [0.5, 0.72], [1, 0]),
        glow: 0.35,
        wobble: { amp: 0.05, freq: 1.4 },
      });
    }

    // ---- The charred ember itself: fracture veins glow hot and cool to a dull crust.
    fx.shape(emberCinder, {
      name: 'ember', pos: emberPos,
      size: u => emberR * (0.93 + 0.07 * rest(u)),
      color: 'primary', color2: 'secondary', color3: 'core',
      alpha: close,
      glow: 0.1,
      p: { heat },
    });

    // ---- Tiny sparks lifting off the ember early on, cooling and vanishing.
    fx.sprites({
      name: 'sparks', sprite: 'spark',
      count: Math.round(sparks * fx.intensity), at: 0.06, emit: 1.35,
      life: [0.5, 1.1],
      from: { shape: 'disc', at: emberPos, r: emberR * 0.55 },
      dir: Math.PI / 2, spread: 1.9,
      speed: [0.35, 1.05],
      gravity: -1.3, drag: 1.8,
      size: [0.06 * k, 0.11 * k],
      sizeOver: keys([0, 0.18], [0.14, 1], [0.7, 0.58], [1, 0]),
      aspect: [1, 1.5],
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: pix ? undefined : keys([0, 0], [0.08, 1], [0.6, 0.8], [1, 0]),
      glow: 1,
    });

    fx.sound('fire', { volume: 0.16, pitch: 0.85 });
  },
});
