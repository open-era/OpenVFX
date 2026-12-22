import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shoreFlame } from '../../shapes/shore-torches.ts';

type Param = 'count' | 'spacing' | 'travel' | 'height' | 'flame' | 'stride' | 'reflect' | 'embers' | 'surf';

/** Wrapped wooden pole turned upright (radius, height), bottom to top. */
const TORCH_SHAFT = {
  kind: 'lathe' as const, segments: 8,
  profile: [
    [0.04, 0], [0.052, 0.05], [0.032, 0.13], [0.034, 0.42], [0.062, 0.47],
    [0.036, 0.52], [0.036, 0.78], [0.06, 0.86], [0.04, 0.9],
  ],
} as const;

/** Flared iron brazier head with a narrowed mouth, sitting on the pole. */
const TORCH_BRAZIER = {
  kind: 'lathe' as const, segments: 9,
  profile: [
    [0.062, 0.84], [0.135, 0.9], [0.2, 0.98], [0.228, 1.07], [0.2, 1.14], [0.12, 1.17],
  ],
} as const;

/** Screen-height factor of a ground mesh in the flat projection (cos 30 degrees). */
const ELEV = 0.8660254;

function smooth(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function buildLine(fx: Fx<Param>): void {
  const { count, spacing, travel, height, flame, stride, reflect, embers, surf } = fx.p as Record<Param, number>;
  const n = Math.max(1, Math.round(count));
  const calm = fx.reduced ? 0.34 : 1;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const mid = (n - 1) / 2;
  const rowHalf = travel * 0.5 * calm + mid * spacing;
  const footH = 0.16 * height;

  // Each bearer steps in place and rocks the torch at a private beat; the line advances together along the shore.
  const line = Array.from({ length: n }, (_, i) => {
    const rank = n > 1 ? i / (n - 1) : 0.5;
    const lane = (i - mid) * spacing;
    const depth = (n > 1 ? (i - mid) / (n - 1) : 0) * spacing * 0.58;
    const phase = fx.rand.next() * TAU;
    const flameBeat = fx.rand.next() * TAU;
    const gait = (u: number) => phase + u * TAU * (fx.reduced ? 1.7 : 5.6);
    const x = (u: number) => lane + (u - 0.5) * travel * calm + 0.04 * calm * Math.cos(gait(u));
    const open = (u: number) => smooth((u - 0.02 - 0.025 * rank) / 0.13) * smooth((0.95 - 0.045 * rank - u) / 0.16);
    const flicker = (u: number) => 0.86 + (fx.reduced ? 0.05 : 0.17) * Math.sin(flameBeat + 21 * u)
      + (fx.reduced ? 0 : 0.09) * Math.sin(2.7 * flameBeat + 47 * u);
    const scale = (u: number) => height * k * open(u);
    const bob = (u: number) => footH + stride * calm * Math.sin(gait(u));
    const tiltAt = (u: number) => 0.07 + 0.055 * calm * Math.sin(gait(u) + 0.8);
    const leanX = (u: number) => Math.sin(tiltAt(u)) * scale(u) * 0.95;
    const flameSize = flame * k;
    const halfW = flameSize * 0.46;
    const halfH = flameSize * 0.86;
    // The flat projection shows ground meshes at cos 30 degrees; placing flames at the same screen height keeps
    // the 2D drawing attached to each cup, and in 3D their world height lands on the brazier head too.
    const cupScreen = (u: number) => -0.5 * depth + ELEV * (bob(u) + scale(u) * 1.0);
    const flameY = (u: number) => cupScreen(u) + halfH * 0.45 + 0.04 * flameSize * (flicker(u) - 0.86);
    const footScreen = (u: number) => -0.5 * depth + ELEV * bob(u);
    return { i, rank, lane, depth, phase, flameBeat, gait, x, open, flicker, scale, bob, tiltAt, leanX, flameSize, halfW, halfH, cupScreen, flameY, footScreen };
  });
  const shoreHalf = rowHalf + 0.15;
  const shoreOpen = (u: number) => smooth(u / 0.08) * smooth((0.96 - u) / 0.14);

  // ---- 1. Wet-shore reflections and surf bands, lying on the floor (space: 'ground').
  // One consecutive ribbon block merges into a single draw item.
  for (const t of line) {
    const reflLen = reflect * (0.82 + 0.18 * height) * (0.86 + 0.14 * t.open(0.5));
    fx.ribbon({
      name: 'reflections', space: 'ground', segments: 10,
      path: (s, u) => {
        const top = t.footScreen(u) - 0.09 - s * reflLen * (0.78 + 0.22 * t.open(u));
        const drift = 0.075 * s * (0.35 + 0.65 * t.flicker(u)) * Math.sin(5.4 * s + 18 * u + t.phase);
        return [t.x(u) + drift - 0.05 * t.leanX(u) * (1 - s), top, 0];
      },
      width: u => 0.3 * height * k * t.open(u) * (0.82 + 0.18 * t.flicker(u)),
      taper: s => Math.sin(Math.PI * Math.min(1, s * 0.92 + 0.04)) ** 0.45
        * (0.62 + 0.38 * Math.cos(15 * s + t.phase)) * (1 - 0.35 * s),
      color: ['core', 'primary', 'accent', 'secondary'],
      alpha: u => (flat ? 1 : 0.82) * t.open(u),
      glow: 0.7,
    });
  }
  fx.ribbon({
    name: 'shore', space: 'ground', segments: 26,
    path: (s, u) => {
      const x = (2 * s - 1) * shoreHalf;
      const away = -0.98 - 0.06 * surf + 0.085 * Math.sin(1.9 * x + TAU * 0.85 * u + 0.6)
        + 0.032 * Math.sin(3.4 * x - TAU * 1.3 * u);
      return [x, away, 0];
    },
    width: u => 0.14 * surf * shoreOpen(u) * (0.7 + 0.3 * Math.sin(TAU * 0.8 * u + 0.9)),
    taper: s => Math.sin(Math.PI * s) ** 0.55,
    color: ['secondary', 'primary', 'core', 'primary', 'secondary'],
    alpha: u => (flat ? 1 : 0.78) * shoreOpen(u),
    glow: 0.5,
  });
  fx.ribbon({
    name: 'shore', space: 'ground', segments: 24,
    path: (s, u) => {
      const x = (2 * s - 1) * (shoreHalf + 0.12);
      const away = -1.14 - 0.05 * surf + 0.062 * Math.sin(2.35 * x - TAU * 1.05 * u + 1.7)
        + 0.022 * Math.sin(4.1 * x + TAU * 0.6 * u);
      return [x, away, 0];
    },
    width: u => 0.075 * surf * shoreOpen(u) * (0.72 + 0.28 * Math.sin(TAU * 1.1 * u + 2.1)),
    taper: s => Math.sin(Math.PI * s) ** 0.6,
    color: ['primary', 'core', 'secondary'],
    alpha: u => (flat ? 1 : 0.74) * shoreOpen(u),
    glow: 0.45,
  });

  // ---- 2. The torches: two turned solid parts each (wrapped shaft and iron brazier), standing on the floor
  // and staggered in depth so the row recedes along the shore.
  for (const t of line) {
    const place = (u: number): [number, number, number] => [t.x(u), -t.depth, t.bob(u)];
    fx.mesh({
      name: 'torches', geometry: TORCH_SHAFT, dur: fx.duration,
      pos: place, tilt: t.tiltAt, size: t.scale, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.06,
      fallback: 'none',
    });
    fx.mesh({
      name: 'torches', geometry: TORCH_BRAZIER, dur: fx.duration,
      pos: place, tilt: t.tiltAt, size: t.scale, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.66, emissive: 0.26,
      fallback: 'none',
    });
  }

  // ---- 3. Flames: fire volumes burning in each brazier, with the authored shoreFlame shape as ordinary fallback.
  for (const t of line) {
    const speed = (fx.reduced ? 1.1 : 2.6) + fx.rand.next() * 1.2;
    const fork = 0.35 + fx.rand.next() * 0.35;
    const sway = 0.65 + fx.rand.next() * 0.35;
    fx.volume({
      name: 'flames', material: 'fire', fallback: shoreFlame, dur: fx.duration,
      pos: u => [t.x(u) + t.leanX(u) - 0.05 * t.flameSize * (0.7 + 0.3 * t.flicker(u)), t.flameY(u), t.depth],
      size: [u => t.halfW * (0.4 + 0.6 * t.open(u)) * (0.88 + 0.14 * t.flicker(u)),
        u => t.halfH * (0.4 + 0.6 * t.open(u)) * (0.9 + 0.12 * t.flicker(u))],
      alpha: u => t.open(u),
      rot: u => -0.09 + 0.2 * t.tiltAt(u),
      thickness: 0.5, density: flat ? 1 : 0.8, turbulence: (0.28 + 0.14 * sway) * (fx.reduced ? 0.45 : 1),
      flow: 0.42 + 0.22 * sway,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.62,
      p: { sway, speed, halo: 0.75, fork },
    });
  }

  // ---- 4. Embers lift off the moving cups in real space: bursts sampled where each torch actually is.
  for (const t of line) {
    const gusts = 8;
    for (let j = 0; j < gusts; j++) {
      const u = 0.09 + (j + fx.rand.next() * 0.7) / gusts * 0.82;
      const remaining = Math.min(0.85, (0.95 - u) * fx.duration);
      const px = t.x(u) + t.leanX(u) - 0.05 * t.flameSize;
      const py = t.flameY(u) - t.halfH * 0.15;
      const radius = t.flameSize * 0.14;
      const cinder = k * (flat ? 0.07 : 0.115);
      fx.sprites({
        name: 'embers', at: u * fx.duration, sprite: 'spark', count: embers * fx.intensity,
        from: { shape: 'disc', at: [px, py], r: radius },
        flight: { from3d: { shape: 'sphere', at: [px, py, t.depth], r: radius }, tilt: (fx.rand.next() - 0.5) * 0.8, flowZ: 0.16 },
        dir: Math.PI * 0.5 + t.tiltAt(u), spread: 1.05,
        speed: [0.3 * calm * k, 1.25 * calm * k], life: [remaining * 0.46, remaining],
        gravity: -1.55 * calm, drag: 0.72,
        size: [0.52 * cinder, cinder], aspect: [1.1, 1.9], rot: 'velocity',
        sizeOver: a => (1 - a ** 3) * t.open(u) * (0.7 + 0.3 * t.flicker(u)),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.88,
      });
    }
  }

  fx.sound('fire', { at: 0.06, pitch: 0.86, volume: 0.34 });
  fx.sound('whoosh', { at: 0.22, pitch: 0.7, volume: 0.2 });
}

export default defineEffect({
  id: 'light.torches-along-shoreline',
  title: 'Torches advancing along a dark shoreline',
  category: 'light',
  use: 'Place along a dark beach or lakeshore for a line of torchbearers advancing together along the water edge, shedding embers and leaving long reflections on the wet sand.',
  find: {
    en: ['torches advancing along dark shoreline', 'line of torches moving along the shore', 'torchbearers walking a dark beach at night', 'firelit procession on wet sand', 'relay runners carrying torches along the coast'],
    zh: ['火把沿黑暗海岸前行', '火把队伍沿岸移动', '夜色中沿海岸行进的灯火', '火把照亮黑暗海岸线'],
  },
  events: ['spawn', 'checkpoint'],
  timing: 'once', duration: 3.6,
  center: [0, 0.8], extent: 3.0, extentMax: 4.3,
  kind: 'lamprow', objects: ['torches'], elemental: true,
  params: {
    count: { default: 4, min: 3, max: 4, about: 'Number of torchbearers advancing in the line.' },
    spacing: { default: 0.86, min: 0.62, max: 1.12, about: 'Distance between successive torches along the shore.' },
    travel: { default: 2.1, min: 1.1, max: 3.0, about: 'Distance the line advances along the shore.' },
    height: { default: 1.55, min: 1.15, max: 1.95, about: 'Height of a torch pole and brazier.' },
    flame: { default: 0.95, min: 0.65, max: 1.25, about: 'Size of each burning flame above its brazier.' },
    stride: { default: 0.075, min: 0.02, max: 0.14, about: 'Rise and dip of each torch with its bearer\'s step.' },
    reflect: { default: 0.9, min: 0.5, max: 1.25, about: 'Length of the warm reflection streaks on the wet shore.' },
    embers: { default: 5, min: 1, max: 8, about: 'Sparks shed in each small gust from every torch.' },
    surf: { default: 1, min: 0.55, max: 1.45, about: 'Width and restless motion of the foam lines along the water edge.' },
  },
  variants: {
    slowVigil: {
      about: 'Four steady torches walk a slow, close line with long red reflections on wet sand.',
      colors: ['#ff9a3c', '#c2410c', '#ffe27a', '#fff6dc'], speed: 0.82,
      params: { spacing: 0.66, travel: 1.3, stride: 0.025, reflect: 1.2, embers: 2 },
    },
    fastRush: {
      about: 'A fast wide rush of tall flames throws a dense shower of sparks across the sand.',
      speed: 1.32,
      params: { spacing: 1.1, travel: 3.0, height: 1.85, flame: 1.2, stride: 0.13, embers: 8, reflect: 0.6 },
    },
    spiritFlames: {
      about: 'Blue spirit fires glide along the shore without torches, leaving cold reflections on the water.',
      colors: ['#3aa8ff', '#4a2ec8', '#9df3ff', '#e7fbff'],
      parts: { torches: { off: true } },
      params: { spacing: 0.78, stride: 0.11, reflect: 1.1, embers: 6 },
    },
  },
  build: buildLine,
});
