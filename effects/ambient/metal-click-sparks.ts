import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'ambient.metal-click-sparks',
  title: 'Metal click sparks',
  category: 'ambient',
  use: 'Place at a latch, clasp, lighter or clamp as the metal clicks: a few tiny sparks jump off the contact point.',
  find: {
    en: ['tiny metal click sparks', 'small sparks when metal clicks', 'metal clamp snapping with sparks', 'little sparks on a metal snap', 'clasp snap sparkle'],
    zh: ['金属咔哒小火花', '金属扣合迸出火星', '夹子扣紧火花'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 0.6,
  extent: 1.1,
  extentMax: 1.6,
  kind: 'spray',
  objects: [],
  params: {
    amount: { default: 9, min: 3, max: 18, about: 'How many tiny sparks jump off the contact.' },
    reach: { default: 5.5, min: 3, max: 9, about: 'How fast the sparks leave, so how far they fly.' },
    length: { default: 3.4, min: 1.5, max: 5.5, about: 'How stretched each spark streak is.' },
    fan: { default: 1.9, min: 0.5, max: 3.1, about: 'Spread angle of the spark fan in radians.' },
    glint: { default: 0.32, min: 0.12, max: 0.5, about: 'Size of the bright cross glint at the contact. 0.12 is a pin prick.' },
    linger: { default: 0.34, min: 0.18, max: 0.5, about: 'Seconds the longest spark stays alive.' },
    embers: { default: 6, min: 0, max: 10, about: 'Slow hot bits that drop after the click. 0 for none.' },
    snaps: { default: 1, min: 1, max: 3, about: 'Number of clicks in a row, 1 to 3.' },
  },
  variants: {
    clampSnap: {
      about: 'A metal clamp snapping shut: a bigger, wider fan of sparks with a hard second click.',
      colors: ['#ffc65a', '#c4501c', '#fff1b0', '#ffffff'], scale: 1.25,
      params: { amount: 15, reach: 7.2, length: 4.6, fan: 2.6, snaps: 2, embers: 7 },
    },
    clasp: {
      about: 'A small jewelry clasp: a small glint and a few fine blue-silver sparks.',
      colors: ['#3d86e0', '#1c3f8a', '#8cc2ff', '#ffffff'], scale: 1,
      params: { amount: 7, reach: 3.8, length: 2.2, glint: 0.36, linger: 0.38, embers: 3 },
    },
    lighter: {
      about: 'A flint lighter: slow orange sparks that drop and fall.',
      colors: ['#ff9a2e', '#8a2a10', '#ffd56a', '#fff6c8'], speed: 0.85,
      params: { amount: 12, reach: 4, fan: 1.2, linger: 0.5, embers: 9, glint: 0.2 },
    },
    bellRim: {
      about: 'A small glint on the bell rim sheds a shower of falling gold sparks.',
      colors: ['#ffcf62', '#f47a20', '#ffe58a', '#fffde8'], speed: 0.72, scale: 1.3, intensity: 1.4,
      params: { reach: 5.1, glint: 0.13, linger: 0.45, embers: 10 },
      parts: { sparks: { off: true }, embers: { size: 0.96 } },
    },
    gasketRim: {
      about: 'A metal gasket compressing: a broad bright steel glint hugs the rim with only a few short sparks.',
      colors: ['#4f7da3', '#d8eeff', '#a9d4f2', '#ffffff'], speed: 0.68, scale: 1.05, intensity: 1.1, glow: 1.45,
      params: { amount: 4, reach: 3.2, length: 2.1, fan: 1.1, glint: 0.5, linger: 0.42, embers: 0 },
      parts: { glint: { size: 1.55 } },
    },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const clicks = Math.round(p.snaps);
    const gap = 0.11;
    const per = Math.ceil(p.amount * fx.intensity / clicks);
    const out = p.linger / 0.5;
    for (let c = 0; c < clicks; c++) {
      const t = c * gap;
      const last = c === clicks - 1;
      fx.shape(ring, {
        name: 'glint', at: t, dur: 0.2, size: p.glint * 2.4 * k, color: 'secondary', color2: 'primary', glow: 0.9,
        alpha: keys([0, 1], [0.35, 0.7], [1, 0]),
        p: { radius: u => 0.05 + 0.45 * ease.outCubic(u), width: u => 0.4 * (1 - u) + 0.03 },
      });
      fx.sprites({
        name: 'glint', at: t, sprite: 'flare', count: 1, life: 0.12, speed: 0, size: p.glint * 0.55, aspect: 1,
        sizeOver: keys([0, 0.5], [0.25, 1.2], [1, 0]), color: ['core', 'accent'], glow: 1,
      });
      fx.sprites({
        name: 'sparks', at: t, sprite: 'spark', count: per, life: [0.12 * out, p.linger * (last ? 1 : 0.6)],
        dir: Math.PI / 2 + (c % 2 ? 0.25 : -0.25), spread: p.fan, speed: [p.reach * 0.35, p.reach], drag: 2.6,
        gravity: 5, size: [0.07, 0.11], aspect: [p.length * 0.6, p.length], sizeOver: fall(0.15),
        color: ['primary', 'secondary', 'accent'], glow: 1,
      });
      fx.sound('hit', { at: t, pitch: 1.8 + 0.15 * c, volume: 0.3 });
    }
    if (p.embers >= 1) {
      fx.sprites({
        name: 'embers', at: 0.03, sprite: 'mote', count: Math.round(p.embers * fx.intensity), life: [0.3, 0.3 + p.linger],
        dir: Math.PI / 2, spread: 2.6, speed: [0.8, p.reach * 0.3], drag: 3, gravity: 9,
        size: [0.06, 0.1], sizeOver: fall(0.2), color: ['accent', 'secondary'], glow: 0.9,
      });
    }
  },
});
