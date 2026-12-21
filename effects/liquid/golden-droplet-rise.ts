import { bump, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { foamMound, goldenDroplet } from '../../shapes/golden-droplet.ts';

type Param = 'dropSize' | 'riseHeight' | 'foamSpread' | 'bubbles' | 'sparkles' | 'sway' | 'wakeWidth';

const UP = Math.PI / 2;

/** Shared builder for the full play and the calmer reduced-motion version. */
function makeDropletRise(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { dropSize, riseHeight, foamSpread, bubbles, sparkles, sway, wakeWidth } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const inked = fx.look.outline > 0.05;

    // Two plays differ in where the droplet sways and which bubble is where, never in the idea.
    const swaySign = fx.rand.sign();
    const swayPhase = fx.rand.range(0.85, 1.15);
    const swayScale = (calm ? 0.34 : 1) * sway;
    const climb = calm ? riseHeight * 0.88 : riseHeight;

    // The droplet's path: it pulls out of the foam quickly, settles upward, and sways in a gentle S.
    const pathX = (u: number): number => swayScale * swaySign * Math.sin(u * Math.PI) * Math.sin(u * Math.PI * 2 * swayPhase);
    const pathY = (u: number): number => 0.08 + climb * (1 - Math.pow(1 - u, 2.1));

    // ---- 1. Ripple on the surface where the foam is disturbed (space: ground lies flat in 3D, squashed in 2D).
    const rippleR = (foamSpread + 0.12) / 0.9;
    fx.shape(ring, {
      name: 'ripple',
      space: 'ground',
      at: 0.04,
      dur: 0.92,
      size: rippleR,
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      glow: soft ? 0.4 : 0.08,
      p: {
        radius: ramp(0.24, 0.88, ease.outCubic),
        width: (u) => 0.11 * (1 - ease.inOut(u)) + 0.012 * (1 - u),
        bloom: (u) => 1 - u,
      },
    });

    // ---- 2. The foam heap itself: a low arch of overlapping bubbles that swells, then parts and shrinks away.
    const foamQuad = foamSpread / 0.92;
    fx.shape(foamMound, {
      name: 'foam',
      at: 0.02,
      dur: 1.06,
      pos: [0, 0.14],
      size: [
        (u) => foamQuad * keys([0, 0.45], [0.1, 1.0], [0.34, 1.02], [0.6, 0.9], [0.84, 0.55], [1, 0])(u),
        (u) => foamQuad * keys([0, 0.45], [0.1, 1.0], [0.34, 1.02], [0.6, 0.9], [0.84, 0.55], [1, 0])(u),
      ],
      color: 'primary',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.15 : 0.04,
      p: {
        spread: 1,
        rise: 0.94 + 0.14 * foamSpread,
        open: keys([0, 0], [0.14, 0.12], [0.34, 0.28], [0.7, 0.42], [1, 0.55]),
        bloom: 0.6,
      },
    });

    // ---- 3. Foam bubbles swelling in the heap and popping, buoyant so they lift and drift out.
    const bubbleCount = Math.ceil(bubbles * n * (calm ? 0.5 : 1));
    const bubbleSwell = keys([0, 0.16], [0.28, 0.82], [0.78, 1.12], [0.92, 1.28], [1, 0]);
    fx.sprites({
      name: 'foam',
      sprite: 'disc',
      at: 0.02,
      count: bubbleCount,
      emit: 0.34,
      life: [0.44, 0.84],
      from: { shape: 'box', w: foamSpread * 1.5, h: 0.18, at: [0, 0.15] },
      dir: UP,
      spread: 2.2,
      speed: [0.25, 0.85],
      gravity: -1.05,
      drag: 1.0,
      size: [0.045, 0.115],
      sizeOver: bubbleSwell,
      alphaOver: fade(0.05, 0.1),
      color: ['secondary', 'accent', 'core'],
      glow: soft ? 0.35 : 0.08,
    });
    // In themes without an ink outline, thin hollow rings read as soap-film bubbles over the filled ones.
    if (!inked) {
      fx.sprites({
        name: 'foam',
        sprite: 'ring',
        at: 0.04,
        count: Math.ceil(bubbleCount * 0.7),
        emit: 0.32,
        life: [0.42, 0.8],
        from: { shape: 'box', w: foamSpread * 1.4, h: 0.16, at: [0, 0.17] },
        dir: UP,
        spread: 2.0,
        speed: [0.2, 0.75],
        gravity: -1.1,
        drag: 1.05,
        size: [0.06, 0.145],
        sizeOver: bubbleSwell,
        alphaOver: fade(0.06, 0.12),
        color: ['core', 'accent', 'secondary'],
        glow: soft ? 0.7 : 0.15,
      });
    }

    // ---- 4. Small foam droplets kicked up as the droplet tears free, arcing under real downward gravity.
    const splashCount = Math.ceil((9 + bubbles * 0.2) * n * (calm ? 0.45 : 1));
    fx.sprites({
      name: 'splash',
      at: 0.14,
      count: splashCount,
      emit: 0.16,
      life: [0.32, 0.58],
      from: { shape: 'box', w: foamSpread * 1.3, h: 0.1, at: [0, 0.1] },
      sprite: 'drop',
      dir: UP,
      spread: 0.7,
      speed: [1.2, 2.2],
      gravity: 6.8,
      drag: 0.55,
      size: [0.045, 0.085],
      aspect: [1.25, 1.9],
      rot: 'velocity',
      sizeOver: keys([0, 0.55], [0.2, 1], [0.75, 0.8], [1, 0]),
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.7 : 0.12,
    });

    // ---- 5. The golden droplet: a teardrop shape riding the path (never a particle), stretching as it pulls free
    // and shrinking to nothing at the top. Its own soft glow sits behind it on soft themes.
    const dropAt = 0.07;
    const dropDur = 1.35;
    const dropR = dropSize * (calm ? 0.94 : 1);
    const dropQuad = dropR / 0.42;
    const dropSwell = keys([0, 0.34], [0.08, 0.74], [0.18, 0.94], [0.42, 1.02], [0.88, 1.06], [0.94, 0.86], [1, 0]);
    const dropWidth = keys([0, 0.8], [0.08, 0.88], [0.22, 0.97], [0.42, 1], [1, 1]);
    const dropHeight = keys([0, 1.32], [0.08, 1.2], [0.24, 1.05], [0.44, 1], [0.88, 1.03], [1, 0.88]);
    const dropAt2 = (u: number): Vec2 => [pathX(u), pathY(u)];
    const dropTilt = (u: number): number => 0.13 * Math.sin(u * TAU * 1.3 + 0.5) * (calm ? 0.3 : 1);

    if (soft) {
      fx.shape(glow, {
        name: 'droplet',
        at: dropAt,
        dur: dropDur,
        pos: dropAt2,
        size: (u) => dropQuad * 0.72 * dropSwell(u),
        color: 'gold',
        color2: 'core',
        alpha: keys([0, 0], [0.1, 0.16], [0.5, 0.22], [0.86, 0.28], [0.94, 0.14], [1, 0]),
        glow: 1,
        p: { radius: 0.95, power: 1.8 },
      });
    }
    fx.shape(goldenDroplet, {
      name: 'droplet',
      at: dropAt,
      dur: dropDur,
      pos: dropAt2,
      rot: dropTilt,
      size: [
        (u) => dropQuad * dropSwell(u) * dropWidth(u),
        (u) => dropQuad * dropSwell(u) * dropHeight(u),
      ],
      color: 'gold',
      color2: 'accent',
      color3: 'secondary',
      glow: soft ? 0.3 : 0.08,
      p: {
        bulb: 0.42,
        height: 0.74,
        point: 0.74,
        sheen: keys([0, 0.7], [0.16, 0.9], [0.5, 1], [0.86, 1.15], [1, 0.85]),
        bloom: 1,
      },
    });

    // ---- 6. The glowing wake behind the droplet: a ribbon along the path just travelled, wide at the head and
    // pinched to a tail, thinning to nothing as the droplet bursts.
    const wakeSpan = 0.32;
    const wakeW = wakeWidth * (calm ? 0.85 : 1);
    fx.ribbon({
      name: 'trail',
      at: dropAt,
      dur: dropDur,
      segments: 16,
      path: (s, u): Vec2 => {
        const v0 = Math.max(0, u - wakeSpan);
        const v = v0 + s * (u - v0);
        return [pathX(v), pathY(v)];
      },
      width: (u) => wakeW * keys([0, 0], [0.06, 0.25], [0.18, 0.8], [0.45, 1], [0.8, 0.85], [0.94, 0.35], [1, 0])(u),
      taper: (s) => Math.pow(s, 0.55),
      color: ['secondary', 'gold', 'core'],
      glow: soft ? 0.85 : 0.25,
    });

    // ---- 7. Golden sparkles: motes lifting off the foam and a last twinkle where the droplet dissolves.
    const sparkCount = Math.ceil(sparkles * n * (calm ? 0.5 : 0.8));
    fx.sprites({
      name: 'sparkles',
      sprite: 'mote',
      at: 0.14,
      count: sparkCount,
      emit: 0.78,
      life: [0.45, 0.82],
      from: { shape: 'box', w: foamSpread * 1.2, h: 0.16, at: [0, 0.16] },
      dir: UP,
      spread: 1.15,
      speed: [0.4, 1.1],
      gravity: -1.15,
      drag: 0.85,
      wobble: { amp: 0.07, freq: 1.6 },
      size: [0.03, 0.062],
      sizeOver: keys([0, 0.2], [0.25, 1], [0.78, 0.85], [1, 0]),
      color: ['core', 'accent', 'gold'],
      glow: soft ? 0.95 : 0.15,
    });
    fx.sprites({
      name: 'sparkles',
      sprite: 'mote',
      at: 1.18,
      count: Math.ceil(sparkles * n * (calm ? 0.45 : 0.7)),
      emit: 0.1,
      life: [0.26, 0.46],
      from: { shape: 'point', at: [pathX(1), pathY(1)] },
      speed: [0.8, 2.2],
      gravity: -0.5,
      drag: 2.4,
      size: [0.035, 0.075],
      sizeOver: bump(0.3),
      color: ['core', 'gold', 'accent'],
      glow: soft ? 1 : 0.2,
    });

    fx.sound('bubble', { at: 0.02, pitch: 1.25, volume: 0.55 });
    fx.sound('rise', { at: 0.14, pitch: 1.1, volume: 0.45 });
    fx.sound('sparkle', { at: 1.2, pitch: 1.25, volume: 0.5 });
    fx.sound('pop', { at: 1.3, pitch: 1.35, volume: 0.35 });
  };
}

