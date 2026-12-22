import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role, Vec2, Vec3 } from '../../core/index.ts';
import { snowDrift } from '../../shapes/crevasse-drift.ts';

type Param =
  | 'wallHeight'
  | 'wallLength'
  | 'gap'
  | 'swirlTurns'
  | 'swirlRadius'
  | 'streamWidth'
  | 'flakes'
  | 'flakeSize'
  | 'gust'
  | 'drift';

// 3 s: 45 drawings at 15 fps and 36 at 12 fps, so the loop never stutters in the stepped themes.
const PERIOD = 3;
// Flat themes end by size: every standing layer reaches 0 within the first third of the release.
const END_SIZE = keys([0, 1], [0.34, 0], [1, 0]);
const END_ALPHA = keys([0, 1], [0.34, 0], [1, 0]);

interface Flake {
  phase: number;
  theta0: number;
  turns: number;
  rad: number;
  yJit: number;
  size: number;
  shade: number;
  kind: number;
  settle: number;
}

interface SnowState {
  flakes: Flake[];
  stopT: number;
}

/** Shared builder for full and reduced-motion versions. `calm` slows the spiral and stays the gusts. */
function crevasse(fx: Fx<Param>, calm: boolean): void {
  const { wallHeight, wallLength, gap, swirlTurns, swirlRadius, streamWidth, flakes, flakeSize, gust, drift } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const H = wallHeight * k;
  const L = wallLength * k;
  const G = gap * k;
  const R = Math.min(swirlRadius * k, G * 0.82, H * 0.38);
  const axisY = H * 0.5;
  // The spiral winds down the crevasse: high at the far mouth (s = 0), low at the near mouth (s = 1).
  const axisAt = (s: number): number => H * (0.78 - 0.4 * s);
  const basePhase = fx.rand.next() * TAU;
  const calmK = calm ? 0.45 : 1;

  // ---- 1. Steep ice walls: three extruded slabs per side with a jagged crown, inner face on the channel.
  const thick = 0.74 * k;
  const chunkD = L / 3;
  const crownL = [0.8, 1.0, 0.88];
  const crownR = [0.95, 0.78, 1.0];
  const bevel = Math.min(0.03 * k, chunkD * 0.1, thick * 0.08);
  for (const side of [-1, 1] as const) {
    for (let c = 0; c < 3; c++) {
      const p = H * (side < 0 ? crownL[c]! : crownR[c]!);
      const t = thick;
      // Broad cross-section in (away from the channel, height): a steep inner face at a = 0 and a jagged crown
      // running out to the outer flank. Extruded along the crevasse depth, so the 2D silhouette is a cliff.
      const prof: [number, number][] = [
        [0.02 * t, 0],
        [0.02 * t, 0.58 * p],
        [0.1 * t, 0.9 * p],
        [0.28 * t, p],
        [0.44 * t, 0.72 * p],
        [0.62 * t, 0.88 * p],
        [0.8 * t, 0.62 * p],
        [0.95 * t, 0.7 * p],
        [t, 0.36 * p],
        [t, 0],
      ];
      const outline: Vec2[] = prof.map(([a, z]) => [side * a, z] as Vec2);
      const geometry: MeshSpec['geometry'] = { kind: 'extrude', outline, depth: chunkD, bevel };
      fx.mesh({
        name: 'iceWalls',
        geometry,
        count: 1,
        variation: 0,
        pos: [side * G, (c - 1) * chunkD, 0],
        size: 1,
        color: 'primary',
        color2: 'secondary',
        color3: 'core',
        rim: 0.68,
        emissive: 0.07,
        fallback: 'none',
        close: { size: END_SIZE },
      });
    }
  }

  // ---- 2. Winding wind stream: three helical bands channelled between the walls, with gust waves travelling
  //         from the far mouth (tail) to the near mouth (head) through the crevasse depth.
  const turns = swirlTurns * calmK;
  const waveAmp = 0.34 * gust * calmK;
  const swellAmp = 0.16 * Math.min(1.5, gust) * calmK;
  const paints: Role[][] = [
    ['secondary', 'primary', 'secondary', 'core', 'accent', 'primary'],
    ['primary', 'secondary', 'accent', 'secondary', 'primary', 'core'],
    ['accent', 'secondary', 'primary', 'secondary', 'core', 'accent'],
    ['secondary', 'primary', 'secondary', 'accent', 'secondary'],
  ];
  const widths = [1, 0.82, 0.92, 0.56];
  const radii = [0.96, 1.06, 1.0, 0.62];
  for (let i = 0; i < 4; i++) {
    const phase = basePhase + (i * TAU) / 4;
    const radScale = radii[i]!;
    fx.ribbon({
      name: 'windStream',
      path: (s, u): Vec3 => {
        const ang = phase + turns * TAU * s + waveAmp * Math.sin(TAU * (s * 1.5 - u) + i * 2.1);
        const rr = R * radScale * (1 + swellAmp * Math.sin(TAU * (s * 2 - u) + phase + i * 1.3));
        const y = Math.min(H * 0.97, Math.max(0.08 * k, axisAt(s) + Math.sin(ang) * rr * 0.68));
        return [Math.cos(ang) * rr * 0.98, y, -L / 2 + L * s];
      },
      head: 1,
      tail: 0,
      segments: 56,
      width: (u) => streamWidth * k * (flat ? 0.7 : 1) * widths[i]! * (0.72 + 0.34 * gust * (0.5 + 0.5 * Math.sin(TAU * u + phase + i * 2.0))),
      taper: (s) => Math.sin(Math.PI * s) ** 0.55,
      color: paints[i]!,
      glow: soft ? 0.42 : 0.08,
      alpha: 1,
      close: { size: END_SIZE, alpha: END_ALPHA },
    });
  }

  // ---- 3. Snow flakes carried along the spiral in space: each flake winds round the channel axis as it
  //         travels from the far mouth to the near mouth, with real z depth and gravity and wind taken into account.
  const pool = Math.max(1, Math.round(flakes * fx.intensity));
  const settleK = 0.16 * k;
  const turnBase = swirlTurns * calmK;
  fx.sim<SnowState>({
    name: 'snowFlakes',
    init: (rng) => {
      const list: Flake[] = [];
      for (let i = 0; i < pool; i++) {
        const strand = i % 4;
        const tied = rng.next() < 0.7;
        const theta0 = tied
          ? basePhase + (strand * TAU) / 4 + rng.range(-0.42, 0.42)
          : basePhase + rng.angle();
        list.push({
          phase: rng.next(),
          theta0,
          turns: turnBase + (tied ? rng.range(-0.18, 0.18) : rng.range(-0.55, 0.55)),
          rad: rng.range(0.5, 1.06),
          yJit: rng.range(-0.08, 0.08) * k,
          size: rng.range(0.68, 1.38),
          shade: rng.next(),
          kind: rng.next(),
          settle: rng.range(0.5, 1.3),
        });
      }
      return { flakes: list, stopT: -1 };
    },
    step(state, _dt, t, _rng, io) {
      if (io.stopped && state.stopT < 0) state.stopT = t;
    },
    draw(state, pen, t, io) {
      const dissolve = io.stopped ? Math.max(0, 1 - io.sinceStop * 1.8) : 1;
      if (dissolve <= 0 || io.density <= 0) return;
      const stride = 1 / Math.max(io.density, 0.001);
      const list = state.flakes;
      const floorY = Math.max(0.04 * k, io.floor ? io.floor.y : 0);
      for (let i = 0; i < list.length; i += stride) {
        const fl = list[Math.floor(i)]!;
        const raw = t / PERIOD + fl.phase;
        const f = raw - Math.floor(raw);
        const fresh = state.stopT >= 0 && t - f * PERIOD > state.stopT + 1e-4;
        const env = fresh ? 0 : Math.min(1, f / 0.1) * Math.min(1, (1 - f) / 0.16) * dissolve;
        if (env > 0.002) {
          const ang = fl.theta0 + fl.turns * TAU * f;
          const rr = R * fl.rad;
          let x = Math.cos(ang) * rr * 0.98;
          let y = axisAt(f) + Math.sin(ang) * rr * 0.68 + fl.yJit - fl.settle * settleK * io.gravity * f * f;
          if (y > H * 0.97) y = H * 0.97;
          if (y < floorY) y = floorY;
          x += io.wind * 0.006 * f * f;
          const z = -L / 2 + L * f;
          const spark = fl.kind > 0.76;
          const size = flakeSize * k * fl.size * env * (soft ? 1 : 1.12);
          if (size > 0.0005) {
            const color: Role =
              fl.shade < 0.2 ? 'core' : fl.shade < 0.5 ? 'primary' : fl.shade < 0.74 ? 'accent' : 'secondary';
            pen.mark({
              x,
              y,
              z,
              size,
              sprite: spark ? 'spark' : 'mote',
              aspect: spark ? 1.6 + 1.6 * fl.kind : 1,
              rot: spark ? ang + Math.PI / 2 : 0,
              color,
              alpha: soft ? 0.92 : 1,
              glow: soft ? 0.62 : 0.04,
            });
          }
        }
      }
    },
  });

  // ---- 4. Snow drift on the crevasse floor: the soft bed of blown snow spilling between the feet of the walls.
  if (drift > 0.001) {
    fx.shape(snowDrift, {
      name: 'snowDrift',
      space: 'ground',
      pos: [0, 0, 0.02 * k],
      size: [drift * k * 0.8, drift * k * 0.95],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.1 : 0,
      alpha: 0.96,
      p: { cover: 0.42, ridge: 0.5, phase: (u) => 0.15 * Math.sin(TAU * u + basePhase) },
      close: { size: END_SIZE },
    });
  }

  // ---- 5. Cold mist puffs seeded through the channel volume with from3d, curling gently between the walls.
  fx.field({
    name: 'coldMist',
    sprite: 'puff',
    rate: 16 * fx.intensity * (calm ? 0.6 : 1),
    life: [1, 1.5],
    from3d: { shape: 'box', w: 2 * R * 1.05, h: H * 0.6, d: L * 0.86, at: [0, axisY, 0] },
    speed: [0.05 * k, 0.3 * k],
    gravity: -0.05 * k,
    drag: 1.1,
    dragZ: 1.0,
    size: [0.14 * k, 0.3 * k],
    sizeOver: keys([0, 0], [0.18, 0.72], [0.55, 1], [0.86, 0.78], [1, 0]),
    alpha: soft ? 0.5 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.72, 1], [0.94, 0], [1, 0]),
    flow: { strength: 0.34 * gust * calmK, scale: 0.55, scroll: 0.8, z: 0.22 * calmK },
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.18 : 0,
    close: { size: END_SIZE },
  });

  fx.sound('wind', { loop: true, volume: 0.22, pitch: 0.72 });
}

