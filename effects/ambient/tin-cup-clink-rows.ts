import { bump, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { cartWoodenRail, hangingTinCups } from '../../shapes/ambient-tin-cup-clink-rows.ts';

type Params =
  | 'cupCount'
  | 'tapRate'
  | 'sparkDrop'
  | 'rackScale'
  | 'cupSway'
  | 'sparkRate'
  | 'stickWidth'
  | 'mistRate';

const OPEN = 0.22;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const nCups = Math.round(fx.p.cupCount);
  const taps = Math.round(fx.p.tapRate);
  const sDrop = fx.p.sparkDrop;
  const sc = fx.p.rackScale;
  const sway = fx.p.cupSway;
  const spkRate = fx.p.sparkRate;
  const stW = fx.p.stickWidth;
  const mRate = fx.p.mistRate;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Exact spatial alignment across wooden rail, hanging tin cups, stick sweep, clink rings and brass rim sparks.
  const cupQuad = 1.50 * sc;
  const cupCenterY = 0.04 * sc;
  const pivotY = cupCenterY + 0.28 * cupQuad;
  const cupScale = (1.08 - 0.32 * ((nCups - 3) / 3)) * cupQuad;
  const rimY = pivotY - 0.11 * cupScale;
  const rowHalfW = 0.61 * cupQuad;

  const railW = cupQuad;
  const railH = 0.52 * cupQuad;
  // Align brass hanging pin (barY - barHalfH - 0.032 inside railH) directly onto cup hook pivotY!
  const railY = pivotY + 0.04 * cupQuad;

  const cupX = (i: number): number => {
    const slot = nCups <= 1 ? 0 : (i / (nCups - 1)) * 2 - 1;
    return slot * rowHalfW;
  };

  // Clean release curves: shapes close cleanly via `open` by 0.64, then drop `size` to 0 unseen (zero pop, zero flat ghost!).
  const railClose = {
    size: (e: number): number => (e < 0.68 ? 1 : Math.max(0, 1 - (e - 0.68) / 0.16)),
    p: { open: keys([0, 1], [0.16, 1], [0.66, 0]) },
    ...(soft ? { alpha: keys([0, 1], [0.30, 0.9], [0.68, 0]) } : {}),
  };
  const cupsClose = {
    size: (e: number): number => (e < 0.66 ? 1 : Math.max(0, 1 - (e - 0.66) / 0.16)),
    p: { open: keys([0, 1], [0.14, 1], [0.64, 0]) },
    ...(soft ? { alpha: keys([0, 1], [0.28, 0.9], [0.66, 0]) } : {}),
  };

  // 1. Brief opening arrival (0..OPEN) handing off seamlessly into the 2 s looping rail & hanging cups.
  fx.shape(cartWoodenRail, {
    name: 'cartRail',
    facing: 'upright',
    loop: false,
    at: 0,
    dur: OPEN,
    pos: [0, railY, -0.1 * sc],
    size: [railW, railH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.24 : 0,
    alpha: flat ? 1 : ramp(0.25, 1, ease.outCubic),
    close: railClose,
    p: { open: ramp(0.28, 1, ease.outCubic), count: nCups, glow: 0.5 },
  });

  fx.shape(hangingTinCups, {
    name: 'tinCups',
    facing: 'upright',
    loop: false,
    at: 0,
    dur: OPEN,
    pos: [0, cupCenterY, 0.06 * sc],
    size: cupQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.30 : 0,
    alpha: flat ? 1 : ramp(0.25, 1, ease.outCubic),
    close: cupsClose,
    p: { open: ramp(0.28, 1, ease.outCubic), phase: 0, count: nCups, taps, sway: calm ? sway * 0.45 : sway },
  });

  // 2. Standing wooden market-cart rail & brass pins (exact 2 s loop).
  fx.shape(cartWoodenRail, {
    name: 'cartRail',
    facing: 'upright',
    at: OPEN,
    pos: [0, railY, -0.1 * sc],
    size: [railW, railH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.24 : 0,
    close: railClose,
    p: {
      open: 1,
      count: nCups,
      glow: (u) => 0.45 + 0.35 * Math.sin(u * Math.PI * 2 * taps),
    },
  });

  // 3. Standing row of dented tin dipper cups swinging & flashing in a seamless tap cascade (exact 2 s loop).
  fx.shape(hangingTinCups, {
    name: 'tinCups',
    facing: 'upright',
    at: OPEN,
    pos: [0, cupCenterY, 0.06 * sc],
    size: cupQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.34 : 0,
    close: cupsClose,
    p: {
      open: 1,
      phase: (u) => u,
      count: nCups,
      taps,
      sway: calm ? sway * 0.45 : sway,
    },
  });

  fx.light({
    name: 'tinCups',
    at: 0,
    pos: [0, rimY],
    color: own('tinCups') ? 'primary' : 'accent',
    intensity: (u) => (0.85 + 0.30 * Math.abs(Math.sin(u * Math.PI * nCups * taps))) * k,
    radius: 2.2 * sc,
    close: { alpha: keys([0, 1], [0.62, 0]) },
  });

  // 4. Small crisp brass clink rings pulsing outward off each cup rim right as it is tapped (seamless 2 s loop!).
  const ringR = 0.56 * sc * (1 - 0.08 * (nCups - 3));
  for (let i = 0; i < nCups; i++) {
    const cx = cupX(i);
    const hitOffset = (i + 0.35) / nCups;
    const localU = (u: number): number => {
      const f = (u * taps - hitOffset) % 1;
      return f < 0 ? f + 1 : f;
    };
    const pulseWindow = 0.36;
    fx.shape(ring, {
      name: 'clinkRings',
      facing: [0, 0.94, 0.34],
      at: OPEN,
      pos: [cx, rimY, 0.08 * sc],
      size: [
        (u) => (localU(u) < pulseWindow ? ringR * 1.15 : 0),
        (u) => (localU(u) < pulseWindow ? ringR * 0.42 : 0),
      ],
      color: 'accent',
      color2: 'primary',
      glow: soft ? 0.62 : 0,
      alpha: flat
        ? 1
        : (u) => {
            const lu = localU(u) / pulseWindow;
            if (lu >= 1) return 0;
            return lu < 0.2 ? 0.4 + 3 * lu : Math.max(0, 1 - (lu - 0.2) / 0.8);
          },
      close: {
        size: keys([0, 1], [0.35, 0]),
        alpha: keys([0, 1], [0.35, 0]),
      },
      p: {
        radius: (u) => 0.20 + 0.40 * ease.outCubic(Math.min(1, localU(u) / pulseWindow)),
        width: (u) => {
          const lu = localU(u) / pulseWindow;
          if (lu >= 1) return 0;
          if (flat) return lu < 0.62 ? 0.18 : 0;
          return 0.16 * (1 - lu * 0.72);
        },
        bloom: soft ? 0.68 : 0,
      },
    });
  }

  // 5. Vendor's tapping stick arc gliding rhythmically down the line across the cup rims (seamless 2 s loop!).
  const stickCycle = (u: number): number => (u * taps) % 1;
  fx.ribbon({
    name: 'stickArc',
    at: OPEN,
    path: (s, _u) => {
      const x = -rowHalfW * 1.12 + s * rowHalfW * 2.24;
      const hop = calm ? 0 : Math.abs(Math.sin(s * Math.PI * nCups)) * 0.12 * sc;
      return [x, rimY - 0.04 * sc - hop, 0.16 * sc + 0.08 * sc * Math.sin(s * Math.PI * nCups)];
    },
    head: (u) => Math.min(1, stickCycle(u) / 0.82),
    tail: (u) => {
      const c = stickCycle(u);
      return c < 0.22 ? 0 : Math.min(1, (c - 0.22) / 0.72);
    },
    width: (u) => {
      const c = stickCycle(u);
      if (c > 0.90) return 0;
      return stW * (c < 0.12 ? c / 0.12 : c > 0.72 ? (0.90 - c) / 0.18 : 1.05);
    },
    color: soft ? ['secondary', 'primary', 'accent'] : ['primary', 'accent'],
    alpha: flat
      ? 1
      : (u) => {
          const c = stickCycle(u);
          if (c > 0.92) return 0;
          return c < 0.10 ? (c / 0.10) * 0.85 : c > 0.74 ? ((0.92 - c) / 0.18) * 0.85 : 0.85;
        },
    glow: soft ? 0.58 : 0,
    segments: 28,
    close: { size: keys([0, 1], [0.30, 0]), alpha: keys([0, 1], [0.30, 1], [0.38, 0]) },
  });

  // 6. Brass rim sparks flicking off the tapped tin cups and cascading downward under real gravity!
  const sRate = spkRate * fx.intensity * (calm ? 0.45 : 1);
  if (sRate > 0) {
    fx.sprites({
      name: 'brassSparks',
      at: 0.14,
      sprite: 'spark',
      rate: sRate,
      life: [0.25, 0.5],
      from: {
        shape: 'line',
        from: [-rowHalfW * 0.98, rimY],
        to: [rowHalfW * 0.98, rimY],
      },
      dir: Math.PI / 2,
      spread: 2.75,
      speed: calm ? [0.75, 1.35] : [1.35 * sDrop, 2.7 * sDrop],
      drag: 1.75,
      gravity: 2.25 * sDrop,
      rot: 'velocity',
      size: pixel
        ? [0.046 * Math.sqrt(sc), 0.068 * Math.sqrt(sc)]
        : [0.052 * Math.sqrt(sc), 0.086 * Math.sqrt(sc)],
      aspect: flat ? [1.5, 2.3] : [2.2, 3.8],
      sizeOver: keys([0, 0.75], [0.25, 1], [0.76, 0.35], [1, 0]),
      ...(flat ? {} : { alphaOver: bump(0.32) }),
      color: [hot('brassSparks'), 'accent', 'primary'],
      glow: soft ? 0.92 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.75 * sc,
      close: { size: keys([0, 1], [0.28, 0]) },
    });
  }

  // 7. Pale first-light water-cart mist motes lifting buoyantly beneath the hanging cups (negative real gravity!).
  const mistN = mRate * fx.intensity * (calm ? 0.5 : 1);
  if (mistN > 0) {
    fx.sprites({
      name: 'dawnMist',
      at: 0.16,
      sprite: 'mote',
      rate: mistN,
      life: [0.5, 1.0],
      from: {
        shape: 'box',
        w: rowHalfW * 2.1,
        h: 0.24 * sc,
        at: [0, rimY - 0.48 * sc],
      },
      dir: Math.PI / 2,
      spread: 0.8,
      speed: [0.22, 0.55],
      drag: 1.9,
      gravity: -1.15,
      size: flat
        ? [0.050 * Math.sqrt(sc), 0.078 * Math.sqrt(sc)]
        : [0.064 * Math.sqrt(sc), 0.108 * Math.sqrt(sc)],
      sizeOver: keys([0, 0.35], [0.30, 1], [0.78, 0.6], [1, 0]),
      ...(flat ? {} : { alphaOver: bump(0.38) }),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.52 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * sc,
      close: { size: keys([0, 1], [0.28, 0]) },
    });
  }

  // Rhythmic metallic tin-cup clink chimes looping cleanly across the row!
  fx.sound('sparkle', { loop: true, pitch: 0.96 + 0.12 * taps, volume: 0.48 });
  fx.sound('pop', { when: 'stop', pitch: 0.90, volume: 0.42 });
}

export default defineEffect({
  id: 'ambient.tin-cup-clink-rows',
  title: 'Tin Cup Clink Rows',
  category: 'ambient',
  source: 'tin-cup-clink-rows/dented-dipper-row-dawn',
  use: 'Hang above a market water cart, tea stall or dawn bazaar: a row of dented tin dipper cups hangs on a wooden rail while a vendor stick taps down the line one cup at a time, sending small rings of brass sparks flicking off each rim.',
  find: {
    en: ['tin cup', 'clink', 'dipper', 'water cart', 'market stall', 'bazaar', 'brass sparks', 'wooden rail', 'chime', 'vendor'],
    zh: ['铁皮杯', '水车挂杯', '敲击叮当', '早市集摊', '铜火花', '木架挂钩'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: 2,
  attack: 0.22,
  release: 0.48,
  extent: 2.3,
  extentMax: 3.4,
  elemental: true,
  params: {
    cupCount: {
      default: 5,
      min: 3,
      max: 6,
      about: 'Number of dented tin dipper cups hanging along the wooden water-cart rail; rounded to a whole number.',
    },
    tapRate: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of times the vendor stick taps down the full row of cups per 2 s cycle; rounded to a whole number.',
    },
    sparkDrop: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Gravity pull and scatter energy carrying the flicked brass sparks downward off each struck cup rim.',
    },
    rackScale: {
      default: 1.25,
      min: 0.78,
      max: 1.58,
      about: 'Overall span and scale of the wooden hanging rail, tin dipper cups and rim clink rings, in units.',
    },
    cupSway: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Pendulum kick amplitude of each dented tin cup when knocked by the vendor stick.',
    },
    sparkRate: {
      default: 26,
      min: 0,
      max: 52,
      about: 'Rate of brass rim sparks flicking off the tapped tin cups per second; 0 for none.',
    },
    stickWidth: {
      default: 0.08,
      min: 0.03,
      max: 0.16,
      about: 'Thickness of the vendor stick sweep ribbon tapping rhythmically across the cup rims, in units.',
    },
    mistRate: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Rate of pale dawn water-cart mist motes lifting gently beneath the hanging cups per second; 0 for none.',
    },
  },
  variants: {
    marketDawn: {
      about: 'Warm brass-lit morning bazaar: six lively swinging tin cups, double-time stick taps, golden rim sparks and rising cart mist.',
      colors: ['#f2c265', '#6e4c36', '#fff2a6'],
      params: { cupCount: 6, tapRate: 2, sparkRate: 42, cupSway: 1.45, mistRate: 18 },
    },
    copperTeaStall: {
      about: 'Burnished copper chai-cart dippers: oversized three-cup row swinging deeply with heavy cascading sparks and bold stick sweep.',
      colors: ['#e08448', '#52342c', '#ffd68a'],
      speed: 0.85,
      params: { cupCount: 3, sparkDrop: 1.7, rackScale: 1.45, stickWidth: 0.14, sparkRate: 38 },
    },
    silverRainCart: {
      about: 'Cool pewter-tin monsoon cart: five steel cups tapped briskly three times per cycle with frosty cyan chime rings and rising mist.',
      colors: ['#9cd8f0', '#486075', '#e8faff'],
      speed: 1.15,
      params: { cupCount: 5, tapRate: 3, sparkDrop: 0.55, mistRate: 22, cupSway: 1.3 },
    },
    quietRack: {
      about: 'Still empty-hour water cart: compact four-cup rack swaying lightly with subtle rim chimes and no stick trail, sparks or mist.',
      colors: ['#b5c4cc', '#574e47', '#f0e2c2'],
      params: { cupCount: 4, rackScale: 0.9, cupSway: 0.5, sparkRate: 0, mistRate: 0 },
      parts: { stickArc: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
