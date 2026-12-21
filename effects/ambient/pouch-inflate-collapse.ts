import { defineEffect } from '../../core/index.ts';
import { gatheredPouch, pouchTie } from '../../shapes/pouch-inflate-collapse.ts';

function smooth(u: number, a: number, b: number) {
  const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.pouch-inflate-collapse',
  title: 'Pouch balloons then collapses',
  category: 'ambient',
  use: 'Place at the base of a drawstring bag when it swells with trapped air and crumples flat as the air escapes.',
  find: {
    en: ['pouch balloons then collapses', 'drawstring bag inflates and deflates', 'sack swells then falls flat', 'coin purse puffs up and crumples'],
    zh: ['袋子鼓起后瘪下去', '布袋充气后塌下', '钱袋膨胀后泄气', '束口袋变扁'],
  },
  events: ['pickup.item', 'pickup.coin'],
  timing: 'once', duration: 1.8, center: [0, 0.92], extent: 1.52, extentMax: 2.33,
  kind: 'deform', objects: ['cloth', 'drawstring'],
  params: {
    radius: { default: 1, min: 0.7, max: 1.22, about: 'Half-width of the fully inflated pouch.' },
    height: { default: 1.08, min: 0.86, max: 1.27, about: 'Height of the full bag relative to its width.' },
    release: { default: 0.49, min: 0.38, max: 0.58, about: 'Fraction of the play when the air starts escaping.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of gathers in the cloth just below the tie.' },
    neck: { default: 0.24, min: 0.18, max: 0.32, about: 'Width of the bunched mouth and its knotted cord.' },
    flatness: { default: 0.16, min: 0.1, max: 0.22, about: 'Fraction of full height left in the collapsed heap.' },
    jets: { default: 8, min: 3, max: 15, about: 'Number of short breath streaks escaping the mouth.' },
  },
  variants: {
    coinPurse: { about: 'A small gold purse with a wide mouth lets go almost immediately.', scale: 0.76, speed: 1.3, colors: ['#fcaf39', '#9e3920', '#ffe79a'], params: { release: 0.38, neck: 0.31, height: 0.9 } },
    overstuffed: { about: 'A tall sack strains at a tight knot before a long hiss.', colors: ['#d9576c', '#612642', '#ffce78'], params: { radius: 1.15, height: 1.2, neck: 0.19, jets: 15, release: 0.58 } },
    silk: { about: 'Soft violet silk gathers into many fine pleats and settles nearly flush.', speed: 0.8, colors: ['#ad79ed', '#472782', '#85efff'], params: { folds: 8, flatness: 0.1, jets: 3 } },
  },
  build(fx) {
    const { radius, height, release, folds, neck, flatness, jets } = fx.p as Record<'radius' | 'height' | 'release' | 'folds' | 'neck' | 'flatness' | 'jets', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const lean = (fx.rand.next() - 0.5) * 0.16;
    const calm = fx.reduced;
    const full = scale * height * (calm ? 0.86 : 1);
    const fill = (u: number) => smooth(u, 0.07, release - 0.06);
    const drop = (u: number) => smooth(u, release, release + (calm ? 0.24 : 0.17));
    const pressure = (u: number) => fill(u) * (1 - drop(u));
    const size = (u: number) => (0.72 + 0.28*smooth(u, 0, 0.08)) * (1 - smooth(u, 0.82, 0.97));
    const bounce = (u: number) => calm ? 0 : smooth(u, release+0.16, release+0.2) * (1-smooth(u, release+0.2, release+0.25));
    const w = (u: number) => scale * size(u) * (0.57 + 0.59*pressure(u) + 0.46*drop(u) - 0.07*bounce(u));
    const h = (u: number) => full * size(u) * (0.49 + 0.51*pressure(u) - (0.49-flatness)*drop(u) + 0.06*bounce(u));
    const tilt = (u: number) => lean + (calm ? 0 : 0.075*drop(u));
    fx.shape(gatheredPouch, {
      name: 'cloth', size: [w,h], pos: u => [0, 0.88*h(u)], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { pressure, folds, lean: tilt, mouth: neck, crumple: drop },
    });
    const tie = (u: number) => 2.18*neck*w(u);
    fx.shape(pouchTie, {
      name: 'drawstring', pos: u => [tilt(u)*w(u), 1.37*h(u)], size: [tie, u => tie(u)*(0.94-0.57*drop(u))],
      color: 'accent', color2: 'secondary', color3: 'core', p: { swing: u => 0.12 + (calm ? 0 : 0.32*Math.sin(13*u)*pressure(u)) },
    });
    fx.sprites({
      name: 'breath', at: release*1.8, sprite: 'spark', count: jets*fx.intensity, life: [0.16,0.31], emit: 0.055,
      from: { shape: 'box', w: 1.55*neck*w(release), h: 0.06*full, at: [lean*w(release), 1.68*full] }, dir: Math.PI/2, spread: 2.55,
      speed: [1.5*scale,2.95*scale], gravity: -0.5*scale, drag: 4, size: [0.043*scale,0.07*scale],
      aspect: [1.8,3.4], sizeOver: u => (1-u*u), color: ['core','accent','primary'], glow: 0.3,
    });
    fx.sound('pop', { at: release*1.8, pitch: 0.83, volume: 0.48 });
    fx.sound('hit', { at: (release+0.17)*1.8, pitch: 0.65, volume: 0.22 });
  },
});
