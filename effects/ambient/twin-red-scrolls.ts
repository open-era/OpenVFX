import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Param = 'drop' | 'width' | 'span' | 'sway' | 'billow' | 'beats' | 'wave' | 'tassel' | 'breeze';

const DURATION = 5;
const RELEASE = 0.7;
// The hanging rail sits this far above the origin, which lies on the ground under the scrolls.
const TOP = 3.9;

// Local solid coordinates: right, away, up. The stave and roller are turned bars: a slim rod for the top and a
// heavier roller with chamfered knobs for the bottom, cut from their long side so they hang horizontally.
const STAVE = {
  kind: 'extrude',
  outline: [
    [-0.94, -0.11], [0.94, -0.11], [0.94, -0.19], [1.06, -0.19], [1.12, -0.1], [1.12, 0.1],
    [1.06, 0.19], [0.94, 0.19], [0.94, 0.11], [-0.94, 0.11], [-0.94, 0.19], [-1.06, 0.19],
    [-1.12, 0.1], [-1.12, -0.1], [-1.06, -0.19], [-0.94, -0.19],
  ],
  depth: 0.3,
  bevel: 0.05,
} as const;

const ROLLER = {
  kind: 'extrude',
  outline: [
    [-0.92, -0.15], [0.92, -0.15], [0.92, -0.26], [1.05, -0.26], [1.12, -0.14], [1.12, 0.14],
    [1.05, 0.26], [0.92, 0.26], [0.92, 0.15], [-0.92, 0.15], [-0.92, 0.26], [-1.05, 0.26],
    [-1.12, 0.14], [-1.12, -0.14], [-1.05, -0.26], [-0.92, -0.26],
  ],
  depth: 0.36,
  bevel: 0.06,
} as const;

/** A tassel: a thin cord knot, a full silk body and a soft rounded tip. */
function tasselTaper(s: number): number {
  if (s < 0.16) return 0.28 + 0.72 * (s / 0.16);
  if (s < 0.56) return 1;
  return 1 - 0.68 * ((s - 0.56) / 0.44) ** 1.4;
}