export default defineEffect({
  id: 'liquid.golden-droplet-rise',
  title: 'Golden droplet rising from foam',
  category: 'liquid',
  use: 'Play at the foam patch where a single golden droplet draws itself out and climbs as a reward or a potion comes alive.',
  find: {
    en: ['golden droplet rising from foam', 'gold drop emerging from bubbles', 'golden bead lifting out of froth', 'rising golden drop', 'treasure droplet from foam'],
    zh: ['金色液滴从泡沫升起', '金色水滴冒出来', '泡沫中升起金珠', '金色液滴上升'],
  },
  events: ['pickup.item', 'spell.cast', 'reward.big'],
  timing: 'once',
  duration: 1.8,
  extent: 1.8,
  extentMax: 2.45,
  center: [0, 0.95],
  elemental: true,
  kind: 'bubbles',
  objects: [],
  params: {
    dropSize: { default: 0.44, min: 0.32, max: 0.58, about: 'Radius of the golden droplet in units.' },
    riseHeight: { default: 1.5, min: 0.9, max: 1.8, about: 'How high the droplet climbs above the foam, in units.' },
    foamSpread: { default: 0.64, min: 0.38, max: 0.9, about: 'Half-width of the foam heap around the base.' },
    bubbles: { default: 20, min: 8, max: 36, about: 'How many foam bubbles swell and pop around the base.' },
    sparkles: { default: 16, min: 6, max: 26, about: 'How many golden motes sparkle off the drop.' },
    sway: { default: 0.16, min: 0, max: 0.3, about: 'Side-to-side sway of the climbing path; 0 for a straight climb.' },
    wakeWidth: { default: 0.44, min: 0.2, max: 0.8, about: 'How wide the glowing wake behind the droplet is.' },
  },
  variants: {
    molten: {
      about: 'A larger molten-orange droplet that climbs high out of a wide churned froth.',
      colors: ['#ff8a1f', '#ff3e0a', '#ffe29a'],
      params: { dropSize: 0.54, riseHeight: 1.75, foamSpread: 0.82, sparkles: 22 },
    },
    mini: {
      about: 'A small, quick droplet lifting out of a little patch of foam for a light pickup.',
      scale: 0.68,
      speed: 1.25,
      params: { dropSize: 0.34, riseHeight: 1.0, foamSpread: 0.44, bubbles: 12, sparkles: 10, wakeWidth: 0.26 },
    },
    frothy: {
      about: 'A thick rolling heap of foam that throws a brief low droplet up in a spray.',
      params: { foamSpread: 0.88, bubbles: 34, riseHeight: 1.05, sparkles: 20, dropSize: 0.4 },
    },
    slow: {
      about: 'A slow, wide swaying climb with a long glowing wake for a ceremonial reward.',
      speed: 0.72,
      params: { sway: 0.26, wakeWidth: 0.7, riseHeight: 1.65 },
    },
  },
  build: makeDropletRise(false),
  reduced: makeDropletRise(true),
});
