import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, ShapeSpec } from '../../core/index.ts';
import { chuteBody, chuteShimmer, chuteWarp } from '../../shapes/chute-heat-ripple.ts';

type Params = 'span' | 'gauge' | 'bands' | 'flow' | 'curl' | 'thick' | 'slats' | 'motes' | 'rise' | 'shimmer';

/** Downhill angle of the chute: it descends to the right at about 27 degrees. */
const SLOPE = Math.atan(0.5);
/** Shape rotation that puts local +x down the chute. */
const ROT = -SLOPE;
const COS = Math.cos(SLOPE);
const SIN = Math.sin(SLOPE);
const UP = Math.PI / 2;

/** Smooth release close curves: standing shapes shrink in flat themes and fade in soft ones. */
const closeFade = keys([0, 1], [0.72, 0], [1, 0]);
const closeSize = keys([0, 1], [0.68, 0], [1, 0]);

/** Shared builder for the full-motion and calm (reduced-motion) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, gauge, bands, flow, curl, thick, slats, motes, rise, shimmer } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solidFlag = flat ? 1 : 0;
  const bandCount = Math.max(2, Math.round(bands));
  const flowN = Math.max(1, Math.round(flow));
  const drift = calm ? 0 : flowN;
  const slatN = Math.max(2, Math.round(slats));
  const phase = fx.rand.range(0, 1);
  const lineW = thick * (flat ? 1.2 : 1) * (0.85 + 0.15 * Math.min(1.5, k));

  // 1. Heat distortion: a scene warp inside the channel with a shimmering haze sheet as its fallback (and calm version).
  const hazeSpec: ShapeSpec = {
    name: 'haze',
    pos: [0, 0],
    size: [span, gauge],
    rot: ROT,
    color: flat ? 'secondary' : 'core',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : Math.min(0.8, 0.36 + shimmer * 2.4),
    glow: flat ? 0 : 0.65,
    p: {
      bands: Math.max(2, Math.round(bandCount * 0.5)),
      flow: drift,
      curl: curl * 0.8,
      thick: 0.11 + shimmer * 0.7,
      shift: (phase + 0.5) % 1,
      threads: 0,
      cycle: 0,
      solid: solidFlag,
    },
    close: flat ? { size: closeSize } : { alpha: closeFade },
  };
  if (calm) {
    fx.shape(chuteShimmer, hazeSpec);
  } else {
    fx.post(chuteWarp, {
      name: 'haze',
      anchored: true,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: 1,
      p: { turn: ROT, span, gauge, strength: shimmer * Math.min(1.4, k), bands: bandCount, flow: drift, curl },
      close: { alpha: closeFade },
      fallback: { shape: chuteShimmer, spec: hazeSpec },
    });
  }

  // 2. The chute itself: rails, inner walls, end lips and cross braces, with the channel left open.
  fx.shape(chuteBody, {
    name: 'chute',
    pos: [0, 0],
    size: [span, gauge],
    rot: ROT,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.08,
    p: { slats: slatN, warm: (u: number) => 0.86 + 0.14 * Math.sin(u * TAU * 2) },
    close: flat ? { size: closeSize } : { alpha: closeFade },
  });

  // 3. Ripples: wavy heat bands travelling down the open channel with fine shimmer threads between them.
  fx.shape(chuteShimmer, {
    name: 'ripples',
    pos: [0, 0],
    size: [span, gauge],
    rot: ROT,
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : 0.96,
    glow: flat ? 0 : 0.55,
    p: { bands: bandCount, flow: drift, curl, thick: lineW, shift: phase, threads: flat ? 0 : 1, cycle: 1, solid: solidFlag },
    close: flat ? { size: closeSize } : { alpha: closeFade },
  });

  // 4. Glints: tiny hot-air specks lifting off the channel with real buoyancy, so the game's gravity and wind reach them.
  const rate = calm ? motes * 0.45 : motes;
  if (rate > 0) {
    const markScale = (0.6 + 0.4 * Math.min(1.4, k)) / (flat ? Math.sqrt(fx.look.chunk) : 1);
    const reachLine = 0.82 * span;
    // Lift the spawn line to the upper wall so the specks are seen rising clear of the chute.
    const offX = 0.34 * gauge * SIN;
    const offY = 0.34 * gauge * COS;
    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      rate: rate * fx.intensity,
      life: [0.5, 1],
      from: { shape: 'line', from: [-reachLine * COS + offX, reachLine * SIN + offY], to: [reachLine * COS + offX, -reachLine * SIN + offY] },
      dir: UP,
      spread: calm ? 0.22 : 0.45,
      speed: [1.0 * rise, 2.2 * rise],
      gravity: -1.6 * rise,
      drag: 0.8,
      wobble: calm ? undefined : { amp: 0.12 * Math.min(1.4, k), freq: 1.8 },
      size: [0.055 * markScale, 0.09 * markScale],
      aspect: [2.2, 3.8],
      rot: ROT,
      sizeOver: flat
        ? keys([0, 0.35], [0.2, 1], [0.72, 0.85], [1, 0])
        : keys([0, 0.28], [0.2, 1], [0.72, 0.8], [1, 0]),
      alphaOver: flat ? undefined : fade(0.18, 0.4),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : 0.9,
      glow: flat ? 0 : 0.85,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // A soft hot draught down the chute, fading out over the release with the rest.
  fx.sound('hiss', { loop: true, volume: 0.32, pitch: 0.72 + flowN * 0.05 });
}

export default defineEffect({
  id: 'ambient.chute-heat-ripple',
  title: 'Chute heat ripple',
  category: 'ambient',
  kind: 'shimmer',
  objects: ['chute'],
  use: 'Place along a slanted open chute or duct to show hot air rippling down it, and stop it when the stream cools.',
  find: {
    en: ['air heat ripple down chute', 'heat ripple down chute', 'hot air down a chute', 'chute heat shimmer', 'heat ripple trough', 'hot air duct ripple', 'thermal ripple down ramp'],
    zh: ['热气沿滑槽向下波动', '滑槽热浪', '槽道热流波纹', '热空气下滑', '热气扭曲滑道'],
  },
  events: ['ambient.dust', 'fire.burn'],
  timing: 'loop',
  duration: 2,
  release: 0.7,
  attack: 0.25,
  extent: 2.55,
  extentMax: 3.1,
  elemental: true,
  needs: ['scene-image'],
  params: {
    span: { default: 2.5, min: 1.9, max: 3.0, about: 'Half-length of the chute in units.' },
    gauge: { default: 0.62, min: 0.42, max: 0.8, about: 'Half-width of the chute across the channel.' },
    bands: { default: 5, min: 3, max: 8, about: 'Heat ripple bands spaced along the channel.' },
    flow: { default: 2, min: 1, max: 4, about: 'Pace of the ripples down the chute; higher moves faster.' },
    curl: { default: 1, min: 0.2, max: 1.8, about: 'Waviness of the ripple bands across the channel.' },
    thick: { default: 0.09, min: 0.05, max: 0.14, about: 'Half-thickness of each ripple band in chute half-widths.' },
    slats: { default: 4, min: 3, max: 7, about: 'Cross braces spanning the chute.' },
    motes: { default: 16, min: 0, max: 24, about: 'Hot air specks lifting off the chute per second; 0 for none.' },
    rise: { default: 0.55, min: 0.22, max: 0.95, about: 'Lift of the hot air specks in units per second.' },
    shimmer: { default: 0.11, min: 0.04, max: 0.2, about: 'Strength of the heat distortion: how far the air bends and glows.' },
  },
  variants: {
    gentle: {
      about: 'A cool, slow breeze: sparse thin pale-blue ripples drift lazily down the chute.',
      colors: ['#b8ecff', '#5fb0ff', '#f2fbff'],
      params: { bands: 4, flow: 1, curl: 0.45, thick: 0.06, shimmer: 0.06, motes: 6, rise: 0.34 },
    },
    furnace: {
      about: 'A scorching furnace draft: dense thick amber ripples race down a glowing hot chute.',
      colors: ['#ff8f2b', '#b23a1a', '#ffe98a'],
      params: { bands: 7, flow: 4, curl: 1.6, thick: 0.13, shimmer: 0.19, motes: 22, rise: 0.9, slats: 7 },
    },
    wideRamp: {
      about: 'A broad ramp carrying a few big slow rolling ripples.',
      params: { span: 2.9, gauge: 0.78, bands: 3, flow: 1, curl: 1.55, thick: 0.135, slats: 4, motes: 10, rise: 0.62, shimmer: 0.15 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
