import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { souffleDome } from '../../shapes/souffle-deflate.ts';

type Param = 'radius' | 'puff' | 'sink' | 'wrinkles' | 'bake' | 'flutes' | 'steam' | 'crumbs' | 'warmth';

const DURATION = 2.9;
const RIM = -0.24;
const BASE = -0.84;

const smooth = (t: number) => ease.smooth(clamp01(t));

function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  // The dome half-width in uv is 0.70; S is the quad half-size in effect units.
  const S = (p.radius / 0.70) * k;
  const cy = -BASE * S;
  const sinkOf = (u: number) => p.sink * smooth((u - 0.05) / 0.72);
  const endK = (u: number) => 1 - smooth((u - 0.84) / 0.15);
  const live = (u: number) => endK(u);
  const crownY = (us: number, xw: number): number => {
    const sn = sinkOf(us);
    const w = (0.68 + 0.06 * sn) * S;
    const sx = Math.max(-1, Math.min(1, xw / w));
    const zz = Math.sqrt(Math.max(0, 1 - sx * sx));
    const hh = 1.02 * p.puff * (1 - 0.58 * sn);
    const dip = sn * (0.62 + 0.16 * p.wrinkles);
    const top = hh * zz * (1 - dip * Math.exp(-(sx * sx) / 0.20));
    return cy + (RIM + top) * S;
  };

  // 1. Warm glow hugging the crown, tightening and cooling as the souffle sinks.
  const warmK = 0.72 + 0.30 * p.warmth;
  fx.shape(glow, {
    name: 'warmth', dur: DURATION,
    pos: u => [0, cy + (0.02 - 0.24 * sinkOf(u)) * S],
    size: [
      u => warmK * (0.86 - 0.22 * sinkOf(u)) * S * live(u),
      u => warmK * (0.62 - 0.34 * sinkOf(u)) * S * live(u),
    ],
    color: 'primary', color2: 'core',
    glow: 0.3 + 0.5 * p.warmth, p: { radius: 1, power: 2.2 },
  });

  // 2. The plate rim on the floor: a solid torus mesh, with a flat ring fallback.
  fx.mesh({
    name: 'dish', geometry: 'ring3', dur: DURATION,
    size: u => 0.80 * S * live(u),
    pos: [0, 0, 0.02],
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.45, emissive: 0.1,
    fallback: {
      shape: ring,
      spec: {
        dur: DURATION, pos: [0, 0.02 * S], size: [u => 0.80 * S * live(u), u => 0.26 * S * live(u)],
        color: 'primary', color2: 'secondary',
        p: { radius: 0.82, width: 0.16, bloom: 0.4 },
      },
    },
  });

  // 3. The puffed crown and its fluted ramekin. The custom shape carries pleats, creases and the sinking dip.
  fx.shape(souffleDome, {
    name: 'souffle', dur: DURATION,
    pos: [0, cy],
    size: [u => S * live(u), u => S * live(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: {
      sink: sinkOf,
      puff: p.puff,
      wrinkle: p.wrinkles,
      bake: p.bake,
      flutes: Math.round(p.flutes),
    },
  });

  // 4. Warm wisps of steam slipping off the crown as it settles. Volume in 3D; billow shape fallback elsewhere.
  const n = Math.max(1, Math.round(p.steam));
  const sizeK = 1.12 - 0.045 * n;
  const gap = Math.min(0.42, 1.25 / Math.max(1, n - 1));
  for (let i = 0; i < n; i++) {
    const span = n > 1 ? (i / (n - 1) - 0.5) : 0;
    const x0 = span * 1.25 * p.radius * k + fx.rand.range(-0.09, 0.09) * p.radius * k;
    const at = 0.05 + i * gap + fx.rand.range(0, 0.04);
    const dur = Math.min(1.3, DURATION - 0.16 - at);
    const drift = (0.12 + 0.18 * fx.rand.next()) * p.radius * k * fx.rand.sign();
    const sway = fx.rand.angle();
    const rise = (0.38 + 0.12 * fx.rand.next()) * S;
    const w0 = 0.30 * S * sizeK * (0.9 + 0.2 * fx.rand.next());
    const h0 = 0.25 * S * sizeK * (0.9 + 0.2 * fx.rand.next());
    const grow = (u: number) => 0.48 + 0.82 * ease.out(u);
    const alpha = (u: number) => Math.pow(Math.sin(Math.PI * clamp01(u)), 0.65) * 0.95;
    fx.volume({
      name: 'steam', material: 'steam', fallback: billow,
      at, dur,
      pos: u => {
        const us = (at + u * dur) / DURATION;
        const x = x0 + drift * ease.out(u) + (calm ? 0 : sway * 0.05 * S * Math.sin(phaseOf(i) + 4.5 * u));
        return [x, crownY(Math.min(0.999, us), x - drift * ease.out(u)) + rise * ease.outCubic(u) - 0.03 * S];
      },
      size: [u => w0 * grow(u), u => h0 * grow(u)],
      color: 'core',
      alpha: u => alpha(u) * live(u),
      density: u => 1.15 * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.55) * live(u),
      turbulence: 0.75, flow: 0.55, glow: 0.65,
      p: { age: u => clamp01(u * 1.05), light: 2.2, relief: 0.85 },
    });
  }

  // 5. Crust flakes breaking off the wrinkled crown and falling to the plate. A spatial field in 3D.
  const flakeCount = Math.max(1, Math.round(p.crumbs * fx.intensity * (calm ? 0.5 : 1)));
  const midSink = sinkOf(0.45);
  const topMid = cy + (RIM + 1.02 * p.puff * (1 - 0.58 * midSink) * (1 - midSink * 0.5 * (0.62 + 0.16 * p.wrinkles))) * S;
  fx.field({
    name: 'crumbs', at: 0.24, emit: calm ? 0.7 : 0.9, count: flakeCount,
    life: [0.85, 1.35],
    from3d: { shape: 'sphere', r: 0.46 * p.radius * k, at: [0, topMid, 0.10 * S] },
    speed: [0.10, 0.55], gravity: 3.6, gravityZ: 0, drag: 0.7,
    size: [0.036, 0.068], aspect: [0.8, 1.25], spin: [-4.5, 4.5],
    sprite: 'shard', color: ['core', 'primary', 'accent'],
    alphaOver: u => 1 - smooth((u - 0.72) / 0.28),
    glow: 0.3,
  });

  // Sounds: a soft sigh of steam, then the crust settling.
  fx.sound('hiss', { at: 0.08, volume: 0.3, pitch: 0.72 });
  fx.sound('pop', { at: DURATION * 0.54, volume: 0.2, pitch: 0.6 });
}

