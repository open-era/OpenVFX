import { defineEffect, fall } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { netMesh, netRipples } from '../../shapes/net-drag.ts';

type Params = 'span' | 'sweep' | 'trail' | 'ripples' | 'maxRadius' | 'thickness' | 'mesh' | 'foam' | 'spray';

const DURATION = 2.8;
const T_START = 0.12;
const T_END = 1.9;
const T_GONE = 2.13;
const RIPPLE_LIFE = 0.66;
const WAKE_SLOPE = 0.42;
const LEAD = 0.085;
const T0 = T_START / DURATION;
const T1 = T_END / DURATION;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const dragEase = (a: number) => 0.72 * a + 0.28 * a * a * (3 - 2 * a);
const edgeAtT = (t: number, sweep: number) => -sweep + 2 * sweep * dragEase(clamp01((t - T_START) / (T_END - T_START)));

function dragNet(fx: Fx<Params>) {
  const { span, sweep, trail, ripples, maxRadius, thickness, mesh, foam, spray } = fx.p;
  const bow = span * 0.3;
  const coarse = fx.look.theme.pixel > 0 ? 4.2 : fx.look.solid > 0 ? 1.5 : 1;
  const floatCount = Math.max(3, Math.round(span * (fx.look.theme.pixel > 0 ? 4.5 : 8)));
  const phase = fx.rand.range(0, Math.PI * 2);
  const phase2 = fx.rand.range(0, Math.PI * 2);
  const edgeAtU = (u: number) => edgeAtT(u * DURATION, sweep);
  const winAt = (u: number) => {
    const t = u * DURATION;
    return smooth((t - T_START) / 0.14) * (1 - smooth((t - T_END) / (T_GONE - T_END)));
  };

  // Ripples spreading from the dragged edge, its churned froth and the V wake on the water floor.
  const ripHalf = Math.max(sweep, span) + maxRadius + 0.04;
  fx.shape(netRipples, {
    name: 'ripples', space: 'ground', dur: DURATION, pos: [0, 0], size: ripHalf,
    color: 'primary', color2: 'accent', color3: 'secondary',
    p: { sweep, span, reach: maxRadius, thick: thickness, fronts: ripples, dur: DURATION, t0: T0, t1: T1, life: RIPPLE_LIFE, foam, wake: WAKE_SLOPE },
    alpha: u => 1 - smooth((u - 0.92) / 0.08),
    glow: 0.35,
  });

  // The dragged net: shallow diamond mesh on the water, and the lifted bobbing corkline above it.
  const halfW = (trail + bow + LEAD) * 0.5;
  const pad = 0.1;
  fx.shape(netMesh, {
    name: 'net', space: 'ground', dur: DURATION,
    pos: u => [edgeAtU(u) - halfW + LEAD, 0, 0.012],
    size: [halfW, span + pad],
    color: 'secondary', color2: 'accent', color3: 'primary',
    p: { span, trail, bow, mesh, twine: 0.03 + 0.1 * (mesh - 0.09), floats: floatCount, win: winAt, lead: LEAD, coarse },
    alpha: u => 1 - smooth((u - 0.78) / 0.12),
    glow: 0.06,
  });
  fx.ribbon({
    name: 'net', space: 'ground', dur: DURATION, segments: 26,
    path: (s, u) => {
      const g = 2 * s - 1;
      const t = u * DURATION;
      const x = edgeAtU(u) - bow * (1 - g * g);
      const lift = 0.105 + 0.024 * Math.sin(g * 4.3 - 5.2 * t + phase) + 0.011 * Math.sin(g * 9.2 + 3.4 * t + phase2);
      return [x, g * span, lift];
    },
    width: u => 0.07 * winAt(u),
    alpha: u => 1 - smooth((u - 0.78) / 0.12),
    taper: s => 0.78 + 0.22 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
    glow: 0.12,
  });

  // Foam: a bright crest hugging the leading edge, and broken churn trailing just behind it.
  fx.ribbon({
    name: 'foam', space: 'ground', dur: DURATION, segments: 22,
    path: (s, u) => {
      const g = 2 * s - 1;
      const t = u * DURATION;
      const x = edgeAtU(u) - bow * (1 - g * g) + 0.035 + 0.042 * Math.sin(g * 6.2 + 4.4 * t + phase);
      const lift = 0.03 + 0.012 * Math.sin(g * 5.0 - 3.1 * t + phase2);
      return [x, g * span * 1.02, lift];
    },
    width: u => 0.1 * foam * winAt(u) * (0.72 + 0.28 * Math.sin(u * DURATION * 7.0 + phase)),
    alpha: u => 1 - smooth((u - 0.78) / 0.12),
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.5),
    color: ['primary', 'accent', 'core', 'accent', 'primary'],
    glow: 0.32,
  });
  fx.ribbon({
    name: 'foam', space: 'ground', dur: DURATION, segments: 20,
    path: (s, u) => {
      const g = 2 * s - 1;
      const t = u * DURATION;
      const back = 0.26 + 0.10 * Math.sin(g * 5.5 + 3.2 * t + phase2);
      const x = edgeAtU(u) - bow * (1 - g * g) - back + 0.06 * Math.sin(g * 8.0 + 5.0 * t + phase);
      return [x, g * span * 0.82, 0.022];
    },
    width: u => 0.065 * foam * winAt(u) * (0.55 + 0.45 * Math.sin(u * DURATION * 5.3 + phase2 + 1.1)),
    alpha: u => 1 - smooth((u - 0.78) / 0.12),
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.7),
    color: ['secondary', 'primary', 'secondary', 'primary', 'secondary'],
    glow: 0.08,
  });

  // Spray thrown up along the dragged edge in staggered bursts through the tow.
  const bursts = 5;
  const count = Math.max(1, Math.round(spray * fx.intensity));
  for (let i = 0; i < bursts; i++) {
    const tb = T_START + 0.18 + (T_END - T_START - 0.36) * (i / (bursts - 1));
    const xb = edgeAtT(tb + 0.05, sweep);
    fx.field({
      name: 'spray', sprite: 'mote', at: tb, emit: 0.13, count,
      from3d: { shape: 'box', at: [xb, 0.035, 0], w: 0.24, h: 0.02, d: 2 * span * 0.92 },
      life: [0.3, 0.52], dir: Math.PI / 2, spread: 1.0, tilt: 0.18,
      speed: [1.2, 3.0], gravity: 7.0, drag: 0.55,
      size: [0.07, 0.14], sizeOver: u => 1 - 0.3 * u * u, alphaOver: fall(0.42),
      color: ['core', 'primary', 'accent'], material: 'water', glow: 0.5,
    });
  }

  fx.sound('water', { at: 0.16, volume: 0.3, pitch: 1.02 });
  fx.sound('splash', { at: 0.42, volume: 0.18, pitch: 1.12 });
}

