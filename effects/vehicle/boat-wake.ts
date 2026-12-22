import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { boatWake } from '../../shapes/boat-wake.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'speed' | 'angle' | 'length' | 'width' | 'churn' | 'specks' | 'spray' | 'ripples';

// Two seconds: exact whole number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps), so loops never stutter.
const PERIOD = 2;
// Brief opening build as the wake streams out behind the bow, handing off seamlessly to the standing loop.
const OPEN = 0.36;
// Release after stop(): the V fades and the stern band settles into spreading water ripples.
const RELEASE = 1.2;
const ROOM = 1.18;

/** Both normal and reduced-motion versions share one builder so they stay in step. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);

  const spd = fx.p.speed;
  const ang = fx.p.angle;
  const tanA = Math.tan(ang);
  const L = fx.p.length;
  const W = fx.p.width;

  // Integer wavelet flow cycles per PERIOD so U=0 matches U=1 with zero jump.
  const flow = calm ? 0 : Math.max(1, Math.round(spd * 3));
  const halfW = L / 1.32; // wx = (0.78 - uv.x) * 0.66 => 1 unit of L spans 1/0.66 in uv.x => halfW = L / 1.32
  const bowOffset = 0.78 * halfW; // bow at world x = 0 => quad centre at x = -0.78 * halfW
  const halfH = Math.max(0.55, L * tanA * 1.28 + 0.28 * W);
  const hRatio = halfH / L;
  const wakePos: readonly [number, number] = [-bowOffset, 0];

  // Size compensation so flat-theme `chunk` enlargement keeps particles balanced with the V-wake.
  const pScale = (0.85 + 0.15 * k) / Math.sqrt(chunk);

  // ---- 1. Main V-shaped wake shader lying flat on the water (`space: 'ground'`).
  //         Intro grows backward from the bow over OPEN and hands off seamlessly to the standing loop.
  const introPhase = (u: number): number => (calm ? 0 : flow * (u - 1) * (OPEN / PERIOD));
  fx.shape(boatWake, {
    name: 'vWake', loop: false, space: 'ground', at: 0, dur: OPEN,
    pos: wakePos, size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : fade(0.18, 0),
    p: {
      tanA,
      hRatio,
      thick: W,
      flow: 0,
      phase: introPhase,
      grow: ramp(0.12, 1, ease.outCubic),
      thin: 0.001,
    },
  });

  fx.shape(boatWake, {
    name: 'vWake', space: 'ground', at: OPEN,
    pos: wakePos, size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.45 : 0,
    p: {
      tanA,
      hRatio,
      thick: W,
      flow,
      phase: 0,
      grow: 1,
      thin: 0.001,
    },
    close: {
      alpha: flat ? keys([0, 1], [0.64, 1], [0.68, 0]) : keys([0, 1], [0.46, 0.45], [0.7, 0], [1, 0]),
      p: {
        thin: (e) => 1 + 999 * ease.in(Math.min(1, e / 0.68)),
      },
    },
  });

  // Subtle sunlit water glint at the bow, grouped under `vWake` so turning `vWake` off removes it together.
  fx.light({
    name: 'vWake', pos: [-0.25, 0], color: 'primary',
    intensity: (u) => 0.45 + 0.1 * Math.cos(u * Math.PI * 4),
    radius: 1.4 + 0.45 * L * 0.4,
    close: { alpha: keys([0, 1], [0.55, 0], [1, 0]) },
  });

  // Clean release shrink curve for all looping sprite layers (flat themes stay solid and shrink shut; zero ghosts).
  const closeSprites = {
    size: keys([0, 1], [0.38, 0]),
    alpha: flat ? keys([0, 1], [0.37, 1], [0.39, 0]) : keys([0, 1], [0.4, 0]),
  };

  // ---- 2. Churned stern band: foam puffs and bubbles streaming back along -x and slowly closing up.
  //         Max life 1.0 divides PERIOD = 2 cleanly.
  const churnRate = fx.p.churn * fx.intensity;
  const streamSpeed = (L / 0.92) * (0.74 + 0.26 * spd);
  fx.sprites({
    name: 'sternBand', space: 'ground', sprite: soft ? 'disc' : 'puff', at: 0.06,
    rate: churnRate * 0.6,
    life: [0.55, 1],
    from: { shape: 'box', w: 0.3, h: 0.22 * W, at: [-0.36, 0] },
    dir: Math.PI, spread: 0.14,
    speed: [streamSpeed * 0.58, streamSpeed * 0.95],
    drag: 0.48,
    wobble: { amp: calm ? 0.02 : 0.07 * W, freq: 1.4 },
    size: [0.15 * W * pScale, 0.27 * W * pScale],
    sizeOver: flat ? keys([0, 0.45], [0.16, 1], [0.68, 0.62], [1, 0]) : keys([0, 0.5], [0.22, 1], [0.75, 0.62], [1, 0.12]),
    rot: [-3, 3], spin: calm ? 0 : [-1.1, 1.1],
    alpha: soft ? 0.52 : 1,
    alphaOver: flat ? undefined : fade(0.12, 0.42),
    color: ['primary', 'secondary', 'secondary'],
    glow: soft ? 0.25 : 0,
    close: closeSprites,
  });

  fx.sprites({
    name: 'sternBand', space: 'ground', sprite: 'mote', at: 0.08,
    rate: churnRate * 0.6,
    life: [0.5, 1],
    from: { shape: 'box', w: 0.35, h: 0.18 * W, at: [-0.45, 0] },
    dir: Math.PI, spread: 0.18,
    speed: [streamSpeed * 0.65, streamSpeed * 1.05],
    drag: 0.52,
    wobble: { amp: calm ? 0.01 : 0.05, freq: 2.1 },
    size: [0.07 * W * pScale, 0.125 * W * pScale],
    sizeOver: keys([0, 0.4], [0.18, 1], [0.75, 0.6], [1, 0]),
    alpha: soft ? 0.88 : 1,
    alphaOver: flat ? undefined : fade(0.08, 0.38),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.65 : 0,
    close: closeSprites,
  });

  // ---- 3. Breaking foam specks peeling outward along the widening V-arms (port and starboard).
  //         Max life 1.0 divides PERIOD = 2 cleanly.
  const speckRate = fx.p.specks * 0.5 * fx.intensity;
  const armSpeed = (L / (2.2 * Math.cos(ang))) * (0.7 + 0.3 * spd);
  for (const side of [-1, 1] as const) {
    fx.sprites({
      name: 'foamSpecks', space: 'ground', sprite: 'mote', at: 0.08,
      rate: speckRate,
      life: [0.5, 1],
      from: {
        shape: 'line',
        from: [-0.22 * L, side * (0.22 * L * tanA + 0.06 * W)],
        to: [-0.82 * L, side * (0.82 * L * tanA + 0.06 * W)],
      },
      dir: Math.PI - side * (ang + 0.18),
      spread: 0.32,
      speed: [armSpeed * 0.45, armSpeed * 0.9],
      drag: 1.2,
      wobble: { amp: calm ? 0.01 : 0.04, freq: 1.8 },
      size: [0.065 * W * pScale, 0.12 * W * pScale],
      sizeOver: keys([0, 0.38], [0.16, 1], [0.72, 0.62], [1, 0]),
      alpha: soft ? 0.92 : 1,
      alphaOver: flat ? undefined : fade(0.08, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.78 : 0,
      close: closeSprites,
    });
  }

  // ---- 4. Bow spray: crisp bits of water flicking up at the bow now and then, arcing under real gravity.
  //         Max life 0.5 divides PERIOD = 2 cleanly.
  const sprayRate = fx.p.spray * fx.intensity;
  const spraySpeed = 2.1 + 1.25 * spd;
  fx.sprites({
    name: 'bowSpray', sprite: 'spark', at: 0.04,
    rate: sprayRate,
    life: [0.28, 0.5],
    from: { shape: 'disc', r: 0.12, at: [0.06, 0] },
    dir: Math.PI * 0.55,
    spread: 0.9,
    speed: [spraySpeed * 0.62, spraySpeed * 1.12],
    drag: 0.95,
    gravity: 6.8,
    size: [0.075 * pScale, 0.125 * pScale],
    aspect: [1.4, 2.2],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.75, 0.58], [1, 0]),
    alpha: soft ? 0.95 : 1,
    alphaOver: flat ? undefined : fade(0.06, 0.32),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0,
    close: {
      size: keys([0, 1], [0.26, 0]),
      alpha: flat ? keys([0, 1], [0.25, 1], [0.27, 0]) : keys([0, 1], [0.28, 0]),
    },
  });

  // ---- 5. On stop: as the V thins away, the stern band settles into spreading water ripples.
  const rippleCount = Math.round(fx.p.ripples);
  for (let i = 0; i < rippleCount; i += 1) {
    const frac = rippleCount <= 1 ? 0.35 : 0.2 + (i / (rippleCount - 1)) * 0.58;
    const at = 0.2 + i * 0.14;
    const dur = Math.min(0.68, RELEASE - at - 0.05);
    const rMax = (0.46 + 0.14 * W + 0.07 * L) * (0.9 + 0.15 * (1 - frac)) * ROOM;
    const pos: readonly [number, number] = [-L * frac, 0];
    if (flat) {
      const band = pix ? 0.21 : 0.12 * Math.sqrt(chunk);
      fx.shape(solidRing, {
        name: 'ripples', when: 'stop', space: 'ground', at, dur,
        pos, size: rMax, color: 'primary', color2: 'accent', glow: 0,
        p: {
          radius: ramp(0.16 / ROOM, 0.88 / ROOM, ease.outCubic),
          width: keys([0, band / ROOM], [0.62, band * 0.66 / ROOM], [0.9, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ripples', when: 'stop', space: 'ground', at, dur,
        pos, size: rMax, color: 'primary', color2: 'accent', glow: 0.45,
        alpha: fall(0.15, ease.out),
        p: {
          radius: ramp(0.16 / ROOM, 0.88 / ROOM, ease.outCubic),
          width: ramp(0.11 / ROOM, 0.032 / ROOM, ease.out),
          bloom: 0.55,
        },
      });
    }
  }

  // Audio: brief bow water cut on start, steady rushing wake while moving, soft settling wash on stop.
  fx.sound('whoosh', { at: 0, volume: 0.32, pitch: 0.82 + 0.15 * spd });
  fx.sound('rain', { at: 0.08, loop: true, volume: 0.26, pitch: 0.68 + 0.18 * spd });
  fx.sound('whoosh', { when: 'stop', volume: 0.24, pitch: 0.62 });
}

export default defineEffect({
  id: 'vehicle.boat-wake',
  title: 'Boat wake',
  category: 'vehicle',
  kind: 'trail',
  objects: [],
  use: 'Place at the bow of a boat or swimmer moving toward +x to draw a widening V-wake of foam, churned stern band and bow spray until stop() settles it into ripples.',
  find: {
    en: ['boat wake', 'ship wake', 'water wake', 'v wake', 'bow wave', 'boat trail', 'swimmer wake', 'water foam'],
    zh: ['船尾浪', '尾迹', '水花尾痕', '航迹', '船首浪', '水面V形浪'],
  },
  events: [],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 2.6,
  center: [-1.5, 0],
  extentMax: 5.4,
  params: {
    speed: { default: 1, min: 0.4, max: 2.2, about: 'Travel speed of the craft; drives wavelet stream rate, trail reach and bow spray height.' },
    angle: { default: 0.36, min: 0.18, max: 0.56, about: 'Half-angle of the V-wake in radians; narrow angles suit sleek craft, wide angles broad hulls.' },
    length: { default: 3.6, min: 1.8, max: 5.4, about: 'How far behind the bow the V-wake and churned stern band stretch in units.' },
    width: { default: 1, min: 0.5, max: 1.8, about: 'Thickness of the foaming V-wake arms and the churned stern band.' },
    churn: { default: 18, min: 0, max: 36, about: 'Rate of churned foam puffs and bubbles in the stern band per second (0 omits the stern band).' },
    specks: { default: 16, min: 0, max: 34, about: 'Breaking foam specks peeling off both V-arms per second (0 leaves smooth V lines with no specks).' },
    spray: { default: 10, min: 0, max: 28, about: 'Water droplets flicking up at the bow per second (0 leaves a calm bow with no spray).' },
    ripples: { default: 3, min: 0, max: 4, about: 'Number of spreading water ripples left along the wake on stop (0 omits the settling ripples).' },
  },
  variants: {
    speedboat: {
      about: 'A fierce high-speed racing wake: bright cyan-white narrow V, long frothy stern band and vigorous bow spray.',
      colors: ['#b8f6ff', '#1678b8', '#ffffff'],
      params: { speed: 2, angle: 0.24, length: 4.8, width: 1.15, churn: 28, specks: 26, spray: 24 },
    },
    swimmer: {
      about: 'A gentle swimmer wake: compact, slow-moving pale teal V with soft churn and light spray.',
      colors: ['#7ce8df', '#266b85', '#d9fffb'],
      params: { speed: 0.55, angle: 0.32, length: 2.1, width: 0.72, churn: 10, specks: 8, spray: 4, ripples: 2 },
    },
    galleon: {
      about: 'A broad heavy ship wake: wide V angle, thick churning deep-sea foam and four wide settling ripples.',
      colors: ['#5bc2ff', '#123e75', '#d6f2ff'],
      speed: 0.8,
      params: { speed: 0.75, angle: 0.52, length: 4.5, width: 1.65, churn: 30, specks: 22, spray: 12, ripples: 4 },
    },
    lava: {
      about: 'A molten magma craft wake: glowing orange-crimson V-waves with bright yellow embers flicking off the bow.',
      colors: ['#ff6b2b', '#8c1414', '#ffe266'],
      params: { speed: 1.25, angle: 0.38, width: 1.25, spray: 20, specks: 22 },
    },
    stealth: {
      about: 'A quiet midnight canoe wake: slim muted indigo lines with sparse foam and no bow spray.',
      colors: ['#5c76a8', '#223052', '#a8c2f0'],
      params: { speed: 0.65, angle: 0.25, length: 2.8, width: 0.6, churn: 6, specks: 6, spray: 0 },
      parts: { bowSpray: { off: true } },
    },
    pilingFoam: {
      about: 'A frothy water boil welling around a stationary pier piling: slow compact white churn and bubbles with spreading ripples and no V-wake or bow spray.',
      colors: ['#dff7f0', '#2c7a86', '#ffffff'],
      params: { speed: 0.4, angle: 0.56, length: 1.8, width: 1.8, churn: 36, specks: 0, spray: 0, ripples: 4 },
      parts: {
        vWake: { off: true },
        foamSpecks: { off: true },
        bowSpray: { off: true },
        sternBand: { offset: [0.5, 0], speed: 0.42, size: 1.4, density: 1.6 },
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
