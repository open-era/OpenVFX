import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { maskBeetle, maskEyes, maskShadow } from '../../shapes/mask-beetles-flash.ts';

type Params = 'count' | 'maskSize' | 'crawl' | 'beetleSize' | 'flashRate' | 'flash' | 'glints' | 'poolSize';

/** Seconds in one loop: a multiple of 1/3 s, so stepped themes repeat without stuttering. */
const PERIOD = 3;
/** Seconds the effect takes to close up after stop(). */
const RELEASE = 0.6;

// The mask is a solid standing plate with a nose ridge and a brow ridge proud of its face. Outlines are in [right, up]
// from the base of the mask; the face plate is 0.16 thick, the nose 0.30 and the brow 0.22, all centred in depth.
const FACE_GEOMETRY: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [0, 0], [0.10, 0.02], [0.22, 0.07], [0.34, 0.18], [0.42, 0.38], [0.45, 0.62], [0.43, 0.86], [0.36, 1.05],
    [0.24, 1.20], [0.10, 1.30], [0, 1.33], [-0.10, 1.30], [-0.24, 1.20], [-0.36, 1.05], [-0.43, 0.86],
    [-0.45, 0.62], [-0.42, 0.38], [-0.34, 0.18], [-0.22, 0.07], [-0.10, 0.02],
  ],
  depth: 0.16,
  bevel: 0.035,
};

const NOSE_GEOMETRY: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [0, 0.74], [0.055, 0.68], [0.075, 0.58], [0.12, 0.50], [0.10, 0.44], [0.05, 0.44],
    [0, 0.505], [-0.05, 0.44], [-0.10, 0.44], [-0.12, 0.50], [-0.075, 0.58], [-0.055, 0.68],
  ],
  depth: 0.30,
  bevel: 0.015,
};

const BROW_GEOMETRY: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-0.41, 1.00], [-0.22, 1.06], [0, 1.09], [0.22, 1.06], [0.41, 1.00],
    [0.41, 1.10], [0.22, 1.16], [0, 1.19], [-0.22, 1.16], [-0.41, 1.10],
  ],
  depth: 0.22,
  bevel: 0.022,
};

const MOUTH_GEOMETRY: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-0.17, 0.345], [-0.09, 0.365], [0, 0.37], [0.09, 0.365], [0.17, 0.345],
    [0.15, 0.305], [0.08, 0.30], [0, 0.295], [-0.08, 0.30], [-0.15, 0.305],
  ],
  depth: 0.2,
  bevel: 0.01,
};

/** Closed crawling loops over the mask face, in mask units: around each eye, along the brow, down the cheeks, over the chin. */
interface Crawl {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  wave: boolean;
  phase: number;
  dir: 1 | -1;
  gait: number;
}

const CRAWLS: readonly Crawl[] = [
  { cx: -0.20, cy: 0.80, rx: 0.175, ry: 0.12, wave: false, phase: 0.4, dir: 1, gait: 7 },
  { cx: 0.20, cy: 0.80, rx: 0.175, ry: 0.12, wave: false, phase: 2.3, dir: -1, gait: 7 },
  { cx: 0.0, cy: 1.03, rx: 0.30, ry: 0.055, wave: true, phase: 1.1, dir: 1, gait: 9 },
  { cx: -0.31, cy: 0.56, rx: 0.085, ry: 0.17, wave: false, phase: 4.2, dir: 1, gait: 6 },
  { cx: 0.30, cy: 0.57, rx: 0.085, ry: 0.16, wave: false, phase: 0.8, dir: -1, gait: 6 },
  { cx: 0.02, cy: 0.26, rx: 0.21, ry: 0.075, wave: false, phase: 2.9, dir: 1, gait: 8 },
];

/** One sharp flash pulse repeating `flashes` times over the period, shifted by `phase` in turns. */
function flashPulse(u: number, phase: number, flashes: number): number {
  const x = (((u * flashes + phase) % 1) + 1) % 1;
  const s = Math.sin(Math.PI * x);
  return s > 0 ? Math.pow(s, 8) : 0;
}

