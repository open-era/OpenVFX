import { defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  pomegranateSplitBody,
  woodenMarketCounter,
} from '../../shapes/nature-pomegranate-seed-scatter.ts';

type Params =
  | 'crackDepth'
  | 'crackSpeed'
  | 'fruitSize'
  | 'seeds'
  | 'rindChips'
  | 'crownHeight'
  | 'scatterSpread'
  | 'counterWidth';

const DURATION = 1.5;

/** Builds both normal and reduced-motion (calm) versions from one shared choreography. */
function make(fx: Fx<Params>, calm: boolean): void {
  const depth = fx.p.crackDepth;
  const spd = fx.p.crackSpeed;
  const fSize = fx.p.fruitSize;
  const seedCount = Math.round(fx.p.seeds);
  const chipCount = Math.round(fx.p.rindChips);
  const crownH = fx.p.crownHeight;
  const scatter = fx.p.scatterSpread;
  const counterW = fx.p.counterWidth;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Part-specific recolour helper: swap hot core to primary when a part is recoloured on its own.
  const own = (part: string): boolean => fx.recoloured(part, true);

  // Choreography timestamps in seconds, scaled by crackSpeed while filling the 1.5 s timeline gracefully.
  const tSeamStart = 0.08;
  const tSnap = Math.min(0.48, tSeamStart + 0.24 / Math.pow(spd, 0.72));
  const tOpenFull = Math.min(1.04, tSnap + 0.38 / Math.pow(spd, 0.55));
  const tEnd = Math.min(1.34, Math.max(tOpenFull + 0.56 / Math.pow(spd, 0.3), 1.24));

  // Subtle per-play fruit lean and fracture jag seed.
  const fruitLean = fx.rand.range(-0.07, 0.07);
  const jagSeed = fx.rand.range(0, TAU);

  const fruitQuad = fSize * 1.12 * k;
  const fruitY = fruitQuad * 0.48;
  const crownY = fruitY + fruitQuad * 0.46;

  const openU = Math.min(0.14, tSeamStart / tEnd);
  const closeU = 0.84;
  const boxScale = (full: number) => (u: number): number => {
    if (u < openU) return full * (0.2 + 0.8 * ease.outBack(u / Math.max(1e-4, openU)));
    if (u > closeU) return full * Math.max(0, 1 - ease.in((u - closeU) / Math.max(1e-4, 1 - closeU)));
    return full;
  };

  // ---- 1. Wooden market counter surface beneath the pomegranate (space: 'ground')
  const padW = fSize * 1.12 * counterW * k;
  const padH = padW * 0.42;
  fx.shape(woodenMarketCounter, {
    name: 'counter', space: 'ground', dur: tEnd, pos: [0, 0],
    size: [boxScale(padW), boxScale(padH)],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.35 : 0,
    p: { radius: 0.64, sheen: 0.42 },
  });

  // ---- 2. Plump crowned pomegranate splitting down its crown seam and hinging open
  const seamStartU = tSeamStart / tEnd;
  const snapU = tSnap / tEnd;
  const openFullU = tOpenFull / tEnd;
  const seamCurve = (u: number): number => {
    if (u <= seamStartU) return 0;
    if (u >= snapU) return 1;
    return ease.inOut((u - seamStartU) / Math.max(1e-4, snapU - seamStartU));
  };
  const openCurve = (u: number): number => {
    if (u <= snapU) return 0;
    if (u >= openFullU) return 1;
    const f = (u - snapU) / Math.max(1e-4, openFullU - snapU);
    return calm ? ease.out(f) : ease.outBack(f);
  };

  const fruitPos = (u: number): Vec2 => {
    if (u < openU) return [0, fruitY * (0.38 + 0.62 * ease.outBack(u / Math.max(1e-4, openU)))];
    if (u > closeU) return [0, fruitY * Math.max(0.15, 1 - 0.85 * ease.in((u - closeU) / Math.max(1e-4, 1 - closeU)))];
    return [0, fruitY];
  };

  fx.shape(pomegranateSplitBody, {
    name: 'fruit', dur: tEnd, pos: fruitPos,
    size: boxScale(fruitQuad),
    rot: calm ? 0 : fruitLean,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.65 : 0.1,
    p: {
      seam: seamCurve,
      open: openCurve,
      depth,
      crown: crownH,
      glow: soft ? 0.72 : 0,
    },
  });

  // ---- 3. Crisp hairline crown fracture seam ribbon zipping downward with the soft snap
  const crackAt = tSeamStart;
  const crackDur = Math.max(0.22, Math.min(tEnd - crackAt - 0.14, (tOpenFull - crackAt) * 1.05));
  const crackW = (0.044 + 0.032 * depth) * (flat ? Math.min(chunk, 1.35) : 1) * k;
  const crackBottomY = fruitY + fruitQuad * lerp(0.32, -0.30, depth);
  const crackHead = keys([0, 0.05], [0.48, 1], [1, 1]);
  const crackTail = keys([0, 0], [0.46, 0], [1, 1]);

  fx.ribbon({
    name: 'crackSeam', at: crackAt, dur: crackDur,
    path: (s): Vec2 => {
      const y = lerp(crownY, crackBottomY, s);
      const jag = Math.sin(s * Math.PI * 4 + jagSeed) * 0.032 * fSize * k * Math.sin(s * Math.PI);
      return [jag, y];
    },
    head: crackHead, tail: crackTail,
    width: keys([0, crackW * 0.6], [0.42, crackW * 1.15], [0.85, crackW * 0.25], [1, 0]),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: own('crackSeam') ? ['primary', 'secondary', 'primary'] : ['core', 'accent', 'primary'],
    alpha: flat ? 1 : keys([0, 0.94], [0.82, 0.88], [1, 0]),
    glow: soft ? 0.98 : 0.25,
    segments: 18,
  });

  // ---- 4. Pale dry rind chips lifting off the cracked crown edge and settling onto the wooden counter
  if (chipCount > 0) {
    const chipAt = tSnap;
    const chipEmit = Math.max(0.06, Math.min(0.18, (tOpenFull - tSnap) * 0.45));
    const chipMaxLife = Math.max(0.24, Math.min(0.50, tEnd - chipAt - chipEmit));
    const chipMinLife = Math.max(0.16, chipMaxLife * 0.58);
    const chipBase = (0.062 + 0.022 * fSize) * k * (flat ? 1.08 : 1);

    fx.sprites({
      name: 'rindChips', sprite: 'shard',
      at: chipAt, emit: chipEmit, count: chipCount * n,
      life: [chipMinLife, chipMaxLife],
      from: { shape: 'line', from: [-0.22 * fSize * k, crownY], to: [0.22 * fSize * k, crownY] },
      dir: Math.PI / 2, spread: 2.35,
      speed: [1.25 * scatter, 2.65 * scatter],
      gravity: 5.8,
      drag: 1.4,
      size: [chipBase * 0.70, chipBase * 1.22],
      aspect: pix ? [1, 1.25] : [1.18, 1.75],
      rot: [0, TAU],
      spin: calm ? [-1, 1] : [-5.5, 5.5],
      wobble: calm ? undefined : { amp: 0.12, freq: 3.4 },
      sizeOver: pix ? keys([0, 0.5], [0.16, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.4], [0.16, 1], [0.76, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.26),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.58 : 0.1,
    });
  }

  // ---- 5. Glossy ruby pomegranate seeds scattering outward from the split cleft under real gravity
  if (seedCount > 0) {
    const seedAt = tSnap + 0.03;
    const seedEmit = Math.max(0.08, Math.min(0.26, (tOpenFull - seedAt) * 0.68));
    const seedMaxLife = Math.max(0.26, Math.min(0.50, tEnd - seedAt - seedEmit));
    const seedMinLife = Math.max(0.18, seedMaxLife * 0.56);
    const seedBase = (0.056 + 0.020 * fSize) * k * (flat ? 1.05 : 1.02);

    fx.sprites({
      name: 'seeds', sprite: 'mote',
      at: seedAt, emit: seedEmit, count: seedCount * n,
      life: [seedMinLife, seedMaxLife],
      from: { shape: 'line', from: [0, fruitY + 0.05], to: [0, crownY * 0.90] },
      dir: Math.PI / 2, spread: 2.55,
      speed: [1.55 * scatter, 3.25 * scatter],
      gravity: 8.4,
      drag: 0.65,
      size: [seedBase * 0.72, seedBase * 1.22],
      aspect: pix ? [1, 1.2] : [1.08, 1.35],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.5], [0.16, 1], [0.78, 0.85], [1, 0]) : keys([0, 0.4], [0.16, 1], [0.76, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.25),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.88 : 0.18,
    });
  }

  // ---- 6. Sunlit juice & crown glints lifting softly off the freshly opened fruit
  const glintCount = Math.max(4, Math.round((calm ? 4 : 10) * n));
  const glintAt = tSnap;
  const glintEmit = Math.max(0.12, Math.min(0.32, tOpenFull - glintAt + 0.06));
  const glintMaxLife = Math.max(0.16, Math.min(0.32, tEnd - glintAt - glintEmit));
  const glintMinLife = Math.max(0.11, glintMaxLife * 0.58);
  const glintSize = (0.068 + 0.032 * depth) * (soft ? 1.28 : 0.96) * k;

  fx.sprites({
    name: 'juiceGlints', sprite: 'flare',
    at: glintAt, emit: glintEmit, count: glintCount,
    life: [glintMinLife, glintMaxLife],
    from: { shape: 'disc', r: 0.35 * fSize * k, at: [0, fruitY + 0.18 * fSize * k] },
    dir: Math.PI / 2, spread: 1.6,
    speed: calm ? [0.06, 0.18] : [0.22, 0.6],
    gravity: -0.65,
    drag: 2.2,
    size: [glintSize * 0.78, glintSize * 1.35],
    sizeOver: pix ? keys([0, 0.35], [0.24, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.2], [0.24, 1], [0.72, 0.78], [1, 0]),
    alphaOver: pix ? undefined : fade(0.12, 0.32),
    rot: [-0.4, 0.4],
    spin: calm ? 0 : [-1.8, 1.8],
    color: own('juiceGlints') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
    glow: soft ? 1 : 0.32,
  });

  // ---- Market stall light, soft snap feel, and timed botanical sounds
  fx.light({
    name: 'light', at: tSnap, dur: Math.max(0.3, tEnd - tSnap), pos: [0, fruitY],
    color: 'primary',
    intensity: keys([0, 0.95], [0.35, 0.55], [1, 0]),
    radius: fSize * 2.1 + 0.8,
  });

  if (!calm) {
    fx.feel({ at: tSnap, shake: 0.055, zoom: 0.015 });
  }
  fx.sound('whoosh', { at: tSeamStart, pitch: 1.45 * Math.pow(spd, 0.2), volume: 0.38 });
  fx.sound('pop', { at: tSnap, pitch: 1.15, volume: 0.65 });
  fx.sound('sparkle', { at: Math.min(tEnd - 0.12, tSnap + 0.14), pitch: 1.3, volume: 0.45 });
}