function swaying(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { drop, width, span, sway, billow, beats, wave, tassel, breeze } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const amp = calm ? 0.15 : 1;
    const pace = Math.max(1, Math.round(beats));
    const W = width * k;
    const D = drop * k;
    const basePhase = TAU * fx.rand.next();
    const closeRibbon = { size: keys([0, 1], [0.18, 0.82], [0.44, 0]), alpha: keys([0, 1], [0.28, 1], [0.46, 0]) };
    const closeSolid = { size: keys([0, 1], [0.18, 0.82], [0.44, 0]) };

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const ax = side * span * 0.5 * k;
      const len = D * (i === 0 ? 1 : 0.88);
      const zx = (i === 0 ? -0.3 : 0.26) * (0.6 + 0.4 * k) + fx.rand.range(-0.07, 0.07);
      const phase = basePhase + i * 2.35 + fx.rand.range(-0.28, 0.28);
      const phaseW = basePhase * 1.7 + i * 1.9 + 0.4;
      const phaseZ = phase + 0.95 + i * 0.45;
      const tasselLen = tassel * k * (i === 0 ? 1 : 0.9);
      const A = (u: number): number => TAU * pace * u + phase;
      const swingX = (u: number): number => sway * amp * (0.82 * Math.sin(A(u)) + 0.18 * Math.sin(2 * A(u) + 0.7));
      const swingZ = (u: number): number => billow * amp * (0.62 * Math.sin(A(u) + 1.2) + 0.2 * Math.sin(2 * A(u) - 0.4));

      // The silk hangs from its top hanger, swings as a pendulum in x and in depth, and a fold travels down it.
      const cloth = (s: number, u: number): Vec3 => {
        const t = TAU * pace * u;
        const a = swingX(u);
        const rp = wave * amp * Math.pow(s, 1.45) * Math.sin(t - 3.1 * s + phaseW);
        const fold = billow * amp * 0.45 * Math.pow(s, 1.25) * Math.sin(t - 2.4 * s + phaseZ + i * 1.7);
        return [ax + len * s * Math.sin(a) + rp, TOP - len * s * Math.cos(a), zx + len * s * Math.sin(swingZ(u)) + fold];
      };

      fx.ribbon({
        name: 'scrolls', path: cloth, segments: 22, width: W, taper: () => 1,
        color: ['secondary', 'primary', 'primary', 'secondary'], glow: 0.08, close: closeRibbon,
      });

      // The pale mounted paper sits a little in front of the silk, inset from its top and bottom hems.
      const paper = (s: number, u: number): Vec3 => {
        const p = cloth(0.055 + 0.89 * s, u);
        return [p[0], p[1], p[2] + 0.045];
      };
      fx.ribbon({
        name: 'paper', path: paper, segments: 20, width: W * 0.5, taper: () => 1,
        color: ['accent', 'core', 'core', 'accent'], glow: 0.05, close: closeRibbon,
      });

      // Five brush characters run down the middle of the sheet.
      const ink = (s: number, u: number): Vec3 => {
        const p = cloth(0.16 + 0.68 * s, u);
        return [p[0], p[1], p[2] + 0.065];
      };
      const inkTaper = (s: number): number => {
        const r = (s * 5) % 1;
        const a = (r - 0.15) / 0.7;
        if (a <= 0 || a >= 1) return 0;
        return Math.min(1, Math.min(a, 1 - a) * 6) * (0.74 + 0.26 * Math.sin(s * 53 + a * 4));
      };
      fx.ribbon({
        name: 'writing', path: ink, segments: 40, width: W * 0.14, taper: inkTaper,
        color: ['secondary', 'secondary', 'primary'], glow: 0.03, close: closeRibbon,
      });

      // A stamped seal low on the writing sheet.
      fx.shape(disc, {
        name: 'seals', size: W * 0.12, glow: 0.05, close: closeSolid,
        color: 'accent', color2: 'core', p: { radius: 0.68, hole: -0.12, bloom: 0 },
        pos: (u) => {
          const p = cloth(0.885, u);
          return [p[0], p[1], p[2] + 0.085];
        },
      });

      // The fixed top stave, horizontal at the hanger.
      fx.mesh({
        name: 'staves', geometry: STAVE, size: W * 0.56, variation: 0, fallback: 'none',
        pos: [ax, -(zx + 0.03), TOP], color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.55, emissive: 0.1, close: closeSolid,
      });

      // The bottom roller rides the hem and tips with the swing of the cloth.
      fx.mesh({
        name: 'rollers', geometry: ROLLER, size: W * 0.58, variation: 0, fallback: 'none',
        pos: (u) => {
          const c = cloth(1, u);
          return [c[0], -c[2], c[1]];
        },
        tilt: (u) => -swingX(u),
        color: 'primary', color2: 'secondary', color3: 'accent',
        rim: 0.5, emissive: 0.1, close: closeSolid,
      });

      // Two silk tassels hang from the roller knobs, swinging a beat behind the cloth.
      const widthDir = (u: number): Vec3 => {
        const a = cloth(0.985, u);
        const b = cloth(1, u);
        const tx = b[0] - a[0];
        const ty = b[1] - a[1];
        const h = Math.hypot(tx, ty) || 1;
        return [-ty / h, tx / h, 0];
      };
      for (const end of [-1, 1] as const) {
        const tasselPath = (s: number, u: number): Vec3 => {
          const b = cloth(1, u);
          const w = widthDir(u);
          const off = end * W * 0.52;
          const kx = b[0] + w[0] * off;
          const ky = b[1] + w[1] * off;
          const kz = b[2] + w[2] * off + 0.05;
          const a = swingX(u) * 0.84 + 0.05 * Math.sin(A(u) - 1.25 + end * 0.7);
          const az = swingZ(u) * 0.78 + 0.03 * Math.sin(A(u) - 1.45);
          const curl = 0.035 * tasselLen * s * s * Math.sin(TAU * pace * u - 2.4 * s + phaseW + end);
          return [
            kx + Math.sin(a) * tasselLen * s + curl,
            ky - Math.cos(a) * tasselLen * s,
            kz + Math.sin(az) * tasselLen * s,
          ];
        };
        fx.ribbon({
          name: 'tassels', path: tasselPath, segments: 10, width: W * 0.19, taper: tasselTaper,
          color: ['accent', 'accent', 'secondary'], glow: 0.08, close: closeRibbon,
        });
      }
    }

    // Drifting dust motes in the draft around the scrolls, born through a volume and spread in depth.
    const driftY = TOP - 1.65;
    fx.sprites({
      name: 'breeze', sprite: 'mote', rate: breeze * fx.intensity,
      life: [1.25, 2.5],
      from: { shape: 'box', w: 2.3 * k, h: 2.5 * k, at: [0, driftY] },
      flight: { from3d: { shape: 'sphere', at: [0, driftY, 0], r: 1.05 * k }, tilt: 0.32, dragZ: 0.9, flowZ: 0.2 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * p.u,
      dir: 0.08, spread: 0.55, speed: [0.28, 0.78], gravity: 0.16, drag: 0.42,
      size: [0.04, 0.08], sizeOver: keys([0, 0], [0.14, 1], [0.74, 1], [1, 0]),
      alphaOver: fade(0.14, 0.74), color: ['core', 'accent', 'primary'], glow: 0.5,
      close: { size: keys([0, 1], [0.2, 0.7], [0.5, 0]) },
    });

    fx.sound('wind', { loop: true, volume: 0.075, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'ambient.twin-red-scrolls',
  title: 'Two red scrolls swaying',
  category: 'ambient',
  use: 'Hang from a rail, lintel or doorway to show a pair of red silk scrolls swinging and folding in a gentle draft.',
  find: {
    en: ['two red scrolls swaying', 'red hanging scrolls', 'twin scrolls in breeze', 'swaying wall scrolls', 'two red banners swaying', 'hanging scroll pair'],
    zh: ['两幅红轴轻摆', '随风摇曳的红卷轴', '红色挂轴飘动', '双卷轴摇摆', '红绸挂轴'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: DURATION, release: RELEASE,
  extent: 2.3, extentMax: 3.7, center: [0, 2.35],
  kind: 'strips', objects: [],
  params: {
    drop: { default: 2.6, min: 1.9, max: 3.2, about: 'Length of the longer scroll in units.' },
    width: { default: 0.86, min: 0.62, max: 1.1, about: 'Width of each hanging silk panel.' },
    span: { default: 1.75, min: 1.1, max: 2.2, about: 'Distance between the two top hangers.' },
    sway: { default: 0.2, min: 0.08, max: 0.42, about: 'Swing angle of each scroll in radians.' },
    billow: { default: 0.42, min: 0.14, max: 0.8, about: 'Forward and back swing and fold depth in space.' },
    beats: { default: 2, min: 1, max: 3, about: 'Complete swings in each loop.' },
    wave: { default: 0.11, min: 0.03, max: 0.2, about: 'Lateral ripple running down each cloth.' },
    tassel: { default: 0.62, min: 0.28, max: 0.92, about: 'Length of the silk tassels below the rollers.' },
    breeze: { default: 7, min: 0, max: 18, about: 'Drifting dust motes per second; 0 for none.' },
  },
  variants: {
    crimson: {
      about: 'Deep crimson silk with a golden face for a bright festival pair.',
      colors: ['#c8202c', '#6e1220', '#ffd05a', '#fff0cf'],
      params: { width: 0.98, drop: 2.8, sway: 0.24 },
    },
    vellum: {
      about: 'Pale tan parchment scrolls with a blue seal that drift very slowly.',
      colors: ['#d9b578', '#7a5230', '#4f8fc0', '#fff6df'],
      params: { width: 0.74, drop: 2.3, sway: 0.15, billow: 0.28, beats: 1 },
    },
    gust: {
      about: 'Short scrolls whip about in a lively gust with thick ripples and fast dust.',
      speed: 1.35,
      params: { drop: 2, span: 2, sway: 0.4, billow: 0.72, beats: 3, wave: 0.19, breeze: 16 },
    },
    shrine: {
      about: 'Long solemn banners hang far apart and turn slowly in a quiet draft.',
      params: { drop: 3.2, span: 2.1, width: 0.68, sway: 0.1, billow: 0.22, beats: 1, tassel: 0.9, breeze: 3 },
    },
  },
  build: swaying(false),
  reduced: swaying(true),
});
