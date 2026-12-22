import { defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { slackRubber } from '../../shapes/slack-rubber.ts';

const duration = 1.9;
type Keys = 'radius' | 'folds' | 'crinkles' | 'depth' | 'slack' | 'sheen' | 'spread' | 'bend';

function rubber(calm: boolean) {
  return function build(fx: Fx<Keys>) {
    const { radius, folds, crinkles, depth, slack, sheen, spread, bend } = fx.p as Record<Keys, number>;
    const k = Math.sqrt(fx.intensity);
    const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));
    const span = radius * k;
    const salt = fx.rand.angle();
    const tilt = (fx.rand.next() - 0.5) * 0.30;

    // Opens from nothing and settles shut before the end, so a flat theme never leaves a ghost.
    const size = (u: number) => span * smooth(u / 0.13) * smooth((0.985 - u) / 0.35);
    // The crease front crosses the sheet over the first share of the play.
    const grow = (u: number) => calm ? smooth(u / 0.20) : smooth(u / spread);
    // Edges sag deeper as the rubber loses tension.
    const slackAt = (u: number) => slack * (calm ? 1 : 0.32 + 0.68 * smooth(u / (spread * 0.85)));
    // Creases deepen, then relax a touch before the sheet closes.
    const depthAt = (u: number) => depth * (calm ? 0.9 : (0.55 + 0.45 * smooth(u / (spread * 0.9))) * (1 - 0.20 * smooth((u - 0.60) / 0.30)));
    // A glossy glint slides across the rubber as it crinkles.
    const sweep = (u: number) => calm ? 0.5 : smooth(u);
    // The crease families drift a little as the loose skin settles.
    const phase = (u: number) => calm ? 0 : 1.35 * smooth(u);
    const p = {
      grow, folds: Math.round(folds), crinkles: Math.round(crinkles), depth: depthAt,
      slack: slackAt, sheen, bend, tilt, salt, sweep, phase,
    };

    fx.shape(slackRubber, {
      name: 'sheet', space: 'ground', pos: [0, 0, 0.01] as Vec3, dur: duration, size, rot: tilt, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, pass: 0 },
    });
    fx.shape(slackRubber, {
      name: 'grooves', space: 'ground', pos: [0, 0, 0.022] as Vec3, dur: duration, size, rot: tilt, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, pass: 2 },
    });
    fx.shape(slackRubber, {
      name: 'creases', space: 'ground', pos: [0, 0, 0.036] as Vec3, dur: duration, size, rot: tilt, glow: 0,
      color: 'accent', color2: 'primary', color3: 'core', p: { ...p, pass: 1 },
    });
    fx.shape(slackRubber, {
      name: 'glints', space: 'ground', pos: [0, 0, 0.055] as Vec3, dur: duration, size, rot: tilt, glow: 0,
      color: 'core', color2: 'accent', color3: 'primary', p: { ...p, pass: 3 },
    });
    fx.sound('hiss', { at: 0.04, volume: 0.28, pitch: 0.78 });
    fx.sound('whoosh', { at: 0.06, volume: 0.2, pitch: 0.62 });
  };
}

export default defineEffect({
  id: 'ambient.slack-rubber-creases',
  title: 'Fine creases in loose rubber',
  category: 'ambient',
  use: 'Play over a slack rubber sheet, glove or deflated skin as it loses tension and fine creases ripple across its surface.',
  find: {
    en: ['fine creases in loose rubber', 'wrinkles forming across slack rubber', 'slack rubber sheet crinkling', 'fine wrinkles spreading on soft rubber'],
    zh: ['松弛橡胶上的细褶皱', '松软橡胶起细皱', '橡胶表面细密皱纹'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration,
  extent: 1.65,
  extentMax: 2.15,
  kind: 'deform',
  objects: ['sheet'],
  params: {
    radius: { default: 1.65, min: 1.25, max: 2.15, about: 'Half-size of the rubber sheet, in units.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of long creases pulled across the rubber.' },
    crinkles: { default: 7, min: 3, max: 11, about: 'Number of finer cross creases rumpling the skin.' },
    depth: { default: 0.7, min: 0.35, max: 1, about: 'How deeply each crease shades the rubber.' },
    slack: { default: 0.22, min: 0.06, max: 0.42, about: 'How far each edge sags inward between the pinned corners.' },
    sheen: { default: 0.65, min: 0.2, max: 1, about: 'Strength of the glossy highlight across the rubber.' },
    spread: { default: 0.5, min: 0.25, max: 0.65, about: 'Fraction of the play the crease front takes to cross the sheet.' },
    bend: { default: 0.5, min: 0.15, max: 1, about: 'How much the creases curve and wander across the rubber.' },
  },
  variants: {
    wornGlove: {
      about: 'A small, worn rubber sheet creases deeply with a matte, tired finish.',
      scale: 0.74, speed: 0.82, colors: ['#c9a27e', '#6e4c3a', '#f4e0c0'],
      params: { folds: 3, crinkles: 4, depth: 0.95, slack: 0.4, sheen: 0.3, spread: 0.58, bend: 0.7 },
    },
    tautSnap: {
      about: 'The sheet goes tight and fast, with many shallow fine creases and a bright sheen.',
      speed: 1.32, colors: ['#4fd6ff', '#1a4e7a', '#eaffff'],
      params: { folds: 8, crinkles: 11, depth: 0.42, slack: 0.07, sheen: 0.95, spread: 0.3, bend: 0.25 },
    },
    glossy: {
      about: 'A broad, glossy rubber skin catches the light as deep slow waves crease it.',
      scale: 1.06, colors: ['#ff7a3c', '#7a1e2a', '#ffe27a'],
      params: { folds: 4, crinkles: 6, depth: 0.85, slack: 0.3, sheen: 1, spread: 0.62, bend: 0.85 },
    },
    floppySkin: {
      about: 'A very loose deflated skin with wandering fine crinkles and a muted sheen.',
      speed: 0.88, colors: ['#8fe06a', '#225c3a', '#f3ffd6'],
      params: { folds: 6, crinkles: 9, depth: 0.6, slack: 0.42, sheen: 0.5, spread: 0.64, bend: 1 },
    },
  },
  build: rubber(false),
  reduced: rubber(true),
});
