import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { slimeBubble, slimePuddle, slimeStrings } from '../../shapes/slime.ts';

type Params = 'size' | 'wobble' | 'stringLength' | 'strings' | 'blobs' | 'bubbleSize' | 'lobes' | 'bounce';

// Total length: squashes twice, throws sticky strings, shivers, blows one bubble and shrinks cleanly by 1.5 s.
const DURATION = 1.5;

/** Shared builder for full and reduced-motion versions; `calm` removes double recoil, shake and fast fling. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const S = fx.p.size * k;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const wob = calm ? fx.p.wobble * 0.2 : fx.p.wobble;
  const lobes = Math.round(fx.p.lobes);
  const shine = 'core';

  // ---- 1. Sticky strings (drawn behind the puddle so tendrils pull cleanly out from its edge)
  const strCount = Math.round(fx.p.strings);
  if (strCount > 0) {
    const pullMaxU = S * fx.p.stringLength;
    const strInnerU = S * 0.44;
    const strOuter = strInnerU + pullMaxU + S * 0.28;
    const strQuad = strOuter / 0.78;
    const blobBase = (S * 0.175 * Math.sqrt(chunk)) / strQuad;
    const thickBase = (S * 0.098 * Math.sqrt(chunk)) / strQuad;
    // Gravity sag respects Styling.gravity (0 in a top-down zero-g game).
    const gravSag = Math.max(-0.5, Math.min(2, fx.look.gravity));
    fx.shape(slimeStrings, {
      name: 'strings', at: 0.03, dur: 0.6,
      size: (u) => (u > 0.95 ? 0 : strQuad),
      color: 'primary', color2: shine, glow: soft ? 0.28 : 0.1,
      p: {
        count: strCount,
        inner: strInnerU / strQuad,
        pull: (u) => (pullMaxU * (calm ? ease.outCubic(Math.min(1, u * 1.25)) : ease.outCubic(Math.min(1, u * 1.45)))) / strQuad,
        blob: (u) => blobBase * keys([0, 0.45], [0.16, 1.05], [0.7, 0.85], [0.95, 0])(u),
        thick: (u) => thickBase * keys([0, 1.15], [0.3, 0.92], [0.7, 0.55], [0.94, 0])(u),
        snap: keys([0, 0], [0.36, 0.92], [0.54, 1.28], [0.94, 2.15]),
        sag: (u) => (S * 0.28 * gravSag * u * u) / strQuad,
        halo: soft ? 0.45 : 0,
      },
    });
  }

  // ---- 2. Puddle (ground space): squashes flat with a double bounce, shivers, and slowly shrinks away by 1.5 s
  const puddleQuad = S * 1.9;
  const puddleStretch = (u: number): number => {
    if (calm) return keys([0, 0.55], [0.1, 1], [0.72, 1], [0.97, 0])(u);
    // Double stretch and recoil on impact (0..0.38 of puddle life), then steady hold while shivering, then slow shrink.
    const w = wob;
    return keys(
      [0, 0.45],
      [0.08, 1.04 + 0.18 * w],
      [0.16, 1.0 - 0.15 * w],
      [0.25, 1.02 + 0.11 * w],
      [0.34, 1.0 - 0.06 * w],
      [0.42, 1],
      [0.7, 0.98],
      [0.97, 0],
    )(u);
  };
  fx.shape(slimePuddle, {
    name: 'puddle', space: 'ground', dur: 1.46,
    size: (u) => (u > 0.97 ? 0 : puddleQuad),
    color: 'primary', color2: 'accent', color3: 'secondary', glow: soft ? 0.25 : 0.1,
    p: {
      radius: 0.56,
      lobes,
      lump: 0.17,
      stretch: puddleStretch,
      shiver: (u) => wob * keys([0, 1.6], [0.22, 1.2], [0.68, 0.9], [0.96, 0.2])(u),
      gloss: 0.92,
      halo: soft ? 0.48 : 0,
    },
  });

  // ---- 3. Impact squash (view space): upright jelly mound that slams flat and rebounds twice before melting in
  const b = calm ? fx.p.bounce * 0.3 : fx.p.bounce;
  const moundW = (u: number): number => {
    if (u > 0.92) return 0;
    const f = calm
      ? keys([0, 0.8], [0.3, 1.05], [0.75, 0.7], [0.92, 0])(u)
      : keys(
        [0, 0.72],
        [0.2, 1.15 + 0.16 * wob],
        [0.44, 0.74],
        [0.68, 1.04 + 0.08 * wob],
        [0.92, 0],
      )(u);
    return S * 1.22 * f;
  };
  const moundH = (u: number): number => {
    if (u > 0.92) return 0;
    const f = calm
      ? keys([0, 0.8], [0.3, 0.42], [0.75, 0.22], [0.92, 0])(u)
      : keys(
        [0, 1.08 * (0.65 + 0.35 * b)],
        [0.2, 0.36],
        [0.44, 0.76 + 0.36 * b],
        [0.68, 0.32],
        [0.92, 0],
      )(u);
    return S * 1.08 * f;
  };
  fx.shape(slimePuddle, {
    name: 'squash', dur: 0.36,
    pos: (u) => [0, moundH(u) * 0.24],
    size: [moundW, moundH],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: soft ? 0.22 : 0.1,
    p: {
      radius: 0.6,
      lobes: Math.max(3, lobes - 1),
      lump: 0.12,
      stretch: 1,
      shiver: (u) => wob * (1 - u),
      gloss: 0.95,
      halo: soft ? 0.4 : 0,
    },
  });

  // ---- 4. Thick flying blobs (sprites): plump sticky globs arcing outward under real gravity and wind
  const blobTotal = fx.p.blobs * n;
  const fling = calm ? 0.55 : 1;
  const gForce = 9.5;
  if (blobTotal > 0) {
    fx.sprites({
      name: 'blobs', sprite: 'mote', at: 0.02, count: Math.max(1, Math.round(blobTotal * 0.65)), emit: 0.05,
      life: [0.32, 0.66], from: { shape: 'ring', r: S * 0.6 },
      dir: Math.PI / 2, spread: 2.4, speed: [2.8 * S * fling, 6.2 * S * fling],
      drag: 2.2, gravity: gForce,
      size: [0.075 * k, 0.135 * k], aspect: [1.1, 1.5], rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.12, 1], [0.76, 0.88], [1, 0]),
      alphaOver: fade(0.05, 0.22),
      color: ['primary', 'primary', shine], glow: soft ? 0.45 : 0.1,
    });
    const speckCount = Math.round(blobTotal * 0.4);
    if (speckCount > 0) {
      fx.sprites({
        name: 'blobs', sprite: 'mote', at: 0.03, count: speckCount, emit: 0.06,
        life: [0.26, 0.56], from: { shape: 'ring', r: S * 0.64 },
        dir: Math.PI / 2, spread: 2.6, speed: [2.0 * S * fling, 4.8 * S * fling],
        drag: 2.4, gravity: gForce,
        size: [0.05 * k, 0.088 * k], sizeOver: fall(0.45), alphaOver: fade(0.05, 0.25),
        color: ['primary', 'primary', shine], glow: soft ? 0.5 : 0.1,
      });
    }
  }

  // ---- 5. One bubble blown by the shivering puddle, swelling taut and popping with a tiny spray
  if (fx.p.bubbleSize > 0.05) {
    const bubR = S * 0.48 * fx.p.bubbleSize;
    const bubQuad = bubR / 0.66;
    const bx = S * fx.rand.range(-0.2, 0.22);
    const by = S * fx.rand.range(0.06, 0.2);
    const popAt = 0.94;
    fx.shape(slimeBubble, {
      name: 'bubble', at: 0.44, dur: 0.54,
      pos: (u) => [bx, by + bubR * 0.3 * ease.outCubic(Math.min(1, u / 0.85))],
      size: (u) => (u > 0.96 ? 0 : bubQuad),
      color: 'primary', color2: shine, glow: soft ? 0.55 : 0.1,
      p: {
        radius: keys([0, 0.08], [0.22, 0.38], [0.54, 0.56], [0.78, 0.66], [0.86, 0.7], [1, 0.74]),
        pop: keys([0, 0], [0.84, 0], [0.96, 1]),
        halo: soft ? 0.58 : 0,
      },
    });
    // Tiny wet pop droplets when the bubble bursts.
    fx.sprites({
      name: 'bubble', sprite: 'mote', at: popAt - 0.02, count: Math.max(4, Math.round(7 * n)), emit: 0.02,
      life: [0.16, 0.3], from: { shape: 'ring', r: bubR * 0.75, at: [bx, by + bubR * 0.3] },
      speed: [1.5 * S, 3.4 * S], drag: 3.2, gravity: 7.5,
      size: [0.055 * k, 0.09 * k], sizeOver: fall(0.3), alphaOver: fade(0.05, 0.3),
      color: [shine, 'primary'], glow: soft ? 0.65 : 0.1,
    });
    fx.sound('pop', { at: popAt - 0.02, volume: 0.52, pitch: 1.32 });
  }

  // ---- 6. Light, camera feel and soft squishy sounds
  fx.light({
    name: 'light', dur: 0.75, color: 'primary', radius: 3.4 * S,
    intensity: keys([0, 0.9], [0.18, 0.75], [1, 0]),
  });
  if (!calm) {
    fx.feel({ shake: 0.14, zoom: 0.02 });
  }
  fx.sound('pop', { volume: 0.72, pitch: 0.72 });
  fx.sound('whoosh', { at: 0.02, volume: 0.28, pitch: 0.58 });
}

export default defineEffect({
  id: 'liquid.slime-splat',
  title: 'Slime splat',
  category: 'liquid',
  kind: 'deform',
  objects: [],
  use: 'A blob of thick goo or jelly lands or is struck: squashes flat with a double bounce, throws sticky strings that thin and snap, shivers, blows one bubble and shrinks away.',
  find: {
    en: ['slime splat', 'slime', 'goo', 'jelly', 'ooze', 'blob hit', 'sticky splat', 'slime hit', 'mucus'],
    zh: ['史莱姆飞溅', '史莱姆', '黏液', '果冻飞溅', '软泥'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  // At size 2.4 (with default stringLength 1.15) strings and blobs reach ~5.3; combined max reaches ~8.5 <= 7.2 x 1.3.
  extentMax: 7.2,
  params: {
    size: { default: 1.15, min: 0.5, max: 2.4, about: 'Radius of the slime puddle in units; 1.15 suits a character-sized slime.' },
    wobble: { default: 1, min: 0, max: 2, about: 'Strength of the double bounce and jelly shiver; 0 settles calmly without jiggling.' },
    stringLength: { default: 1.15, min: 0.35, max: 2.2, about: 'How far the sticky goo strings stretch out before thinning and snapping, as a multiple of size.' },
    strings: { default: 6, min: 0, max: 10, about: 'Number of stretching goo tendrils pulling out from the splat; 0 leaves none.' },
    blobs: { default: 14, min: 0, max: 36, about: 'Number of thick sticky droplets flung outward on impact; 0 for none.' },
    bubbleSize: { default: 1, min: 0, max: 1.8, about: 'Size of the bubble blown by the shivering puddle before it pops; 0 leaves out the bubble.' },
    lobes: { default: 5, min: 3, max: 8, about: 'Number of rounded organic lobes around the puddle edge; rounded to a whole number.' },
    bounce: { default: 1, min: 0.2, max: 2, about: 'How high the upright impact mound stretches and recoils on landing.' },
  },
  variants: {
    berry: {
      about: 'Thick magenta berry jam: chunky, extra-wobbly splat with short strings and a big glossy bubble.',
      colors: ['#ff3b9a', '#9c0d52', '#ffc2e0'],
      params: { wobble: 1.6, stringLength: 0.7, bubbleSize: 1.5, lobes: 6 },
    },
    toxic: {
      about: 'Bubbling electric-lime acid goo with long sticky strings and a heavy spray of flying blobs.',
      colors: ['#a8ff24', '#3b8200', '#f0ff99'],
      params: { stringLength: 1.9, strings: 9, blobs: 30, bubbleSize: 1.3 },
      pitch: 1.15,
    },
    tar: {
      about: 'Heavy dark-violet tar: thick, sluggish ooze with almost no wobble, few blobs and a slow pop.',
      colors: ['#6b3fa0', '#241142', '#bfa3e8'],
      params: { wobble: 0.2, bounce: 0.4, blobs: 6, stringLength: 1.5, bubbleSize: 1.2 },
      speed: 0.75, pitch: 0.65,
    },
    honey: {
      about: 'Warm golden syrup: wide, smooth-lobed puddle with long taffy strings and no bubble.',
      colors: ['#ffb824', '#b85c00', '#fff0a8'],
      params: { size: 1.45, lobes: 4, stringLength: 1.85, strings: 7, bubbleSize: 0 },
      parts: { bubble: { off: true } },
      speed: 0.85,
    },
    cheese: {
      about: 'Melted cheddar cheese: a warm orange-yellow splat that pulls ten long strands stretching far before they thin and snap, with a few stray globs and no bubble.',
      colors: ['#ff9f1c', '#b34a00', '#ffe29a'],
      params: { size: 1.0, lobes: 5, stringLength: 2.2, strings: 10, blobs: 6, bubbleSize: 0, wobble: 0.65, bounce: 0.65 },
      parts: { bubble: { off: true } },
      speed: 0.78,
      pitch: 0.9,
    },
    mini: {
      about: 'A small jelly drop: half-size splat with a few tiny blobs, short strings and a quick pop.',
      params: { size: 0.6, blobs: 6, strings: 4, stringLength: 0.7, bubbleSize: 0.7 },
      volume: 0.7, pitch: 1.35, shake: 0.4,
    },
    stretchedPop: {
      about: 'Glassy aqua slime pulled into long stretching tendrils, with one big bubble swelling and popping after the splat settles.',
      colors: ['#5ce1ff', '#1b5fa8', '#e8fbff'],
      params: { stringLength: 2.15, strings: 10, bubbleSize: 1.8, blobs: 6, wobble: 0.6, bounce: 0.75, lobes: 6 },
      speed: 0.74,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