export default defineEffect({
  id: 'ice.crevasse-wind-swirl',
  title: 'Wind swirling through ice crevasse',
  category: 'ice',
  use: 'Place on a frozen track or crevasse floor for a loop of cold wind spiralling snow between the steep walls of an ice crevasse.',
  find: {
    en: [
      'wind swirling through ice crevasse',
      'wind whipping through an ice crevasse',
      'winding wind stream between ice walls',
      'snow swirling between steep ice walls',
      'channelled gale through a glacier crack',
      'crevasse wind vortex',
    ],
    zh: ['冰缝中盘旋的风', '冰裂隙里的雪旋风', '冰壁间穿行的风', '冰谷风雪涡流', '穿过冰裂缝的狂风'],
  },
  events: ['weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.7,
  center: [0, 0.95],
  extent: 1.9,
  extentMax: 2.25,
  elemental: true,
  kind: 'vortex',
  objects: ['iceWalls'],
  params: {
    wallHeight: { default: 1.9, min: 1.35, max: 2.45, about: 'Height of the steep ice walls above the crevasse floor.' },
    wallLength: { default: 2.8, min: 2.0, max: 3.5, about: 'Length of the crevasse channel running into depth.' },
    gap: { default: 0.95, min: 0.72, max: 1.22, about: 'Half-width of the gap between the inner faces of the ice walls.' },
    swirlTurns: { default: 2.1, min: 0.9, max: 2.8, about: 'Number of spiral turns the wind stream winds through the channel.' },
    swirlRadius: { default: 0.52, min: 0.32, max: 0.72, about: 'Radius of the spiral wind stream around the channel axis.' },
    streamWidth: { default: 0.145, min: 0.08, max: 0.24, about: 'Thickness of the wind stream bands.' },
    flakes: { default: 130, min: 45, max: 240, about: 'Number of snow flakes carried swirling through the crevasse.' },
    flakeSize: { default: 0.075, min: 0.042, max: 0.115, about: 'Size of the snow flakes and glints in the stream.' },
    gust: { default: 1, min: 0.3, max: 1.7, about: 'Strength of the surging gusts that swell and bend the stream.' },
    drift: { default: 0.95, min: 0, max: 1.35, about: 'Radius of the snow drift on the crevasse floor; 0 for none.' },
  },
  variants: {
    gale: {
      about: 'A furious gale whips wide, dense bands of snow fast through a shorter crevasse.',
      params: { swirlTurns: 2.6, swirlRadius: 0.62, streamWidth: 0.21, flakes: 220, flakeSize: 0.09, gust: 1.6 },
      speed: 1.15,
    },
    deepFissure: {
      about: 'Tall narrow blue walls squeeze a single twisting stream of fine diamond dust.',
      colors: ['#7fd8ff', '#27407d', '#f0fcff', '#b7ecff'],
      params: { wallHeight: 2.4, wallLength: 3.2, gap: 0.76, swirlRadius: 0.4, swirlTurns: 2.2, streamWidth: 0.13, flakes: 80, flakeSize: 0.052, drift: 0.8 },
    },
    rimeSquall: {
      about: 'A violet-pink squall throws fat snow clumps and thick bands between low rime-crusted walls.',
      colors: ['#ff9bd8', '#5b2a8c', '#fff0ff', '#e8d7ff'],
      params: { wallHeight: 1.5, wallLength: 2.2, gap: 1.12, swirlRadius: 0.62, swirlTurns: 1.0, streamWidth: 0.24, flakes: 170, flakeSize: 0.1, gust: 1.4, drift: 1.25 },
    },
    whisper: {
      about: 'A faint lazy spiral drifts almost silently through a long low crevasse.',
      params: { swirlTurns: 0.95, swirlRadius: 0.36, streamWidth: 0.11, flakes: 50, flakeSize: 0.048, gust: 0.4 },
      speed: 0.8,
      volume: 0.5,
    },
  },
  build(fx) {
    crevasse(fx, false);
  },
  reduced(fx) {
    crevasse(fx, true);
  },
});