export default defineEffect({
  id: 'nature.pomegranate-seed-scatter',
  title: 'Pomegranate Seed Scatter',
  category: 'nature',
  kind: 'debris',
  objects: ['counter', 'fruit'],
  use: 'A dry crown atop a ripe pomegranate splits along a hairline seam with a soft snap, lifting pale rind chips and scattering glossy seeds onto a wooden market counter. Play it where the fruit opens.',
  find: {
    en: ['pomegranate', 'seed scatter', 'fruit crack', 'crown split', 'rind chips', 'pomegranate seeds', 'arils', 'fruit market'],
    zh: ['石榴', '石榴籽', '石榴裂开', '果皮碎屑', '果实爆裂', '石榴果冠', '飞散果籽'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.4],
  extent: 1.95,
  extentMax: 3.35,
  elemental: true,
  source: 'pomegranate-seed-scatter/pomegranate-crown-crack',
  params: {
    crackDepth: {
      default: 0.78, min: 0.35, max: 1,
      about: 'How deeply the hairline seam splits down from the dry crown and how wide the pomegranate halves hinge open.',
    },
    crackSpeed: {
      default: 1, min: 0.55, max: 1.8,
      about: 'How quickly the hairline seam snaps down the crown and opens the fruit.',
    },
    fruitSize: {
      default: 1.25, min: 0.8, max: 1.7,
      about: 'Size of the crowned pomegranate fruit in units.',
    },
    seeds: {
      default: 18, min: 0, max: 40,
      about: 'Glossy pomegranate seeds scattering outward from the split chambers under gravity; 0 for none.',
    },
    rindChips: {
      default: 14, min: 0, max: 32,
      about: 'Pale dry rind chips lifting off the cracked crown edge and settling onto the counter; 0 for none.',
    },
    crownHeight: {
      default: 1, min: 0.5, max: 1.6,
      about: 'Height and prominence of the spiky dry calyx crown atop the pomegranate.',
    },
    scatterSpread: {
      default: 1, min: 0.5, max: 1.6,
      about: 'Outward throw speed of the scattering seeds and lifting rind chips.',
    },
    counterWidth: {
      default: 1, min: 0.6, max: 1.45,
      about: 'Breadth of the slatted wooden market counter beneath the fruit.',
    },
  },
  variants: {
    crackedPit: {
      about: 'A small chestnut brown fruit stone splits down the middle and sheds angular chips.',
      colors: ['#a65929', '#462617', '#d98a44'],
      glow: 0.15, stretch: [0.78, 1],
      params: { fruitSize: 1.1, crownHeight: 0.5, seeds: 0, rindChips: 11, crackDepth: 1, crackSpeed: 1.55, scatterSpread: 1.55 },
      parts: {
        counter: { off: true }, juiceGlints: { off: true }, light: { off: true },
        rindChips: { size: 1.65, colors: ['#c57437', '#803512', '#ffd785'] },
      },
    },
    luminousSlice: {
      about: 'Golden seeds light up along a freshly cut ruby fruit and scatter between the slices.',
      colors: ['#bf1849', '#490a35', '#ff8667'],
      params: { fruitSize: 1.52, crownHeight: 0.5, seeds: 15, rindChips: 0, crackDepth: 1, crackSpeed: 0.85, scatterSpread: 0.5 },
      parts: {
        counter: { off: true },
        seeds: { size: 1.3, offset: [0, -0.21], colors: ['#fff161', '#ffb814', '#fffacd'] },
        juiceGlints: { off: true },
        light: { colors: '#ffae28' },
      },
    },
    rubyMarket: {
      about: 'Ripe crimson market pomegranate with creamy pith, a deep crown split and a lush shower of ruby seeds.',
      colors: ['#e6294f', '#6b0f26', '#ffe3a8'],
      params: { crackDepth: 0.95, seeds: 34, scatterSpread: 1.3 },
    },
    sunlitOrchard: {
      about: 'Warm golden-apricot orchard fruit opening slowly with a tall crown and abundant pale rind chips.',
      colors: ['#ff9f2e', '#7d3812', '#fff0b3'],
      speed: 0.82,
      params: { crackSpeed: 0.7, rindChips: 28, crownHeight: 1.45 },
    },
    frostSplit: {
      about: 'Crisp ice-blue crystal pomegranate snapping rapidly with flying rind shards and no loose seeds.',
      colors: ['#56d4ff', '#1b417a', '#dcf7ff'],
      params: { crackSpeed: 1.65, crackDepth: 0.95, rindChips: 30, seeds: 0 },
      parts: { seeds: { off: true } },
    },
    heirloomClean: {
      about: 'Large plum-and-gold pomegranate hinging open cleanly onto its counter without flying chips or glints.',
      colors: ['#c44dff', '#44166e', '#ffd966'],
      params: { fruitSize: 1.5, crackDepth: 0.85, seeds: 24 },
      parts: { rindChips: { off: true }, juiceGlints: { off: true } },
    },
    miniCrown: {
      about: 'Compact miniature pomegranate bud with a tall crown, brisk snap and light scatter.',
      scale: 0.65,
      speed: 1.3,
      params: { fruitSize: 0.92, crownHeight: 1.5, seeds: 10, rindChips: 8 },
    },
    dryingPlum: {
      about: 'A dusty purple plum skin splits slowly along a clean seam and parts open with a flat crown and no seed spray.',
      colors: ['#5e2a58', '#2b1330', '#c9a273'],
      speed: 0.85,
      params: { crackDepth: 1, crackSpeed: 0.8, fruitSize: 1.45, crownHeight: 0.5, seeds: 0, rindChips: 0, scatterSpread: 0.5 },
      parts: {
        seeds: { off: true },
        rindChips: { off: true },
        juiceGlints: { off: true },
        light: { off: true },
      },
    },
    glowingApple: {
      about: 'A glossy red orchard apple with a low crown bursts open and scatters bright glowing golden seeds.',
      colors: ['#e8322f', '#8c1c1f', '#ffd84a'],
      glow: 2.2,
      params: { crownHeight: 0.5, fruitSize: 1.35, seeds: 24, rindChips: 6, crackDepth: 0.9, crackSpeed: 1.1, scatterSpread: 1.1 },
      parts: {
        seeds: { size: 1.5, glow: 2.5, colors: ['#fff7a8', '#ffd23f', '#fffbe0'] },
        rindChips: { size: 0.9, colors: ['#ffcf5c', '#d1332e', '#fff0b0'] },
        juiceGlints: { size: 1.15, colors: ['#fff3a0', '#ffcf4a', '#fffbe0'] },
        light: { colors: '#ffd75a' },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
