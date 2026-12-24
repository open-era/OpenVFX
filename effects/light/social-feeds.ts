import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { glowCard } from '../../shapes/light-card.ts';
import { solidRing } from '../../shapes/solid.ts';

const TAU = Math.PI * 2;
const DURATION = 1.5;
// How hard the petals slow: they glide out and nearly rest by the end of their life.
const DRAG = 3;
// Half-size of a card at cardSize 1, in units. Petals reach less than half the height by default, so they fade
// well before the card's edge.
const CARD_W = 1.5;
const CARD_H = 1;
// The roles the petals take in turn, so every colour of a game's list shows.
const PAINT: readonly Role[] = ['primary', 'secondary', 'accent'];

export default defineEffect({
  id: 'light.social-feeds',
  title: 'Petal ring',
  category: 'light',
  kind: 'rings',
  objects: ['card'],
  use: 'A tap, like or approval on a card or button: a ring of petals opens from the touch point and fades before the card edge.',
  find: {
    en: ['petal ring', 'like burst', 'tap burst', 'petals', 'flower burst', 'social like', 'heart tap', 'approval', 'favourite', 'card tap', 'blossom'],
    zh: ['花瓣环', '点赞特效', '点击爆发', '花瓣', '喜欢', '卡片点击'],
  },
  events: ['ui.confirm', 'ui.select', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  // At cardSize 1.4 the card reaches 2.1 and its halo a little more; petals at their widest reach 1.5 and a bit more.
  extentMax: 2.9,
  params: {
    petals: { default: 12, min: 6, max: 24, about: 'Petals in the ring. Rounded to a whole number.' },
    burstRadius: { default: 0.8, min: 0.4, max: 1.5, about: 'How far the petals open from the touch point, in units; the card is one unit tall each way.' },
    petalSize: { default: 1, min: 0.6, max: 1.7, about: 'Size of each petal.' },
    fadeSpeed: { default: 1, min: 0.6, max: 2, about: 'How quickly the petals fade: 0.6 lingers, 2 is gone in a flash. They open the same distance either way.' },
    twist: { default: 0.5, min: -1.5, max: 1.5, about: 'How far the ring turns as it opens, in radians a second; negative turns it the other way, 0 opens straight out.' },
    flutter: { default: 0.6, min: 0, max: 1.5, about: 'How much each petal sways and tumbles as it travels; 0 for none.' },
    glints: { default: 10, min: 0, max: 24, about: 'Small stars that flash as the petals catch the light; 0 for none.' },
    cardSize: { default: 1, min: 0.6, max: 1.4, about: 'Size of the glowing card the tap lands on.' },
  },
  variants: {
    blossom: {
      about: 'A full pink blossom: twice the petals, big and slow, opening wide with a gentle twist.',
      colors: ['#ff6fae', '#ff9ec7', '#fff0f6'], params: { petals: 20, burstRadius: 1.1, petalSize: 1.4, fadeSpeed: 0.7, twist: 0.9 },
    },
    confetti: {
      about: 'A quick celebratory pop: small gold and teal petals, a fast fade and a rain of glints.',
      colors: ['#ffc933', '#21d4c0', '#fff6c9'], params: { petals: 16, petalSize: 0.7, fadeSpeed: 1.8, flutter: 1.5, glints: 22 },
    },
    quiet: {
      about: 'A quiet acknowledgement: a few small petals and no glints.',
      scale: 0.9, params: { petals: 8, petalSize: 0.9, glints: 0, burstRadius: 0.6 },
    },
    spin: {
      about: 'A spinning wheel of petals that sweeps round as it opens, with no card behind.',
      params: { twist: 1.5, flutter: 0, petals: 18, burstRadius: 1.1 }, parts: { card: { off: true } },
    },
    violetInk: {
      about: 'Violet ink spots: broad slow petals soaked in deep violet with bright lilac spots edging them, and no card behind.',
      colors: ['#8a2be2', '#4b0082', '#e6ccff'],
      params: { petals: 10, petalSize: 1.5, fadeSpeed: 0.75, glints: 24, twist: 0.45, flutter: 0.5 },
      parts: { card: { off: true }, wave: { colors: '#7b2cff' }, glints: { colors: '#b388ff' } },
    },
  },
  build(fx) {
    const n = Math.round(fx.p.petals);
    const reach = fx.p.burstRadius;
    const fadeSpeed = fx.p.fadeSpeed;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = Math.sqrt(fx.look.chunk);
    const cs = fx.p.cardSize;
    const life = 1 / fadeSpeed;
    // A petal born with speed v and drag DRAG has travelled v / DRAG x (1 - e^-DRAG t) by t; sized so the average petal
    // has covered the whole reach by the end of its life, however fast it fades.
    const mean = 0.9 * life;
    const v = (reach * DRAG) / (1 - Math.exp(-DRAG * mean));
    const sway = fx.p.flutter;
    const waveZ = fx.rand.range(0.18, 0.26) * cs;

    // The card: dim at rest, flashing as the tap lands, then easing away. Two spaced upright rims give it glass thickness in 3D.
    const lit = keys([0, 0.5], [0.06, 1], [0.5, 0.35], [1, 0]);
    const shown = keys([0, 0], [0.04, 1], [0.7, 1], [1, 0]);
    const cardRim = Math.max(0.05 * chunk, pix ? 0.1 : 0);
    fx.shape(glowCard, {
      name: 'card', facing: 'upright', pos: [0, 0, -0.1 * cs],
      size: [(CARD_W + 0.5) * cs, (CARD_H + 0.5) * cs], color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.7,
      alpha: shown, p: { w: CARD_W * cs, h: CARD_H * cs, r: 0.22 * cs, rim: cardRim, lit },
    });
    fx.shape(glowCard, {
      name: 'card', facing: 'upright', pos: [0, 0, 0.1 * cs],
      size: [(CARD_W + 0.5) * cs, (CARD_H + 0.5) * cs], color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.45,
      alpha: (u) => shown(u) * (flat ? 1 : 0.68), p: { w: CARD_W * cs, h: CARD_H * cs, r: 0.22 * cs, rim: cardRim, lit, bloom: 0.35 },
    });

    // The ring of light that rides out with the petals.
    if (flat) {
      fx.shape(solidRing, {
        name: 'wave', facing: 'upright', pos: [0, 0, waveZ], dur: 0.7 * life, size: reach * 1.3, color: 'secondary', color2: 'core', glow: 0,
        p: { radius: ramp(0.15, 0.9, ease.outCubic), width: ramp(0.07 * chunk, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'wave', facing: 'upright', pos: [0, 0, waveZ], dur: 0.7 * life, size: reach * 1.3, color: 'secondary', color2: 'core', alpha: keys([0, 0], [0.1, 0.7], [1, 0]), glow: 0.9,
        p: { radius: ramp(0.15, 0.88, ease.outCubic), width: ramp(0.12, 0.025, ease.out) },
      });
    }

    // The petals: one particle each, set round the ring at equal angles so it opens as a ring and not a spray.
    for (let i = 0; i < n; i += 1) {
      const a = ((i + 0.25) / n) * TAU;
      const pz = (i % 2 === 0 ? 0.32 : 0.16) * reach;
      fx.sprites({
        name: 'petals', sprite: 'petal', at: 0.02 * (i % 2), count: 1, life: [0.8 * life, life],
        depthOffset: (p) => pz * (0.2 + 0.8 * p.u) + (p.r[3] - 0.5) * 0.38 * reach * p.u,
        from: { shape: 'point' }, dir: a, spread: 0,
        speed: [0.8 * v, 1.1 * v], drag: DRAG, orbit: [0.8 * fx.p.twist, 1.2 * fx.p.twist], size: [0.15 * fx.p.petalSize * (1 + 0.3 * fx.look.edge), 0.2 * fx.p.petalSize * (1 + 0.3 * fx.look.edge)],
        aspect: [1.2, 1.5], spin: [-1.5 * sway, 1.5 * sway], wobble: { amp: 0.06 * sway, freq: 2 },
        sizeOver: pix ? keys([0, 0.4], [0.12, 1], [0.7, 1], [1, 0]) : keys([0, 0.4], [0.12, 1], [0.75, 1], [1, 0.3]),
        alphaOver: pix ? undefined : keys([0, 0], [0.1, 1], [0.55, 1], [1, 0]), color: PAINT[i % PAINT.length] ?? 'primary', glow: 1,
      });
    }

    // Glints: little stars that flash where the petals catch the light.
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 0.08, count: fx.p.glints * fx.intensity, emit: 0.4 * life, life: [0.3, 0.55],
      depthOffset: (p) => 0.22 * cs + (p.r[3] - 0.5) * 0.9 * reach * (0.3 + 0.7 * p.u),
      from: { shape: 'disc', r: reach * 0.85 }, speed: [0.1, 0.5], drag: 2, size: [0.07 * chunk, 0.13 * chunk],
      sizeOver: bump(0.4), rot: [0, TAU], color: ['core', 'accent', 'core'], glow: 1,
    });

    fx.light({ name: 'card', dur: 0.8, color: 'primary', radius: 3.5 * cs, intensity: keys([0, 0], [0.08, 1.1], [1, 0]) });
    fx.sound('sparkle', { volume: 0.7 });
    fx.sound('pop', { volume: 0.4 });
  },
});
