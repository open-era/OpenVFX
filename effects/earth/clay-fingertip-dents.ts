import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clayBed, clayDents } from '../../shapes/clay-fingertip-dents.ts';

type Param = 'fingers' | 'size' | 'depth' | 'fillSpeed' | 'stagger' | 'splay' | 'lip' | 'ridges' | 'crumbs' | 'dust';

const DURATION = 3.3;
const BASE = 1.7;
const unit = (x: number) => clamp01(x);
const smooth = (x: number) => ease.smooth(clamp01(x));

/**
 * A hand's fingertips press separate oval dimples into soft clay: each dent sinks with a rolled clay lip and
 * fingerprint ridges, holds a moment, then fills back in one after another until the clay is smooth again. Clay
 * crumbs and a little dry dust are squeezed out as the press lands, and the patch of clay settles away at the end.
 * `calm` is the reduced-motion version: no crumbs, a slower softer dust puff, the same dimples and sounds.
 */
function press(fx: Fx<Param>, calm: boolean): void {
  const { fingers, size, depth, fillSpeed, stagger, splay, lip, ridges, crumbs, dust } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const S = BASE * size * k;
  const t = (u: number) => u * DURATION;
  const spin = fx.rand.range(-0.32, 0.32);
  const dx = fx.rand.range(-0.08, 0.08);
  const dy = fx.rand.range(-0.05, 0.05);
  const flat = fx.look.solid > 0;

  // Press in quickly, hold, then fill back in: the fill starts at a fixed moment so the press always reads, and
  // ends before the clay settles away.
  const pressIn = (u: number) => ease.outCubic(unit(t(u) / 0.2));
  const fillStart = 0.8;
  const fillDur = Math.max(0.8, (DURATION - 0.62 - fillStart) / fillSpeed);
  const fillEnd = Math.min(DURATION - 0.36, fillStart + fillDur);
  const fill = (u: number) => ease.inOut(unit((t(u) - fillStart) / (fillEnd - fillStart)));
  const settle = (u: number) => smooth((t(u) - (DURATION - 0.85)) / 0.85);
  const grow = (u: number) => 0.72 + 0.28 * pressIn(u);
  // Clay that stands on the floor shrinks and fades away; a flat theme shrinks it from alpha, so the curve keeps
  // its peak early and reaches zero well before the last frame.
  const bedAlpha = flat ? keys([0, 1], [0.78, 1], [0.94, 0], [1, 0]) : keys([0, 1], [0.62, 1], [0.96, 0], [1, 0]);

  // The pressed pad of clay the dents sit in (the object; a game with its own clay switches it off).
  fx.shape(clayBed, {
    name: 'clay', space: 'ground', dur: DURATION, pos: [dx, dy], rot: spin,
    size: u => S * grow(u) * (1 - 0.24 * settle(u)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: bedAlpha, glow: flat ? 0 : 0.06,
    p: { wet: fx.look.edge > 0.2 ? 1 : 0.45, grain: 1 },
  });

  // The separate fingertip dimples: they press in, then fill one after another until nothing is left.
  fx.shape(clayDents, {
    name: 'dimples', space: 'ground', dur: DURATION, pos: [dx, dy], rot: spin,
    size: u => S * grow(u) * (1 - 0.1 * settle(u)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 1], [0.9, 1], [0.98, 0], [1, 0]), glow: flat ? 0 : 0.05,
    p: {
      count: fingers, depth: (u: number) => pressIn(u) * depth, lip, ridges,
      fill, stagger, splay,
    },
  });

  // Finger centres in the dimple shader's own layout, so crumbs and dust come off each fingertip dent.
  const n = Math.max(1, Math.min(5, Math.round(fingers)));
  const cs = Math.cos(spin);
  const sn = Math.sin(spin);
  const finger: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const fq = n > 1 ? i / (n - 1) : 0.5;
    const arc = 2 * fq - 1;
    const lx = (-0.55 + 1.1 * fq) * (0.55 + 0.45 * splay) * S;
    const ly = (-0.08 + 0.28 * (1 - arc * arc)) * S;
    finger.push([dx + cs * lx - sn * ly, dy + sn * lx + cs * ly]);
  }

  // Clay crumbs squeezed out at each fingertip press, skittering across the clay and falling back.
  if (crumbs >= 1 && !calm) {
    const per = Math.max(1, Math.round((crumbs * fx.intensity) / n));
    for (const [fx0, fy0] of finger) {
      fx.field({
        name: 'crumbs', space: 'ground', sprite: 'shard', at: 0.14, emit: 0.12,
        count: per,
        life: [0.5, 0.95],
        from: { shape: 'disc', at: [fx0, fy0], r: 0.05 * S },
        from3d: { shape: 'sphere', at: [fx0, fy0, 0.05], r: 0.11 * S },
        speed: [0.4 * k, 1.15 * k], tilt: 0.9, gravityZ: -6 * k, drag: 2.4,
        size: [0.045 * k, 0.095 * k], sizeOver: keys([0, 0.9], [0.35, 1], [1, 0.25]),
        spin: [-7, 7], rot: [0, 6.283],
        color: ['primary', 'secondary', 'accent'],
        alphaOver: keys([0, 0], [0.08, 1], [0.7, 1], [1, 0]),
        glow: flat ? 0 : 0.08,
      });
    }
  }

  // A low puff of dry clay dust pressed out round each fingertip and drifting up.
  if (dust >= 1) {
    const per = Math.max(1, Math.round((dust * fx.intensity) / n));
    for (const [fx0, fy0] of finger) {
      fx.field({
        name: 'dust', space: 'ground', sprite: 'puff', at: 0.14, emit: calm ? 0.4 : 0.36,
        count: per,
        life: [0.6, 1.1],
        from: { shape: 'disc', at: [fx0, fy0], r: 0.06 * S },
        from3d: { shape: 'sphere', at: [fx0, fy0, 0.12 * k], r: 0.16 * S },
        speed: [(calm ? 0.08 : 0.14) * k, (calm ? 0.3 : 0.5) * k], tilt: 0.95, gravityZ: 0.34 * k, drag: 1.9,
        size: [0.09 * k, 0.18 * k], sizeOver: keys([0, 0.5], [0.35, 1], [1, 1.25]),
        alpha: 0.45,
        alphaOver: keys([0, 0], [0.16, 1], [0.65, 0.6], [1, 0]),
        color: ['accent', 'secondary', 'primary'],
        glow: flat ? 0 : 0.12,
      });
    }
  }

  fx.sound('hit', { at: 0.05, volume: 0.3, pitch: 0.62 });
  fx.sound('sweep', { at: fillStart, volume: 0.12, pitch: 0.78 });
  fx.feel(calm ? {} : { shake: 0.05 * depth });
}

