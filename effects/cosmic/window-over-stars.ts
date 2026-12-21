import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role, Sprite } from '../../core/index.ts';
import { cockpitPane, starVista } from '../../shapes/window-over-stars.ts';

type Controls = 'width' | 'height' | 'frame' | 'slant' | 'horizon' | 'stars' | 'bright' | 'twinkle' | 'drift' | 'starSize';

const DURATION = 6;
const RELEASE = 0.6;
const CURL = 0.26;
const CLOSE_PANE = { size: keys([0, 1], [0.26, 1], [0.64, 0], [1, 0]) };
const CLOSE_STARS = { size: keys([0, 1], [0.06, 1], [0.34, 0], [1, 0]) };

interface StarKind {
  name: string;
  sprite: Sprite;
  rate: number;
  life: [number, number];
  top: number;
  bottom: number;
  vmin: number;
  vmax: number;
  lmax: number;
  zc: number;
  size: [number, number];
  sizeOver: (u: number) => number;
  alphaOver: (u: number) => number;
  color: Role[];
  glow: number;
}

function view(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { width, height, frame, slant, horizon, stars, bright, twinkle, drift, starSize } = fx.p as Record<Controls, number>;
    const W = width;
    const H = height;
    // The pane shader measures the band in half-height units and keeps a 0.06 margin inside its quad.
    const T = (0.06 + 0.15 * frame) * H;
    const yb = -H + T;
    const yt = H - T;
    const wb = W - T;
    const wt = wb - slant * 0.32 * wb;
    const margin = 0.09 * H;
    const hwAt = (y: number): number => wb - (wb - wt) * Math.min(1, Math.max(0, (y - yb) / Math.max(0.01, yt - yb)));
    // The star-sea horizon follows the same arc as the vista shape.
    const limbC = H * horizon;
    const belowTop = Math.min(yt - margin, limbC - margin);
    const belowBot = yb + margin;
    const aboveBot = Math.max(belowBot, H * (horizon - CURL) + margin);
    const aboveTop = yt - margin;
    const phase = fx.rand.next();
    const panePhase = fx.rand.next();
    const k = Math.sqrt(fx.intensity);

    // 1. The steady view outside: deep space over a glowing curved star sea below.
    fx.shape(starVista, {
      name: 'vista', size: [W, H] as const, close: CLOSE_PANE,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
      p: { horizon, curl: CURL, phase },
    });

    // A stream of stars: in the 3D view it fills three overlapping balls across the glass, and its
    // planar box from the left edge to the right edge is the 2D projection that stays inside the pane.
    const starStream = (s: StarKind): void => {
      const aw = Math.max(0.25, hwAt(s.top) - margin);
      const cap = (0.55 * aw) / s.lmax;
      const hi = Math.min(s.vmax, cap);
      const lo = s.vmax > 0 ? s.vmin * (hi / s.vmax) : 0;
      const travel = calm ? 0 : hi * s.lmax;
      const h = Math.max(0.06, s.top - s.bottom);
      const w = Math.max(0.15, 2 * aw - travel);
      const cy = (s.top + s.bottom) * 0.5;
      const cx = travel * 0.5;
      const reach = Math.min(aw, 0.74 * W);
      let r = Math.min(reach, Math.max(1.05 * h * 0.5, 0.42 * reach));
      r = Math.max(0.12, Math.min(r, 0.94 * H - Math.abs(cy)));
      const sx = Math.max(0.12 * W, reach - r);
      const speed: [number, number] = calm ? [0, 0] : [lo, hi];
      for (const side of [-1, 0, 1]) {
        fx.sprites({
          name: s.name, sprite: s.sprite, rate: (s.rate / 3) * k, life: s.life,
          from: { shape: 'box', at: [cx, cy], w, h },
          flight: { from3d: { shape: 'sphere', at: [side * sx, cy, s.zc], r } },
          dir: Math.PI, spread: 0.05, speed,
          size: s.size, sizeOver: s.sizeOver, alphaOver: s.alphaOver,
          color: s.color, glow: s.glow, close: CLOSE_STARS,
        });
      }
    };

    // 2. Far star sea below the horizon: many tiny stars drifting slowly at depth.
    starStream({
      name: 'starSea', sprite: 'mote', rate: stars, life: [0.75, 1.5],
      top: belowTop, bottom: belowBot, vmin: 0.32 * drift, vmax: 0.55 * drift, lmax: 1.5, zc: -0.55,
      size: [0.032 * starSize, 0.075 * starSize], sizeOver: u => 0.72 + 0.28 * Math.sin(Math.PI * u),
      alphaOver: u => Math.min(1, Math.min(u / 0.18, (1 - u) / 0.24)),
      color: ['core', 'accent', 'primary'], glow: 0.78,
    });

    // 3. The same far depth above the horizon, sparse: a few stars in deep space.
    starStream({
      name: 'deepStars', sprite: 'mote', rate: Math.max(2, stars * 0.3), life: [0.75, 1.5],
      top: aboveTop, bottom: aboveBot, vmin: 0.32 * drift, vmax: 0.55 * drift, lmax: 1.5, zc: -0.65,
      size: [0.028 * starSize, 0.06 * starSize], sizeOver: u => 0.72 + 0.28 * Math.sin(Math.PI * u),
      alphaOver: u => Math.min(1, Math.min(u / 0.22, (1 - u) / 0.28)),
      color: ['core', 'accent', 'secondary'], glow: 0.66,
    });

    // 4. Brighter near stars below, closer to the glass and drifting faster for parallax.
    starStream({
      name: 'brightStars', sprite: 'flare', rate: bright, life: [0.5, 0.75],
      top: belowTop, bottom: belowBot, vmin: 0.85 * drift, vmax: 1.25 * drift, lmax: 0.75, zc: -0.3,
      size: [0.065 * starSize, 0.12 * starSize], sizeOver: u => 0.7 + 0.3 * Math.sin(Math.PI * u),
      alphaOver: u => Math.min(1, Math.min(u / 0.14, (1 - u) / 0.22)),
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });

    // 5. Twinkling glints: stars that flare and fade across the star sea.
    starStream({
      name: 'twinkle', sprite: 'flare', rate: twinkle, life: [0.5, 1],
      top: belowTop, bottom: belowBot, vmin: 0.12 * drift, vmax: 0.45 * drift, lmax: 1, zc: -0.45,
      size: [0.07 * starSize, 0.14 * starSize], sizeOver: u => 0.45 + 0.55 * Math.sin(Math.PI * u),
      alphaOver: u => Math.pow(Math.sin(Math.PI * u), 1.6),
      color: ['core', 'accent'], glow: 1,
    });

    // 6. The steady canopy: an angular frame, centre post and static glass reflections over the stars.
    fx.shape(cockpitPane, {
      name: 'pane', size: [W, H] as const, close: CLOSE_PANE,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { border: 0.15 * frame, slant, phase: panePhase },
    });

    fx.sound('shimmer', { loop: true, volume: 0.16, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'cosmic.window-over-stars',
  title: 'Stars twinkling below the cockpit pane',
  category: 'cosmic',
  use: 'Center on a cockpit canopy pane when a ship glides above a twinkling star sea below its window.',
  find: {
    en: ['flickering window overlooking stars below', 'twinkling stars below cockpit pane', 'cockpit window looking down at stars', 'space ship canopy over star sea', 'steady cockpit pane starfield'],
    zh: ['俯瞰星海的闪烁舷窗', '驾驶舱窗外的星空', '飞船舷窗俯瞰繁星', '闪烁的星海窗户'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.45,
  extentMax: 3.1,
  kind: 'glints',
  objects: ['pane'],
  params: {
    width: { default: 2.4, min: 1.7, max: 3, about: 'Half-width of the cockpit canopy in effect units.' },
    height: { default: 1.5, min: 1.1, max: 1.95, about: 'Half-height of the cockpit canopy in effect units.' },
    frame: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the canopy frame around the glass.' },
    slant: { default: 0.55, min: 0, max: 1, about: 'How far the side posts lean inward at the top: square panes at 0, a deep trapezoid at 1.' },
    horizon: { default: 0.26, min: -0.3, max: 0.6, about: 'Height of the curved star-sea horizon in the pane: higher shows a larger dense star sea below.' },
    stars: { default: 100, min: 30, max: 180, about: 'Tiny star-sea stars born per second below the horizon.' },
    bright: { default: 28, min: 6, max: 48, about: 'Bright drifting stars born per second below the horizon.' },
    twinkle: { default: 26, min: 4, max: 48, about: 'Flickering glints born per second across the star sea.' },
    drift: { default: 0.55, min: 0.15, max: 1.1, about: 'Drift speed of the nearest stars in units per second.' },
    starSize: { default: 1, min: 0.7, max: 1.5, about: 'Size of every star relative to its usual size.' },
  },
  variants: {
    deepBelow: {
      about: 'A higher star sea fills most of the pane, with only a sliver of deep space above.',
      params: { horizon: 0.58, width: 2.2, height: 1.7, stars: 110, drift: 0.45 },
    },
    swiftFlyby: {
      about: 'The ship skims fast over the star sea, with quicker drift and crowded bright stars.',
      params: { drift: 1.05, bright: 38, twinkle: 30, stars: 90 },
    },
    crimsonVista: {
      about: 'A warm crimson nebula below the glass with golden twinkling stars.',
      colors: ['#ff9d6a', '#b23a4c', '#ffd37a', '#fff2d8'],
      params: { twinkle: 30, bright: 26, horizon: 0.34 },
    },
    slowNight: {
      about: 'A slow, quiet window for a resting view: gentle drift and many soft twinkles.',
      params: { drift: 0.22, twinkle: 36, bright: 14, stars: 95 },
    },
  },
  build: view(false),
  reduced: view(true),
});
