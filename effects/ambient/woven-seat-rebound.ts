import { clamp01, defineEffect, ease, keys, ramp, type Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { seatCushion, seatLeg, wovenSeat } from '../../shapes/woven-seat-rebound.ts';

type Controls = 'span' | 'sag' | 'spring' | 'damping' | 'bounce' | 'plump' | 'weave' | 'dust' | 'glint';

const D = 2;
const HIT = 0.085;
const SEAT_Y = 1.02;
const GRAV = 12.5;
const RESTITUTION = 0.42;

function seat(motion: number) {
  return function build(fx: Fx<Controls>): void {
    const { span, sag, spring, damping, bounce, plump, weave, dust, glint } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const tHit = HIT * D;
    const phase = fx.rand.next();
    const lean = (fx.rand.next() - 0.5) * 0.16;

    // The seat panel bows between its fixed side rails: the whole assembly shrinks shut at the very end.
    const W = span * k;
    const H = 0.58 * W + 1.05 * sag * k;
    const pEdge = 0.94 * W / H;
    const win = (u: number): number => 1 - ease.smooth(clamp01((u - 0.88) / 0.1));
    const cut = (u: number): number => 1 - ease.smooth(clamp01((u - 0.78) / 0.16));

    // Damped spring of the woven bowl, normalised so the first drop reaches the declared sag.
    const zeta = Math.min(0.92, Math.max(0.05, damping));
    const root = Math.sqrt(Math.max(0.04, 1 - zeta * zeta));
    const wd = spring * root;
    const peak = Math.max(1e-4, Math.exp(-zeta * Math.PI * 0.5 / root));
    const bowOsc = (u: number): number => {
      const tau = Math.max(0, u * D - tHit);
      return (Math.exp(-zeta * spring * tau) * Math.sin(wd * tau) / peak) * cut(u) * motion;
    };
    const strainOf = (u: number): number => clamp01(Math.abs(bowOsc(u)) * 1.15);
    const tUp = Math.min(D * 0.84, Math.max(tHit + 0.25, tHit + (3 * Math.PI) / (2 * Math.max(wd, 0.5))));

    // Padded cushions rested on top of the weave; each hops clear of it at the hit and settles back.
    const P = plump * k;
    const bounceEff = bounce * k * motion;
    const v0 = Math.sqrt(2 * GRAV * bounceEff);
    const restX = 0.84 * P + 0.04 * W;
    const restY = SEAT_Y + 0.06 + 0.45 * P;
    type Hop = { h: number; since: number };
    const cushionFor = (side: -1 | 1) => {
      const vSide = v0 * (1 + side * lean * 0.08);
      const hop = (u: number): Hop => {
        const tau = u * D - tHit;
        if (tau <= 0) return { h: 0, since: 9 };
        let t = tau;
        let v = vSide;
        let done = 0;
        for (let i = 0; i < 4; i += 1) {
          const tf = (2 * v) / GRAV;
          if (t < tf) return { h: Math.max(0, v * t - 0.5 * GRAV * t * t), since: i === 0 ? 9 : tau - done };
          t -= tf;
          done += tf;
          v *= RESTITUTION;
        }
        return { h: 0, since: tau - done };
      };
      const hn = (u: number): number => Math.min(1, hop(u).h / Math.max(0.04, bounceEff));
      const x = (u: number): number => side * (restX + 0.26 * bounceEff * hn(u));
      const y = (u: number): number => restY + hop(u).h;
      const rot = (u: number): number => side * (0.08 + 0.32 * hn(u)) + lean * (0.45 - hn(u));
      const squash = (u: number): number => {
        const tau = u * D - tHit;
        if (tau <= 0) return 0;
        const launch = 0.16 * Math.sin(Math.PI * Math.min(1, tau / 0.11));
        const land = Math.max(0, 1 - hop(u).since / 0.09);
        return (launch - 0.34 * land) * (0.55 + 0.45 * motion);
      };
      return { hop, hn, x, y, rot, squash };
    };
    const cushions = [cushionFor(-1), cushionFor(1)] as const;

    // Floor contact: soft footprint shadow that widens as the weave loads, on the ground plane.
    const recFloor = fx.recoloured('floor');
    const recCushions = fx.recoloured('cushions');
    const shadowW = 0.94 * W * 1.12;
    const shadowSize: [(u: number) => number, (u: number) => number] = [
      (u: number): number => shadowW * (1 + 0.07 * Math.abs(bowOsc(u))) * win(u),
      (u: number): number => shadowW * 0.62 * (1 + 0.07 * Math.abs(bowOsc(u))) * win(u),
    ];
    fx.shape(disc, {
      name: 'floor', space: 'ground', pos: [0, 0], size: shadowSize,
      color: recFloor ? 'secondary' : 'dark', color2: recFloor ? 'primary' : 'dark',
      alpha: 0.34, glow: 0,
      p: { radius: 0.8, hole: -0.1, bloom: 0 },
    });

    // Two ground ripples: the press at impact and the lighter release as the weave springs up.
    const ringW = 0.94 * W * 1.46;
    fx.shape(ring, {
      name: 'floor', space: 'ground', at: tHit, dur: 0.66,
      size: [ringW * 1.16, ringW * 1.16 * 0.62], color: 'primary', color2: 'accent',
      alpha: keys([0, 0], [0.06, 1], [0.72, 1], [1, 0]), glow: soft ? 0.5 : 0.15,
      p: { radius: ramp(0.14, 0.82, ease.outCubic), width: ramp(0.11, 0.02, ease.out), bloom: 0.55 },
    });
    fx.shape(ring, {
      name: 'floor', space: 'ground', at: tUp, dur: 0.55,
      size: [ringW * 0.78 * 1.16, ringW * 0.78 * 1.16 * 0.62], color: 'secondary', color2: 'accent',
      alpha: keys([0, 0], [0.12, 0.9], [0.62, 0.8], [1, 0]), glow: soft ? 0.4 : 0.1,
      p: { radius: ramp(0.18, 0.8, ease.outCubic), width: ramp(0.09, 0.015, ease.out), bloom: 0.4 },
    });

    // Cushion contact shadows on the floor shrink and slide as the pads rise.
    for (const c of cushions) {
      fx.shape(disc, {
        name: 'cushions', space: 'ground', pos: (u: number): [number, number] => [c.x(u), 0],
        size: [(u: number): number => 0.88 * P * (1 - 0.4 * c.hn(u)) * win(u),
          (u: number): number => 0.88 * P * 0.62 * (1 - 0.4 * c.hn(u)) * win(u)],
        color: recCushions ? 'secondary' : 'dark', color2: recCushions ? 'primary' : 'dark',
        alpha: 0.32, glow: 0,
        p: { radius: 0.8, hole: -0.1, bloom: 0 },
      });
    }

    // Frame: four turned legs standing on the ground as real columns, in two pairs at the side rails.
    const legH = Math.max(0.2, SEAT_Y - 0.38 * W - 0.03);
    const legX = 0.74 * W;
    const awayR = 0.3 * W;
    for (const side of [-1, 1]) {
      fx.mesh({
        name: 'frame', geometry: 'column', count: 2,
        pos: [side * legX, 0, 0], radius: awayR, rot: Math.PI / 2, variation: 0,
        size: (u: number): number => legH * win(u),
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.12,
        fallback: {
          shape: seatLeg,
          spec: {
            name: 'frame', pos: [side * legX, 0.5 * legH], size: [0.16 * W, (u: number): number => 0.5 * legH * win(u)],
            color: 'primary', color2: 'secondary', color3: 'accent', p: { taper: 0.3 },
          },
        },
      });
    }

    // The woven seat panel itself, sagging between the fixed rails and springing back.
    fx.shape(wovenSeat, {
      name: 'seat', pos: [0, SEAT_Y],
      size: [(u: number): number => W * win(u), (u: number): number => H * win(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.14 : 0.04,
      p: {
        sag: (u: number): number => sag * k * bowOsc(u) / H,
        strain: strainOf,
        edge: pEdge,
        weave: Math.round(weave),
        open: 0.42,
        phase,
      },
    });

    // The two padded cushions, launched clear of the weave and hopping back down onto it.
    for (const c of cushions) {
      fx.shape(seatCushion, {
        name: 'cushions', pos: (u: number): [number, number] => [c.x(u), c.y(u)], rot: c.rot,
        size: (u: number): number => P * win(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.18 : 0.04,
        p: { squash: c.squash, puff: 1 },
      });
    }

    // Loose fibres shaken out of the weave, in a 3D box across the seat surface.
    const emitAt = tHit + 0.02;
    fx.field({
      name: 'dust', sprite: 'puff', at: emitAt, emit: 0.22, count: Math.round(dust * fx.intensity),
      life: [0.42, 0.86],
      from3d: { shape: 'box', at: [0, SEAT_Y + 0.06, 0], w: 1.35 * W, h: 0.16 * k, d: 0.62 * W },
      speed: [0.22, 0.95], gravity: 2.2, drag: 1.1,
      size: [0.055 * k, 0.11 * k], sizeOver: keys([0, 0.3], [0.16, 1], [0.72, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 0.85], [0.55, 0.5], [1, 0]),
      rot: [0, 6.283], spin: [-2.5, 2.5], color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.3 : 0.05,
    });

    // Small glints flicked off the stretched strands.
    fx.field({
      name: 'glints', sprite: 'spark', at: emitAt - 0.01, emit: 0.16, count: Math.round(glint * fx.intensity),
      life: [0.24, 0.5],
      from3d: { shape: 'box', at: [0, SEAT_Y + 0.02, 0], w: 1.5 * W, h: 0.22 * k, d: 0.72 * W },
      speed: [0.9 * k, 2.6 * k], gravity: 3.2, drag: 0.8,
      size: [0.045 * k, 0.085 * k], aspect: [1.6, 2.8],
      sizeOver: keys([0, 1], [0.6, 0.7], [1, 0]),
      alphaOver: keys([0, 1], [0.55, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.85 : 0.15,
    });

    fx.feel({ at: tHit, shake: 0.1 });
    fx.sound('hit', { at: tHit, volume: 0.32, pitch: 0.68 });
    fx.sound('whoosh', { at: tUp, volume: 0.15, pitch: 0.84 });
    fx.sound('pop', { at: Math.min(D * 0.8, tHit + (2 * v0) / GRAV), volume: 0.1, pitch: 1.15 });
  };
}

export default defineEffect({
  id: 'ambient.woven-seat-rebound',
  title: 'Woven seat sag and rebound',
  category: 'ambient',
  use: 'Place at floor level under a low woven bench or stool when a weight drops onto it: the weave bows between its fixed rails, springs back and shakes the cushions clear.',
  find: {
    en: ['woven seat sag and rebound', 'woven bench bows under weight', 'cushions bounce off woven seat',
      'wicker seat springing back', 'cane webbing sag rebound'],
    zh: ['编织座面下陷回弹', '藤编椅面弹起', '坐垫从编织凳上弹起', '编织凳受压回弹'],
  },
  events: ['land.heavy', 'hit.light'],
  timing: 'once',
  duration: D,
  center: [0, 0.81],
  extent: 1.79,
  extentMax: 2.38,
  kind: 'deform',
  objects: ['frame', 'seat', 'cushions'],
  params: {
    span: { default: 1.05, min: 0.78, max: 1.32, about: 'Half-width of the woven seat frame in units.' },
    sag: { default: 0.42, min: 0.16, max: 0.62, about: 'How far the weave bows down at its deepest, in units.' },
    spring: { default: 5.8, min: 3.2, max: 8, about: 'Spring rate of the rebound in radians per second.' },
    damping: { default: 0.26, min: 0.1, max: 0.85, about: 'How quickly the rebound wobble dies down.' },
    bounce: { default: 0.92, min: 0.42, max: 1.35, about: 'How high the cushions hop clear of the seat, in units.' },
    plump: { default: 0.4, min: 0.28, max: 0.52, about: 'Half-width of each cushion in units.' },
    weave: { default: 5, min: 3, max: 9, about: 'Number of weave strands across the seat, rounded to a whole number.' },
    dust: { default: 16, min: 0, max: 38, about: 'Loose fibres shaken out of the weave; 0 for none.' },
    glint: { default: 14, min: 0, max: 32, about: 'Tiny glints flicked off the stretched strands; 0 for none.' },
  },
  variants: {
    wickerLounger: {
      about: 'A wide amber rattan bench with thick pads that bow deep and spring back slowly.',
      colors: ['#d9a45b', '#7a4a1c', '#ffe3a8'],
      params: { span: 1.27, sag: 0.55, bounce: 1.12, plump: 0.48, spring: 4.4, damping: 0.32, weave: 7 },
      speed: 0.92,
    },
    quickStool: {
      about: 'A small teal stool with slim pads that snap back fast and flick many bright glints.',
      colors: ['#46c7ba', '#124852', '#e8fff6'],
      params: { span: 0.82, sag: 0.28, bounce: 0.72, plump: 0.3, weave: 4, spring: 7.4, damping: 0.22, dust: 6, glint: 28 },
      speed: 1.15,
    },
    heavyDrop: {
      about: 'A broad dark walnut bench hit hard: the weave bows deep in a cloud of fibres with almost no hop.',
      colors: ['#b39a80', '#4d3826', '#ffe6c4'],
      params: { span: 1.2, sag: 0.6, bounce: 0.5, spring: 3.8, damping: 0.62, plump: 0.45, weave: 8, dust: 38, glint: 6 },
      speed: 0.86,
    },
    springy: {
      about: 'A pale birch stool whose thin pads leap high and wobble long, with the dust turned off.',
      colors: ['#efe0bd', '#8f7a4e', '#fffbe6'],
      params: { span: 0.95, sag: 0.5, bounce: 1.33, plump: 0.33, spring: 7.8, damping: 0.15, weave: 5 },
      parts: { dust: { off: true } },
    },
  },
  build: seat(1),
  reduced: seat(0.42),
});
