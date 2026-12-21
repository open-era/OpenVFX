import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { ceilingSuds, sudsClump } from '../../shapes/ceiling-suds.ts';

type Params = 'span' | 'depth' | 'lumps' | 'froth' | 'sag' | 'shine' | 'floatUp' | 'drip' | 'bubbleSize';

const duration = 3;
const release = 0.9;
const arrive = 1.05;

// The opening cluster: a compact ball of foam clumps that floats up and spreads flat.
const ball = [
  [0, 0, 0.34], [-0.34, -0.08, 0.27], [0.32, -0.05, 0.28], [-0.15, 0.23, 0.22], [0.17, 0.2, 0.23],
] as const;

const padClose = { size: (e: number) => 1 - smooth01((e - 0.12) / 0.7) };
const clumpClose = { size: (e: number) => 1 - smooth01((e - 0.08) / 0.62) };
const bubbleClose = { size: keys([0, 1], [0.35, 0]) };

function smooth01(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function sudsCling(motion: number) {
  return function build(fx: Fx) {
    const { span, depth, lumps, froth, sag, shine, floatUp, drip, bubbleSize } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(0, TAU);
    const W = span * k;
    const H = depth * 0.52 * k;

    // ---- The clinging sheet: pressed flat against the ceiling, breathing slowly on its underside.
    fx.shape(ceilingSuds, {
      name: 'clingingFoam', dur: duration,
      pos: (u) => [
        0.025 * W * motion * Math.sin(TAU * u + phase),
        -0.88 * H * (1 + 0.03 * motion * sag * Math.sin(TAU * u + phase)),
      ],
      size: [W, (u) => H * (1 + 0.03 * motion * sag * Math.sin(TAU * u + phase))],
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: flat ? 0 : 0.08,
      close: padClose,
      p: { froth, sag: sag * (0.6 + 0.4 * motion), shine },
    });

    // ---- Hanging clumps of foam under the sheet, swaying gently on its lower lip.
    const n = Math.max(2, Math.min(8, Math.round(lumps * k)));
    for (let i = 0; i < n; i++) {
      const lane = n === 1 ? 0 : (2 * i) / (n - 1) - 1;
      const r1 = fx.rand.next();
      const r2 = fx.rand.next();
      const r3 = fx.rand.next();
      const r4 = fx.rand.next();
      const ph = fx.rand.range(0, TAU);
      const r = (0.16 + 0.11 * r1) * k;
      const cx = W * lane * 0.72 + (r2 - 0.5) * 0.16 * W;
      const cy = -depth * k * (0.46 + 0.42 * r3);
      const squash = 0.9 + 0.16 * r4;
      fx.shape(sudsClump, {
        name: 'clumps', dur: duration,
        pos: (u) => [
          cx + 0.04 * k * motion * Math.sin(TAU * u + ph),
          cy + 0.035 * depth * k * motion * sag * Math.sin(TAU * u + ph * 1.3),
        ],
        rot: (u) => 0.14 * motion * Math.sin(TAU * u + ph),
        size: [r, (u) => r * squash * (1 + 0.05 * motion * sag * Math.sin(TAU * u + ph))],
        color: 'primary', color2: 'secondary', color3: 'core',
        glow: flat ? 0 : 0.1,
        close: clumpClose,
        p: { froth: froth * (0.85 + 0.3 * r1), shine },
      });
    }

    // ---- Loose bubbles rising onto the foam and glinting along its belly.
    fx.sprites({
      name: 'droplets', sprite: flat ? 'mote' : 'ring',
      rate: drip * fx.intensity, life: [0.5, 1],
      from: { shape: 'box', w: 1.7 * W, h: 0.55 * depth * k, at: [0, -0.66 * depth * k] },
      speed: [0.02, 0.16], gravity: -0.15 * k, drag: 0.6,
      wobble: { amp: 0.05 * k * motion, freq: 1.4 },
      size: [0.45 * bubbleSize * k, bubbleSize * k],
      sizeOver: keys([0, 0], [0.22, 1], [0.72, 0.92], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0.05 : 0.3,
      close: bubbleClose,
    });

    // ---- Opening: a floating cluster of suds rises, presses against the ceiling and spreads flat.
    const y0 = -(0.5 + floatUp * (0.25 + 0.75 * motion)) * k;
    for (const [i, [bx, by, br]] of ball.entries()) {
      const ph = fx.rand.range(0, TAU) + i * 0.7;
      const fr = froth * (0.85 + 0.3 * fx.rand.next());
      const sh = shine * (0.86 + 0.14 * fx.rand.next());
      const startX = bx * k;
      const startY = y0 + by * k;
      const endX = bx * span * k * 1.3;
      const endY = -(0.24 + by * 0.35) * k;
      const r = br * k;
      const flatten = (u: number) => smooth01((u - 0.42) / 0.42);
      const rise = (u: number) => 1 - (1 - Math.min(1, u / 0.45)) ** 2.6;
      const vanish = (u: number) => 1 - smooth01((u - 0.78) / 0.2);
      fx.shape(sudsClump, {
        name: 'floatingCluster', loop: false, dur: arrive,
        pos: (u) => {
          const f = flatten(u);
          return [
            startX + (endX - startX) * f + 0.06 * k * motion * Math.sin(TAU * 1.2 * u + ph),
            startY + (endY - startY) * rise(u),
          ];
        },
        rot: (u) => 0.22 * motion * Math.sin(TAU * 1.1 * u + ph) * (1 - flatten(u)),
        size: [
          (u) => r * (1 + 0.45 * flatten(u)) * vanish(u),
          (u) => r * (1 - 0.58 * flatten(u)) * vanish(u),
        ],
        color: 'primary', color2: 'secondary', color3: 'core',
        glow: flat ? 0 : 0.1,
        p: { froth: fr, shine: sh },
      });
    }

    // ---- Ending: when stopped, bubbles shed from the underside and fall away under gravity.
    fx.sprites({
      name: 'droplets', when: 'stop', sprite: flat ? 'mote' : 'ring',
      count: Math.max(6, Math.round(16 * fx.intensity * (0.55 + 0.45 * lumps / 5))),
      life: [0.35, 0.62],
      from: { shape: 'box', w: 1.75 * W, h: 0.35 * depth * k, at: [0, -0.56 * depth * k] },
      dir: -Math.PI / 2, spread: 1.15, speed: [0.1, 0.6], gravity: 1.8, drag: 0.5,
      wobble: { amp: 0.04 * k, freq: 1.8 },
      size: [0.65 * bubbleSize * k, 1.65 * bubbleSize * k],
      sizeOver: keys([0, 0], [0.15, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0.05 : 0.25,
    });

    fx.sound('bubble', { volume: 0.24, pitch: 0.92 });
    fx.sound('pop', { when: 'stop', volume: 0.2, pitch: 1.2 });
  };
}

export default defineEffect({
  id: 'ambient.ceiling-suds',
  title: 'Suds clinging to ceiling',
  category: 'ambient',
  use: 'Place at a point on the underside of a ceiling where a floating cluster of soap suds rises, flattens against it and clings overhead until stopped.',
  find: {
    en: ['floating suds cling to ceiling', 'soap foam stuck on ceiling', 'bubbles float up and stick overhead', 'foam cluster flattening against ceiling', 'bath suds on the ceiling'],
    zh: ['泡沫飘到天花板', '肥皂泡粘在天花板上', '漂浮泡沫团贴顶', '天花板上的泡沫', '泡沫贴住屋顶'],
  },
  events: ['ambient.dust'],
  timing: 'sustained', duration, release, attack: 1.1,
  extent: 1.45, extentMax: 1.9, center: [0, -0.6],
  kind: 'bubbles', objects: [], elemental: true,
  params: {
    span: { default: 1.15, min: 0.78, max: 1.42, about: 'Half-width of the clinging sheet across the ceiling.' },
    depth: { default: 1, min: 0.68, max: 1.25, about: 'How far the foam and its clumps hang below the ceiling.' },
    lumps: { default: 5, min: 3, max: 8, about: 'Number of hanging foam clumps under the sheet.' },
    froth: { default: 1, min: 0.55, max: 1.5, about: 'Size of the packed soap cells across the foam.' },
    sag: { default: 1, min: 0.25, max: 1.8, about: 'How much the clinging foam breathes and sags on its underside.' },
    shine: { default: 0.9, min: 0.2, max: 1, about: 'Strength of the wet gleams on each bubble.' },
    floatUp: { default: 0.85, min: 0.35, max: 1.3, about: 'How far below the ceiling the opening cluster starts its float up.' },
    drip: { default: 7, min: 2, max: 12, about: 'Loose bubbles rising along the foam per second.' },
    bubbleSize: { default: 0.1, min: 0.055, max: 0.13, about: 'Radius of the largest loose bubble.' },
  },
  variants: {
    thickLather: {
      about: 'A dense, pale cap of whipped lather spreads wide across the ceiling.',
      colors: ['#fff3e4', '#c98b83', '#ffd7bd', '#fffdf7'],
      params: { span: 1.3, depth: 1.12, froth: 1.38, lumps: 7, sag: 0.8, drip: 4 },
    },
    narrowPatch: {
      about: 'A small delicate patch of fine suds clings to one tight spot on the ceiling.',
      colors: ['#d8f7ff', '#3b7aa8', '#ffefc2', '#ffffff'],
      params: { span: 0.8, depth: 0.72, froth: 1.42, lumps: 3, drip: 9 },
      scale: 0.82, speed: 0.85,
    },
    bathBurst: {
      about: 'A broad blue raft of heavy foam hangs deep with many clumps and shedding bubbles.',
      colors: ['#9be7ff', '#1f5aa8', '#ffe38a', '#ffffff'],
      params: { span: 1.4, depth: 1.24, froth: 0.78, lumps: 8, sag: 1.45, drip: 12 },
      speed: 1.15,
    },
    slowCling: {
      about: 'A purple, slow-sagging sheet of suds creeps over the ceiling and lingers.',
      colors: ['#cba6ff', '#4c2f9e', '#ffd6f2', '#fff8ff'],
      params: { depth: 1.22, sag: 1.75, floatUp: 0.45, froth: 0.72, lumps: 4, drip: 3 },
      speed: 0.65,
    },
  },
  build: sudsCling(1),
  reduced: sudsCling(0.14),
});
