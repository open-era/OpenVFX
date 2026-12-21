import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { coolingSeam, heatBloom, rivetHead } from '../../shapes/hammered-rivet-cooling.ts';

type Params =
  | 'seamLength'
  | 'thickness'
  | 'rivetSize'
  | 'flatten'
  | 'coolSpeed'
  | 'hammer'
  | 'sparks'
  | 'smoke';

const DURATION = 2.2;

const lumOf = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shared by the plain and reduced builds so parts, parameters and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { seamLength, thickness, rivetSize, flatten, coolSpeed, hammer, sparks, smoke } = fx.p;

  const halfLen = seamLength * 0.5;
  const soft = fx.look.edge > 0.2;
  const flatLook = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';

  // On a light backdrop some themes make core darker than primary; then paint hot centres with accent.
  const hotCore: Role = lumOf(fx.look.rgb.core) > lumOf(fx.look.rgb.primary) ? 'core' : 'accent';

  // Cooling timeline: the seam drains left to right; the heavier rivet head starts cooling once the wave reaches it.
  const coolSpan = 1.35 / coolSpeed;
  const coolRawAt = (t: number): number => clamp01((t - 0.08) / coolSpan);
  const seamCoolAt = (t: number): number => ease.smooth(coolRawAt(t));
  const rivetCoolAt = (t: number): number => ease.smooth(clamp01((coolRawAt(t) - 0.22) / 0.78));

  const closeCurve = keys([0, 0.35], [0.03, 1], [0.76, 1], [0.86, 0.55], [0.93, 0], [1, 0]);
  const fadeCurve = keys([0, 0.9], [0.04, 1], [0.76, 1], [0.87, 0.42], [0.94, 0], [1, 0]);
  const bloomAlpha = keys([0, 1], [0.84, 1], [0.92, 0.35], [0.95, 0], [1, 0]);

  // Heat halo curves: fade as the metal cools and vanish cleanly before the end.
  const fadeEnv = keys([0, 0.28], [0.04, 1], [0.80, 0.72], [0.93, 0], [1, 0]);
  const seamHeat = (u: number): number => Math.min(1, Math.max(0, (1 - 0.92 * seamCoolAt(u * DURATION)) * fadeEnv(u)));
  const rivetHeat = (u: number): number => Math.min(1, Math.max(0, (1 - 0.94 * rivetCoolAt(u * DURATION)) * fadeEnv(u)));

  // Quad geometry. The seam band and the flattened rivet head fill most of their quads; the margins hold the
  // hammered rim and the hot halo so nothing clips inside a quad.
  const seamHalfW = halfLen + 0.40;
  const seamHalfH = thickness * 1.25 + 0.22;
  const seamHalfLenUv = halfLen / seamHalfW;
  const seamWidthUv = (thickness * 0.56) / seamHalfH;
  const rivetHalfW = rivetSize * 0.625;
  const rivetHalfH = rivetSize * flatten * 0.625;

  // ---- 1. Radiant heat halos behind the seam and the rivet head, and a warm light at the rivet.
  fx.shape(heatBloom, {
    name: 'heat',
    dur: DURATION,
    size: [halfLen + 0.44, thickness * 1.15 + 0.30],
    color: 'primary',
    color2: hotCore,
    color3: hotCore,
    glow: flatLook ? 0 : onLight ? 0.18 : 0.32,
    alpha: bloomAlpha,
    p: { heat: seamHeat, spread: 0.82, power: 2.2 },
  });

  fx.shape(heatBloom, {
    name: 'heat',
    dur: DURATION,
    size: rivetSize * 0.72,
    color: 'primary',
    color2: hotCore,
    color3: hotCore,
    glow: flatLook ? 0 : onLight ? 0.2 : 0.36,
    alpha: bloomAlpha,
    p: { heat: rivetHeat, spread: 0.84, power: 2.0 },
  });

  fx.light({
    name: 'heat',
    at: 0,
    dur: DURATION,
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => seamHeat(u) * keys([0, 0.3], [0.05, 1], [0.85, 0.8], [0.95, 0], [1, 0])(u),
    radius: Math.max(1.8, seamLength * 0.85),
  });

  // ---- 2. Hammered seam: glows orange and cools along the line from left to right into steel.
  fx.shape(coolingSeam, {
    name: 'seam',
    dur: DURATION,
    size: [seamHalfW, seamHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: flatLook ? 0 : onLight ? 0.18 : 0.28,
    alpha: fadeCurve,
    p: {
      halfLen: seamHalfLenUv,
      width: seamWidthUv,
      hammer,
      cool: (u) => seamCoolAt(u * DURATION),
      close: closeCurve,
      steel: fx.recoloured('seam') ? 0.38 : 0.64,
    },
  });

  // ---- 3. Flattened hammered rivet head: stays in place and fades from orange heat to steel.
  fx.shape(rivetHead, {
    name: 'rivet',
    dur: DURATION,
    size: [rivetHalfW, rivetHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: flatLook ? 0 : onLight ? 0.2 : 0.30,
    alpha: fadeCurve,
    p: {
      cool: (u) => rivetCoolAt(u * DURATION),
      hammer,
      close: closeCurve,
      steel: fx.recoloured('rivet') ? 0.38 : 0.84,
      bloom: 1,
    },
  });

  // ---- 4. Thin cooling wisps lifting off the hot metal, buoyant under negative gravity.
  if (smoke > 0) {
    const wisps = Math.max(1, Math.round(smoke * fx.intensity));
    const wispSizeOver = flatLook
      ? keys([0, 0.30], [0.20, 1], [0.68, 0.70], [0.88, 0.24], [1, 0])
      : keys([0, 0.30], [0.26, 1], [0.82, 1.25], [1, 0.70]);
    const wispAlphaOver = pix ? undefined : flatLook ? fade(0.06, 0.14) : fade(0.16, 0.42);
    fx.sprites({
      name: 'smoke',
      sprite: 'puff',
      at: 0.2,
      count: wisps,
      emit: Math.min(1.0, coolSpan * 0.8),
      life: [0.42, 0.68],
      from: { shape: 'line', from: [-halfLen * 0.86, 0.03], to: [halfLen * 0.86, 0.03] },
      dir: Math.PI * 0.5,
      spread: 0.5,
      speed: [0.32, 0.78],
      gravity: -1.8,
      drag: 1.8,
      wobble: calm ? undefined : { amp: 0.09, freq: 2.5 },
      size: [0.08, 0.16],
      sizeOver: wispSizeOver,
      alphaOver: wispAlphaOver,
      color: ['accent', 'secondary'],
      alpha: flatLook ? 1 : 0.3,
      glow: 0,
    });
  }

  // ---- 5. Hot sparks snapping off the seam and the edge of the rivet, falling under real gravity.
  if (sparks > 0) {
    const seamSparks = Math.max(1, Math.round(sparks * 0.62 * fx.intensity * (calm ? 0.5 : 1)));
    const rivetSparks = Math.max(1, Math.round(sparks * 0.38 * fx.intensity * (calm ? 0.5 : 1)));
    const sparkSizeOver = keys([0, 0.66], [0.16, 1], [0.76, 0.72], [1, 0]);
    const sparkAlphaOver = pix ? undefined : fade(0.04, 0.30);
    const sparkSize: readonly [number, number] = [0.06, 0.11];

    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0.03,
      count: seamSparks,
      emit: Math.min(0.85, coolSpan * 0.55),
      life: [0.26, 0.52],
      from: { shape: 'line', from: [-halfLen * 0.86, 0], to: [halfLen * 0.86, 0] },
      dir: Math.PI * 0.5,
      spread: 1.7,
      speed: calm ? [0.7, 1.5] : [1.1, 2.6],
      gravity: 5.4,
      drag: 2.4,
      size: sparkSize,
      aspect: [2.2, 4.0],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: flatLook ? 0 : 0.95,
    });

    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0.02,
      count: rivetSparks,
      emit: Math.min(0.6, coolSpan * 0.35),
      life: [0.24, 0.5],
      from: { shape: 'disc', r: rivetSize * 0.30 },
      dir: Math.PI * 0.5,
      spread: 2.4,
      speed: calm ? [0.7, 1.6] : [1.2, 2.8],
      gravity: 5.2,
      drag: 2.3,
      size: sparkSize,
      aspect: [2.2, 3.8],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: flatLook ? 0 : 0.95,
    });
  }

  // ---- Feel and sound: a solid hammered knock, a hot crackle and a soft cooling hiss.
  fx.feel({ shake: 0.07 });
  fx.sound('heavy', { at: 0, volume: 0.42, pitch: 0.86 });
  fx.sound('sparkle', { at: 0.16, volume: 0.28, pitch: 0.84 });
  fx.sound('hiss', { at: 0.38, volume: 0.34, pitch: 0.9 });
}