export default defineEffect({
  id: 'earth.clay-fingertip-dents',
  title: 'Fading fingertip dents in clay',
  category: 'earth',
  kind: 'deform',
  objects: ['clay'],
  use: 'Play on a clay or soft-dough surface where fingertips press separate dimples that slowly fill back in.',
  find: {
    en: [
      'fading fingertip dents in clay', 'fingertip dimples in clay', 'finger dents filling in', 'clay thumbprints fading',
      'soft clay dents slowly fill in', 'fingers pressed into clay', 'dimples rebound in dough',
    ],
    zh: ['黏土上渐渐平复的指尖凹痕', '黏土指尖按痕', '手指压痕慢慢填平', '黏土指印消退', '泥上指坑回平', '指尖压进软泥'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.6,
  elemental: true,
  params: {
    fingers: { default: 5, min: 3, max: 5, about: 'How many separate fingertip dents press into the clay; rounded to a whole number.' },
    size: { default: 1, min: 0.72, max: 1.45, about: 'Size of the whole press and its patch of clay, as a share of the usual span.' },
    depth: { default: 1, min: 0.45, max: 1.5, about: 'How deep each fingertip dent presses: deeper makes a darker hollow and a taller lip.' },
    fillSpeed: { default: 1, min: 0.55, max: 1.7, about: 'How quickly the dents fill back in: low is slow wet clay, high a quick springy clay.' },
    stagger: { default: 0.6, min: 0, max: 1, about: 'How much the dents fill one after another instead of all together; 0 fills them at once.' },
    splay: { default: 1, min: 0.65, max: 1.45, about: 'How far apart the fingertips fan across the clay.' },
    lip: { default: 1, min: 0.3, max: 2, about: 'Width and height of the rolled clay lip squeezed up round each dent.' },
    ridges: { default: 4, min: 0, max: 6, about: 'Fingerprint ridge rings inside each dent; 0 leaves smooth hollows.' },
    crumbs: { default: 14, min: 0, max: 32, about: 'Clay crumbs kicked out as the fingertips press; 0 for none.' },
    dust: { default: 12, min: 0, max: 26, about: 'Puffs of dry clay dust pressed out round the dents; 0 for none.' },
  },
  variants: {
    terracotta: {
      about: 'Warm red clay takes deep dents with tall rolled lips and tight ridges that fill back in slowly.',
      colors: ['#c56843', '#5e2c1e', '#ffc080', '#ffe9c9'],
      params: { depth: 1.3, lip: 1.55, fillSpeed: 0.72, ridges: 6, size: 1.08, stagger: 0.75 },
      speed: 0.95,
    },
    porcelain: {
      about: 'Pale smooth slip clay takes shallow, ridge-free dents that fill back in quickly and nearly at once.',
      colors: ['#c9d6d8', '#566169', '#f4fdff', '#ffffff'],
      params: { depth: 0.58, lip: 0.45, fillSpeed: 1.55, ridges: 0, crumbs: 2, dust: 4, stagger: 0.25 },
      speed: 1.1,
    },
    heavyClay: {
      about: 'Three heavy deep dents fill back slowly one after another as thick crumbs and dust spill out.',
      colors: ['#9a6b4a', '#3e2a1c', '#e7c092', '#fff0d6'],
      params: { fingers: 3, depth: 1.5, lip: 1.85, fillSpeed: 0.6, stagger: 0.95, splay: 0.78, crumbs: 28, dust: 22, size: 1.14 },
      speed: 0.9,
    },
    quickDab: {
      about: 'A small quick dab of fingertips that fills back in fast with only a few crumbs.',
      params: { size: 0.8, depth: 0.78, fillSpeed: 1.65, stagger: 0.3, ridges: 2, crumbs: 5, dust: 4 },
      speed: 1.3,
    },
  },
  build(fx) {
    press(fx, false);
  },
  reduced(fx) {
    press(fx, true);
  },
});