/** Depth of the mask relief toward the viewer at a point on the face, in mask units before the size scale. */
function surfaceDepth(x: number, y: number): number {
  const ax = Math.abs(x);
  const browY = 1.095 - 0.16 * Math.pow(ax / 0.41, 1.6);
  const brow = Math.max(0, 1 - ((y - browY) / 0.085) ** 2) * clamp01((0.43 - ax) / 0.1);
  const nose = Math.max(0, 1 - (x / 0.11) ** 2) * Math.max(0, 1 - ((y - 0.575) / 0.17) ** 2);
  return 0.08 + 0.03 * brow + 0.07 * nose;
}

interface Bug {
  theta: (u: number) => number;
  pos: (u: number) => Vec2;
  heading: (u: number) => number;
  flashPhase: number;
  swayPhase: number;
  gaitPhase: number;
  gait: number;
  stride: number;
  sizeMul: number;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, maskSize, crawl, beetleSize, flashRate, flash, glints, poolSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = maskSize * k;
  const n = Math.max(1, Math.round(count));
  const turns = calm ? Math.max(1, Math.floor(crawl * 0.6)) : Math.max(1, Math.round(crawl));
  const gaitK = crawl * (calm ? 0.55 : 1);
  const flashes = Math.max(1, Math.round(flashRate * PERIOD * (calm ? 0.65 : 1)));
  const flashBright = flash * (calm ? 0.72 : 1);

  const bugs: Bug[] = [];
  for (let i = 0; i < n; i++) {
    const c = CRAWLS[i % CRAWLS.length]!;
    const jitter = fx.rand.range(-0.03, 0.03);
    const phase = c.phase + fx.rand.range(-0.4, 0.4);
    const flashPhase = (fx.rand.next() + i * 0.23) % 1;
    const swayPhase = fx.rand.range(0, TAU);
    const sizeMul = fx.rand.range(0.9, 1.08);
    const dir = c.dir;
    const rx = c.rx + jitter;
    const ry = c.ry + jitter * 0.4;
    const theta = (u: number): number => dir * TAU * turns * u + phase;
    const pos = (u: number): Vec2 => {
      const t = theta(u);
      if (c.wave) return [c.cx + rx * Math.sin(t), c.cy + ry * Math.sin(2 * t + 0.8)];
      return [c.cx + rx * Math.cos(t), c.cy + ry * Math.sin(t)];
    };
    const heading = (u: number): number => {
      const t = theta(u);
      if (c.wave) return Math.atan2(dir * 2 * ry * Math.cos(2 * t + 0.8), dir * rx * Math.cos(t));
      return Math.atan2(dir * ry * Math.cos(t), -dir * rx * Math.sin(t));
    };
    bugs.push({
      theta, pos, heading, flashPhase, swayPhase,
      gaitPhase: fx.rand.range(0, TAU),
      gait: c.gait,
      stride: 0.15 * (0.55 + 0.45 * Math.min(1.6, gaitK)),
      sizeMul,
    });
  }
  const pulse = (u: number): number => {
    let s = 0;
    for (const b of bugs) s += flashPulse(u, b.flashPhase, flashes);
    return s / bugs.length;
  };

  // Closing curves: everything shrinks shut well before the release ends, so flat styles leave no ghost or speck.
  const closeMask = { size: keys([0, 1], [0.62, 0]) };
  const closeBug = { size: keys([0, 1], [0.32, 0]) };
  const closeGround = { size: keys([0, 1], [0.56, 0]) };
  const closeMotes = { size: keys([0, 1], [0.36, 0]) };

