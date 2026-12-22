import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { needleTipGlint } from '../../shapes/needle-tip-glint.ts';

type Params = 'count' | 'length' | 'splay' | 'gauge' | 'quiver' | 'shakeRate' | 'glint' | 'stagger';

const DURATION = 1.7;
const FLASH = 0.5;

interface Needle {
  root: readonly [number, number, number];
  lean: readonly [number, number, number];
  side: readonly [number, number, number];
  phase: number;
  gain: number;
  coil: number;
}

// Shared builder: the needles stand in space around the tuft's axis, bending as they tremble, and their tips
// flash in a staggered sweep. `calm` is the reduced-motion version: a slow shallow shiver and glints almost at once.
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const n = Math.max(2, Math.round(p.count));
  const k = Math.sqrt(fx.intensity);
  const L = p.length * k;
  const gauge = p.gauge * k;
  const qAmp = p.quiver * k * (calm ? 0.28 : 1);
  const rate = calm ? Math.min(2.2, p.shakeRate * 0.28) : p.shakeRate;
  const cycles = rate * DURATION;
  const glintR = p.glint * k;
  const stagger = p.stagger * (calm ? 0.25 : 1);
  const spin = fx.rand.range(-0.2, 0.2);
  const start = fx.rand.range(0, 0.06);
  const rootR = 0.09 * k + 0.085 * L;

  // Root points on a small patch of floor, lean directions around the vertical, and a lateral axis for each needle.
  const needles: Needle[] = [];
  for (let i = 0; i < n; i++) {
    const az = TAU * i / n + spin + fx.rand.range(-0.45, 0.45);
    const rr = rootR * (0.55 + 0.6 * fx.rand.next());
    const root: [number, number, number] = [Math.cos(az) * rr, 0, Math.sin(az) * rr];
    const theta = p.splay * (0.42 + 0.78 * fx.rand.next());
    const la = az + fx.rand.range(-0.2, 0.2);
    const lean: [number, number, number] = [Math.sin(theta) * Math.cos(la), Math.cos(theta), Math.sin(theta) * Math.sin(la)];
    const side: [number, number, number] = [-Math.sin(la), 0, Math.cos(la)];
    needles.push({
      root, lean, side,
      phase: fx.rand.next() * TAU,
      gain: 0.65 + 0.55 * fx.rand.next(),
      coil: fx.rand.range(-0.12, 0.12),
    });
  }

  // Trembling of the tip: strong at first, fading into a small shiver that lasts to the end.
  const shiver = (u: number): number => 0.32 + 0.68 * (1 - u) ** 1.35;

  // Point s along needle nd (0 root, 1 tip) at layer time u over the whole play.
  const point = (nd: Needle, s: number, u: number): [number, number, number] => {
    const bend = qAmp * nd.gain * s ** 1.7 * shiver(u) * Math.sin(TAU * cycles * u + nd.phase + s * 1.35);
    const sway = qAmp * 0.4 * nd.coil * s * s * shiver(u) * Math.cos(TAU * cycles * u + nd.phase * 1.7 + s);
    return [
      nd.root[0] + nd.lean[0] * L * s + nd.side[0] * bend + nd.lean[0] * sway,
      nd.root[1] + nd.lean[1] * L * s + nd.lean[1] * sway,
      nd.root[2] + nd.lean[2] * L * s + nd.side[2] * bend + nd.lean[2] * sway,
    ];
  };

  // Contact shadow on the floor under the tuft; it shrinks away with the needles.
  const end = keys([0, 1], [0.78, 1], [0.95, 0], [1, 0]);
  const spread = Math.sin(p.splay * 0.9) * L + rootR;
  const shadowR = Math.max(0.24, 0.2 + 0.16 * spread) * k;
  const shadowColor = fx.recoloured('contact', true) ? 'primary' : 'dark';
  fx.shape(disc, {
    name: 'contact', space: 'ground', dur: DURATION,
    size: [u => shadowR * (0.58 + 0.42 * Math.min(1, u * 5)) * end(u),
      u => shadowR * 0.6 * (0.58 + 0.42 * Math.min(1, u * 5)) * end(u)],
    color: shadowColor, color2: shadowColor, alpha: 0.55, glow: 0,
    p: { radius: 0.92, hole: -0.22, bloom: 0 },
  });

  // The needles: slender tapered bands rooted on the floor that bend as they tremble, tips hot in `accent`.
  const retract = keys([0, 1], [0.76, 1], [0.94, 0.04], [1, 0]);
  for (let i = 0; i < n; i++) {
    const nd = needles[i]!;
    fx.ribbon({
      name: 'needles', dur: DURATION,
      path: (s, u) => point(nd, s, u),
      head: retract, tail: 0,
      width: gauge * 2,
      taper: s => (1 - s) ** 0.55 * (0.5 + 0.5 * (1 - s) ** 0.45),
      color: ['secondary', 'primary', 'accent', 'accent'], glow: 0.35, segments: 18,
    });
  }

  // The tip glints: one four-point star per tip, flashing in a sweep from the leftmost tip to the rightmost.
  const order = needles.map((_, i) => i).sort((a, b) => needles[a]!.lean[0] - needles[b]!.lean[0]);
  const rank = new Array<number>(n).fill(0);
  order.forEach((idx, r) => { rank[idx] = n > 1 ? r / (n - 1) : 0; });
  const flare = keys([0, 0], [0.2, 0.62], [0.44, 1], [0.68, 0.78], [1, 0]);
  const reachCurve = keys([0, 0.34], [0.44, 0.86], [1, 0.3]);
  for (let i = 0; i < n; i++) {
    const nd = needles[i]!;
    const at = start + rank[i]! * stagger;
    const turn = nd.phase * 0.5 + fx.rand.range(-0.3, 0.3);
    fx.shape(needleTipGlint, {
      name: 'tipGlints', at, dur: FLASH,
      pos: u => point(nd, 1, (at + u * FLASH) / DURATION),
      size: u => glintR * flare(u),
      rot: u => turn + 0.24 * u,
      color: 'accent', color2: 'accent', color3: 'core', glow: 0.85,
      p: { reach: reachCurve, waist: 0.125, tall: 0.66, core: 0.17, bloom: 1 },
    });
  }

  // Loose motes shaken off the trembling needles, spread through a volume in space.
  const motes = Math.max(2, Math.round((9 + 3 * n) * fx.intensity * (calm ? 0.5 : 1)));
  fx.field({
    name: 'motes', sprite: 'mote',
    count: motes, emit: DURATION * 0.4,
    life: [0.36, 0.72],
    from3d: { shape: 'sphere', at: [0, 0.45 * L, 0], r: 0.42 * L },
    speed: [0.25 * k, 0.95 * k], gravity: 0.45, drag: 1.4,
    size: [0.028, 0.062],
    sizeOver: keys([0, 0.55], [0.18, 1], [1, 0]),
    alphaOver: fade(0.1, 0.6),
    color: ['accent', 'primary', 'core'], glow: 0.85,
  });

  fx.sound('sparkle', { at: start + 0.08, volume: 0.3, pitch: 1.36 });
  fx.sound('shimmer', { at: start + 0.15 + stagger * 0.45, volume: 0.18, pitch: 1.22 });
}

