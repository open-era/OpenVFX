import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { clamp01 } from '../../core/curve.ts';
import { clampPress, filmCreases, plasticPouch, seamRidge } from '../../shapes/clamp-pouch-seam.ts';

const duration = 1.8;
const contact = 0.62;
const hover = 0.36;
const pouchY = -0.52;
const pouchHalfH = 0.98;
const seamQuadH = 0.70;
const seamBaseUv = -0.90;
const clampQuadH = 0.46;
const clampBottomUv = -0.93;
// Top edge of the pouch film in local units, where the raised seam is attached;
// it sits slightly inside the film so no gap opens under the seam.
const yTop = pouchY + 0.79 * pouchHalfH;
const seamY = yTop - seamBaseUv * seamQuadH;
const pivotY = 0.32;

type Controls =
  | 'pouchWidth' | 'seamRise' | 'flatness' | 'crimps' | 'stroke'
  | 'jawWidth' | 'puffs' | 'glints' | 'gloss' | 'pucker';

function buildPouch(fx: Fx<Controls>) {
  const { pouchWidth, seamRise, flatness, crimps, stroke, jawWidth, puffs, glints, gloss, pucker } =
    fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const nCrimp = Math.round(crimps);
  const phase = fx.rand.range(0, Math.PI * 2);
  const phase2 = fx.rand.range(-0.6, 0.6);
  const hoverGap = calm ? 0.12 : hover;
  const T = (u: number) => u * duration;

  const press = (t: number) => {
    const x = clamp01((t - contact) / stroke);
    const base = ease.out(x);
    return calm ? base : Math.min(1.04, base + 0.035 * Math.sin(Math.PI * 2 * x) * (1 - x));
  };
  const seamH = (t: number) => seamRise * (1 - flatness * press(t));
  const gap = (t: number) => {
    if (t < contact) return hoverGap * (1 - ease.in(clamp01(t / contact)));
    return (calm ? 0.05 : 0.16) * ease.smooth(clamp01((t - (contact + stroke + 0.08)) / 0.18));
  };
  const env = (u: number) => {
    const t = T(u);
    return ease.outCubic(clamp01(t / 0.16)) * (1 - ease.smooth(clamp01((t - 1.38) / 0.42)));
  };
  const scaleY = (u: number, yWorld: number) => pivotY + (yWorld - pivotY) * env(u);
  const sweep = (t: number) => -0.3 + 1.6 * ease.smooth(clamp01((t - contact * 0.4) / 1.05));
  const gleam = (t: number) => ease.smooth(clamp01((t - (contact + stroke * 0.45)) / 0.6));
  const squeeze = (t: number) => {
    const rise = ease.out(clamp01((t - (contact - 0.02)) / (stroke * 0.45 + 0.08)));
    const settle = clamp01((t - (contact + stroke * 0.72)) / 0.42);
    return pucker * rise * (1 - ease.smooth(settle)) * (calm ? 0.7 : 1);
  };

  const pouchSize = [(u: number) => pouchWidth * env(u) * k, (u: number) => pouchHalfH * env(u) * k] as const;
  const seamSize = [(u: number) => pouchWidth * env(u) * k, (u: number) => seamQuadH * env(u) * k] as const;
  const clampSize = [(u: number) => jawWidth * env(u) * k, (u: number) => clampQuadH * env(u) * k] as const;

  const jawBottom = (t: number) => (yTop + seamH(t) + gap(t)) * k;
  const clampY = (t: number) => jawBottom(t) - clampBottomUv * clampQuadH * k;

  fx.shape(plasticPouch, {
    name: 'pouch', dur: duration, pos: u => [0, scaleY(u, pouchY * k)], size: pouchSize,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: {
      sheen: u => sweep(T(u)), gloss,
      swell: u => squeeze(T(u)) * (calm ? 0.6 : 1), phase,
    },
  });
  fx.shape(seamRidge, {
    name: 'seam', dur: duration, pos: u => [0, scaleY(u, seamY * k)], size: seamSize,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0,
    p: {
      height: u => seamH(T(u)) / seamQuadH,
      crimps: nCrimp, gloss, sheen: u => sweep(T(u)), phase,
    },
  });
  fx.shape(filmCreases, {
    name: 'creases', dur: duration, pos: u => [0, scaleY(u, pouchY * k)], size: pouchSize,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: { amount: u => squeeze(T(u)), flat: u => press(T(u)), phase: phase2 },
  });
  fx.shape(clampPress, {
    name: 'clamp', dur: duration, pos: u => [0, scaleY(u, clampY(T(u)))], size: clampSize,
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: { gleam: u => gleam(T(u)), screw: phase },
  });

  const puffTotal = Math.round(puffs * fx.intensity);
  if (puffTotal > 0) {
    const each = Math.ceil(puffTotal / 2);
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'air', sprite: 'puff', count: each,
        at: contact + stroke * 0.08, emit: stroke * 0.5,
        life: [0.32, 0.5],
        from: { shape: 'point', at: [side * 0.8 * pouchWidth * k, (yTop + seamRise * 0.25) * k] },
        dir: side > 0 ? 0.15 : Math.PI - 0.15, spread: 0.5,
        speed: [0.85, 1.65], drag: 3.2,
        size: [0.11, 0.21], sizeOver: u => 0.8 + 0.6 * u, alphaOver: u => 1 - ease.out(clamp01(u / 0.55)),
        color: ['accent', 'primary', 'core'], glow: 0.15,
      });
    }
  }

  const glintTotal = Math.round(glints * fx.intensity);
  if (glintTotal > 0) {
    const flatTop = (yTop + seamH(contact + stroke) * 0.5) * k;
    fx.sprites({
      name: 'glints', sprite: 'spark', count: glintTotal,
      at: contact + stroke * 0.68, emit: 0.16,
      life: [0.24, 0.42],
      from: { shape: 'line', from: [-0.82 * pouchWidth * k, flatTop], to: [0.82 * pouchWidth * k, flatTop] },
      dir: Math.PI / 2, spread: 1.5, speed: [0.25, 0.9], drag: 3.4,
      size: [0.075, 0.15], aspect: [1, 1.6], rot: 'velocity',
      sizeOver: u => 1 - ease.in(clamp01(u)), alphaOver: u => 1 - ease.out(clamp01(u / 0.45)),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  fx.sound('whoosh', { at: contact - 0.36, volume: 0.16, pitch: 0.95 });
  fx.sound('hit', { at: contact, volume: 0.24, pitch: 0.78 });
  fx.sound('hiss', { at: contact + stroke * 0.35, volume: 0.20, pitch: 1.15 });
  fx.sound('click', { at: contact + stroke + 0.16, volume: 0.12, pitch: 1.4 });
  fx.feel({ at: contact, shake: 0.06 * flatness });
  fx.signal('flattened', contact + stroke);
}

export default defineEffect({
  id: 'ambient.clamp-pouch-seam',
  title: 'Clamp flattens plastic pouch seam',
  category: 'ambient',
  use: 'Center on a plastic pouch at a sealing station as a clamp presses its raised crimped seam flat.',
  find: {
    en: ['clamp flattens plastic pouch seam', 'press pouch seam flat', 'clamping plastic bag seal ridge', 'flatten crimped pouch top seam', 'sealing clamp squashing raised bag edge'],
    zh: ['夹子压平塑料包装袋封边', '压平袋口凸起封条', '夹具压扁塑料袋封口', '压平塑封袋边'],
  },
  events: ['ui.confirm', 'pickup.item'],
  timing: 'once', duration, extent: 1.85, extentMax: 1.95, center: [0, 0.32],
  kind: 'deform', objects: ['pouch', 'clamp'],
  params: {
    pouchWidth: { default: 1.35, min: 1.1, max: 1.7, about: 'Half width of the plastic pouch and seam.' },
    seamRise: { default: 0.55, min: 0.32, max: 0.72, about: 'Height of the raised seam before the clamp presses it.' },
    flatness: { default: 0.7, min: 0.35, max: 0.8, about: 'Share of the raised seam height pressed flat away.' },
    crimps: { default: 15, min: 8, max: 26, about: 'Number of crimp ribs along the seam.' },
    stroke: { default: 0.46, min: 0.26, max: 0.7, about: 'Seconds the clamp takes to squash the seam flat.' },
    jawWidth: { default: 1.3, min: 0.95, max: 1.6, about: 'Half width of the clamp jaw plate.' },
    puffs: { default: 10, min: 0, max: 20, about: 'Escaping air puffs squeezed out of the seam; 0 for none.' },
    glints: { default: 9, min: 0, max: 20, about: 'Glints flashing along the flattened seam; 0 for none.' },
    gloss: { default: 1, min: 0.4, max: 1.6, about: 'Brightness and breadth of the film sheen.' },
    pucker: { default: 1, min: 0.35, max: 1.5, about: 'Depth and thickness of the film creases while squeezed.' },
  },
  variants: {
    wideHeatSeal: {
      about: 'A broad slow press flattens a wide pouch seam with many fine crimps and deep pucker.',
      colors: ['#2f8f9d', '#123a4d', '#ffb24a', '#e9fbff'],
      speed: 0.95,
      params: { pouchWidth: 1.68, jawWidth: 1.58, seamRise: 0.68, flatness: 0.76, crimps: 25, stroke: 0.68, puffs: 6, pucker: 1.45, gloss: 0.8 },
    },
    snapPress: {
      about: 'A narrow tall seam snaps flat fast with a hard hit and a burst of escaping air.',
      colors: ['#ff7a45', '#7a2030', '#ffd15c', '#fff5e0'],
      speed: 1.32,
      params: { pouchWidth: 1.16, jawWidth: 1.02, seamRise: 0.7, flatness: 0.78, crimps: 9, stroke: 0.27, puffs: 18, glints: 18, pucker: 0.6, gloss: 1.2 },
    },
    mini: {
      about: 'A small glossy pouch and compact clamp flatten a short seam in a gentle quick press.',
      colors: ['#8ee6c8', '#2d6a72', '#f7a3c8', '#f4fffb'],
      scale: 0.85,
      speed: 1.15,
      params: { pouchWidth: 1.13, jawWidth: 1.0, seamRise: 0.34, flatness: 0.62, crimps: 12, stroke: 0.33, puffs: 4, glints: 5, gloss: 1.45, pucker: 0.55 },
    },
  },
  build: buildPouch,
});
