import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role, Vec3 } from '../../core/index.ts';

type Param = 'size' | 'turns' | 'drift' | 'lift' | 'count' | 'length' | 'width' | 'flutter' | 'gust';

/** Flat hosts foreshorten the floor by cos(30°); fringe tied to the ground mesh uses the same height scale. */
const FLOOR = Math.sqrt(0.75);
const DURATION = 2.7;
const START_X = -0.55;
const START_H = 1.55;
/** Fringe roots start inside the canopy solid so the parasol hides where each strand is tied on. */
const ROOT_R = 0.9;
const ROOT_Z = -0.16;

function hookOutline(): [number, number][] {
  const out: [number, number][] = [];
  const cx = -0.19;
  const cz = -0.93;
  const ro = 0.23;
  const ri = 0.14;
  const n = 7;
  for (let i = 0; i < n; i += 1) {
    const a = Math.PI * i / (n - 1);
    out.push([cx + ro * Math.cos(a), cz - ro * Math.sin(a)]);
  }
  for (let i = n - 1; i >= 0; i -= 1) {
    const a = Math.PI * i / (n - 1);
    out.push([cx + ri * Math.cos(a), cz - ri * Math.sin(a)]);
  }
  return out;
}

/** Turned parasol canopy dome. Local up is z and the rim radius is 1. */
const CANOPY_SOLID: MeshSpec['geometry'] = {
  kind: 'lathe',
  segments: 14,
  profile: [
    [0.99, 0.0], [0.9, 0.1], [0.74, 0.24], [0.52, 0.38], [0.27, 0.49], [0.06, 0.55],
  ],
};

/** Flared valance skirt hanging from the rim down to where the fringe is tied on. */
const VALANCE_SOLID: MeshSpec['geometry'] = {
  kind: 'lathe',
  segments: 14,
  profile: [
    [1.06, -0.42], [1.05, -0.3], [1.02, -0.14], [0.99, 0.0],
  ],
};

/** Thin shaft with a small ferrule above the canopy. */
const SHAFT_SOLID: MeshSpec['geometry'] = {
  kind: 'lathe',
  segments: 7,
  profile: [
    [0.04, -0.95], [0.055, -0.86], [0.04, -0.32], [0.036, 0.22], [0.03, 0.58], [0.06, 0.63], [0.014, 0.71],
  ],
};

/** Crooked grip at the foot of the shaft. */
const HANDLE_SOLID: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: hookOutline(),
  depth: 0.075,
  bevel: 0.015,
};

const STRAND_PALETTES: readonly (readonly Role[])[] = [
  ['accent', 'primary', 'secondary'],
  ['primary', 'secondary', 'accent'],
  ['core', 'accent', 'secondary'],
  ['accent', 'secondary', 'core'],
];