export default defineEffect({
  id: 'nature.quivering-needles',
  title: 'Quivering needles with glinting tips',
  category: 'nature',
  use: 'Centre on a clump of needles as it shivers in place and flashes at the tips, for a bristling hazard, a pick-up or a struck plant.',
  find: {
    en: ['quivering needles with glinting tips', 'trembling needle tuft', 'shivering pine needles', 'needle cluster glinting', 'bristles quivering and flashing'],
    zh: ['颤抖的针尖闪光', '颤动的针丛', '针尖闪烁的针束', '发抖的针刺'],
  },
  events: ['enemy.alert'],
  timing: 'once', duration: DURATION,
  extent: 1.6, extentMax: 2.55, center: [0, 0.55],
  kind: 'glints', objects: ['needles'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of needles standing in the tuft.' },
    length: { default: 1.15, min: 0.75, max: 1.55, about: 'Length of each needle in units.' },
    splay: { default: 0.68, min: 0.2, max: 1.05, about: 'How far the needles lean out from upright in radians.' },
    gauge: { default: 0.08, min: 0.05, max: 0.12, about: 'Half-width of each needle at its root in units.' },
    quiver: { default: 0.12, min: 0.03, max: 0.24, about: 'Sideways trembling of a needle tip in units.' },
    shakeRate: { default: 7, min: 3, max: 12, about: 'Trembling cycles per second.' },
    glint: { default: 0.32, min: 0.16, max: 0.48, about: 'Half-size of the star glint on each tip in units.' },
    stagger: { default: 0.42, min: 0.05, max: 0.8, about: 'Seconds between the first tip glint and the last.' },
  },
  variants: {
    pineTuft: {
      about: 'A broad fan of long soft green pine needles shivering slowly.',
      colors: ['#5c8f3e', '#2c5228', '#c8ec7c', '#f2ffd4'], speed: 0.8,
      params: { count: 6, length: 1.5, splay: 0.92, gauge: 0.06, quiver: 0.16, shakeRate: 4.5, glint: 0.24, stagger: 0.62 },
    },
    steelPin: {
      about: 'A tight bunch of cold steel pins shivering fast with small sharp white flashes.',
      colors: ['#9db3c9', '#394f68', '#d7efff', '#ffffff'], speed: 1.15,
      params: { count: 4, length: 1.2, splay: 0.28, gauge: 0.095, quiver: 0.07, shakeRate: 11, glint: 0.34, stagger: 0.45 },
    },
    giltCanopy: {
      about: 'A warm fan of golden needles carrying large, slow-travelling glints.',
      colors: ['#d79a3c', '#7c4c20', '#ffe18f', '#fff8d6'], speed: 0.85,
      params: { count: 6, length: 1.35, splay: 0.75, glint: 0.44, stagger: 0.72, quiver: 0.14 },
    },
    miniSpine: {
      about: 'Three short needles that barely tremble and flash all at once.',
      colors: ['#c9d6e2', '#4a5b70', '#f0f9ff', '#ffffff'], speed: 1.2,
      params: { count: 3, length: 0.78, splay: 0.42, glint: 0.2, quiver: 0.05, shakeRate: 6, stagger: 0.05 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
