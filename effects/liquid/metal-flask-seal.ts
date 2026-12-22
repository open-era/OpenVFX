import { defineEffect, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { flaskQuicksilver, flaskRipples, flaskVessel } from '../../shapes/metal-flask-seal.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
// Match the 30-degree virtual camera elevation used for fx.mesh silhouettes in flat 2D hosts.
const TAN15 = 0.2679491924311227;

function flaskProfile(belly: number, neck: number): Vec2[] {
  // Smooth round-bellied profile from -0.69 (base) to +0.69 (top lip) matching uv.y = -0.78..+0.60.
  return [
    [0, -0.69],
    [belly * 0.46, -0.69],
    [belly * 0.68, -0.63],
    [belly * 0.84, -0.52],
    [belly * 0.95, -0.39],
    [belly, -0.25],
    [belly * 0.99, -0.11],
    [belly * 0.92, 0.02],
    [belly * 0.78, 0.14],
    [belly * 0.56, 0.24],
    [neck * 1.24, 0.32],
    [neck * 1.03, 0.4],
    [neck, 0.55],
    [neck + 0.067, 0.62],
    [neck + 0.067, 0.66],
    [neck + 0.032, 0.69],
    [0, 0.69],
  ];
}

// A low molten plug, radius 1, that swells over the open mouth.
const PLUG: Vec2[] = [[0, 0], [1, 0], [1, 0.18], [0.82, 0.36], [0.45, 0.46], [0, 0.48]];

// A round metal band, outer radius 1, built once as a small torus (28 around, 8 across).
const TORUS = (() => {
  const positions: number[] = [], indices: number[] = [];
  const around = 28, across = 8;
  for (let i = 0; i < around; i++) {
    const t = i * 2 * Math.PI / around;
    for (let j = 0; j < across; j++) {
      const a = j * 2 * Math.PI / across, r = .9 + .1 * Math.cos(a);
      positions.push(r * Math.cos(t), r * Math.sin(t), .1 * Math.sin(a));
      const k = (i + 1) % around, m = (j + 1) % across;
      indices.push(i * across + j, k * across + j, k * across + m, i * across + j, k * across + m, i * across + m);
    }
  }
  return { kind: 'custom' as const, positions, indices };
})();

function seal(fx: Builder, calm: boolean) {
  const { belly, neck, radius, gauge, lock, lobes, count, depth } = fx.p as Record<'belly' | 'neck' | 'radius' | 'gauge' | 'lock' | 'lobes' | 'count' | 'depth', number>;
  const size = 1.65 * Math.sqrt(fx.intensity);
  // Every part keeps the original play point: the flask's drawing centre stays at the origin, depth goes into z only.
  const stand = 0.78 * size;
  const midY = 0.69 * size;
  const lipAway = 1.38 * size * TAN15;
  const zMid = -lipAway;
  const close = (u: number) => {
    const t = Math.max(0, Math.min(1, (u - .08) / (lock - .08)));
    return t * t * (3 - 2 * t);
  };
  const floodAt = (u: number) => Math.max(0, Math.min(1, (u - lock + .03) / .105));
  const scale = keys([0, .64], [.1, 1], [.76, 1], [.85, .83], [.94, 0], [1, 0]);
  // Flat hosts draw each part exactly as the original drawing, standing at the same 2D anchor.
  const base = { dur: 1.8, pos: [0, 0] as [number, number], size: (u: number) => size * scale(u), glow: 0 };
  const phase = fx.rand.range(0, Math.PI * 2);
  const flowAt = (u: number) => phase + (calm ? .6 : 5.6) * (close(u) + .23 * u);
  const startR = calm ? radius * .68 : radius;
  const ringR = (u: number) => (startR + (neck + .056 - startR) * close(u)) * size * scale(u);
  const mouth = (u: number): [number, number, number] => [0, lipAway, midY - stand + 0.66 * size * scale(u)];
  const ring = (rear: number) => ({
    shape: flaskQuicksilver,
    spec: {
      ...base, name: 'seal', color: 'secondary' as const, color2: 'accent' as const, color3: 'core' as const,
      p: {
        reach: startR, neck, gauge, rear, lobes: Math.round(lobes),
        draw: close, flow: flowAt, flood: floodAt,
      },
    },
  });

  // A solid liquid-metal torus around the mouth: it rocks while loose and cinches tight onto the lip.
  fx.mesh({
    name: 'seal', dur: 1.8, geometry: TORUS,
    pos: mouth,
    size: (u: number) => ringR(u) + gauge * size * scale(u),
    tilt: (u: number) => .16 * (1 - close(u)) * Math.sin(flowAt(u)),
    color: 'accent', color2: 'secondary', color3: 'core',
    emissive: 0.6, rim: 0.8,
    fallback: ring(1),
  });

  // Sculpted 3D lathe alchemy flask, centred on the play point like the original drawing.
  fx.mesh({
    name: 'flask',
    geometry: { kind: 'lathe', profile: flaskProfile(belly, neck), segments: 20 },
    pos: [0, lipAway, midY - stand],
    size: (u: number) => size * scale(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    emissive: 0.36, rim: 0.78,
    fallback: {
      shape: flaskVessel,
      spec: {
        ...base, color: 'secondary', color2: 'primary', color3: 'accent',
        p: { belly, neck, sweep: u => (calm ? .25 : 1) * Math.sin(phase + 5 * u) },
      },
    },
  });

  // Concentric surface ripples standing on the flask's front face once the collar locks.
  fx.shape(flaskRipples, {
    ...base, name: 'ripples', facing: 'upright',
    pos: u => [0, 0, zMid + belly * size * 0.52 * scale(u)],
    color: 'secondary', color2: 'primary', color3: 'core',
    p: {
      belly, depth, count: Math.round(count),
      travel: u => (u - lock + .07) * (calm ? 2.5 : 4.2) - .1,
    },
  });

  // Molten plug swelling over the mouth once the collar closes; flat hosts draw the front of the ring instead.
  fx.mesh({
    name: 'seal', dur: 1.8,
    geometry: { kind: 'lathe', profile: PLUG, segments: 16 },
    pos: mouth,
    size: (u: number) => (neck + .068) * size * scale(u) * Math.max(.002, floodAt(u)),
    color: 'accent', color2: 'core', color3: 'primary',
    emissive: 0.72, rim: 0.6,
    fallback: ring(0),
  });

  fx.sound('hit', { at: 1.8 * lock, pitch: 1.5, volume: .38 });
  fx.feel({ at: 1.8 * lock, shake: .045 });
}

export default defineEffect({
  id: 'liquid.metal-flask-seal',
  title: 'Liquid metal flask seal',
  category: 'liquid',
  use: 'Play at the centre of a bottled reward as a ring of liquid metal draws tight and seals the mouth.',
  find: {
    en: ['liquid metal ring seals flask', 'quicksilver bottle seal', 'molten metal stopper', 'flask neck closing'],
    zh: ['液态金属环密封烧瓶', '水银封口', '金属药瓶', '瓶口收紧'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 1.8,
  extent: 1.65,
  kind: 'rings',
  objects: ['flask'],
  params: {
    belly: { default: .53, min: .4, max: .66, about: 'Width of the rounded flask body.' },
    neck: { default: .17, min: .125, max: .23, about: 'Width of the neck and the finished plug.' },
    radius: { default: .69, min: .48, max: .76, about: 'Starting radius of the loose metal ring.' },
    gauge: { default: .068, min: .046, max: .096, about: 'Thickness of the flowing metal band.' },
    lock: { default: .43, min: .28, max: .56, about: 'Fraction of the play before the collar locks.' },
    lobes: { default: 5, min: 2, max: 8, about: 'Number of bulges moving through the loose ring.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of wave crests per unit of curved surface.' },
    depth: { default: .43, min: .12, max: .92, about: 'Breadth of each reflected ripple.' },
  },
  variants: {
    ripplingSteel: {
      about: 'Silver ripples roll across the face of a broad steel flask without a closing ring.',
      colors: ['#7aabc8', '#344a63', '#c1e8f9', '#f4fcff'],
      params: { belly: .65, neck: .14, lock: .28, count: 5, depth: .64 },
      parts: { seal: { off: true } }, speed: .82,
    },
    goldStopper: {
      about: 'A heavy gold collar snaps onto a narrow vial for a treasure pickup.',
      colors: ['#fca934', '#913d19', '#ffca45', '#fff6c2'],
      params: { gauge: .095, lock: .31, radius: .55, belly: .41, lobes: 3 }, speed: 1.25,
    },
    moltenGold: {
      about: 'A thick band of molten gold floods around the mouth and cools into a glowing seal.',
      colors: ['#ffd700', '#7f3a00', '#ffe766', '#fffbe0'],
      params: { gauge: .095, lock: .46, radius: .71, belly: .5, neck: .19, lobes: 4, count: 4, depth: .62 },
      speed: .9, glow: 1.2,
    },
    slowMercury: {
      about: 'A slender quicksilver loop drifts onto a wide mouth before closing slowly.',
      colors: ['#ac9bfa', '#473789', '#64ffec', '#f3ffff'],
      params: { gauge: .048, lock: .55, radius: .75, neck: .225, lobes: 7 }, speed: .72,
    },
  },
  build(fx) { seal(fx, false); },
  reduced(fx) { seal(fx, true); },
});