function make(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { size, turns, drift, lift, count, length, width, flutter, gust } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const R = size * k;
    const calmK = calm ? 0.32 : 1;
    const flyK = calm ? 0.55 : 1;
    const spinK = calm ? 0.35 : 1;
    const seedX = fx.rand.range(-0.14, 0.14);
    const x0 = START_X + seedX;
    const h0 = START_H + fx.rand.range(-0.07, 0.07);
    const tiltPhase = fx.rand.range(-0.42, 0.42) - 0.24;

    const vanish = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.8) / 0.14));
    const shoot = (u: number): number => 0.26 * u + 0.74 * ease.outCubic(u);
    const xAt = (u: number): number => x0 + drift * flyK * shoot(u);
    const hAt = (u: number): number => h0 + lift * flyK * shoot(u);
    const tiltAt = (u: number): number => tiltPhase + TAU * turns * spinK * shoot(u);
    const radiusAt = (u: number): number => R * (1 - 0.1 * u) * vanish(u);

    // ---- Wind streaks sweep left to right around the parasol path.
    const streak = (j: number, side: number, wK: number, palette: readonly Role[]) => {
      const span0 = x0 - 1.35 * R - 0.35;
      const span1 = x0 + drift * flyK + 1.35 * R + 0.35;
      const delay = 0.03 + 0.1 * j;
      const dur = 1.58 + 0.12 * j;
      const roll = 0.1 * j + 0.15;
      fx.ribbon({
        name: 'gust', at: delay, dur, segments: 14, glow: 0.24, color: palette,
        alpha: keys([0, 0], [0.06, 1], [0.88, 1], [1, 0]),
        head: (u: number) => 0.28 + 0.72 * ease.outCubic(u),
        tail: (u: number) => 0.72 * ease.inOut(u),
        width: (u: number) => 0.22 * k * wK * (0.72 + 0.28 * gust) * Math.pow(Math.sin(Math.PI * u), 0.55),
        taper: (s: number) => 0.5 + 0.5 * Math.sin(Math.PI * s),
        path: (s: number): Vec3 => {
          const xa = span0 + (span1 - span0) * s;
          const ya = h0 + 0.12 + lift * flyK * 0.68 * s + 0.44 * Math.sin(TAU * (0.85 * s + roll)) * (0.75 + 0.25 * gust);
          const za = side + 0.3 * Math.sin(TAU * (0.9 * s + 0.27 * j));
          return [xa, FLOOR * ya, za];
        },
      });
    };
    streak(0, -0.55, 1, ['secondary', 'primary', 'accent']);
    streak(1, -0.2, 0.72, ['primary', 'accent', 'core']);

    // ---- Loose fibres shed from the fluttering rim, blown along in the gust.
    const midX = x0 + 0.45 * drift * flyK;
    const midY = h0 + 0.5 * lift * flyK + 0.25;
    fx.field({
      name: 'threads', sprite: 'mote',
      count: Math.max(4, Math.round(30 * fx.intensity * (calm ? 0.45 : 1))),
      at: 0.06, emit: 1.5, life: [0.55, 1.05],
      from: { shape: 'box', w: 2.2 * k, h: 1.45 * k, at: [midX, FLOOR * midY] },
      from3d: { shape: 'box', w: 2.2 * k, h: 1.45 * k, d: 1.15 * k, at: [midX, FLOOR * midY, 0.05] },
      dir: 0.06, spread: 0.8, speed: [0.5 * k, 1.7 * k], gravity: 1.5, drag: 1.3,
      size: [0.03 * k, 0.065 * k], aspect: [1.3, 2.3], spin: [-2.4, 2.4],
      sizeOver: keys([0, 0], [0.12, 1], [0.72, 0.92], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.86], [1, 0]),
      color: ['accent', 'secondary', 'primary'], glow: 0.32,
      flow: { strength: 0.3, scale: 0.6, scroll: 0.9, z: 0.12 },
    });

    // ---- Rim fringe: loose tassel strands tied round the valance, streaming and flapping as it turns.
    const N = Math.max(1, Math.round(count));
    const basePhi = fx.rand.range(0, TAU);
    const windX = -(0.68 + 0.35 * gust);
    const ampBase = flutter * R * (calm ? 0.3 : 1);
    const lenBase = length * R * (calm ? 0.82 : 1);
    const radialK = 0.44;
    for (let i = 0; i < N; i += 1) {
      const phi = basePhi + TAU * (i + fx.rand.range(-0.28, 0.28)) / N;
      const phase = fx.rand.range(0, TAU);
      const phase2 = fx.rand.range(0, TAU);
      const lenK = fx.rand.range(0.68, 1.26);
      const widK = fx.rand.range(0.72, 1.18);
      const palette = STRAND_PALETTES[i % STRAND_PALETTES.length]!;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      fx.ribbon({
        name: 'fringe', segments: 5, glow: 0.18, color: palette, alpha: (u: number) => vanish(u),
        width: (u: number) => width * R * widK * vanish(u),
        taper: (s: number) => Math.pow(1 - s, 0.42) * (0.7 + 0.3 * Math.min(1, s * 5)),
        path: (s: number, u: number): Vec3 => {
          const b = tiltAt(u);
          const ct = Math.cos(b);
          const sb = Math.sin(b);
          const rr = radiusAt(u);
          const lx = ROOT_R * cosPhi;
          const ly = ROOT_R * sinPhi;
          const rx = xAt(u) + rr * (ct * lx + sb * ROOT_Z);
          const ry = hAt(u) + rr * (-sb * lx + ct * ROOT_Z);
          const rz = -rr * ly;
          const radx = ct * cosPhi;
          const rady = -sb * cosPhi;
          const radz = -sinPhi;
          let dx = windX + radx * radialK;
          let dy = -1 + rady * radialK;
          let dz = radz * radialK;
          const dl = Math.hypot(dx, dy, dz) || 1;
          dx /= dl;
          dy /= dl;
          dz /= dl;
          const len = lenBase * lenK;
          const wave = phase + TAU * (1.8 * u * calmK + 0.8 * s);
          const wave2 = phase2 + TAU * (2.6 * u * calmK - 0.68 * s + 0.2);
          const amp = ampBase * lenK * Math.pow(s, 1.22);
          const px = rx + dx * len * s + amp * 0.95 * Math.sin(wave) + amp * 0.22 * Math.sin(wave2);
          const py = ry + dy * len * s + amp * 0.3 * Math.sin(wave2 + 0.6);
          const pz = rz + dz * len * s + amp * 0.72 * Math.cos(wave2);
          return [px, FLOOR * py, pz];
        },
      });
    }

    // ---- Solid fringed parasol: canopy, shaft and crook handle turn together as one prop.
    const meshBase = {
      name: 'umbrella', fallback: 'none' as const,
      pos: (u: number): Vec3 => [xAt(u), 0, hAt(u)],
      size: (u: number): number => radiusAt(u),
      tilt: tiltAt,
    };
    fx.mesh({ ...meshBase, geometry: HANDLE_SOLID, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.66, emissive: 0.22 });
    fx.mesh({ ...meshBase, geometry: SHAFT_SOLID, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.8, emissive: 0.22 });
    fx.mesh({ ...meshBase, geometry: VALANCE_SOLID, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.16 });
    fx.mesh({ ...meshBase, geometry: CANOPY_SOLID, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.16 });

    // ---- Trim band tied round the lower valance, in two half arcs so its tangent stays stable in flat views.
    for (const half of [0, 1]) {
      fx.ribbon({
        name: 'fringe', segments: 12, glow: 0.2, color: ['secondary', 'primary', 'accent'], alpha: (u: number) => vanish(u),
        width: (u: number) => 0.09 * R * vanish(u),
        taper: () => 1,
        path: (s: number, u: number): Vec3 => {
          const b = tiltAt(u);
          const ct = Math.cos(b);
          const sb = Math.sin(b);
          const rr = radiusAt(u);
          const phi = half ? TAU - Math.PI * s : Math.PI * s;
          const lx = 1.035 * Math.cos(phi);
          const ly = 1.035 * Math.sin(phi);
          const rx = xAt(u) + rr * (ct * lx + sb * -0.04);
          const ry = hAt(u) + rr * (-sb * lx + ct * -0.04);
          return [rx, FLOOR * ry, -rr * ly];
        },
      });
    }

    // ---- One thinner gust crosses in front of the parasol for depth.
    streak(2, 0.62, 0.58, ['accent', 'primary', 'secondary']);

    fx.sound('whoosh', { at: 0.04, pitch: 0.86, volume: 0.46 });
    fx.sound('wind', { at: 0.02, pitch: 1.08, volume: 0.2 });
  };
}

