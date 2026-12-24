import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { cobbleSettBlock, mortarHeaveRing } from '../../shapes/earth-cobblestone-golem-rise.ts';

type Params =
  | 'heaveHeight'
  | 'ringRadius'
  | 'gritFall'
  | 'stoneCount'
  | 'tiltSpread'
  | 'seamGlow'
  | 'dust'
  | 'coreHeight';

/** Total play duration in seconds. */
const DURATION = 2.0;

/**
 * Shared builder for both normal and reduced-motion plays.
 * In `calm` (reduced-motion) mode: gentler tilt angles, no camera shake and calmer grit toss while keeping
 * every heaving cobblestone sett, rising golem keystone, glowing mortar seam, and stone rumble intact.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const heaveH = fx.p.heaveHeight;
  const ringR = fx.p.ringRadius;
  const stones = Math.round(fx.p.stoneCount);
  const tiltMax = calm ? fx.p.tiltSpread * 0.35 : fx.p.tiltSpread;
  const sGlow = fx.p.seamGlow;
  const coreH = fx.p.coreHeight;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const hot: Role = 'core';

  const bedY = -0.34;
  const ringRy = ringR * 0.56;

  // ---- 1. Swelling Cobblestone Square Bed (`heaveBed`): circular street pavement cracking open with glowing mortar seams.
  fx.shape(mortarHeaveRing, {
    name: 'heaveBed',
    at: 0,
    dur: DURATION - 0.04,
    pos: [0, bedY],
    size: [(ringR * 1.24 + 0.32) * (flat ? Math.sqrt(chunk) : 1), (ringRy * 1.32 + 0.24) * (flat ? Math.sqrt(chunk) : 1)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.45 + 0.25 * sGlow : 0,
    alpha: flat ? (u) => (u < 0.96 ? 1 : 0) : keys([0, 0], [0.1, 0.94], [0.74, 0.88], [1, 0]),
    p: {
      swell: (u) => keys([0, 0.1], [0.28, 1], [0.7, 0.86], [1, 0.15])(u),
      glowAmt: sGlow,
      scale: (u) => {
        if (u < 0.1) return 0.5 + 0.5 * ease.out(u / 0.1);
        if (u > 0.76) {
          const s = 1 - ease.in((u - 0.76) / 0.24);
          return flat && s < 0.28 ? 0 : s;
        }
        return 1;
      },
    },
  });

  // ---- 2. Expanding Ground Frost-Heave Shock Ring (`heaveWave`): concentric tremor ring rolling outward across the square.
  fx.shape(ring, {
    name: 'heaveWave',
    at: 0.08,
    dur: 0.72,
    pos: [0, bedY],
    size: [
      (u) => (ringR * 0.85 + ringR * 1.15 * ease.out(u)) * (flat ? Math.sqrt(chunk) : 1),
      (u) => (ringRy * 0.85 + ringRy * 1.15 * ease.out(u)) * (flat ? Math.sqrt(chunk) : 1),
    ],
    color: 'accent',
    color2: 'primary',
    glow: soft ? 0.82 : 0,
    alpha: flat ? (u) => (u < 0.84 ? 1 : 0) : keys([0, 0], [0.15, 0.9], [0.7, 0.48], [1, 0]),
    p: {
      radius: 0.6,
      width: (u) => {
        const w = (0.12 + 0.04 * sGlow) * (1 - 0.85 * ease.out(u));
        return flat && u > 0.8 ? 0 : w;
      },
    },
  });

  // ---- 3. Heaving Ring of Loose Cobblestone Setts (`settRing`): stones lift in a ground-swell wave, tilt, and settle at new angles.
  const settW = (0.34 + 0.04 * Math.min(1.5, ringR)) * (flat ? Math.sqrt(chunk) : 1);
  const settH = settW * 0.82;
  // Sort back-to-front by sin(ang) so closer foreground setts naturally overlap rear setts!
  const ringOrder: Array<{ idx: number; ang: number }> = [];
  for (let i = 0; i < stones; i++) {
    const ang = (i / stones) * Math.PI * 2 + 0.22;
    ringOrder.push({ idx: i, ang });
  }
  ringOrder.sort((a, b) => Math.sin(b.ang) - Math.sin(a.ang));

  const blockEnd = DURATION - 0.08;
  const closeStartT = DURATION * 0.72;

  for (const item of ringOrder) {
    const { idx, ang } = item;
    const bx = Math.cos(ang) * ringR;
    const by = bedY + Math.sin(ang) * ringRy;
    const delay = 0.05 + ((idx % 4) * 0.045);
    const dur = blockEnd - delay;
    const closeU = (closeStartT - delay) / dur;
    const tiltDir = Math.cos(ang) >= 0 ? -1 : 1;
    const settleTilt = tiltDir * tiltMax * (0.45 + 0.35 * ((idx * 37) % 10) / 10);
    const peakTilt = tiltDir * tiltMax * (0.85 + 0.25 * ((idx * 53) % 10) / 10);
    const blockH = heaveH * (0.78 + 0.32 * ((idx * 29) % 10) / 10);

    fx.shape(cobbleSettBlock, {
      name: 'settRing',
      at: delay,
      dur,
      pos: (u) => {
        // Heave upward with a slight outward radial push, hold at crest, then settle back down at a new angle
        const lift = keys([0, 0], [0.26, 1], [0.54, 0.88], [0.76, 0.16], [1, 0])(u);
        const push = keys([0, 0], [0.3, 0.14], [0.76, 0.06], [1, 0])(u);
        return [bx + Math.cos(ang) * push * ringR, by + lift * blockH];
      },
      size: [settW, settH],
      rot: (u) => keys([0, 0], [0.28, peakTilt], [0.68, settleTilt], [1, settleTilt * 0.7])(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.34 + 0.18 * sGlow : 0,
      alpha: flat ? (u) => (u < 0.94 ? 1 : 0) : keys([0, 0], [0.09, 0.98], [0.76, 0.92], [1, 0]),
      p: {
        scale: (u) => {
          if (u < 0.1) return 0.45 + 0.55 * ease.out(u / 0.1);
          if (u > closeU) {
            const s = 1 - ease.in((u - closeU) / (1 - closeU));
            return flat && s < 0.28 ? 0 : s;
          }
          return 1;
        },
        glowAmt: sGlow,
        variant: idx * 0.7,
        eyes: 0,
      },
    });
  }

  // ---- 4. Rising Cobblestone Golem Keystone Core (`golemCore`): central stacked construct blocks with waking glowing eyes.
  const coreTiers = [
    { at: 0.14, yFrac: 0.26, w: 0.62, h: 0.44, tilt: -0.05, eyes: 0 },
    { at: 0.22, yFrac: 0.62, w: 0.74, h: 0.48, tilt: 0.04, eyes: 0 },
    { at: 0.3, yFrac: 0.98, w: 0.48, h: 0.40, tilt: -0.03, eyes: 1 },
  ];
  for (let t = 0; t < coreTiers.length; t++) {
    const tier = coreTiers[t]!;
    const tDur = blockEnd - tier.at;
    const tCloseU = (closeStartT - tier.at) / tDur;
    const tw = tier.w * (flat ? Math.sqrt(chunk) : 1);
    const th = tier.h * (flat ? Math.sqrt(chunk) : 1);
    fx.shape(cobbleSettBlock, {
      name: 'golemCore',
      at: tier.at,
      dur: tDur,
      pos: (u) => {
        const rise = keys([0, 0], [0.3, 1], [0.66, 0.94], [0.92, 0.15], [1, 0])(u);
        return [0, bedY + 0.1 + rise * coreH * tier.yFrac];
      },
      size: [tw, th],
      rot: (u) => tier.tilt * keys([0, 0], [0.35, 1], [0.75, 0.6], [1, 0])(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.38 + 0.16 * sGlow : 0,
      alpha: flat ? (u) => (u < 0.94 ? 1 : 0) : keys([0, 0], [0.12, 0.98], [0.74, 0.92], [1, 0]),
      p: {
        scale: (u) => {
          if (u < 0.14) return 0.35 + 0.65 * ease.outBack(u / 0.14);
          if (u > tCloseU) {
            const s = 1 - ease.in((u - tCloseU) / (1 - tCloseU));
            return flat && s < 0.28 ? 0 : s;
          }
          return 1;
        },
        glowAmt: sGlow * 1.1,
        variant: 3.5 + t * 1.4,
        eyes: tier.eyes,
      },
    });
  }

  if (soft) {
    fx.shape(glow, {
      name: 'golemCore',
      at: 0.12,
      dur: DURATION - 0.16,
      pos: [0, bedY + coreH * 0.48],
      size: [ringR * 0.78 + 0.35, coreH * 0.85 + 0.45],
      color: 'accent',
      color2: hot,
      glow: 0.82,
      alpha: keys([0, 0], [0.28, 0.24 + 0.12 * sGlow], [0.7, 0.18], [1, 0]),
      p: { power: 1.75 },
    });
  }

  fx.light({
    name: 'golemCore',
    at: 0,
    dur: DURATION,
    pos: [0, bedY + 0.35],
    color: 'accent',
    intensity: keys([0, 0], [0.28, 0.9 + 0.3 * sGlow], [0.7, 0.75], [1, 0]),
    radius: ringR * 1.65 + 1.4,
  });

  // ---- 5. Cascading Mortar Grit & Chips (`gritFall`): loose grit & pebbles sliding out of the lifted stone joints.
  const gritCount = Math.round(fx.p.gritFall * fx.intensity);
  if (gritCount > 0) {
    fx.sprites({
      name: 'gritFall',
      sprite: 'shard',
      at: 0.1,
      dur: 0.78,
      count: gritCount,
      life: [0.42, 0.82],
      from: { shape: 'ring', r: ringR * 0.85, at: [0, bedY + heaveH * 0.32] },
      dir: Math.PI / 2,
      spread: Math.PI * 0.9,
      speed: calm ? [0.55, 1.1] : [0.95, 1.95],
      // Real heavy downward gravity so grit pours and falls back onto the street (forces-kept & floor-kept).
      gravity: 6.2,
      drag: 1.15,
      spin: calm ? [-2, 2] : [-7, 7],
      size: flat ? [0.044, 0.072] : [0.052, 0.088],
      aspect: [1.1, 1.6],
      sizeOver: pix ? keys([0, 0.55], [0.16, 1], [0.76, 0.82], [1, 0]) : keys([0, 0.35], [0.16, 1], [0.76, 0.78], [1, 0.1]),
      alphaOver: pix ? undefined : fade(0.06, 0.32),
      color: ['secondary', 'primary', 'accent'],
      glow: 0.5,
    });
  }

  // ---- 6. Mortar Dust & Frost Breath (`mortarDust`): dry street dust puffing out from the cracks around the heaving ring.
  const dustCount = Math.round(fx.p.dust * fx.intensity);
  if (dustCount > 0) {
    fx.sprites({
      name: 'mortarDust',
      sprite: 'mote',
      at: 0.12,
      dur: 0.82,
      count: dustCount,
      life: [0.45, 0.86],
      from: { shape: 'box', w: ringR * 1.9, h: 0.45, at: [0, bedY + 0.1] },
      dir: Math.PI / 2,
      spread: 1.1,
      speed: calm ? [0.22, 0.52] : [0.38, 0.92],
      gravity: -1.5,
      drag: 1.75,
      wobble: calm ? undefined : { amp: 0.09, freq: 2.1 },
      size: flat ? [0.042, 0.068] : [0.058, 0.105],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.74, 0.78], [1, 0.1]),
      alphaOver: pix ? undefined : fade(0.14, 0.36),
      color: ['accent', 'secondary', hot],
      glow: 0.76,
    });
  }

  // Deep cobblestone heave rumble + clacking stone setts + settling thud + weighty camera jolt
  fx.sound('hit', { at: 0.08, volume: 0.54, pitch: 0.62 });
  fx.sound('whoosh', { at: 0.16, volume: 0.46, pitch: 0.74 });
  fx.sound('pop', { at: 0.34, volume: 0.38, pitch: 0.72 });
  fx.sound('hit', { at: 1.38, volume: 0.4, pitch: 0.56 });
  if (!calm) {
    fx.feel({ at: 0.12, shake: 0.24 * k, zoom: 0.024 });
  }
}

export default defineEffect({
  id: 'earth.cobblestone-golem-rise',
  title: 'Cobblestone Golem Rise',
  category: 'earth',
  kind: 'deform',
  objects: ['settRing', 'golemCore'],
  use: 'A ring of street paving setts heaves and tilts upward around glowing mortar seams as a cobblestone construct stirs and grit cascades from the joints.',
  find: {
    en: [
      'cobblestone golem',
      'sett tiles',
      'frost heave',
      'stone rise',
      'paving stones',
      'earth construct',
      'golem summon',
      'mortar cracks',
    ],
    zh: ['鹅卵石魔像', '石砖隆起', '霜冻隆环', '石块苏醒', '泥浆光缝', '大地构造'],
  },
  events: ['spawn', 'spawn.enemy', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  center: [0, 0.12],
  // At ringRadius 1.8, heaveHeight 1.55, coreHeight 1.75, gritFall 64, dust 52: lifted setts, golem core & grit stay inside 4.15 units.
  extentMax: 4.15,
  elemental: true,
  params: {
    heaveHeight: {
      default: 0.95,
      min: 0.4,
      max: 1.55,
      about: 'How high the loose cobblestone setts and central construct heave upward out of the street, in units.',
    },
    ringRadius: {
      default: 1.25,
      min: 0.75,
      max: 1.8,
      about: 'Radius of the heaving ring of street paving setts around the waking construct, in units.',
    },
    gritFall: {
      default: 30,
      min: 0,
      max: 64,
      about: 'Loose mortar grit and stone chips sliding out of the joints as the setts lift; 0 for none.',
    },
    stoneCount: {
      default: 6,
      min: 4,
      max: 8,
      about: 'Number of individual beveled cobblestone setts arranged around the heaving ring; rounded to a whole number.',
    },
    tiltSpread: {
      default: 0.42,
      min: 0.12,
      max: 0.85,
      about: 'Maximum tilt angle each lifted cobblestone rolls to before settling at a fresh angle, in radians.',
    },
    seamGlow: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Brightness of the waking ember or frost light glowing inside the mortar joints beneath the setts.',
    },
    dust: {
      default: 22,
      min: 0,
      max: 52,
      about: 'Puffs of dry mortar dust and cold street breath billowing from the cracks; 0 for none.',
    },
    coreHeight: {
      default: 1.15,
      min: 0.55,
      max: 1.75,
      about: 'Height of the rising central cobblestone golem keystone pillar emerging at the ring centre, in units.',
    },
  },
  variants: {
    frostHeave: {
      about: 'A crisp winter-square heave with pale glacial frost glowing between slate-blue setts and a wide slow swell.',
      colors: ['#74d4ff', '#283b54', '#e8fbff'],
      speed: 0.82,
      params: { ringRadius: 1.6, heaveHeight: 0.8, seamGlow: 1.45, dust: 36 },
    },
    gaslightAmber: {
      about: 'A cobbled dead-end lane waking under warm lantern amber: towering golem core, bright gold mortar seams and heavy grit.',
      colors: ['#ffb347', '#4a3022', '#fff0b0'],
      params: { heaveHeight: 1.35, coreHeight: 1.65, seamGlow: 1.65, gritFall: 54 },
    },
    seismicQuake: {
      about: 'A violent eight-stone street upheaval with steep tumbling tilts, broad ring and dense cascading rubble.',
      colors: ['#ff683b', '#38242e', '#ffd452'],
      params: { stoneCount: 8, ringRadius: 1.65, tiltSpread: 0.8, gritFall: 60, dust: 44 },
    },
    quietCobble: {
      about: 'A compact four-stone stir in a narrow alley: gentle low lift, tight ring and no falling grit or dust.',
      params: { stoneCount: 4, ringRadius: 0.82, heaveHeight: 0.5, coreHeight: 0.65, gritFall: 0, dust: 0 },
    },
  },
  source: 'cobblestone-golem-rise/sett-tiles-frost-heave-ring',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
