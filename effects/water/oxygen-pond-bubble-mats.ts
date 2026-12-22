import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { foamSkin, pondBasin } from '../../shapes/water-oxygen-pond-bubble-mats.ts';

type Params =
  | 'foamLayers'
  | 'shimmerDepth'
  | 'skinThickness'
  | 'pondSize'
  | 'swellAmp'
  | 'glintSpeed'
  | 'bubbleRate'
  | 'sprayRate';

/** Two seconds is an exact whole number of frames at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2;
const RELEASE = 0.55;
const TILT = 0.52;
const ROOM = 1.26;

/** Release closing curve: slight buoyant lift then crisp collapse to zero. */
function closeIn(e: number): number {
  if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.72)));
}

/** Shared builder for full and reduced-motion versions (`calm` softens swell bob and glint speed). */
function make(fx: Fx<Params>, calm: boolean): void {
  const layers = Math.max(2, Math.min(5, Math.round(fx.p.foamLayers)));
  const depth = fx.p.shimmerDepth;
  const thick = fx.p.skinThickness;
  const sc = fx.p.pondSize;
  const swell = calm ? fx.p.swellAmp * 0.35 : fx.p.swellAmp;
  const glintCycles = Math.max(1, Math.min(3, Math.round(fx.p.glintSpeed)));
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const solidFlag = flat ? 1 : 0;

  // Flat themes snap to 0 below 0.26 on release so zero pixel scraps linger.
  const flatClose = (e: number): number => {
    const s = closeIn(e);
    return s < 0.26 ? 0 : s;
  };
  const shapeClose = flat
    ? { size: flatClose }
    : { size: closeIn, alpha: keys([0, 1], [0.78, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.36, 0]) };
  const breathe = pulse(1);

  const baseY = -0.16 * sc;
  const layerStepY = 0.082 * depth * sc;

  // ---- 1. Shallow sunlit pond basin with shifting water caustics
  fx.shape(pondBasin, {
    name: 'pondPool',
    pos: [0, baseY],
    size: [
      (u) => 1.84 * sc * (1 + 0.025 * swell * Math.sin(u * Math.PI * 2)),
      (u) => 1.84 * TILT * sc * (1 + 0.025 * swell * Math.sin(u * Math.PI * 2)),
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    p: {
      phase: (u) => (calm ? 0.2 : u),
      swell,
      solid: solidFlag,
    },
    close: shapeClose,
  });

  // ---- 2. Concentric sunlit pond surface ripple ring breathing outward once per 2 s cycle
  if (flat) {
    fx.shape(solidRing, {
      name: 'rippleRing',
      pos: [0, baseY + 0.03 * sc],
      size: [1.72 * sc, 1.72 * TILT * sc],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: (u) => 0.34 + 0.58 * ease.outCubic(u),
        width: keys([0, 0.07 * chunk], [0.2, 0.088 * chunk], [0.86, 0], [1, 0]),
      },
      close: { size: flatClose },
    });
  } else {
    fx.shape(ring, {
      name: 'rippleRing',
      pos: [0, baseY + 0.03 * sc],
      size: [1.72 * sc * ROOM, 1.72 * TILT * sc * ROOM],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.72,
      alpha: keys([0, 0], [0.18, 0.55], [0.78, 0.24], [1, 0]),
      p: {
        radius: (u) => (0.34 + 0.56 * ease.outCubic(u)) / ROOM,
        width: ramp(0.078 / ROOM, 0.016 / ROOM),
        bloom: 0.65,
      },
      close: shapeClose,
    });
  }

  // ---- 3. Stacked pale cellular foam skins, each smaller and floating slightly higher with organic wind-drift offset
  for (let i = 0; i < layers; i += 1) {
    const frac = layers > 1 ? i / (layers - 1) : 0;
    // Broad floating surface mats, each progressively smaller than the one beneath (1.44 -> 0.74)
    const skinW = (1.44 - 0.68 * frac) * sc;
    const skinH = skinW * (TILT + 0.02 * frac);
    const yHome = baseY + (0.05 + i * 0.082 * depth) * sc;
    const xDrift = Math.sin(i * 2.05) * 0.13 * sc;
    const bobPhase = i * 1.15;
    const isTop = i === layers - 1;

    fx.shape(foamSkin, {
      name: 'foamSkins',
      pos: (u) => {
        const bob = Math.sin(u * Math.PI * 2 + bobPhase) * (0.032 + 0.01 * i) * swell * sc;
        const swayX = Math.cos(u * Math.PI * 2 + bobPhase * 0.7) * 0.03 * swell * sc;
        return [xDrift + swayX, yHome + bob];
      },
      size: [
        (u) => skinW * (1 + 0.03 * swell * Math.sin(u * Math.PI * 2 + bobPhase)),
        (u) => skinH * (1 + 0.03 * swell * Math.sin(u * Math.PI * 2 + bobPhase)),
      ],
      // Lower skins carry richer secondary/primary depth; upper skins gleam primary with bright core highlights & accent rim
      color: 'primary',
      color2: isTop ? 'core' : 'secondary',
      color3: 'accent',
      glow: soft ? 0.16 + 0.1 * frac : 0,
      p: {
        layer: i,
        thick,
        glint: (u) => (calm ? 0.15 * i : u * glintCycles + i * 0.24),
        shine: (0.75 + 0.25 * glintCycles) * (0.75 + 0.35 * depth),
        solid: solidFlag,
      },
      close: shapeClose,
    });
  }

  const topSkinY = baseY + (0.05 + (layers - 1) * 0.082 * depth) * sc;

  // ---- 4. Rising beaded oxygen gas bubbles climbing out of the pond through the stacked foam skins
  // Buoyant negative gravity; max life 0.5 s divides PERIOD (2 s) cleanly for exact looping.
  if (fx.p.bubbleRate > 0) {
    const bubbleSizeOver = pix
      ? keys([0, 0.38], [0.22, 1], [0.74, 0.65], [1, 0])
      : keys([0, 0.35], [0.2, 1], [0.8, 0.72], [1, 0.18]);
    fx.sprites({
      name: 'gasBubbles',
      sprite: 'puff',
      rate: fx.p.bubbleRate * n,
      life: [0.34, 0.5],
      from: { shape: 'box', w: 1.55 * sc, h: 0.26 * sc, at: [0, baseY + 0.08 * sc] },
      dir: Math.PI / 2,
      spread: 0.42,
      speed: [0.85 * sc * (0.65 + 0.35 * depth), 1.8 * sc * (0.65 + 0.35 * depth)],
      drag: 1.35,
      gravity: -2.6,
      size: [0.064 * (0.75 + 0.25 * thick) * sc, 0.128 * (0.75 + 0.25 * thick) * sc],
      sizeOver: bubbleSizeOver,
      alpha: soft ? 0.82 : 0.94,
      alphaOver: pix ? undefined : fade(0.12, 0.36),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.8 : 0,
      close: shrinkOut,
    });
  }

  // ---- 5. Tiny glistening surface spray drops hopping when oxygen bubbles burst at the top skin
  // Real positive downward gravity so droplets arc up and fall back into the pond (forces-kept).
  if (fx.p.sprayRate > 0) {
    const dropSizeOver = pix
      ? keys([0, 0.45], [0.2, 1], [0.72, 0.6], [1, 0])
      : keys([0, 0.4], [0.2, 1], [0.76, 0.62], [1, 0.15]);
    fx.sprites({
      name: 'sprayDrops',
      sprite: 'spark',
      rate: fx.p.sprayRate * n,
      life: [0.28, 0.5],
      from: { shape: 'box', w: 0.92 * sc, h: 0.18 * sc, at: [0, topSkinY] },
      dir: Math.PI / 2,
      spread: 1.2,
      speed: [0.75 * sc, 1.65 * sc],
      drag: 1.6,
      gravity: 4.2,
      size: [0.042 * (0.75 + 0.25 * sc), 0.08 * (0.75 + 0.25 * sc)],
      aspect: [1.5, 2.8],
      sizeOver: dropSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: ['accent', 'core', 'secondary'],
      glow: soft ? 0.85 : 0,
      close: shrinkOut,
    });
  }

  // ---- 6. Sunlit pond reflection light, gentle release ripple and ambient water sounds
  fx.light({
    name: 'light',
    pos: [0, baseY + layerStepY * (layers * 0.45)],
    color: 'primary',
    intensity: (u) => (0.62 + 0.34 * breathe(u)) * Math.sqrt(n),
    radius: 2.3 * sc + depth * 0.7,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  if (flat) {
    fx.shape(solidRing, {
      name: 'rippleRing',
      when: 'stop',
      dur: RELEASE * 0.72,
      loop: false,
      pos: [0, baseY + 0.04 * sc],
      size: [1.38 * sc, 1.38 * TILT * sc],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: { radius: ramp(0.4, 0.9, ease.out), width: ramp(0.085 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'rippleRing',
      when: 'stop',
      dur: RELEASE * 0.76,
      loop: false,
      pos: [0, baseY + 0.04 * sc],
      size: [1.38 * sc * ROOM, 1.38 * TILT * sc * ROOM],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.78,
      alpha: keys([0, 0.65], [1, 0]),
      p: { radius: ramp(0.38 / ROOM, 0.9 / ROOM, ease.out), width: ramp(0.075 / ROOM, 0.014 / ROOM), bloom: 0.7 },
    });
  }

  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.015, zoom: 0.01 });
  }

  fx.sound('pop', { at: 0.04, volume: 0.36, pitch: 1.12 });
  fx.sound('rise', { at: 0.08, volume: 0.3, pitch: 0.86, loop: true });
  fx.sound('pop', { when: 'stop', volume: 0.34, pitch: 0.92 });
}

export default defineEffect({
  id: 'water.oxygen-pond-bubble-mats',
  title: 'Oxygen Pond Bubble Mats',
  category: 'water',
  kind: 'bubbles',
  objects: ['pondPool'],
  source: 'oxygen-pond-bubble-mats/brinemoor-foam-skin-stack',
  use: 'Pale cellular foam skins float in graduated tiers above a shallow sunlit pond, catching layered depth glints as oxygen bubbles rise and burst; play it for living marshes, alchemy pools or healing springs.',
  find: {
    en: [
      'oxygen pond',
      'bubble mat',
      'foam skins',
      'layered foam',
      'pond caustics',
      'rising bubbles',
      'algae mat',
      'marsh pool',
    ],
    zh: ['富氧池塘', '泡沫藻毯', '叠层水沫', '池塘波光', '气泡上升', '沼泽水面'],
  },
  events: ['buff.regen', 'ambient.fireflies', 'heal'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  center: [0, 0.1],
  extent: 2.35,
  // At pondSize 1.45, foamLayers 5, shimmerDepth 1.9 and bubbleRate 40, the stacked foam and bubbles stay inside 4.2.
  extentMax: 4.2,
  elemental: true,
  params: {
    foamLayers: {
      default: 4,
      min: 2,
      max: 5,
      about: 'Number of graduated cellular foam skins stacked above the shallow pond; rounded to a whole number.',
    },
    shimmerDepth: {
      default: 1,
      min: 0.3,
      max: 1.9,
      about: 'Vertical depth lift and sunlight-glint parallax separating the stacked foam skins above the water.',
    },
    skinThickness: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'Plumpness and opacity of each cellular bubble-foam skin rim and internal bubble texture.',
    },
    pondSize: {
      default: 1,
      min: 0.6,
      max: 1.45,
      about: 'Overall horizontal width of the shallow green pond basin and floating foam mat stack, in units.',
    },
    swellAmp: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'Amplitude of the gentle breathing swell bobbing the foam skins and pond water caustics.',
    },
    glintSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Sunlight glint sweeps gliding across the layered foam stack per 2 s cycle; rounded to a whole number.',
    },
    bubbleRate: {
      default: 20,
      min: 0,
      max: 40,
      about: 'Beaded oxygen gas bubbles rising upward through the foam mats per second; 0 for none.',
    },
    sprayRate: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Glistening surface pop droplets hopping off the top foam skin per second; 0 for none.',
    },
  },
  variants: {
    brinemoorJade: {
      about: 'A sunlit emerald-green marsh pond with four pale cream-mint foam skins, rich caustics and steady rising bubbles.',
      colors: ['#b5ffdc', '#1f6e52', '#52e0ff', '#f5fff9'],
      params: { foamLayers: 4, shimmerDepth: 1.2, skinThickness: 1.2, bubbleRate: 28 },
    },
    amberAlgae: {
      about: 'A warm late-afternoon algae basin: five golden-amber foam tiers lifted high with lively triple glints and heavy spray.',
      colors: ['#ffe28a', '#6e471c', '#ff7b54', '#fff9e6'],
      speed: 1.25,
      params: { foamLayers: 5, shimmerDepth: 1.65, glintSpeed: 3, sprayRate: 26 },
    },
    moonlitMere: {
      about: 'A slow quiet twilight lagoon: deep sapphire-indigo basin, three gently breathing skins and zero popping spray drops.',
      colors: ['#8ce8ff', '#213463', '#c88cff', '#f0faff'],
      speed: 0.78,
      params: { foamLayers: 3, swellAmp: 0.45, shimmerDepth: 1.4, sprayRate: 0, bubbleRate: 14 },
    },
    shallowPuddle: {
      about: 'A compact two-skin rainwater foam patch: small basin, thin delicate foam layers and zero rising gas bubbles.',
      params: { pondSize: 0.72, foamLayers: 2, skinThickness: 0.55, bubbleRate: 0, sprayRate: 8 },
    },
    yellowPollenStreaks: {
      about: 'Floating bright yellow pollen streaks drifting in windrow stripes across a calm green-teal pond surface.',
      colors: ['#ffe81a', '#164d3e', '#ffff7a', '#fffce0'],
      speed: 0.85,
      params: {
        foamLayers: 4,
        shimmerDepth: 1.85,
        skinThickness: 0.45,
        pondSize: 1.22,
        swellAmp: 0.55,
        glintSpeed: 1,
        bubbleRate: 0,
        sprayRate: 0,
      },
      parts: {
        pondPool: { size: 1.15, colors: ['#287a60', '#113b31', '#7ad4ae', '#d4f7e5'] },
        foamSkins: {
          colors: ['#ffee1a', '#c9a608', '#ffff7a', '#fffde0'],
          stretch: [1.05, 0.16],
          offset: [0, -0.2],
          rotation: -0.06,
        },
        rippleRing: { colors: ['#d6f27e', '#fff7b2', '#287a60'], opacity: 0.55 },
      },
    },
    rubbingSlush: {
      about: 'Patches of grainy white slush slide against one another on cold blue water.',
      colors: ['#d7e9ed', '#24465a', '#92b4c4', '#f8fcff'],
      speed: 0.7,
      glow: 0.12,
      params: {
        foamLayers: 4,
        shimmerDepth: 1.85,
        skinThickness: 1.25,
        pondSize: 1.3,
        swellAmp: 2,
        glintSpeed: 1,
        bubbleRate: 0,
        sprayRate: 0,
      },
      parts: {
        pondPool: { colors: ['#456577', '#18394c', '#668da1', '#a6c8d7'], stretch: [1, 1.28] },
        foamSkins: {
          colors: ['#bed5e0', '#7597ac', '#e1eff6', '#eef8ff'],
          stretch: [0.64, 0.78],
          offset: [0, -0.33],
          brightness: 0.9,
          rotation: -0.1,
        },
        rippleRing: { off: true },
        light: { off: true },
      },
    },
    channelBubbleBurst: {
      about: 'A fast aerated water channel burst with an expanding bright ripple ring, dense rising bubbles and crisp surface spray.',
      colors: ['#5ce6ff', '#0d4e78', '#b8f6ff', '#ffffff'],
      speed: 1.45,
      intensity: 1.35,
      params: {
        foamLayers: 2,
        shimmerDepth: 0.35,
        skinThickness: 0.45,
        pondSize: 1.12,
        swellAmp: 1.6,
        glintSpeed: 2,
        bubbleRate: 40,
        sprayRate: 32,
      },
      parts: {
        pondPool: { stretch: [1.28, 0.62] },
        foamSkins: { off: true },
        rippleRing: {
          size: 1.05,
          stretch: [1.22, 0.72],
          speed: 1.35,
          brightness: 1.8,
          glow: 2.0,
          colors: ['#b8f8ff', '#ffffff', '#38d8ff'],
        },
        gasBubbles: { size: 1.45, density: 1.3, brightness: 1.25, colors: ['#ffffff', '#8af0ff', '#d4fcff'] },
        sprayDrops: { size: 1.35, density: 1.25, colors: ['#c4f8ff', '#ffffff', '#4ce0ff'] },
      },
    },
    butterFoamSimmer: {
      about: 'Golden clarified butter simmering calmly with dense bubbles bursting up through flat rippling cream foam and a small splash.',
      colors: ['#ffe27a', '#a86212', '#fff6c9', '#fffef5'],
      speed: 0.82,
      params: {
        foamLayers: 4,
        shimmerDepth: 1,
        skinThickness: 1.15,
        pondSize: 1.12,
        swellAmp: 0.45,
        glintSpeed: 2,
        bubbleRate: 38,
        sprayRate: 6,
      },
      parts: {
        pondPool: { colors: ['#ffd35c', '#b06c16', '#ffeda8', '#fff8d8'], stretch: [1.12, 0.86] },
        foamSkins: {
          colors: ['#ffedb0', '#cf9536', '#fff9de', '#fffff5'],
          stretch: [1.1, 0.45],
          offset: [0, -0.13],
          brightness: 1.08,
        },
        rippleRing: { size: 1.1, colors: ['#fff6cc', '#fffdf0', '#ffd87a'], brightness: 1.5, glow: 1.4, speed: 1.2 },
        gasBubbles: { size: 1.5, density: 1.35, brightness: 1.15, colors: ['#fffef5', '#ffedb0', '#ffd166'] },
        sprayDrops: { size: 0.8, density: 0.75, colors: ['#fff6d6', '#fffdf0', '#ffdd88'] },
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
