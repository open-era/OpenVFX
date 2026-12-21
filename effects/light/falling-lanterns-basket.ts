import { clamp01, defineEffect, ease, fade, fall, keys, materialShape, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { basketBowl, basketRim, lightPool, paperLantern, warmAura } from '../../shapes/falling-lantern-basket.ts';

type Knob = 'lanterns' | 'basketSize' | 'fallTime' | 'interval' | 'spread' | 'glowRadius' | 'spill' | 'motes';

const DURATION = 3.2;
/** The glow holds after the last catch until here, then fades away before the end. */
const FADE_START = 2.58;
const FADE_LEN = 0.58;

interface Drop {
  start: number;
  catchT: number;
  xLand: number;
  xStart: number;
  xCalm: number;
  top: number;
  topJit: number;
  quad: number;
  rot0: number;
  phase: number;
  side: number;
}

/** Shared builder for the full and the reduced-motion play, so the two cannot drift apart. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { lanterns, basketSize, fallTime, interval, spread, glowRadius, spill, motes } = fx.p as Record<Knob, number>;
  const N = Math.max(1, Math.round(lanterns));
  const k = Math.sqrt(fx.intensity);
  const B = basketSize * k;
  // The basket bowl is drawn in a quad of half-size Q; its rim sits at 1.18 Q above the foot.
  const Q = 0.62 * B;
  const rimY = 1.18 * Q;
  const rimHalfW = 0.82 * Q;
  const rimHalfH = 0.22 * Q;
  const turn = fx.rand.angle();

  // Per-play schedule of the falling lanterns: each lands at i * interval + fallTime.
  const drops: Drop[] = [];
  for (let i = 0; i < N; i += 1) {
    const xLand = fx.rand.range(-0.16, 0.16) * B;
    const side = fx.rand.sign();
    const reach = fx.rand.range(0.6, 1);
    const topJit = fx.rand.next();
    const sizeJit = fx.rand.range(0.88, 1.12);
    const rot0 = fx.rand.range(-0.22, 0.22);
    const phase = fx.rand.angle();
    const start = i * interval;
    drops.push({
      start, catchT: start + fallTime, xLand, side, topJit,
      xStart: xLand + side * spread * reach,
      xCalm: xLand + side * 0.12 * B * reach,
      top: (2.25 + 0.22 * topJit) * B,
      quad: 0.34 * B * sizeJit,
      rot0, phase,
    });
  }
  const last = drops[drops.length - 1]!;

  const tOf = (u: number): number => u * DURATION;
  const tailAt = (t: number): number => 1 - ease.smooth(clamp01((t - FADE_START) / FADE_LEN));
  const tailU = (u: number): number => tailAt(tOf(u));
  // Light builds as each lantern descends and jumps as it lands.
  const litAt = (t: number): number => {
    let sum = 0;
    for (const d of drops) {
      if (t >= d.catchT) sum += 1;
      else sum += 0.5 * clamp01((t - d.start) / Math.max(0.001, fallTime)) ** 2;
    }
    return clamp01(sum / N);
  };
  // A short pulse peaking at each catch, for the pool and its ripple.
  const hitAt = (t: number): number => {
    let hit = 0;
    for (const d of drops) {
      const q = (t - d.catchT) / 0.11;
      hit = Math.max(hit, Math.exp(-q * q));
    }
    return hit;
  };

  // 1. Warm pool of light spilled on the ground around the basket (the floor plane in 3D hosts).
  const R = glowRadius * k;
  const poolG = (u: number): number => {
    const t = tOf(u);
    return (0.42 + 0.58 * litAt(t)) * tailAt(t);
  };
  fx.shape(lightPool, {
    name: 'glow', space: 'ground', dur: DURATION, pos: [0, 0],
    size: [
      (u: number) => R * 1.02 * poolG(u),
      (u: number) => R * 0.62 * poolG(u),
    ] as const,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.62,
    p: {
      lit: (u: number) => 0.1 + 0.9 * litAt(tOf(u)),
      pulse: (u: number) => 0.9 * hitAt(tOf(u)),
      turn,
    },
  });

  // 2. Radiant haze welling up out of the open basket: a volumetric layer in 3D hosts, plume shape elsewhere.
  const auraW = (0.44 + 0.36 * spill) * B;
  const auraH = (0.34 + 0.44 * spill) * B;
  const auraBaseY = rimY - 0.12 * B;
  const auraG = (u: number): number => (0.4 + 0.6 * litAt(tOf(u))) * tailU(u);
  const auraWs = (u: number): number => auraW * auraG(u);
  const auraHs = (u: number): number => auraH * auraG(u);
  fx.volume({
    name: 'glow', fallback: warmAura, dur: DURATION,
    ...materialShape('holy'),
    pos: (u: number) => [0, auraBaseY * tailU(u) + auraHs(u)] as const,
    size: [auraWs, auraHs] as const,
    thickness: 0.8,
    // Flat themes draw the fallback solid; there only the size curve closes it.
    density: (u: number) => (fx.look.solid > 0 ? 1 : (0.35 + 0.65 * litAt(tOf(u))) * tailU(u)),
    turbulence: 0.4,
    flow: 0.55,
    glow: 0.85,
    p: { lit: (u: number) => 0.2 + 0.8 * litAt(tOf(u)), turn },
  });

  // 3. The falling paper lanterns. Each rides its own parabolic path into the basket mouth, so wind and lift
  //    never blow it off course; each shrinks into the opening as it lands.
  for (const d of drops) {
    const yEnd = rimY - 0.03 * B;
    const xs = calm ? d.xCalm : d.xStart;
    const ys = calm ? yEnd + (0.55 + 0.25 * d.topJit) * B : d.top;
    const dropH = ys - yEnd;
    const swayAmp = calm ? 0.02 * B : 0.07 * B;
    fx.shape(paperLantern, {
      name: 'lanterns', at: d.start, dur: fallTime,
      pos: (u: number): readonly [number, number] => {
        const fy = 0.16 * u + 0.84 * u * u;
        const y = ys - dropH * fy;
        const x = xs + (d.xLand - xs) * u + swayAmp * Math.sin(d.phase + TAU * 0.85 * u) * (1 - u);
        return [x, y];
      },
      size: (u: number) => {
        const appear = 0.55 + 0.45 * ease.out(clamp01(u * 5));
        const sink = 1 - ease.in(clamp01((u - 0.86) / 0.14));
        return d.quad * appear * sink;
      },
      rot: (u: number) => d.rot0 + (calm ? 0.05 : 0.32) * Math.sin(d.phase + 7.5 * u) * (1 - 0.4 * u),
      color: 'primary', color2: 'core', color3: 'secondary',
      glow: 0.62,
      p: { lit: (u: number) => 0.82 + 0.18 * Math.cos(d.phase + 11 * u) },
    });
  }

  // 4. The woven basket: bowl, braided rim (a 3D torus in hosts with meshes; its elliptical shape elsewhere) and a
  //    warm interior that brightens with every lantern caught.
  const rimCenterY = rimY;
  const bodyBaseY = 0.74 * Q;
  const basketLit = (u: number): number => 0.08 + 0.92 * litAt(tOf(u));
  fx.shape(basketBowl, {
    name: 'basket', dur: DURATION,
    pos: (u: number): readonly [number, number] => {
      const tl = tailU(u);
      return [0, rimCenterY - (rimCenterY - bodyBaseY) * tl];
    },
    size: (u: number) => Q * tailU(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { lit: basketLit },
  });
  fx.mesh({
    name: 'basket', geometry: 'ring3', dur: DURATION,
    size: (u: number) => rimHalfW * tailU(u),
    pos: [0, 0, rimCenterY],
    rim: 0.62, emissive: 0.34,
    color: 'secondary', color2: 'primary', color3: 'accent',
    fallback: {
      shape: basketRim,
      spec: {
        name: 'basket', dur: DURATION, pos: [0, rimCenterY],
        size: [
          (u: number) => rimHalfW * tailU(u),
          (u: number) => rimHalfH * tailU(u),
        ] as const,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { lit: basketLit },
      },
    },
  });

  // 5. Motes and sparks, emitted in 3D volumes so they read with depth around the basket and the falling lamps.
  for (const d of drops) {
    const xs = calm ? d.xCalm : d.xStart;
    const ys = calm ? rimY - 0.03 * B + (0.55 + 0.25 * d.topJit) * B : d.top;
    // Loose glints shed by a descending lantern drift down and fade (real gravity, so a top-down game keeps them drifting).
    const glide = Math.max(0.26, Math.min(0.85, DURATION - d.start - 0.12));
    const glideCount = Math.max(1, Math.round((motes * 0.7 / N) * fx.intensity));
    fx.field({
      name: 'motes', at: d.start + 0.02, emit: 0.06, sprite: 'mote', count: glideCount,
      life: [0.55 * glide, glide],
      from3d: { shape: 'sphere', r: 0.16 * B, at: [xs, ys, 0] },
      from: { shape: 'disc', r: 0.18 * B, at: [xs, ys] },
      speed: [0.1 * B, 0.38 * B], gravity: 0.85, drag: 0.7,
      size: [0.042 * B, 0.08 * B], sizeOver: keys([0, 0.15], [0.22, 1], [1, 0]),
      alphaOver: fade(0.08, 0.5),
      color: ['core', 'primary', 'secondary'], glow: 0.82,
    });
    // Buoyant motes lifting off the basket each time a lantern lands.
    const riseLife = Math.max(0.26, Math.min(0.88, DURATION - d.catchT - 0.16));
    const riseCount = Math.max(1, Math.round((motes * 1 / N) * fx.intensity));
    fx.field({
      name: 'motes', at: d.catchT - 0.01, emit: 0.08, sprite: 'mote', count: riseCount,
      life: [0.55 * riseLife, riseLife],
      from3d: { shape: 'sphere', r: 0.24 * B, at: [d.xLand, rimY + 0.04 * B, 0] },
      from: { shape: 'disc', r: 0.24 * B, at: [d.xLand, rimY + 0.04 * B] },
      speed: [0.28 * B, 0.85 * B], gravity: -1, drag: 1.1,
      size: [0.055 * B, 0.105 * B], sizeOver: keys([0, 0.5], [0.18, 1], [1, 0]),
      alphaOver: fade(0.07, 0.55),
      color: ['core', 'primary', 'accent'], glow: 0.85,
    });
    // Sparks kicked out of the rim when the lantern lands.
    const sparkCount = Math.max(2, Math.round((5 + motes * 0.18) * fx.intensity));
    fx.field({
      name: 'sparks', at: d.catchT, sprite: 'spark', count: sparkCount,
      life: [0.24, 0.46], aspect: [1.8, 3.2],
      from3d: { shape: 'sphere', r: 0.3 * B, at: [d.xLand, rimY + 0.02 * B, 0] },
      from: { shape: 'ring', r: 0.34 * B, at: [0, rimY] },
      speed: [0.7 * B, 1.8 * B], gravity: 2.4, drag: 2.2,
      size: [0.045 * B, 0.08 * B], sizeOver: keys([0, 1], [1, 0]),
      alphaOver: fall(0.2, ease.out),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });
  }

  // 6. A point light at the rim for hosts that light the scene.
  fx.light({
    name: 'glow', color: 'primary', pos: [0, rimY + 0.16 * B],
    radius: R * 1.6,
    intensity: (u: number) => {
      const t = tOf(u);
      return tailAt(t) * (0.22 + 1.15 * litAt(t));
    },
  });

  // Sound and feel: a soft whoosh as the first lantern starts down, a rising chime at each catch, a sparkle at the end.
  fx.sound('whoosh', { at: 0, pitch: 0.78, volume: 0.22 });
  for (let i = 0; i < drops.length; i += 1) {
    const d = drops[i]!;
    fx.sound('chime', { at: d.catchT, pitch: 0.92 + 0.07 * i, volume: 0.26 });
    fx.feel({ at: d.catchT, shake: 0.025 + 0.006 * i });
  }
  fx.sound('sparkle', { at: last.catchT + 0.05, pitch: 1.05, volume: 0.22 });
}

export default defineEffect({
  id: 'light.falling-lanterns-basket',
  title: 'Falling lanterns light a basket',
  category: 'light',
  use: 'Place at a woven basket on the ground when glowing lanterns drift down into it one after another and light it up.',
  find: {
    en: ['falling lanterns light up basket', 'lanterns fall into basket', 'basket catches falling lanterns', 'falling lamps light a basket', 'paper lanterns drop into basket'],
    zh: ['落下的灯笼点亮篮子', '灯笼落入篮子', '灯笼照亮篮筐', '坠落的灯笼点亮篮子'],
  },
  events: ['pickup.item', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2, extentMax: 2.55, center: [0, 1.05],
  kind: 'glow', objects: ['basket', 'lanterns'], elemental: true,
  params: {
    lanterns: { default: 4, min: 2, max: 6, about: 'How many glowing lanterns fall into the basket.' },
    basketSize: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the woven basket.' },
    fallTime: { default: 0.85, min: 0.55, max: 0.95, about: 'Seconds for one lantern to drop to the rim.' },
    interval: { default: 0.25, min: 0.12, max: 0.3, about: 'Seconds between one lantern starting its fall and the next.' },
    spread: { default: 0.55, min: 0.15, max: 0.95, about: 'How far to the side lanterns start from the mouth of the basket.' },
    glowRadius: { default: 1.7, min: 1.25, max: 2.1, about: 'Reach of the warm pool of light on the ground.' },
    spill: { default: 0.8, min: 0.3, max: 1, about: 'How far the light spills up and out of the lit basket.' },
    motes: { default: 20, min: 8, max: 36, about: 'Warm motes and glints drifting around the falling lanterns.' },
  },
  variants: {
    festival: {
      about: 'Six small red and gold lanterns hurry down into a wide basket.',
      colors: ['#ff6a3d', '#9c2636', '#ffd15c', '#fff6d0'],
      params: { lanterns: 6, interval: 0.16, fallTime: 0.68, spread: 0.8, basketSize: 1.08, glowRadius: 1.9, spill: 0.92, motes: 30 },
      speed: 1.05,
    },
    moonlit: {
      about: 'Two large pale blue lanterns drift slowly into a dark basket under a cool wide glow.',
      colors: ['#8fc4ff', '#2f3f7d', '#cdb4ff', '#f2f8ff'],
      params: { lanterns: 2, fallTime: 0.95, interval: 0.28, spread: 0.35, basketSize: 0.92, glowRadius: 2.05, spill: 0.55, motes: 12 },
      speed: 0.82,
    },
    harvest: {
      about: 'A roomy basket brims with five big golden lanterns and a broad pool of light.',
      colors: ['#ffc24a', '#7a4520', '#ff9a3d', '#fff4cf'],
      params: { lanterns: 5, basketSize: 1.22, fallTime: 0.78, interval: 0.22, spread: 0.6, glowRadius: 2.1, spill: 1, motes: 32 },
    },
    mini: {
      about: 'A small tight basket catches three quick mint-green lanterns in a compact glow.',
      colors: ['#7ef0c0', '#215e5a', '#d8ff7a', '#f2fff4'],
      params: { lanterns: 3, basketSize: 0.82, fallTime: 0.6, interval: 0.18, spread: 0.35, glowRadius: 1.35, spill: 0.5, motes: 10 },
      speed: 1.12,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