/** Per-wisp phase, kept pure so a restyle rebuilds the same motion. */
function phaseOf(i: number): number {
  return 1.7 + i * 2.1;
}

export default defineEffect({
  id: 'liquid.souffle-deflate',
  title: 'Souffle slowly deflating',
  category: 'liquid',
  use: 'Place the origin on a table or plate when a baked souffle cools, sinks, wrinkles and sighs out its steam.',
  find: {
    en: ['souffle slowly deflating', 'souffle sinking after the oven', 'puffed pudding collapsing', 'baked dome crumpling', 'steam leaving a souffle', 'cake falling flat slowly'],
    zh: ['舒芙蕾慢慢塌陷', '蛋奶酥塌陷', '烤蛋糕回缩', '蛋奶酥漏气', '热气散出'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: DURATION,
  extent: 2.0, extentMax: 3.0, center: [0, 1.22],
  kind: 'deform', objects: ['dish'],
  params: {
    radius: { default: 1.15, min: 0.88, max: 1.42, about: 'Half-width of the puffed crown and its ramekin.' },
    puff: { default: 0.95, min: 0.66, max: 1.24, about: 'How tall the crown stands before it starts to sink.' },
    sink: { default: 0.82, min: 0.45, max: 1, about: 'How far the crown slumps and dips by the end.' },
    wrinkles: { default: 0.62, min: 0.15, max: 1, about: 'Depth of the creases folding the skin as it deflates.' },
    bake: { default: 0.72, min: 0.22, max: 1.15, about: 'How deeply the crust browns.' },
    flutes: { default: 13, min: 7, max: 19, about: 'Number of pleats around the fluted mold and ramekin.' },
    steam: { default: 3, min: 1, max: 5, about: 'How many wisps of steam slip off the crown.' },
    crumbs: { default: 12, min: 4, max: 26, about: 'How many crust flakes break loose and fall.' },
    warmth: { default: 0.55, min: 0.16, max: 1, about: 'Strength of the warm glow behind the souffle.' },
  },
  variants: {
    slowSigh: { about: 'A gentle half-sink with deep steam and few fallen flakes.', speed: 0.78, params: { sink: 0.52, wrinkles: 0.35, puff: 1.1, steam: 5, crumbs: 6, warmth: 0.7 } },
    collapsed: { about: 'The crown caves in hard with heavy wrinkles and a shower of crust flakes.', speed: 1.12, params: { sink: 1, wrinkles: 1, puff: 1.2, bake: 1.1, crumbs: 24, flutes: 17 } },
    miniCheese: { about: 'A small pale cheese souffle with light steam and a golden glow.', colors: ['#ffe9a8', '#e0a53f', '#fff6e0'], scale: 0.78, params: { radius: 0.92, puff: 0.72, bake: 0.3, steam: 2, crumbs: 7, warmth: 0.85 } },
    cocoa: { about: 'A dark chocolate souffle sinks with dense folds and rises of dark steam.', colors: ['#8a5232', '#3d2118', '#f4e3c8'], params: { bake: 1.1, sink: 0.74, wrinkles: 0.85, steam: 2, crumbs: 10 } },
    cakeDrop: { about: 'A wide golden sponge cake dents hard in the middle as it lands and sheds crumbs.', speed: 1.3, colors: ['#edb96a', '#9a5a25', '#fff1cf'], params: { radius: 1.42, puff: 0.8, sink: 1, wrinkles: 0.45, bake: 0.92, flutes: 12, steam: 1, crumbs: 14, warmth: 0.35 } },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
});
