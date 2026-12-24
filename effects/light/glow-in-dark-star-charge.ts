import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import {
  deskLampBeam,
  plasticGlowStars,
  starBackingSheet,
} from '../../shapes/light-glow-in-dark-star-charge.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'soakDuration'
  | 'lampBrightness'
  | 'starCount'
  | 'starScale'
  | 'afterglow'
  | 'sheetSize'
  | 'photons'
  | 'sparkles';

const DOWN_RIGHT = -0.96; // Along the angled desk lamp cone toward the star sheet.
const UP = Math.PI / 2;
const DURATION = 2.0;
const RING_ROOM = 1.22;

/** Shared builder for full and reduced-motion versions (`calm` steadies surge and removes camera punch). */
function make(fx: Fx<Params>, calm: boolean): void {
  const soakDur = fx.p.soakDuration;
  const lampBright = fx.p.lampBrightness;
  const starCount = Math.round(fx.p.starCount);
  const starScale = fx.p.starScale;
  const afterglow = fx.p.afterglow;
  const S = fx.p.sheetSize;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Act 1: Desk lamp shines on the sheet from 0 to switchOffAt, soaking light into each star.
  // Act 2: Lamp clicks off at switchOffAt; stars surge brightly in the dark, then settle cleanly before 1.76 s.
  const switchOffAt = soakDur;
  const totalDur = 1.74;
  const sheetY = -0.14;

  // ---- 1. Backing card sheet (`starSheet`): illuminated during soak, dims gently when lamp clicks off,
  // and retreats slightly ahead of the stars so the glowing stars are the last thing visible in the dark.
  const cardDur = 1.60;
  const sheetScale = (u: number): number => {
    const t = u * cardDur;
    if (t < 0.08) return 0.35 + 0.65 * ease.outBack(t / 0.08);
    if (t > 1.38) {
      const e = Math.min(1, (t - 1.38) / (cardDur - 1.38));
      const sc = 1 - ease.in(e);
      return flat && sc < 0.25 ? 0 : sc;
    }
    return 1;
  };
  const lampOnCurve = (u: number): number => {
    const t = u * cardDur;
    if (t >= switchOffAt) return 0;
    return flat ? 1 : Math.min(1, t / 0.08);
  };
  fx.shape(starBackingSheet, {
    name: 'starSheet',
    at: 0,
    dur: cardDur,
    pos: [0, sheetY],
    size: [(u) => 1.50 * S * sheetScale(u), (u) => 1.18 * S * sheetScale(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? Math.min(0.35, 0.16 * lampBright) : 0.04,
    alpha: flat ? 1 : keys([0, 0], [0.05, 1], [0.78, 0.85], [1, 0]),
    p: {
      lampOn: lampOnCurve,
      lampBright,
      solid: flat ? 1 : 0,
      chunk,
    },
  });

  // ---- 2. Switch-off phosphor surge wave (`chargeRing`): expands softly from the sheet right when the lamp clicks off.
  const ringDur = Math.min(0.46, Math.max(0.34, 1.82 - switchOffAt));
  if (flat) {
    fx.shape(solidRing, {
      name: 'chargeRing',
      at: switchOffAt,
      dur: ringDur,
      pos: [0, sheetY],
      size: 1.75 * S,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.28, 0.92, ease.outCubic),
        width: ramp(0.095 * chunk * (0.72 + 0.28 * afterglow), 0, ease.out),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'chargeRing',
      at: switchOffAt,
      dur: ringDur,
      pos: [0, sheetY],
      size: 1.75 * S * RING_ROOM,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.95,
      alpha: keys([0, 0], [0.14, Math.min(0.82, 0.48 * afterglow)], [0.55, 0.26], [1, 0]),
      p: {
        radius: ramp(0.26 / RING_ROOM, 0.90 / RING_ROOM, ease.outCubic),
        width: ramp(0.11 / RING_ROOM, 0.024 / RING_ROOM, ease.out),
        bloom: Math.min(1.4, 0.8 * afterglow),
      },
    });
  }

  // ---- 3. Five-pointed plastic glow stars (`stars`): soak up charge under the lamp, flare brightly on switch-off,
  // then slowly settle to a gentle dark-room afterglow before disappearing cleanly.
  const starCharge = (u: number): number => {
    const t = u * totalDur;
    const absorb = Math.min(1, t / Math.max(soakDur, 0.2));
    return ease.out(absorb) * Math.min(1, 0.55 + 0.45 * lampBright);
  };
  const starSurge = (u: number): number => {
    const t = u * totalDur;
    if (t < switchOffAt) return 0;
    const after = t - switchOffAt;
    const holdSpan = Math.max(0.35, 1.62 - switchOffAt);
    const localU = Math.min(1, after / holdSpan);
    // Quick bright bloom right after lamp clicks off, then slow lingering phosphor settle.
    const rise = ease.out(Math.min(1, localU / 0.18));
    const settleCurve = 1 - 0.58 * ease.inOut(Math.max(0, (localU - 0.18) / 0.82));
    const peak = (calm ? 0.78 : 1.0) * afterglow;
    return rise * settleCurve * peak;
  };
  const starSettle = (u: number): number => {
    const t = u * totalDur;
    if (t < 0.08) return 0.35 + 0.65 * ease.outBack(t / 0.08);
    if (t > 1.48) return Math.max(0, 1 - ease.in((t - 1.48) / (totalDur - 1.48)));
    return 1;
  };
  fx.shape(plasticGlowStars, {
    name: 'stars',
    at: 0,
    dur: totalDur,
    pos: [0, sheetY],
    size: [1.56 * S, 1.24 * S],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? Math.min(0.95, 0.58 * afterglow) : 0.22,
    alpha: 1,
    p: {
      count: starCount,
      scale: starScale,
      charge: starCharge,
      surge: starSurge,
      settle: starSettle,
      solid: flat ? 1 : 0,
      chunk,
    },
  });

  // ---- 4. Cool desk lamp hood & downward light cone (`lampBeam`): shines across Act 1, then clicks cleanly OFF!
  // The shade lingers just a fraction past switch-off (with beamOn = 0) so the player sees the lamp switch off, then retracts cleanly.
  const lampHoodDur = Math.min(1.52, switchOffAt + 0.26);
  const beamOn = (u: number): number => {
    const t = u * lampHoodDur;
    if (t >= switchOffAt) return 0;
    return flat ? 1 : Math.min(1, t / 0.08);
  };
  const hoodScale = (u: number): number => {
    const t = u * lampHoodDur;
    if (t < 0.08) return 0.4 + 0.6 * ease.out(t / 0.08);
    if (t > switchOffAt + 0.08) {
      const e = Math.min(1, (t - (switchOffAt + 0.08)) / 0.18);
      const sc = 1 - ease.in(e);
      return flat && sc < 0.25 ? 0 : sc;
    }
    return 1;
  };
  fx.shape(deskLampBeam, {
    name: 'lampBeam',
    at: 0,
    dur: lampHoodDur,
    pos: [-0.22 * S, 0.48 * S],
    size: [(u) => 1.78 * S * hoodScale(u), (u) => 1.48 * S * hoodScale(u)],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? Math.min(0.9, 0.52 * lampBright) : 0.15,
    alpha: 1,
    p: {
      beamOn,
      bright: lampBright,
      solid: flat ? 1 : 0,
      chunk,
    },
  });

  // ---- 5. Drifting lamp-beam photons/dust (`photons`): tiny light specks falling down the lamp cone onto the stars
  // under real downward gravity so gravity, wind and floor options all move and bounce them.
  fx.sprites({
    name: 'photons',
    sprite: 'mote',
    at: 0.04,
    count: fx.p.photons * k,
    emit: Math.max(0.20, soakDur - 0.12),
    life: [0.30, 0.52],
    from: { shape: 'box', w: 0.88 * S, h: 0.45 * S, at: [-0.55 * S, 0.72 * S] },
    dir: DOWN_RIGHT,
    spread: calm ? 0.22 : 0.55,
    speed: calm ? [0.60, 1.15] : [0.95, 1.85],
    gravity: 2.8,
    drag: 1.25,
    size: [0.065, 0.11],
    sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.65], [1, 0]) : bump(0.32),
    alphaOver: pix ? undefined : fade(0.10, 0.40),
    wobble: calm ? undefined : { amp: 0.06, freq: 1.8 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.4,
  });

  // ---- 6. Phosphor afterglow sparkles (`sparkles`): bright glints lifting gently off the charged stars once the lamp clicks off,
  // rising under buoyant negative gravity.
  fx.sprites({
    name: 'sparkles',
    sprite: 'flare',
    at: switchOffAt,
    count: fx.p.sparkles * k,
    emit: 0.22,
    life: [0.32, 0.52],
    from: { shape: 'box', w: 1.55 * S, h: 0.95 * S, at: [0, sheetY] },
    dir: UP,
    spread: calm ? 0.35 : 0.95,
    speed: calm ? [0.55, 1.05] : [1.0, 2.0],
    gravity: -1.5,
    drag: 1.35,
    size: [0.10, 0.18],
    rot: pix ? 0 : [0, 1.5],
    spin: calm || pix ? 0 : [-2.5, 2.5],
    sizeOver: pix ? keys([0, 0.35], [0.22, 1], [0.75, 0.6], [1, 0]) : bump(0.28),
    alphaOver: pix ? undefined : fade(0.08, 0.42),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 1 : 0.45,
  });

  // ---- 7. Dynamic desk & phosphor light.
  fx.light({
    name: 'light',
    at: 0,
    dur: totalDur,
    pos: [0, sheetY + 0.25 * S],
    color: 'primary',
    intensity: keys(
      [0, 0],
      [0.08, 0.85 * lampBright],
      [Math.min(0.66, switchOffAt / totalDur - 0.02), 0.95 * lampBright],
      [Math.min(0.74, switchOffAt / totalDur + 0.05), 1.35 * afterglow],
      [0.86, 0.55 * afterglow],
      [1, 0],
    ),
    radius: 2.5 * S + 1.4,
  });

  // ---- Timed sound & subtle click feel.
  fx.sound('charge', { at: 0.02, pitch: 0.92 + 0.14 * lampBright, volume: 0.55 });
  fx.sound('pop', { at: switchOffAt, pitch: 1.18, volume: 0.72 });
  fx.sound('sparkle', { at: switchOffAt + 0.03, pitch: 1.06, volume: Math.min(0.9, 0.55 * afterglow) });
  if (!calm) {
    fx.feel({ at: switchOffAt, shake: 0.04, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'light.glow-in-dark-star-charge',
  title: 'Glow-in-Dark Star Charge',
  category: 'light',
  kind: 'glow',
  objects: ['starSheet', 'stars'],
  source: 'glow-in-dark-star-charge/desk-lamp-star-soak',
  use: 'A cool desk lamp shines onto a sheet of plastic stars until they soak up light, then switches off so their stored phosphor glow blooms brightly and settles.',
  find: {
    en: [
      'glow stars',
      'glow in the dark',
      'star charge',
      'desk lamp',
      'phosphor stars',
      'plastic stars',
      'afterglow',
      'glow-in-dark star charge',
    ],
    zh: ['夜光星星', '台灯充能', '荧光星贴', '余辉星星', '夜光充能'],
  },
  events: ['charge.release', 'ui.ready', 'pickup.powerup'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 0.25],
  // At max sheetSize 1.45, lampBeam reaches ~3.05 left/up and chargeRing ~3.05 below center.
  extentMax: 3.45,
  elemental: true,
  params: {
    soakDuration: {
      default: 0.78,
      min: 0.4,
      max: 1.15,
      about: 'Seconds the cool desk lamp shines onto the plastic stars before switching off.',
    },
    lampBrightness: {
      default: 1.0,
      min: 0.4,
      max: 1.9,
      about: 'Brightness of the desk lamp cone, illuminated backing pool and absorbed star charge.',
    },
    starCount: {
      default: 7,
      min: 4,
      max: 8,
      about: 'Number of moulded five-pointed plastic stars on the sheet; rounded to a whole number.',
    },
    starScale: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Size of each five-pointed plastic glow star on the backing sheet.',
    },
    afterglow: {
      default: 1.0,
      min: 0.4,
      max: 1.85,
      about: 'Brightness of the phosphor afterglow surge and halo once the desk lamp clicks off.',
    },
    sheetSize: {
      default: 1.0,
      min: 0.7,
      max: 1.45,
      about: 'Overall scale of the backing sheet, stars and desk lamp beam.',
    },
    photons: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Tiny light specks drifting downward through the desk lamp beam during soak; 0 for none.',
    },
    sparkles: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Phosphor afterglow sparkles lifting off the stars when the lamp switches off; 0 for none.',
    },
  },
  variants: {
    phosphorGreen: {
      about: 'Classic bedroom glow-in-the-dark green plastic stars charged under a cool pale-cyan desk lamp.',
      colors: ['#63ff85', '#1d3d35', '#a6f4ff', '#f2fff5'],
      params: { afterglow: 1.45, lampBrightness: 1.25 },
      pitch: 1.05,
    },
    uvBlacklight: {
      about: 'Deep ultraviolet lamp charging electric cyan-violet stars with an intense neon afterglow bloom.',
      colors: ['#54e8ff', '#2b1954', '#b45cff', '#ffffff'],
      params: { lampBrightness: 1.65, afterglow: 1.6, sparkles: 24 },
      pitch: 1.25,
    },
    warmDesk: {
      about: 'Soft warm amber bedside lamp giving a longer cosy soak to five large golden plastic stars.',
      colors: ['#ffd15c', '#523b26', '#ffe699', '#fffdf0'],
      params: { soakDuration: 1.05, starCount: 5, starScale: 1.3, photons: 20 },
      pitch: 0.85,
    },
    quickFlash: {
      about: 'A short bright burst of lamp light that rapidly overcharges eight stars into lively glints.',
      colors: ['#80ffd4', '#23424d', '#d9fff2', '#ffffff'],
      params: { soakDuration: 0.45, lampBrightness: 1.75, starCount: 8, sparkles: 26 },
      speed: 1.2,
    },
    quietCeiling: {
      about: 'Subtle night-time star charge with a gentle dim beam and no floating photons or sparkle bursts.',
      params: { lampBrightness: 0.6, afterglow: 0.75, starCount: 5 },
      parts: { photons: { off: true }, sparkles: { off: true } },
      volume: 0.55,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
