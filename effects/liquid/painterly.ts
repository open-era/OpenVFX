import { defineEffect, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { impastoGloss, impastoPaint } from '../../shapes/liquid-impasto.ts';

/** One slide of the lamp across the paint. 3 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 3;
const RELEASE = 0.7;
/** The quad is this many units of half-width per unit of `panelSize`; the daub fills 0.84 of it. */
const QUAD = 2.3;

export default defineEffect({
  id: 'liquid.painterly',
  title: 'Oil paint catching light',
  category: 'liquid',
  kind: 'sweep',
  objects: [],
  use: 'A painterly backdrop, a title card or an item made of thick oil paint: play it on the spot where the paint should sit and stop it when the scene ends.',
  find: {
    en: ['oil paint', 'impasto', 'painterly', 'thick paint ridges', 'brush strokes lit by a lamp', 'paint texture light', 'canvas relief', 'specular paint', 'painting highlight'],
    zh: ['油画', '厚涂', '笔触', '油画高光', '油彩质感', '画布光泽'],
  },
  events: ['objective', 'ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.5,
  extent: 2.9,
  extentMax: 4.7,
  source: 'painterly/ridge-catch-light',
  params: {
    panelSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the daub of paint, as a share of the usual size.' },
    ridgeHeight: { default: 1, min: 0.3, max: 1.6, about: 'How tall the brushed ridges stand: 0.3 a smooth coat, 1.6 thick palette-knife ridges.' },
    lightAngle: { default: 0.25, min: -0.8, max: 0.8, about: 'Which way the lamp slides across the paint, in radians: 0 level, positive up to the right.' },
    gloss: { default: 0.8, min: 0.2, max: 1.5, about: 'How sharp and bright the glints on the crests are: 0.2 matt, 1.5 wet and hard.' },
    ridgeCount: { default: 8, min: 4, max: 14, about: 'Brush strokes across the daub.' },
    brushAngle: { default: 0.2, min: -0.7, max: 0.7, about: 'The slant of the brush strokes in radians: 0 runs level.' },
    strokeWave: { default: 0.6, min: 0, max: 1.5, about: 'How much the strokes wander and curve; 0 for ruler-straight strokes.' },
    troughShade: { default: 0.65, min: 0.2, max: 1, about: 'How dark the troughs between the ridges lie: 0.2 pale, 1 nearly black.' },
    lampReach: { default: 1, min: 0.5, max: 1.8, about: 'How far the lamp\'s light carries over the paint.' },
    flecks: { default: 6, min: 0, max: 24, about: 'Chips of dry paint shaken loose per second; 0 for none.' },
  },
  variants: {
    wet: {
      about: 'Fresh wet oil: tall ridges, hard bright glints and a cool bluish lamp.',
      colors: ['#2a6f97', '#0b2a4a', '#ffd89c', '#ffffff'], params: { gloss: 1.5, ridgeHeight: 1.4, troughShade: 0.85 },
    },
    matt: {
      about: 'Dry gouache: a soft pale coat with low ridges and a faint lamp.',
      colors: ['#d9a47a', '#8a5a44', '#fff0c8', '#fff8e6'], params: { gloss: 0.2, ridgeHeight: 0.4, troughShade: 0.3, lampReach: 1.6 }, parts: { flecks: { off: true } },
    },
    knife: {
      about: 'A palette-knife slab: few, thick, straight ridges and flakes breaking off.',
      params: { ridgeCount: 5, ridgeHeight: 1.6, strokeWave: 0, flecks: 18, brushAngle: -0.4 },
    },
    candle: {
      about: 'A dim candle low across the paint: a tight warm pool, a hard raking light and deep shadows.',
      colors: ['#8c4a2a', '#2a1410', '#ff9a3c', '#ffe9b0'], params: { lampReach: 0.5, lightAngle: -0.6, troughShade: 1, gloss: 1.1 },
    },
    seatSheen: {
      about: 'A pale reflection slides across the padded ribs of a glossy seat.',
      colors: ['#743121', '#2b1212', '#fff5e3', '#fffaf0'],
      params: { ridgeCount: 6, ridgeHeight: 0.8, brushAngle: 0, strokeWave: 0, lightAngle: -0.35, lampReach: 1.15, gloss: 1.25 },
      parts: { flecks: { off: true }, lamp: { off: true }, glints: { off: true } },
    },
    wetCopperSweep: {
      about: 'A bright wet sheen sweeps across finely brushed copper.',
      colors: ['#c76d49', '#9a482d', '#ffbf92', '#fff6e9'],
      glow: 0.25,
      params: { ridgeCount: 14, ridgeHeight: 0.3, brushAngle: -0.12, strokeWave: 0.08, lightAngle: -0.55, lampReach: 1.48, gloss: 1.5, troughShade: 0.2 },
      parts: { flecks: { off: true }, lamp: { off: true } },
    },
    wavyReflection: {
      about: 'A wavy reflection sweeps across the brush strokes of glossy red paint.',
      colors: ['#c51535', '#760d29', '#ffcfb8', '#fff6e9'],
      glow: 0.2,
      params: { ridgeCount: 7, ridgeHeight: 0.72, brushAngle: -0.24, strokeWave: 1.5, lightAngle: -0.4, lampReach: 1.4, gloss: 0.9, troughShade: 0.25 },
      parts: { flecks: { off: true }, lamp: { off: true } },
    },
    watercolor: {
      about: 'A pale blue watercolor wash with fine brush grain that catches the light softly.',
      colors: ['#4298e2', '#1f6fae', '#dcefff', '#ffffff'],
      glow: 0.15,
      params: { ridgeCount: 14, ridgeHeight: 0.3, brushAngle: 0.05, strokeWave: 0.16, troughShade: 0.2, lampReach: 1.6, gloss: 0.6 },
      parts: { flecks: { off: true }, lamp: { off: true } },
    },
  },
  build(fx) {
    const { panelSize: S, lightAngle: a, brushAngle, ridgeCount, strokeWave, ridgeHeight, troughShade, lampReach, gloss, flecks } =
      fx.p as Record<'panelSize' | 'lightAngle' | 'brushAngle' | 'ridgeCount' | 'strokeWave' | 'ridgeHeight' | 'troughShade' | 'lampReach' | 'gloss' | 'flecks', number>;
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const height = QUAD * S * ridgeHeight * fx.rand.range(0.055, 0.065);
    // The lamp rides in the paint's own -1..1, from the left edge to the right along its angle, above the middle.
    const sweep = (u: number): number => -1.25 + 2.5 * u;
    const lamp = {
      lx: (u: number): number => sweep(u) * Math.cos(a),
      ly: (u: number): number => 0.25 + sweep(u) * Math.sin(a) + 0.4,
      // Dark at both ends of the slide, so the loop joins without a jump.
      on: (u: number): number => Math.sin(Math.PI * u) ** 0.8,
    };
    const paint = {
      angle: brushAngle, ridges: ridgeCount, wave: strokeWave, relief: ridgeHeight, shade: troughShade,
      reach: lampReach, gloss, ...lamp,
    };
    const shrink = { size: keys([0, 1], [0.8, 1], [1, 0]) };

    for (const level of [0, 0.2, 0.4, 0.6, 0.8]) {
      fx.shape(impastoPaint, {
        name: 'paint', size: QUAD * S, color: 'primary', color2: 'secondary', color3: 'accent', glow: level === 0 ? 0.2 : 0,
        facing: 'upright', pos: [0, 0, level * height], p: { ...paint, level }, close: shrink,
      });
    }

    fx.shape(impastoGloss, {
      name: 'glints', size: QUAD * S, color: 'accent', color2: 'core', color3: 'accent', glow: 0.6,
      facing: 'upright', pos: [0, 0, height * 0.83], p: paint, close: shrink,
    });

    // A soft pool of the lamp's warmth that travels with it; flat themes have no soft light, so only the glints show.
    if (!flat) {
      fx.shape(glow, {
        name: 'lamp', facing: 'upright', pos: (u) => [1.9 * S * lamp.lx(u), 1.33 * S * Math.max(-0.6, Math.min(0.8, lamp.ly(u))), height], size: 0.6 * S * lampReach + 0.25, color: 'accent', color2: 'core', glow: 1,
        alpha: (u) => 0.45 * lamp.on(u), p: { power: 1.8 }, close: { size: keys([0, 1], [0.6, 0.5], [1, 0]), alpha: fade(0, 0.6) },
      });
    }

    // Chips of dry paint shaken loose: they fall, so a game's gravity and wind reach them.
    fx.sprites({
      name: 'flecks', sprite: 'shard', rate: flecks * n, life: [0.8, 1.5],
      depthOffset: p => height + S * p.u * (0.12 + 0.62 * p.r[3]),
      from: { shape: 'box', w: 1.7 * S, h: 1.1 * S }, dir: Math.PI / 2, spread: 2.4, speed: [0.3, 1.1], gravity: 2.4, drag: 0.4,
      size: [0.05, 0.1], sizeOver: keys([0, 0], [0.12, 1], [0.7, 0.9], [1, 0]), alphaOver: flat ? undefined : fade(0.1, 0.3), rot: [-3, 3], spin: [-4, 4],
      color: ['primary', 'secondary', 'accent'], glow: 0.2, close: { size: keys([0, 1], [0.35, 0]) },
    });

    fx.light({ name: 'lamp', pos: [0, 0.5 * S], color: 'accent', intensity: (u) => 0.2 + 0.4 * lamp.on(u), radius: 3.5 * S + 1 });

    fx.sound('rise', { volume: 0.25 });
    fx.sound('sweep', { when: 'stop', volume: 0.3 });
  },
});

