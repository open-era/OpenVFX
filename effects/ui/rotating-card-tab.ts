import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cardSheet, turntableRing } from '../../shapes/rotating-card-tab.ts';

const PERIOD = 4;
const CARD_BASE = 1.4;
const CARD_CY = 0.15;
const HALF_W = 0.56;
const HALF_H = 0.64;

type Param =
  | 'cardSize' | 'turns' | 'tabWidth' | 'tabHeight' | 'tabShift' | 'thickness'
  | 'sheen' | 'trail' | 'trailWidth' | 'specks' | 'glints' | 'lean';

/**
 * Shared builder for the full spin and the calm reduced-motion version.
 * The card is a thick upright sheet turning about its vertical axis in 3D: the
 * card shape projects both faces and the paper edge, a ribbon traces the spin
 * trail around it on a horizontal circle, a ground ring marks the turntable, and
 * paper flecks and glints are emitted in 3D with gravity.
 */
function build(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const D = PERIOD;
  const k = Math.sqrt(fx.intensity);
  const S = CARD_BASE * p.cardSize * k;
  const turns = Math.round(p.turns);
  // Always begin in a three-quarter view; the seed still varies the starting angle.
  const start = 0.5 + fx.rand.range(-0.55, 0.55);
  const wobbleAt = fx.rand.range(0, TAU);
  const swayAt = fx.rand.range(0, TAU);

  // 3D yaw about the card's vertical axis. Built from a whole number of turns so every curve
  // using it repeats after one period and the loop closes exactly. Reduced motion holds a
  // three-quarter view with a gentle rock.
  const yaw = (u: number): number => calm
    ? 0.40 + 0.09 * Math.sin(TAU * u + start)
    : start + TAU * turns * u;
  const rock = (u: number): number => p.lean * (calm ? 0.4 : 1) * Math.sin(TAU * u + swayAt);
  const sheenPos = (u: number): number => {
    const y = yaw(u);
    return calm ? 1.3 * Math.cos(y + 0.5) : 1.35 * Math.cos(2 * y + wobbleAt);
  };
  const sheenAmt = (u: number): number => {
    const y = yaw(u);
    return p.sheen * (0.35 + 0.65 * Math.abs(Math.sin(y)));
  };

  // 1. Floor ring: the turntable the card spins above, laid on the ground plane.
  const ringR = 0.72 * S;
  const ringQuad = ringR / 0.78;
  fx.shape(turntableRing, {
    name: 'ring',
    space: 'ground',
    pos: [0, CARD_CY - 0.74 * S],
    size: ringQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.4,
    p: {
      radius: 0.78,
      width: 0.082,
      ticks: 12,
      spin: (u) => -yaw(u) * 12 / TAU,
      bead: (u) => -yaw(u) + 1.05,
    },
    close: { size: keys([0, 1], [0.72, 0]) },
  });

  // 2. Spin trail: a comet arc in the horizontal plane at the card's height, projected as an ellipse.
  const swR = 0.92 * S;
  const swSquash = 0.26;
  const swCy = CARD_CY + 0.26 * S;
  const swSpan = p.trail * (calm ? 0.75 : 1);
  fx.ribbon({
    name: 'swish',
    dur: D,
    path: (s, u) => {
      const a = -yaw(u) + (1 - s) * swSpan;
      return [Math.cos(a) * swR, swCy + Math.sin(a) * swR * swSquash];
    },
    width: p.trailWidth * S,
    taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.6),
    color: ['secondary', 'accent', 'primary'],
    glow: 0.55,
    segments: 28,
    close: { size: keys([0, 1], [0.85, 0]), alpha: keys([0, 1], [0.25, 0.2], [0.75, 0]) },
  });

  // 3. The paper index card itself: a thick upright sheet turning about its vertical axis.
  fx.shape(cardSheet, {
    name: 'card',
    pos: [0, CARD_CY],
    size: S,
    rot: rock,
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    p: {
      yaw,
      halfW: HALF_W,
      halfH: HALF_H,
      tabW: p.tabWidth,
      tabH: p.tabHeight,
      tabX: p.tabShift,
      thick: p.thickness,
      sheen: sheenPos,
      sheenAmt,
      persp: 0.10,
    },
    close: { size: keys([0, 1], [0.82, 0]) },
  });

  // 4. Paper flecks shaken off the tab and top edge, launched in 3D and falling under gravity.
  if (p.specks > 0) {
    fx.field({
      name: 'specks',
      sprite: 'shard',
      rate: p.specks * fx.intensity,
      life: [0.4, 0.8],
      from3d: { shape: 'box', w: 1.45 * S, h: 0.22 * S, d: 0.4 * S, at: [0, CARD_CY + 0.86 * S, 0] },
      speed: [0.45 * S, 1.15 * S],
      tilt: 0.35,
      gravity: 1.8 * S,
      drag: 1.3,
      dragZ: 1.2,
      size: [0.034 * S, 0.062 * S],
      aspect: [1, 1.7],
      spin: [-6, 6],
      color: ['core', 'primary', 'secondary'],
      alphaOver: fade(0.08, 0.45),
      glow: 0.1,
    });
  }

  // 5. Sparkles twinkling in the air around the tab and top edge.
  if (p.glints > 0) {
    fx.field({
      name: 'glints',
      sprite: 'flare',
      rate: p.glints * fx.intensity,
      life: [0.4, 0.8],
      from3d: { shape: 'box', w: 1.35 * S, h: 0.55 * S, d: 0.45 * S, at: [0, CARD_CY + 0.80 * S, 0] },
      speed: [0.04 * S, 0.20 * S],
      tilt: 0.35,
      size: [0.045 * S, 0.095 * S],
      aspect: [1, 1.6],
      rot: [0, TAU],
      spin: [-2, 2],
      color: ['core', 'accent', 'primary'],
      alphaOver: fade(0.12, 0.5),
      glow: 0.85,
    });
  }

  fx.sound('hum', { loop: true, volume: 0.13, pitch: 1.35 });
  fx.sound('whoosh', { at: 0, volume: 0.20, pitch: 1.15 + 0.08 * turns });
}

