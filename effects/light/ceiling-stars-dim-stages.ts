import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { CEILING_STAR_SOLID, ceilingGlow, starCluster } from '../../shapes/light-ceiling-stars-dim-stages.ts';

type Knob = 'clusters' | 'stars' | 'starSize' | 'spread' | 'lead' | 'stageDelay' | 'dimTime' | 'glow' | 'motes' | 'scatter';

/** Seconds of the whole play: the lamp light goes, then every cluster dims in its stage and nothing is left. */
const DURATION = 3.0;
/** Height of the ceiling plane above the play origin, and the height of the ceiling patch's centre in 2D. */
const CEIL = 2.1;
const MAX_CLUSTERS = 5;

export default defineEffect({
  id: 'light.ceiling-stars-dim-stages',
  title: 'Ceiling stars dim in stages',
  category: 'light',
  use: 'Place on a bedroom ceiling after the lamp goes off as clusters of plastic glow stars dim one after another in successive stages overhead.',
  find: {
    en: ['ceiling stars dim in stages', 'glow stars dimming in groups', 'phosphor ceiling stars fade', 'plastic stars dim one group at a time', 'overhead stars going dark in stages'],
    zh: ['天花板夜光星星分阶段变暗', '夜光塑料星星分组变暗', '天花板星星依次熄灭', '荧光星星逐渐变暗'],
  },
  events: ['level.start', 'ui.ready', 'game.over'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 2.85,
  center: [0, CEIL],
  kind: 'glints',
  objects: [],
  params: {
    clusters: { default: 4, min: 3, max: 5, about: 'How many star clusters dim one after another, each in its own stage.' },
    stars: { default: 6, min: 4, max: 9, about: 'Plastic stars in each cluster.' },
    starSize: { default: 0.25, min: 0.14, max: 0.32, about: 'Radius of one five-pointed star.' },
    spread: { default: 1.85, min: 1.3, max: 2.4, about: 'Half-size of the patch of ceiling the clusters cover.' },
    lead: { default: 0.42, min: 0.2, max: 0.45, about: 'Seconds the stars hold their charged glow before the first stage dims.' },
    stageDelay: { default: 0.52, min: 0.24, max: 0.58, about: 'Seconds from one cluster starting to dim to the next starting.' },
    dimTime: { default: 0.42, min: 0.2, max: 0.42, about: 'Seconds one cluster takes to dim out.' },
    glow: { default: 0.9, min: 0.3, max: 1.5, about: 'Strength of the phosphor halo around the stars.' },
    motes: { default: 12, min: 0, max: 28, about: 'Dust motes drifting under the ceiling; 0 for none.' },
    scatter: { default: 0.5, min: 0, max: 1, about: 'How loosely the clusters are scattered around the ceiling.' },
  },
  variants: {
    classicGreen: {
      about: 'Classic pale green glow-in-the-dark stars with a long bright afterglow and slow stages.',
      colors: ['#7dffa8', '#1c5a40', '#e4fff0'],
      params: { stageDelay: 0.56, dimTime: 0.42, glow: 1.25, starSize: 0.27, lead: 0.42 },
    },
    fastBlackout: {
      about: 'A quick cascade of many small cool stars that dim almost one right after another.',
      colors: ['#bfe6ff', '#24507a', '#ffffff'],
      params: { clusters: 5, stars: 8, starSize: 0.17, lead: 0.22, stageDelay: 0.26, dimTime: 0.22, glow: 0.7 },
    },
    blueNight: {
      about: 'A cool blue-violet ceiling of three wide, sparse clusters with bright halos.',
      colors: ['#8fb8ff', '#2b2f7a', '#7df3ff'],
      params: { clusters: 3, spread: 2.25, starSize: 0.29, glow: 1.15, motes: 20, scatter: 0.7 },
    },
    warmAmber: {
      about: 'Warm amber and gold plastic stars in five dense clusters over dusty air.',
      colors: ['#ffd27a', '#8a4a1c', '#ff8f4d'],
      params: { clusters: 5, stars: 8, spread: 1.65, starSize: 0.21, glow: 0.85, motes: 24, scatter: 0.8 },
    },
  },
  build(fx: Fx<Knob>) {
    const { clusters, stars, starSize, spread, lead, stageDelay, dimTime, glow, motes, scatter } =
      fx.p as Record<Knob, number>;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const nC = Math.max(3, Math.min(MAX_CLUSTERS, Math.round(clusters)));
    const nStars = Math.max(4, Math.min(9, Math.round(stars)));
    const size = starSize * k;
    const ringR = spread * 0.62;
    const clusterR = spread * 0.2;
    const cReach = spread * 0.29;
    // Half-size of a cluster's fallback quad (star centres inside cReach, tips and halo within 2.7 sizes) and of the
    // halo quad that covers every cluster.
    const q = cReach + size * 2.7 + 0.1;
    const G = ringR + q + 0.1;
    const phase = fx.rand.angle();
    // Stage spacing keeps every cluster ending before the play's end even at the widest settings.
    const gap = nC > 1 ? Math.min(stageDelay, Math.max(0.12, (D - 0.4 - lead - dimTime) / (nC - 1))) : stageDelay;

    // One stage per cluster: full charge until its stage starts, then a smooth dim to nothing.
    const dim = (i: number): Curve => (u: number): number => {
      const t = u * D;
      const a = lead + i * gap;
      const b = a + dimTime;
      if (t <= a) return 1;
      if (t >= b) return 0;
      return 1 - ease.smooth(clamp01((t - a) / dimTime));
    };
    const lastEnd = lead + (nC - 1) * gap + dimTime;

    // The warm patch the switched-off lamp leaves on the ceiling, gone before the first cluster dims.
    const lampFade = (u: number): number => 1 - ease.smooth(clamp01((u * D) / 0.35));
    fx.shape(disc, {
      name: 'lamp', at: 0, dur: D, space: 'ground',
      pos: [0, CEIL, CEIL - 0.08],
      size: spread * 0.44 + 0.06,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: lampFade, glow: soft ? 0.45 : 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0.7 },
    });

    // The cluster centres on the ceiling plane: a clockwise ring of stages around the centre of the patch.
    const centers: [number, number][] = [];
    for (let i = 0; i < nC; i += 1) {
      const a = phase + Math.PI * 0.75 - (i / nC) * TAU + (fx.rand.next() * 2 - 1) * 0.3 * scatter;
      const rr = ringR * (1 + (fx.rand.next() * 2 - 1) * 0.18 * scatter);
      centers.push([Math.cos(a) * rr, CEIL + Math.sin(a) * rr]);
    }

    // Soft phosphor halos under every cluster, each pool lit by its own stage level. The layer stays up until the
    // last pool has reached zero, so nothing lingers on the ceiling.
    const haloAlpha = (u: number): number => (u * D >= lastEnd - 1e-6 ? 0 : 1);
    const poolPos: number[] = [];
    for (let i = 0; i < MAX_CLUSTERS; i += 1) {
      const c = centers[i];
      poolPos.push(c ? c[0] / G : 0, c ? (c[1] - CEIL) / G : 0);
    }
    const level = (i: number): Curve => (i < nC ? dim(i) : 0);
    fx.shape(ceilingGlow, {
      name: 'halo', at: 0, dur: D, space: 'ground',
      pos: [0, CEIL, CEIL - 0.05],
      size: [G, G],
      color: 'secondary', color2: 'accent', color3: 'primary',
      alpha: haloAlpha, glow: 0.35,
      p: {
        c0x: poolPos[0] ?? 0, c0y: poolPos[1] ?? 0, c1x: poolPos[2] ?? 0, c1y: poolPos[3] ?? 0,
        c2x: poolPos[4] ?? 0, c2y: poolPos[5] ?? 0, c3x: poolPos[6] ?? 0, c3y: poolPos[7] ?? 0,
        c4x: poolPos[8] ?? 0, c4y: poolPos[9] ?? 0,
        b0: level(0), b1: level(1), b2: level(2), b3: level(3), b4: level(4), glow,
      },
    });

    // The plastic glow stars themselves: thin extruded five-point prisms lying on the ceiling plane. Each stage is
    // one cluster, dimming in its own time window; flat hosts draw its crisp star-cluster shape at the same spot.
    for (let i = 0; i < nC; i += 1) {
      const [cx, cy] = centers[i]!;
      const alpha = dim(i);
      const rot = fx.rand.angle();
      const copyCount = Math.max(1, Math.round(nStars * fx.intensity));
      fx.mesh({
        name: 'stars', at: 0, dur: D,
        geometry: CEILING_STAR_SOLID,
        count: copyCount,
        pos: [cx, cy, CEIL],
        radius: clusterR,
        rot,
        variation: 0.85,
        size,
        color: 'primary', color2: 'secondary', color3: 'accent',
        alpha, emissive: 0.45, rim: 0.55,
        fallback: {
          shape: starCluster,
          spec: {
            name: 'stars', at: 0, dur: D, space: 'ground',
            pos: [cx, cy, CEIL - 0.03],
            size: [q, q],
            color: 'primary', color2: 'secondary', color3: 'accent',
            alpha, glow: soft ? 0.9 : 0,
            p: { count: nStars, spread: cReach / q, size: size / q, glow },
          },
        },
      });
    }

    // Dust motes drifting in the air just below the ceiling, across the whole patch in the 2D projection and at
    // real ceiling height in the floor view.
    const motesN = Math.round(motes * fx.intensity);
    if (motesN > 0) {
      fx.sprites({
        name: 'motes', sprite: 'mote', at: 0, count: motesN, emit: 0.7,
        life: [1.15, 1.9],
        from: { shape: 'box', at: [0, CEIL], w: spread * 1.9, h: spread * 1.9 },
        space: 'ground',
        speed: [0.01, 0.07], gravity: 0.07, drag: 0.8,
        wobble: { amp: 0.05, freq: 1.4 },
        size: [0.035 * k, 0.07 * k],
        sizeOver: keys([0, 0.6], [0.2, 1], [0.85, 0.8], [1, 0.2]),
        alphaOver: fade(0.16, 0.34),
        color: ['core', 'accent', 'primary'],
        glow: soft ? 0.85 : 0.35,
        depthOffset: (p) => CEIL - 0.5 + (p.r[3] - 0.5) * 0.7 - p.u * 0.12,
      });
    }

    fx.sound('click', { at: 0.02, volume: 0.5, pitch: 1.08 });
    for (let i = 0; i < nC; i += 1) {
      fx.sound('tick', { at: lead + i * gap, volume: 0.3, pitch: 1.18 - 0.1 * i });
    }
  },
});
