import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { palletDeck, scrapHeap } from '../../shapes/pallet-scrap.ts';

type Params =
  | 'span'
  | 'slats'
  | 'bow'
  | 'crack'
  | 'loadTime'
  | 'scrapSize'
  | 'spill'
  | 'dust'
  | 'chips';

const DURATION = 2.7;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => ease.smooth(clamp01(x));
const UP = Math.PI / 2;

export default defineEffect({
  id: 'destruction.pallet-buckling-under-scrap',
  title: 'Wooden pallet buckling under scrap',
  category: 'destruction',
  use: 'Play on a pallet loaded with scrap metal when the slats bow, crack and give way under the weight.',
  find: {
    en: [
      'wooden pallets buckling under scrap',
      'pallet slats bowing under scrap pile',
      'loaded wooden pallet sagging and cracking',
      'pallet collapsing under junk metal',
      'wooden pallet crushed by scrap heap',
    ],
    zh: ['木托盘被废料压弯', '托盘木板承重弯曲断裂', '木栈板被金属废料压垮', '货盘木板受重压变形'],
  },
  events: ['break.wood', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.15,
  center: [0, 0.13],
  kind: 'deform',
  objects: ['pallet', 'scrap'],
  params: {
    span: { default: 2.25, min: 1.8, max: 2.8, about: 'Half width of the pallet and the whole effect.' },
    slats: { default: 5, min: 3, max: 7, about: 'Number of deck slats across the pallet.' },
    bow: { default: 0.27, min: 0.12, max: 0.36, about: 'How far the slats sag downward at their centre.' },
    crack: { default: 0.85, min: 0, max: 1, about: 'How far the middle slat snaps open; 0 leaves every slat bowed but unbroken.' },
    loadTime: { default: 0.95, min: 0.45, max: 1.45, about: 'Seconds the scrap weighs down the slats before the first slat snaps.' },
    scrapSize: { default: 1, min: 0.65, max: 1.25, about: 'Size of the scrap heap sitting on the pallet.' },
    spill: { default: 0.6, min: 0, max: 1, about: 'How much loose scrap slides off the right side; 0 for none.' },
    dust: { default: 0.75, min: 0, max: 1, about: 'Amount of dust billowing out from under the load; 0 for none.' },
    chips: { default: 20, min: 4, max: 44, about: 'Number of wood splinters thrown out when the slat snaps.' },
  },
  variants: {
    lightLoad: {
      about: 'A light load only sags the slats and sifts a little dust, with no snap.',
      params: { bow: 0.14, crack: 0, spill: 0, dust: 0.28, chips: 6, loadTime: 1.3 },
    },
    heavyScrap: {
      about: 'A huge, deep overload crushes the pallet fast and spills scrap everywhere.',
      params: { bow: 0.36, crack: 1, scrapSize: 1.25, spill: 1, dust: 1, chips: 42, loadTime: 0.62, span: 2.5 },
      colors: ['#c88b4a', '#5f3a20', '#ee8a3c'],
    },
    slowCollapse: {
      about: 'The strain builds slowly and the slats give way in slow motion.',
      speed: 0.55,
      params: { bow: 0.34, crack: 1, loadTime: 1.4, dust: 0.9, spill: 0.8, chips: 28 },
    },
    dustStorm: {
      about: 'Thick clouds of dust roll out around a dust-coloured heap as the pallet breaks.',
      params: { dust: 1, bow: 0.3, crack: 0.8, spill: 0.9, chips: 32, scrapSize: 1.12 },
      colors: ['#9a8f7c', '#4a433a', '#e0cfa8'],
    },
  },
  build(fx: Fx<Params>) {
    const p = fx.p as Record<Params, number>;
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const span = p.span;
    const halfW = span;
    const halfH = 0.7 * span;
    const centreY = 0.66 * halfH;
    const tCrack = Math.min(p.loadTime, DURATION - 0.55);
    const room = DURATION - tCrack - 0.05;
    const breakX = fx.rand.range(-0.16, 0.16);
    const tilt0 = fx.rand.range(-0.05, 0.05);
    const drift = fx.rand.range(-0.5, 0.5);

    // Deck slats sag under the load, then judder with a small rebound when the middle one snaps.
    const bowCurve = (u: number): number => {
      const t = u * DURATION;
      if (t <= tCrack) return smooth(t / tCrack) + (calm ? 0 : 0.022 * smooth(t / Math.max(0.2, tCrack * 0.7)) * Math.sin(t * 38));
      const dt = t - tCrack;
      const rebound = calm ? 0 : 0.1 * Math.exp(-5 * dt) * Math.sin(13 * dt);
      return 1 + rebound + 0.05 * smooth(dt / 0.6);
    };
    const crackCurve = (u: number): number => smooth((u * DURATION - tCrack) / 0.09) * p.crack;
    const slipCurve = (u: number): number => smooth((u * DURATION - tCrack - 0.1) / 0.62) * p.spill;
    const tiltCurve = (u: number): number => tilt0 + (calm ? 0.012 : 0.03) * bowCurve(u) + 0.11 * slipCurve(u);
    const exit = (u: number): number => smooth((0.985 - u) / 0.11);
    const sizeW = (u: number) => halfW * exit(u);
    const sizeH = (u: number) => halfH * exit(u);

    // 1. Floor dust ring spreading out from under the pallet as the blocks give way.
    if (p.dust > 0) {
      const ringDur = Math.min(0.9, room);
      fx.shape(ring, {
        name: 'dust',
        space: 'ground',
        at: tCrack,
        dur: ringDur,
        pos: [0, 0],
        size: [(u: number) => span * (0.40 + 0.44 * ease.outCubic(u)), (u: number) => span * (0.18 + 0.20 * ease.outCubic(u))],
        color: 'primary',
        color2: 'secondary',
        glow: 0.2,
        alpha: keys([0, 0], [0.08, 0.62], [0.5, 0.46], [1, 0]),
        p: {
          radius: ramp(0.16, 0.88, ease.outCubic),
          width: keys([0, 0.14], [0.55, 0.11], [1, 0.01]),
          bloom: 0.35,
        },
      });
    }

    // 2. Dust cloud billowing up behind the breaking pallet, an upright procedural volume.
    if (p.dust > 0) {
      const volDur = Math.min(1.5, room - 0.02);
      fx.volume({
        name: 'dust',
        material: 'earth',
        fallback: billow,
        at: tCrack + 0.02,
        dur: volDur,
        pos: (u: number) => [breakX * span * 0.5 + drift * span * 0.25 * u, 0.16 * span + 0.28 * span * ease.outCubic(u)],
        size: (u: number) => span * (0.3 + 0.4 * ease.outCubic(u)),
        thickness: 0.85,
        density: (u: number) => p.dust * (1.15 - 0.5 * u),
        turbulence: 1,
        flow: 0.45,
        color: 'core',
        color2: 'primary',
        color3: 'secondary',
        glow: 0,
        alpha: keys([0, 0], [0.1, 0.85], [0.5, 0.62], [1, 0]),
        p: { age: (u: number) => 0.06 + 0.86 * u },
      });
    }

    // 3. The pallet itself: slats bowing, centre block crushing and the middle slat snapping open.
    fx.shape(palletDeck, {
      name: 'pallet',
      dur: DURATION,
      pos: [0, centreY],
      size: [sizeW, sizeH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: {
        bow: (u: number) => p.bow * bowCurve(u),
        crack: crackCurve,
        rows: Math.round(p.slats),
        breakX,
      },
    });

    // 4. The scrap heap riding on the deck, sagging into the dip and tilting as its loose plate slides off.
    fx.shape(scrapHeap, {
      name: 'scrap',
      dur: DURATION,
      pos: [0, centreY],
      size: [sizeW, sizeH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: {
        dip: (u: number) => p.bow * bowCurve(u) * 0.92,
        slip: slipCurve,
        tilt: tiltCurve,
        scale: p.scrapSize * 0.85,
      },
    });

    // 5. Solid chunks of scrap that break loose and tumble off the right side under real gravity.
    const chunks = Math.round(9 * p.spill * fx.intensity);
    if (chunks > 0) {
      fx.mesh({
        name: 'scrap',
        geometry: 'chunks',
        at: tCrack + 0.18,
        dur: Math.min(0.85, room - 0.1),
        count: chunks,
        pos: [0.42 * span, 0, 0.72 * span],
        radius: 0.22 * span,
        size: (u: number) => 0.085 * span * k * (1 - 0.15 * u),
        speed: (calm ? 0.45 : 0.85) * k,
        lift: (calm ? 0.3 : 0.5) * k,
        gravity: 6,
        drag: 0.35,
        spin: (calm ? 2.5 : 5.5) * k,
        variation: 0.5,
        erode: keys([0, 0], [0.5, 0], [0.85, 1], [1, 1]),
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        rim: 0.5,
        emissive: 0.05,
        fallback: {
          shape: disc,
          spec: { dur: 0.8, size: 0.16 * span * k, color: 'primary', color2: 'secondary', p: { radius: 0.85, hole: -0.1, bloom: 0.3 } },
        },
      });
    }

    // 6. Wood splinters thrown out of the snapped slat in a 3D burst.
    const splinterCount = Math.max(1, Math.round(p.chips * fx.intensity));
    const chipLifeMax = Math.min(0.85, room - 0.12);
    fx.field({
      name: 'splinters',
      sprite: 'shard',
      at: tCrack,
      emit: Math.min(0.1, chipLifeMax * 0.3),
      count: splinterCount,
      life: [chipLifeMax * 0.55, chipLifeMax],
      from3d: { shape: 'box', at: [breakX * span, 0.18 * span, 0], w: 0.2 * span, h: 0.08 * span, d: 0.3 * span },
      dir: UP,
      spread: 1.9,
      speed: [1.6 * k, 4.2 * k],
      gravity: 7,
      drag: 0.6,
      rot: [0, 6.28],
      spin: [-12, 12],
      size: [0.035 * k, 0.085 * k],
      aspect: [1.5, 3],
      sizeOver: (u: number) => 1 - u * u,
      alphaOver: keys([0, 0], [0.06, 0.95], [0.6, 0.8], [1, 0]),
      color: ['core', 'primary', 'secondary'],
      glow: 0.05,
    });

    // 7. Puffs of dust rolling out sideways along the floor from under the pallet.
    const puffCount = Math.round(16 * p.dust * fx.intensity);
    if (puffCount > 0) {
      const puffEmit = Math.min(0.22, room * 0.3);
      const puffLifeMax = Math.min(1.05, room - puffEmit - 0.04);
      for (const dir of [0, Math.PI]) {
        fx.field({
          name: 'dust',
          sprite: 'puff',
          at: tCrack + 0.02,
          emit: puffEmit,
          count: Math.max(1, Math.round(puffCount / 2)),
          life: [puffLifeMax * 0.55, puffLifeMax],
          from3d: { shape: 'box', w: 0.4 * span, h: 0.08 * span, d: 0.4 * span, at: [0, 0.1 * span, 0] },
          dir,
          spread: 0.7,
          speed: [0.55 * span * (calm ? 0.5 : 1), 1.05 * span * (calm ? 0.5 : 1)],
          gravity: -0.15,
          drag: 1.5,
          dragZ: 1.5,
          flow: { strength: 0.2, scale: 0.65, scroll: 1, z: 0.18 },
          size: [0.075 * span, 0.17 * span],
          sizeOver: keys([0, 0.22], [0.16, 0.75], [0.45, 1], [0.75, 0.92], [1, 0.06]),
          alphaOver: keys([0, 0], [0.1, 0.85], [0.55, 0.6], [1, 0]),
          material: 'earth',
          color: ['core', 'primary', 'secondary'],
          glow: 0.05,
        });
      }
    }

    fx.sound('click', { at: tCrack * 0.34, volume: 0.26, pitch: 0.5 });
    fx.sound('click', { at: tCrack * 0.68, volume: 0.3, pitch: 0.42 });
    fx.sound('hit', { at: tCrack, volume: 0.44, pitch: 0.46 });
    fx.sound('heavy', { at: tCrack + 0.08, volume: 0.4, pitch: 0.52 });
    fx.feel({ at: tCrack, shake: 0.14, hitstop: 25 });
  },
});