export default defineEffect({
  id: 'ui.rotating-card-tab',
  title: 'Rotating paper card tab',
  category: 'ui',
  use: 'Play on a tabbed card selector or index spinner when a paper index card turns in place to show its face and back.',
  find: {
    en: ['rotating paper card tab', 'spinning index card with tab', 'tabbed paper card turning', 'flipping card file tab', 'rotating rolodex card'],
    zh: ['旋转的纸卡标签', '转动的索引卡片', '带标签的纸卡旋转', '翻转的卡片标签', '旋转卡页'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 1.9,
  extentMax: 2.25,
  center: [0, -0.15],
  kind: 'orbit',
  objects: ['card'],
  params: {
    cardSize: { default: 1, min: 0.78, max: 1.15, about: 'Overall size of the card, its tab, the floor ring and the spin trail.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole revolutions the card makes each period.' },
    tabWidth: { default: 0.36, min: 0.2, max: 0.4, about: 'Width of the index tab across the card top.' },
    tabHeight: { default: 0.21, min: 0.12, max: 0.28, about: 'How far the index tab stands above the card top.' },
    tabShift: { default: 0.26, min: 0.02, max: 0.33, about: 'Position of the index tab along the top edge toward the right.' },
    thickness: { default: 0.045, min: 0.025, max: 0.085, about: 'Thickness of the paper edge shown as the card turns.' },
    sheen: { default: 0.75, min: 0, max: 1, about: 'Strength of the light sheen sweeping the face; 0 for matte paper.' },
    trail: { default: 1.9, min: 0.6, max: 2.6, about: 'How far the spin trail stretches behind the card in radians.' },
    trailWidth: { default: 0.12, min: 0.06, max: 0.2, about: 'Width of the spin trail band.' },
    specks: { default: 9, min: 0, max: 24, about: 'Paper flecks shaken off the tab per second; 0 for none.' },
    glints: { default: 5, min: 0, max: 12, about: 'Sparkles twinkling around the tab per second; 0 for none.' },
    lean: { default: 0.1, min: 0, max: 0.24, about: 'Sideways sway of the card as it turns in radians; 0 for upright.' },
  },
  variants: {
    fastSpin: {
      about: 'A smaller crimson card whips round three turns a period with a long bright trail.',
      colors: ['#ff5a4d', '#8c1f2e', '#ffd36b', '#fff1e0'],
      params: { turns: 3, cardSize: 0.88, trail: 2.5, trailWidth: 0.14, sheen: 0.9 },
    },
    slowCalm: {
      about: 'A cool slate and cream index card turns slowly with few flecks, soft sheen and a short trail.',
      colors: ['#9fb8c8', '#37474f', '#ffb300', '#fffde7'],
      params: { turns: 1, cardSize: 1.03, trail: 0.95, trailWidth: 0.08, sheen: 0.35, specks: 4, glints: 2, thickness: 0.03 },
    },
    tabHero: {
      about: 'A large violet card with a broad raised tab, bright sparkles and a wide amber trail.',
      colors: ['#b388ff', '#4527a0', '#ffe082', '#f3e5f5'],
      params: { tabWidth: 0.4, tabHeight: 0.28, tabShift: 0.08, cardSize: 1.1, trail: 1.5, trailWidth: 0.17, sheen: 1, specks: 16, glints: 10 },
    },
    bareCard: {
      about: 'A plain paper card with just its tab and floor ring, without trail, flecks or sparkles.',
      colors: ['#f2efe6', '#3a3a3a', '#c0563a', '#ffffff'],
      params: { cardSize: 0.96, tabWidth: 0.26, tabHeight: 0.17, sheen: 0.25 },
      parts: { swish: { off: true }, specks: { off: true }, glints: { off: true } },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