export default defineEffect({
  id: 'wind.fringed-umbrella',
  title: 'Fringed umbrella blowing away',
  category: 'wind',
  use: 'Place where a gust tears an open fringed parasol loose and carries it up and away to the right, its loose rim fringe streaming and fluttering behind.',
  find: {
    en: ['fringed umbrella blowing away', 'umbrella carried off by wind', 'fluttering fringe on parasol rim', 'windblown fringed parasol', 'loose tassels streaming from umbrella'],
    zh: ['大风吹走的流苏雨伞', '伞边流苏随风飘动', '被风卷走的洋伞', '迎风翻飞的伞穗'],
  },
  events: ['item.drop'],
  timing: 'once', duration: DURATION,
  center: [0.35, 1.9], extent: 2.45, extentMax: 3.6,
  kind: 'strips', objects: ['umbrella'],
  params: {
    size: { default: 0.86, min: 0.62, max: 1.08, about: 'Radius of the open canopy in units.' },
    turns: { default: 1.3, min: 0.55, max: 2, about: 'Number of end-over-end turns while the umbrella blows away.' },
    drift: { default: 1.65, min: 0.95, max: 2.3, about: 'Distance the gust carries the umbrella to the right.' },
    lift: { default: 1, min: 0.55, max: 1.5, about: 'How far the gust lifts the umbrella above its start.' },
    count: { default: 26, min: 12, max: 36, about: 'Number of loose fringe strands around the rim.' },
    length: { default: 0.92, min: 0.5, max: 1.18, about: 'Length of a fringe strand as a share of the canopy radius.' },
    width: { default: 0.14, min: 0.075, max: 0.21, about: 'Full width of a fringe strand as a share of the canopy radius.' },
    flutter: { default: 0.16, min: 0.06, max: 0.28, about: 'Side sweep of each fringe strand in canopy radii.' },
    gust: { default: 1, min: 0.65, max: 1.45, about: 'Drive and reach of the wind streaks and fringe trail.' },
  },
  variants: {
    parasol: {
      about: 'A pale paper parasol drifts up in a gentle breeze with long, slow fringe.',
      colors: ['#f5d6a4', '#a65f43', '#fff1d0', '#ffbf47'],
      params: { size: 1.06, turns: 0.72, drift: 1.2, lift: 0.74, length: 1.05, flutter: 0.09, gust: 0.72, count: 22, width: 0.12 },
      speed: 0.84,
    },
    squall: {
      about: 'A violent gust whips a dense tangle of long fringe end over end across the scene.',
      colors: ['#3f7dff', '#182a66', '#9be8ff', '#ffffff'],
      params: { size: 0.94, turns: 1.95, drift: 2.2, lift: 1.42, length: 1.18, flutter: 0.26, gust: 1.4, count: 34, width: 0.1 },
      speed: 1.24,
    },
    mini: {
      about: 'A small pocket parasol hops a short way with a light short fringe.',
      colors: ['#ff7a68', '#8c2438', '#ffd9a8', '#fff5ec'],
      params: { size: 0.66, turns: 0.58, drift: 0.98, lift: 0.6, length: 0.55, flutter: 0.11, gust: 0.68, count: 14, width: 0.16 },
      speed: 0.92,
    },
  },
  build: make(false),
  reduced: make(true),
});