  // ---- 1. Floor contact: a faint shadow where the mask stands and a pool of light that swells with every flash.
  // Drawn first so the flat projection keeps them behind the standing mask.
  fx.shape(maskShadow, {
    name: 'shadow', space: 'ground', pos: [0, -0.08 * S],
    size: [0.46 * S, 0.22 * S],
    color: 'secondary', color2: 'primary', glow: 0,
    p: { soft: 0.55, dense: (u) => 0.42 + 0.26 * pulse(u) },
    close: closeGround,
  });
  const poolQuad = 0.9 * poolSize * Math.sqrt(S);
  fx.shape(ring, {
    name: 'pool', space: 'ground', pos: [0, 0],
    size: (u) => poolQuad * (0.94 + 0.1 * pulse(u)),
    color: 'primary', color2: 'core', glow: 0.55,
    p: { radius: (u) => 0.6 + 0.06 * pulse(u), width: (u) => 0.08 + 0.035 * pulse(u), bloom: 1 },
    close: closeGround,
  });

  // ---- 2. The mask: solid face plate, nose ridge, brow ridge and mouth slit standing at the origin.
  fx.mesh({
    name: 'mask', geometry: FACE_GEOMETRY, size: S, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.03, fallback: 'none', close: closeMask,
  });
  fx.mesh({
    name: 'mask', geometry: NOSE_GEOMETRY, size: S, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.78, emissive: 0.1, fallback: 'none', close: closeMask,
  });
  fx.mesh({
    name: 'mask', geometry: BROW_GEOMETRY, size: S, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.62, emissive: 0.08, fallback: 'none', close: closeMask,
  });
  fx.mesh({
    name: 'mask', geometry: MOUTH_GEOMETRY, size: S, pos: [0, 0, 0],
    color: 'dark', color2: 'secondary', color3: 'core', rim: 0.3, emissive: 0.02, fallback: 'none', close: closeMask,
  });

  // ---- 3. Eye sockets on the mask face, their glints answering the shells' flashes.
  fx.shape(maskEyes, {
    name: 'mask', pos: [0, 0.80 * S, 0.095 * S], size: 0.34 * S, facing: 'upright',
    color: 'dark', color2: 'accent', color3: 'core', glow: 0.35,
    p: { flash: (u) => clamp01(pulse(u) * 1.8 * Math.min(1, flashBright + 0.15)), tilt: 0.12 },
    close: closeMask,
  });

  // ---- 4. A beetle for each crawl loop, upright on the mask face at its own depth over the relief.
  for (const b of bugs) {
    fx.shape(maskBeetle, {
      name: 'beetles',
      pos: (u) => {
        const [x, y] = b.pos(u);
        const bob = 0.012 * Math.sin(TAU * 2 * u + b.swayPhase);
        return [x * S, y * S, (surfaceDepth(x, y) + 0.04 + bob) * S];
      },
      rot: (u) => b.heading(u),
      size: 0.25 * S * beetleSize * b.sizeMul,
      color: 'accent', color2: 'secondary', color3: 'core',
      glow: 0.6,
      p: {
        gait: (u) => b.theta(u) * b.gait * gaitK + b.gaitPhase,
        flash: (u) => clamp01(flashBright * flashPulse(u, b.flashPhase, flashes)),
        stride: b.stride,
        sway: (u) => 0.5 + 0.5 * Math.sin(TAU * 2 * u + b.swayPhase),
      },
      close: closeBug,
    });
  }

