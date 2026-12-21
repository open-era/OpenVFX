import { defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { spokes } from '../../shapes/ambient-spokes.ts';

type Param = 'radius' | 'spokes' | 'strobe' | 'twist' | 'smear' | 'spokeWidth' | 'shadow' | 'lampSize' | 'glints';

/** One run of lamp flickers. 2 s is a whole number of frames at 12 and 15 drawings a second. */
const PERIOD = 2;
const RELEASE = 0.5;
/** Share of the quad the wheel's rim sits at; the rest is room for its glow. */
const FIT = 0.8;

/** Where in one flicker (0..1) the lamp is steady and the spokes stand frozen, and where it falters. */
const STEADY = 0.42;

/** Spokes at full width while the lamp holds, thinning to nothing as it falters: 1 then 0 over one flicker. */
function frozen(c: number): number {
  if (c < 0.06) return c / 0.06;
  return c < STEADY ? 1 : Math.max(0, 1 - (c - STEADY) / 0.12);
}

/** The ghost disc: nothing while the spokes are sharp, up as they smear and gone again before the next flicker. */
function ghost(c: number): number {
  if (c < STEADY) return 0;
  const x = (c - STEADY) / (1 - STEADY);
  return x < 0.25 ? ease.smooth(x / 0.25) : 1 - ease.smooth((x - 0.25) / 0.75);
}

/** The lamp's brightness: full, then guttering down as it falters and coming back up as the next flicker begins. */
function lamp(c: number): number {
  if (c >= 0.85) return 0.2 + 0.8 * ease.smooth((c - 0.85) / 0.15);
  return c < STEADY ? 1 : 1 - 0.8 * ease.smooth(Math.min(1, (c - STEADY) / 0.3));
}

export default defineEffect({
  id: 'ambient.cycling',
  title: 'Wheel under a flickering lamp',
  category: 'ambient',
  kind: 'orbit',
  objects: ['rim', 'lamp'],
  use: 'A bicycle wheel turns under a failing streetlamp: each flicker freezes the spokes as bright lines, then they smear into a ghostly disc as the lamp falters. Play it on a bike wheel or as a mood backdrop, and stop it when the scene changes.',
  find: {
    en: ['bicycle wheel', 'bike spokes', 'spoke flicker', 'strobe', 'streetlamp flicker', 'wagon wheel effect', 'cycling', 'flickering light', 'stroboscopic'],
    zh: ['自行车轮', '辐条', '频闪', '路灯闪烁', '车轮', '骑行'],
  },
  events: ['ambient.dust', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.9,
  center: [-0.1, 0.25],
  extentMax: 7.5,
  source: 'cycling/spoke-flicker-strobe',
  params: {
    radius: { default: 1.1, min: 0.6, max: 1.8, about: 'Radius of the wheel, in units.' },
    spokes: { default: 16, min: 8, max: 32, about: 'How many spokes the wheel has; rounded to a whole number.' },
    strobe: { default: 4, min: 2, max: 6, about: 'How many times the lamp flickers in one two-second run; rounded to a whole number.' },
    twist: { default: 1, min: 1, max: 3, about: 'How far the wheel turns between flickers, in whole steps of one quarter spoke gap on top of the standing pattern: 1 creeps slowly, 3 races; rounded to a whole number.' },
    smear: { default: 1, min: 0.3, max: 1.6, about: 'How solid the ghostly disc is when the spokes blur into it.' },
    spokeWidth: { default: 1, min: 0.5, max: 2.2, about: 'Thickness of the spokes as a share of the usual line: 0.5 hair-fine, 2.2 heavy.' },
    shadow: { default: 0.6, min: 0.1, max: 1, about: 'How sharp the spokes\' shadow on the wall behind is: 0.1 a faint blur, 1 as crisp as the spokes themselves.' },
    lampSize: { default: 1, min: 0.5, max: 2, about: 'Size of the streetlamp and its glow.' },
    glints: { default: 10, min: 0, max: 30, about: 'Sparks of light a second flicking off the rim; 0 for none.' },
  },
  variants: {
    sodium: {
      about: 'An orange sodium streetlamp: warm light, a fat ghost disc and a slow, tired flicker.',
      colors: ['#ff9a2e', '#b85a10', '#ffd68a'], params: { strobe: 3, smear: 1.5 },
    },
    neonRim: {
      about: 'A night ride in pink and cyan: a fast flicker, bright rim sparks and a crisp shadow.',
      colors: ['#ff2fa5', '#3ae7ff', '#fff36b'], params: { strobe: 6, glints: 26, shadow: 1 },
    },
    racer: {
      about: 'A road racer: a small, fine-spoked wheel with many spokes and the pattern racing between flickers.',
      params: { radius: 0.8, spokes: 28, spokeWidth: 0.6, twist: 3 },
    },
    ghost: {
      about: 'A haunted wheel: almost all ghost disc, no sparks, and a soft blurred shadow.',
      colors: ['#9fb4ff', '#4c3fbf', '#e6ecff'], params: { smear: 1.6, glints: 0, shadow: 0.1, spokeWidth: 0.6 },
    },
    tireBlur: {
      about: 'A spinning tire motion blur: heavy rubber rim, fast-strobing spokes and a thick circular blur with no streetlamp.',
      colors: ['#6c7684', '#3b434f', '#9aa6b8'], speed: 1.8, glow: 0.45,
      params: { radius: 1.2, spokes: 10, spokeWidth: 2, smear: 1.6, strobe: 6, twist: 3, glints: 0 },
      parts: { lamp: { off: true }, shadow: { off: true }, glints: { off: true } },
    },
    wagonSpray: {
      about: 'A spinning wagon wheel with thick wooden spokes flings blue droplets from its rim.',
      colors: ['#da8946', '#814221', '#c97637', '#e39a51'], speed: 1.35, glow: 0.18, intensity: 1.6, density: 3,
      params: { radius: 1.15, spokes: 8, spokeWidth: 2.2, twist: 2, strobe: 6, smear: 0.35, glints: 30, shadow: 1 },
      parts: {
        lamp: { off: true },
        shadow: { offset: [-0.368, 0.322], delay: 0.167, rotation: 0.131, colors: ['#bd7138', '#bd7138'] },
        glints: { colors: ['#188ac9', '#2674a2', '#56c9ff', '#c2f5ff'], size: 1.4, glow: 0.35 },
      },
    },
    overheadLamp: {
      about: 'A warm overhead ceiling lamp fixture flickering twice per cycle with a soft amber halo.',
      colors: ['#f59e0b', '#6b4212', '#fbbf24', '#fff6d6'], glow: 1.05,
      params: { radius: 0.9, strobe: 2, lampSize: 1.9, glints: 0 },
      parts: {
        shadow: { off: true }, smear: { off: true }, spokes: { off: true }, glints: { off: true },
        rim: { offset: [-0.1, 0.72], stretch: [1.3, 0.52], colors: ['#8a5c1c', '#4a2f0c'], glow: 0.25 },
        lamp: { offset: [2.76, -1.1], stretch: [2.6, 1.3] },
      },
    },
    flywheel: {
      about: 'A heavy cast-iron flywheel spinning in place under a steady lamp, throwing crisp spoke shadows across the wall behind.',
      colors: ['#8899ad', '#6d8096', '#dbe6f5', '#ffffff'],
      speed: 1.25,
      params: { radius: 1.45, spokes: 8, strobe: 6, twist: 3, smear: 0.3, spokeWidth: 2.2, shadow: 1, lampSize: 1.2, glints: 0 },
      parts: {
        shadow: { colors: ['#6d8096'], size: 1.1, opacity: 0.95, offset: [0.22, -0.18], glow: 0.4 },
        spokes: { colors: ['#ffffff'], glow: 0.9 },
        rim: { colors: ['#93a3b5', '#4b5a6b'] },
        lamp: { colors: ['#ffe0a3', '#fff6e0'] },
      },
    },
  },
  build(fx) {
    const R = fx.p.radius;
    const S = R / FIT;
    const N = Math.max(8, Math.round(fx.p.spokes));
    const F = Math.max(2, Math.round(fx.p.strobe));
    const J = Math.max(1, Math.round(fx.p.twist));
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const chunk = fx.look.chunk;
    const pitch = (Math.PI * 2) / N;
    // A flicker, as the position inside the current one.
    const cell = (u: number): number => (u * F) % 1;
    // The wheel stands still during a flicker and is a step further on at the next: a whole run turns it by J spoke gaps,
    // so the last step lands exactly on the first and the loop joins up.
    const turn = (u: number): number => pitch * ((J * Math.floor(u * F + 1e-9)) / F + 0.25);
    const line = 0.045 * fx.p.spokeWidth * Math.max(1, Math.sqrt(chunk));
    const shrink = { size: ramp(1, 0, ease.in) };
    const L = fx.p.lampSize;
    const lampAt: Vec2 = [-1.0 * R - 0.2, 1.3 * R + 0.2];

    // ---- the shadow of the spokes on the wall behind, thrown from the lamp
    fx.shape(spokes, {
      name: 'shadow', pos: [0.32 * R, -0.28 * R], size: S, color: 'secondary', alpha: soft ? 0.5 : 1, glow: 0, close: shrink,
      p: {
        radius: FIT, spokes: N, turn, width: (u: number) => line * 1.4 * frozen(cell(u)), blur: flat ? 0 : 1 - fx.p.shadow,
      },
    });

    // ---- the ghost disc the spokes smear into as the lamp falters
    if (flat) {
      fx.shape(solidRing, {
        name: 'smear', size: S, color: 'accent', color2: 'primary', glow: 0, close: shrink,
        p: {
          radius: 0.5 * FIT + 0.07, width: (u: number) => (0.86 * FIT - 0.14) * Math.min(1, fx.p.smear) * ghost(cell(u)),
        },
      });
    } else {
      fx.shape(disc, {
        name: 'smear', size: S, color: 'accent', color2: 'primary', alpha: (u: number) => 0.55 * fx.p.smear * ghost(cell(u)), glow: 0.9, close: shrink,
        p: { radius: FIT, hole: 0.14, bloom: 0.8 },
      });
    }

    // ---- the spokes, frozen as bright lines while the lamp holds
    fx.shape(spokes, {
      name: 'spokes', size: S, color: 'core', glow: 1, close: shrink,
      p: { radius: FIT, spokes: N, turn, width: (u: number) => line * frozen(cell(u)) },
    });

    // ---- the tyre and the hub
    if (flat) {
      fx.shape(solidRing, {
        name: 'rim', size: S, color: 'primary', color2: 'secondary', glow: 0, close: shrink,
        p: { radius: FIT, width: 0.09 * Math.max(1, Math.sqrt(chunk)) },
      });
    } else {
      fx.shape(ring, {
        name: 'rim', size: S, color: 'primary', color2: 'secondary', glow: 0.8, close: shrink,
        p: { radius: FIT, width: 0.07, bloom: 0.8 },
      });
    }
    fx.shape(disc, {
      name: 'rim', size: 0.2 * S, color: 'secondary', color2: 'core', glow: 0.8, close: shrink,
      p: { radius: 0.7, hole: -1, bloom: 0.5 },
    });

    // ---- sparks of light flicking off the rim
    if (fx.p.glints > 0) {
      fx.sprites({
        name: 'glints', sprite: 'spark', rate: fx.p.glints * n, life: [0.2, 0.5], from: { shape: 'ring', r: R },
        speed: [0.8, 2.2], drag: 2, size: [0.05, 0.09], aspect: [2, 3.5], sizeOver: fall(0.3), alphaOver: flat ? undefined : fall(0.4),
        color: ['core', 'accent', 'primary'], glow: 1, close: { size: ramp(1, 0, ease.in) },
      });
    }

    // ---- the streetlamp: a small hot head with a halo, guttering with each flicker
    if (soft) {
      fx.shape(glow, {
        name: 'lamp', pos: lampAt, size: 1.6 * L, color: 'primary', color2: 'core', glow: 1, p: { power: 1.7 },
        alpha: (u: number) => 0.6 * lamp(cell(u)), close: shrink,
      });
    }
    fx.shape(disc, {
      name: 'lamp', pos: lampAt, size: (u: number) => 0.2 * L * (0.55 + 0.45 * lamp(cell(u))), color: 'primary', color2: 'core', glow: 1,
      p: { radius: 0.7, hole: -1, bloom: 0.5 }, close: shrink,
    });
    fx.light({
      name: 'lamp', pos: lampAt, color: 'primary', intensity: (u: number) => 0.2 + 0.9 * lamp(cell(u)), radius: 4 * R + 1, close: { alpha: ramp(1, 0) },
    });
    fx.sound('whoosh', { loop: true, volume: 0.25 });
  },
});