export default defineEffect({
  id: 'fire.hammered-rivet-cooling',
  title: 'Hammered rivet cooling',
  category: 'fire',
  use: 'Play on a freshly hammered rivet and hot seam as they cool from glowing orange to cold steel, with sparks and rising heat wisps.',
  find: {
    en: [
      'hammered rivet cooling from orange',
      'hammered rivet cooling',
      'hot rivet cooling to steel',
      'flattened rivet head cooling',
      'orange hot seam cooling',
      'red hot riveted seam cooling',
      'hammered metal cooling steel',
      'forge rivet quench',
    ],
    zh: ['锤击铆钉冷却', '铆钉由橙红冷却成钢', '灼热铆钉冷却', '红热接缝冷却', '锤扁铆钉变冷', '铆钉冷却'],
  },
  events: ['hit.heavy', 'bullet.impact'],
  timing: 'once',
  duration: DURATION,
  extent: 2.08,
  extentMax: 2.6,
  kind: 'rim',
  objects: ['rivet', 'seam'],
  elemental: true,
  params: {
    seamLength: { default: 2.8, min: 1.6, max: 3.8, about: 'Full length of the hammered seam that cools along the metal, in units.' },
    thickness: { default: 0.26, min: 0.14, max: 0.46, about: 'Thickness of the hammered seam band, in units.' },
    rivetSize: { default: 1.1, min: 0.65, max: 1.5, about: 'Width of the flattened rivet head, in units.' },
    flatten: { default: 0.58, min: 0.36, max: 0.82, about: 'How squashed the rivet head is: its height as a share of its width.' },
    coolSpeed: { default: 1.0, min: 0.6, max: 1.5, about: 'How fast the orange heat drains out of the rivet and seam into steel.' },
    hammer: { default: 0.85, min: 0.15, max: 1.4, about: 'Depth of the hammered peen dents and roughness of the rivet head and seam edges.' },
    sparks: { default: 16, min: 0, max: 32, about: 'Hot sparks flicking off the cooling metal; 0 for none.' },
    smoke: { default: 10, min: 0, max: 20, about: 'Thin heat wisps lifting off the hot metal; 0 for none.' },
  },
  variants: {
    forgeOrange: {
      about: 'A freshly hammered rivet glowing orange-hot and cooling slowly into blue-grey steel along a long seam.',
      colors: ['#ff7d1f', '#8795a4', '#ffe3a8'],
      params: { seamLength: 3.2, coolSpeed: 0.75, hammer: 1.05, sparks: 20 },
    },
    quench: {
      about: 'A fast hissing quench where the seam snaps to cold steel in a rush of sparks and rising steam.',
      colors: ['#ff5a14', '#4f5d6b', '#ffd27a'],
      params: { coolSpeed: 1.5, sparks: 28, smoke: 20, hammer: 0.7 },
    },
    heavyForge: {
      about: 'A broad heavy plate with deep hammer peens and a large rivet that takes its time to cool.',
      colors: ['#ff6a1a', '#6d7c8b', '#ffdc8f'],
      params: { seamLength: 3.8, thickness: 0.44, rivetSize: 1.45, flatten: 0.72, hammer: 1.35, sparks: 30, smoke: 16, coolSpeed: 0.7 },
    },
    mini: {
      about: 'A small neat rivet and short seam for tight props and small sprites.',
      colors: ['#f0711a', '#3f5a78', '#ffd98a'],
      scale: 0.8,
      params: { seamLength: 2.1, thickness: 0.22, rivetSize: 0.86, flatten: 0.52, sparks: 10, smoke: 5, hammer: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