export default defineEffect({
  id: 'water.net-drag',
  title: 'Net dragging ripples through shallows',
  category: 'water',
  use: 'Place at the middle of a tow across shallow water when a net edge is dragged through and sheds a fan of ripples.',
  find: {
    en: ['net dragging ripples through shallows', 'dragged seine net wake', 'fishing net trailing ripples', 'shallow water tow net'],
    zh: ['拖网拖过浅滩泛起涟漪', '渔网拖拽水波', '浅水拖网尾迹', '拖动网边波纹'],
  },
  events: ['water.splash'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.15,
  center: [-0.12, 0],
  kind: 'rings',
  objects: ['net'],
  params: {
    span: { default: 0.88, min: 0.55, max: 1.05, about: 'Half width of the net edge dragged across the shallows.' },
    sweep: { default: 1.3, min: 0.85, max: 1.6, about: 'Half the distance the net edge travels across per play.' },
    trail: { default: 0.82, min: 0.55, max: 1.35, about: 'Length of shallow netting trailing behind the leading edge.' },
    ripples: { default: 5, min: 3, max: 8, about: 'Number of ripple fronts shed along the dragged edge.' },
    maxRadius: { default: 0.95, min: 0.55, max: 1.15, about: 'How far the ripples spread from the dragged edge.' },
    thickness: { default: 0.06, min: 0.04, max: 0.09, about: 'Thickness of each ripple crest.' },
    mesh: { default: 0.15, min: 0.09, max: 0.24, about: 'Size of the diamonds in the dragged netting.' },
    foam: { default: 0.95, min: 0.5, max: 1.5, about: 'Weight of the churned foam along the leading edge.' },
    spray: { default: 30, min: 8, max: 56, about: 'Droplets thrown up from the edge in each burst.' },
  },
  variants: {
    seineHaul: {
      about: 'A broad dark seine net hauls slowly through murky shallows, throwing a wide fan of ripples.',
      colors: ['#2f6f7a', '#173c55', '#8fd6c8'],
      params: { span: 1.02, trail: 1.28, mesh: 0.21, foam: 1.25, ripples: 7, sweep: 1.1 },
      speed: 0.8,
    },
    prawnTrawl: {
      about: 'A small fine net skims quickly across bright shallow water with tight fast ripples.',
      colors: ['#38c2c9', '#165d8c', '#f6f0b8'],
      params: { span: 0.58, trail: 0.58, mesh: 0.1, sweep: 1.55, maxRadius: 0.62, thickness: 0.042, ripples: 8, spray: 18 },
      speed: 1.3,
    },
    moonTide: {
      about: 'A slow silver-edged net leaves long pale ripples across calm moonlit shallows.',
      colors: ['#a8c8e8', '#2c4a7a', '#f2fbff'],
      params: { span: 0.72, maxRadius: 1.12, thickness: 0.062, ripples: 4, spray: 8, foam: 0.6, sweep: 1.2 },
      speed: 0.7,
    },
  },
  build: dragNet,
});