  // ---- 5. Glint motes shaken off the shells drift up around the mask in three dimensions.
  fx.field({
    name: 'glints', sprite: 'mote',
    rate: glints * fx.intensity * (calm ? 0.5 : 1),
    life: [0.75, 1.5],
    from3d: { shape: 'box', at: [0, 0.6 * S, 0.17 * S], w: 0.76 * S, h: 0.92 * S, d: 0.18 * S },
    from: { shape: 'box', at: [0, 0.6 * S], w: 0.76 * S, h: 0.92 * S },
    dir: Math.PI / 2, spread: 1.7, tilt: 0.45,
    speed: [0.04 * S, 0.22 * S],
    gravity: -0.18, gravityZ: 0.06, drag: 1.3, dragZ: 0.9,
    size: [0.018 * S, 0.042 * S],
    sizeOver: keys([0, 0.2], [0.2, 1], [0.68, 0.85], [1, 0]),
    alphaOver: keys([0, 0.1], [0.15, 1], [0.72, 0.82], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.9,
    flow: { strength: 0.07 * S, scale: 0.42, scroll: 0.6, z: 0.06 },
    close: closeMotes,
  });

  // ---- 6. Light thrown by the flashes.
  fx.light({
    name: 'pool', color: 'accent', radius: 1.6 * S, pos: [0, 0.7 * S, 0.35 * S],
    intensity: (u) => 0.35 + 0.9 * pulse(u),
  });

  fx.sound('sparkle', { at: 0.34, volume: 0.13, pitch: 1.38 });
  fx.sound('sparkle', { at: 1.42, volume: 0.11, pitch: 1.66 });
  fx.sound('hum', { loop: true, volume: 0.2, pitch: 1.12 });
}

export default defineEffect({
  id: 'nature.mask-beetles-flash',
  title: 'Flashing beetles crawling over masks',
  category: 'nature',
  use: 'Hang on a mask in the scene while a crowd of beetles creeps over its face, their shells flashing as they crawl, for a cursed or eerie prop.',
  find: {
    en: ['flashing beetles crawling over masks', 'beetles crawling on a mask', 'shells flashing on crawling beetles', 'mask covered in crawling bugs', 'glinting scarabs on a mask'],
    zh: ['甲虫爬过面具闪烁', '面具上的甲虫', '爬满面具的甲虫闪光', '甲壳闪光爬行'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.3,
  extentMax: 1.85,
  center: [0, 0.55],
  kind: 'flock',
  objects: ['mask'],
  params: {
    count: { default: 5, min: 2, max: 6, about: 'Beetles crawling over the mask.' },
    maskSize: { default: 1, min: 0.8, max: 1.3, about: 'Size of the mask and everything crawling on it.' },
    crawl: { default: 1, min: 0.4, max: 2, about: 'How fast the beetles circle the mask; 0.4 is a slow walk, 2 is two laps a loop.' },
    beetleSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of each beetle against the mask.' },
    flashRate: { default: 1, min: 0.35, max: 2, about: 'Flashes each shell gives per second.' },
    flash: { default: 0.7, min: 0.2, max: 1.6, about: 'Brightness of each shell flash and its halo.' },
    glints: { default: 18, min: 4, max: 36, about: 'Glint motes shaken off the flashing shells per second.' },
    poolSize: { default: 1, min: 0.6, max: 1.5, about: 'Radius of the pulsing light pool on the floor.' },
  },
  variants: {
    swarm: {
      about: 'Six large, quick beetles crowd the mask with rapid bright flashes and a wide pulsing pool.',
      params: { count: 6, crawl: 1.9, beetleSize: 1.25, flashRate: 1.7, flash: 1.35, glints: 30, poolSize: 1.2 },
    },
    ember: {
      about: 'Warm amber beetles crawl slowly over the mask, flashing like embers and shedding a trail of sparks.',
      colors: ['#ff8f3a', '#7a2410', '#ffe2a0'],
      params: { crawl: 0.5, flashRate: 0.6, flash: 1.15, glints: 28, beetleSize: 1.1 },
    },
    jade: {
      about: 'Jade-green shells flash quick and cold over a pale mask with a small light pool.',
      colors: ['#4fe0a0', '#0d5a4c', '#e6ffe0'],
      params: { count: 4, crawl: 1.5, flashRate: 1.8, glints: 22, poolSize: 0.8 },
    },
    quiet: {
      about: 'Two small slow beetles with faint flashes and few glints, for a subtle background prop.',
      params: { count: 2, maskSize: 0.85, crawl: 0.5, beetleSize: 0.85, flash: 0.45, flashRate: 0.5, glints: 6, poolSize: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
