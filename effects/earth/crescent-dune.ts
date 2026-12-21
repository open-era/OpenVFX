import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crescentDune, crescentMound, crescentShadow, crescentTrail } from '../../shapes/crescent-dune.ts';

type Params = 'advance' | 'size' | 'tips' | 'bulk' | 'grains' | 'dust' | 'wind' | 'ripple';
const DUR = 3.4;

// A barchan crescent dune lies on a lit floor and drifts steadily forward (+x). Two horn tips lead the advance,
// sand blows off the crest and both horns in 3D, dust lifts behind, and a contact shadow and twin horn tracks mark
// the floor. The raised heaps are ground dome meshes that travel with the crescent; the flat view draws their
// heaps as ground-laid shapes in the same places.

function paint(fx: Fx<Params>): void {
  const { advance, size, tips, bulk, grains, dust, wind, ripple } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const adv = advance * k * (calm ? 0.34 : 1);
  const drive = calm ? 0.42 : 1;
  const phase = fx.rand.range(0, 1);
  const away = fx.rand.range(-0.06, 0.06) * S;
  const soft = fx.look.edge > 0.2;

  // The crescent geometry: outer windward back circle (rad) cut by a forward hollow circle (cut), leaving two
  // horn tips projecting ahead. bulk thickens the belly; tips lengthens and spreads the horns.
  const rad = 0.82 + 0.13 * (tips - 1);
  const base = -0.50 + rad;
  const push = base + 0.50 + 0.16 * (tips - 1);
  const cut = Math.max(0.88 - 0.20 * (bulk - 1), rad + 0.025);
  const tipXu = (rad * rad - cut * cut + push * push - base * base) / (2 * (push - base));
  const tipYu = Math.sqrt(Math.max(0.04, rad * rad - (tipXu - base) * (tipXu - base)));
  const tipXw = tipXu * 1.04 * S;
  const tipYw = tipYu * 0.90 * S;

  // Steady linear drift so the ground crescent, the dome meshes and the grain stream stay together throughout.
  const xAt = (u: number): number => -adv * 0.5 + adv * u;

  const appear = (u: number): number => ease.outCubic(clamp01(u / 0.14));
  const swell = (u: number): number => (0.82 + 0.18 * appear(u)) * (1 + 0.035 * Math.sin(Math.PI * u));
  const duneSize = (u: number): number => S * swell(u);
  const alphaPeak = keys([0, 0], [0.10, 1], [0.72, 1], [0.95, 0], [1, 0]);
  const erodeCurve = keys([0, 0], [0.72, 0], [0.96, 1], [1, 1]);
  // The dome meshes fade their coverage only by growing in and eroding away (a fade in a flat theme leaves a ghost).
  const moundSize = (u: number): number => ease.outCubic(clamp01(u / 0.12)) * (1 + 0.03 * Math.sin(Math.PI * u))
    * (1 - 0.4 * ease.in(clamp01((u - 0.72) / 0.24)));

  // 1. Twin horn tracks and ripple arcs trailing on the sand behind the dune.
  const duneBack = 0.52 * S;
  const trailBack = -adv * 0.5 - duneBack;
  const trailFront = (u: number): number => xAt(u) + tipXw;
  const trailCx = (u: number): number => (trailFront(u) + trailBack) * 0.5;
  const trailHalf = (u: number): number => Math.max(0.12 * S, (trailFront(u) - trailBack) * 0.5 + 0.06 * S);
  const trailHalfY = Math.max(0.34 * S, tipYw * 1.28);
  fx.shape(crescentTrail, {
    name: 'trail', space: 'ground', dur: DUR,
    pos: (u) => [trailCx(u), away],
    size: [(u) => trailHalf(u), trailHalfY],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0], [0.10, 1], [0.80, 1], [0.99, 0], [1, 0]),
    glow: soft ? 0.12 : 0.01,
    p: { spread: tipYw / trailHalfY, width: 0.10, ripple, phase },
  });

  // 2. Contact shadow under and just ahead of the crescent.
  fx.shape(crescentShadow, {
    name: 'trail', space: 'ground', dur: DUR,
    pos: (u) => [xAt(u) - 0.06 * S, away + 0.01 * S],
    size: [(u) => 1.10 * S * swell(u), (u) => 0.95 * S * swell(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: soft ? keys([0, 0], [0.12, 0.5], [0.72, 0.5], [0.95, 0], [1, 0])
      : keys([0, 0], [0.12, 0.8], [0.72, 0.8], [0.95, 0], [1, 0]),
    glow: soft ? 0.10 : 0.01,
    p: { base, rad, cut, push, soft: 1 },
  });

  // 3. The crescent body lying on the ground.
  fx.shape(crescentDune, {
    name: 'dune', space: 'ground', dur: DUR,
    pos: (u) => [xAt(u), away],
    size: [(u) => 1.04 * duneSize(u), (u) => 0.90 * duneSize(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: alphaPeak, glow: soft ? 0.10 : 0.02,
    p: { base, rad, cut, push, ripple, crest: 1, phase },
  });

  // 4. Raised dome heaps of the dune in 3D, travelling forward at the same steady speed. Their flat stand-in is a
  //    ground-laid heap in the same spot, so the 2D view keeps the same silhouette and placement.
  const mound = (dx: number, dy: number, r: number): void => {
    fx.mesh({
      name: 'dune', geometry: 'dome', dur: DUR,
      pos: [-adv * 0.5 + dx, away + dy, 0], radius: 0, speed: adv / DUR, drag: 0, variation: 0, rot: 0,
      size: (u) => r * moundSize(u),
      alpha: 1, erode: erodeCurve,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.18, emissive: 0.03,
      fallback: {
        shape: crescentMound,
        spec: {
          dur: DUR, space: 'ground',
          pos: (u) => [xAt(u) + dx, away + dy],
          size: [(u) => r * 1.06 * moundSize(u), (u) => r * 1.06 * moundSize(u)],
          color: 'primary', color2: 'secondary', color3: 'accent',
          alpha: alphaPeak, glow: soft ? 0.10 : 0.02, p: { phase, lit: 1 },
        },
      },
    });
  };
  mound(-0.27 * S, 0, 0.32 * S);
  mound(0.18 * S, -0.62 * S, 0.14 * S);
  mound(0.18 * S, 0.62 * S, 0.14 * S);

  // 5. Sand grains blown off the crest and the two horn tips in 3D, falling back under gravity.
  const nCohorts = 16;
  const grainSize = 0.085 * S * (soft ? 1.35 : 1) / Math.sqrt(fx.look.chunk);
  const grainSites = [
    { dx: -0.20, h: 0.34, away: 0, y2: 0.02, w: 1.25, dir: -0.16, spread: 0.9, s0: 0.65, s1: 1.85 },
    { dx: 0.30, h: 0.14, away: -0.60, y2: -0.60, w: 0.9, dir: -0.05, spread: 0.75, s0: 0.78, s1: 2.15 },
    { dx: 0.30, h: 0.14, away: 0.60, y2: 0.60, w: 0.9, dir: -0.05, spread: 0.75, s0: 0.78, s1: 2.15 },
  ];
  for (let i = 0; i < nCohorts; i++) {
    const site = grainSites[i % 3]!;
    const u0 = 0.05 + i * 0.040;
    const cx = xAt(u0) + site.dx * S;
    const jitter = ((i * 37) % 11) / 11 - 0.5;
    fx.sprites({
      name: 'grains', sprite: 'mote', at: u0 * DUR, emit: 0.15,
      count: Math.max(1, (grains * fx.intensity * site.w) / nCohorts),
      from: { shape: 'disc', at: [cx, site.y2 * S + 0.04 * S * jitter], r: 0.12 * S },
      flight: { from3d: { shape: 'sphere', at: [cx, site.h * S, -site.away * S], r: 0.13 * S }, tilt: 0.06, dragZ: 0.9, flowZ: calm ? 0.04 : 0.12 },
      dir: site.dir + 0.06 * jitter, spread: site.spread,
      speed: [site.s0 * S * drive * wind, site.s1 * S * drive * wind],
      gravity: 2.5 * S, drag: 0.85, velocityStretch: 0.45,
      life: [0.55, 1.0],
      size: [grainSize * 0.5, grainSize * 1.3],
      sizeOver: keys([0, 0], [0.10, 1], [0.62, 0.88], [1, 0]),
      alphaOver: fade(0.07, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.42 : 0.05,
    });
  }

  // 6. Soft dust lifting behind the crest as sand spills forward.
  const nDust = 10;
  for (let i = 0; i < nDust; i++) {
    const u0 = 0.06 + i * 0.058;
    const cx = xAt(u0) - 0.18 * S;
    fx.sprites({
      name: 'dust', sprite: 'puff', at: u0 * DUR, emit: 0.26,
      count: Math.max(1, (dust * fx.intensity) / nDust),
      from: { shape: 'disc', at: [cx, 0.06 * S], r: 0.26 * S },
      flight: { from3d: { shape: 'sphere', at: [cx, 0.30 * S, 0], r: 0.30 * S }, tilt: 0.04, dragZ: 1.2, flowZ: 0.1 },
      dir: 0.5, spread: 1.5,
      speed: [0.14 * S * drive * wind, 0.5 * S * drive * wind],
      gravity: -0.38 * S, drag: 1.1,
      life: [0.75, 1.05],
      size: [0.22 * S, 0.44 * S],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.75, 1.05], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 0.65], [0.6, 0.42], [1, 0]),
      color: ['secondary', 'primary'],
      glow: soft ? 0.14 : 0.01,
    });
  }

  fx.sound('wind', { at: 0.05, volume: 0.36, pitch: 0.7 });
  fx.sound('whoosh', { at: 0.55, volume: 0.26, pitch: 0.62 });
  fx.sound('sweep', { at: 1.9, volume: 0.16, pitch: 0.74 });
}

export default defineEffect({
  id: 'earth.crescent-dune',
  title: 'Crescent dune drifting forward',
  category: 'earth',
  use: 'Place on open desert ground when a barchan crescent dune advances forward across the sand, horns leading.',
  find: {
    en: ['crescent dune drifting forward', 'crescent dune', 'barchan dune', 'migrating dune', 'advancing sand dune', 'drifting sand dune'],
    zh: ['新月形沙丘前移', '行进的新月沙丘', '漂移沙丘', '向前推进的沙丘', '新月沙丘'],
  },
  events: ['spawn', 'dash'],
  elemental: true,
  timing: 'once',
  duration: DUR,
  extent: 2.4,
  extentMax: 4.2,
  center: [0, 0.15],
  kind: 'grains',
  objects: [],
  params: {
    advance: { default: 2.6, min: 1.4, max: 3.6, about: 'How far forward the crescent dune drifts across the floor.' },
    size: { default: 1, min: 0.7, max: 1.35, about: 'Overall size of the crescent dune and its heaps.' },
    tips: { default: 1, min: 0.5, max: 1.5, about: 'How far the two horn tips project ahead of the dune.' },
    bulk: { default: 1, min: 0.6, max: 1.4, about: 'Thickness of the dune belly between windward face and slip face.' },
    grains: { default: 170, min: 60, max: 300, about: 'Sand grains blown off the crest and the two horn tips.' },
    dust: { default: 30, min: 10, max: 50, about: 'Soft dust puffs lifting behind the drifting dune.' },
    wind: { default: 1, min: 0.5, max: 1.6, about: 'Strength of the wind carrying sand forward off the dune.' },
    ripple: { default: 1, min: 0, max: 1.6, about: 'Depth of the wind ripples on the lit face; 0 for a smooth face.' },
  },
  variants: {
    haboob: {
      about: 'A hard desert wind drives a faster, thicker plume over a wide advancing dune.',
      colors: ['#ffd07a', '#a85f25', '#fff3c8'], speed: 1.15,
      params: { advance: 3.3, size: 1.1, wind: 1.5, grains: 290, dust: 48, ripple: 1.3 },
    },
    mini: {
      about: 'A small quick crescent dune creeps a short way forward for tight spaces.',
      colors: ['#ffd98a', '#a76a2f', '#fff6dc'], scale: 0.74, speed: 1.12,
      params: { size: 0.82, advance: 1.8, grains: 110, dust: 16, wind: 0.9 },
    },
    giant: {
      about: 'A tall, broad dune with long horns lumbers forward slowly under a slow wind.',
      colors: ['#f2d49a', '#7d4a22', '#fff1cb'], speed: 0.75,
      params: { size: 1.33, advance: 2.5, bulk: 1.35, tips: 1.45, wind: 0.7, grains: 220, dust: 32, ripple: 0.7 },
    },
    moonlit: {
      about: 'Pale ghostly sand slips forward under a cold gust with faint ripples and dusty veils.',
      colors: ['#cfe4ff', '#4a5c8c', '#ffffff'],
      parts: { trail: { colors: '#7f95c4' } },
      params: { size: 1.05, ripple: 0.4, wind: 1.2, grains: 200, dust: 38 },
    },
  },
  build: paint,
  reduced: paint,
});
