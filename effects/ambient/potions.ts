import { defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { bubble } from '../../shapes/ambient-potions.ts';
import { glow } from '../../shapes/basic.ts';

type Params =
  | 'count' | 'sizeRange' | 'riseSpeed' | 'wobble' | 'pop' | 'foamDensity' | 'current' | 'highlight'
  | 'depth' | 'glow' | 'size' | 'width' | 'steam';

/** One cycle. 3 s is a whole number of drawings at 12 and 15 fps. Every bubble's rise and burst fits inside it. */
const PERIOD = 3;
/** Base seconds a ring takes to open at the surface after its bubble bursts. */
const POP = 0.45;
/** Most hero bubbles in one cycle: each is one shape layer, and the library allows 16 draw items. */
const MOST = 12;
/** The bubble shape's own radius inside its quad. */
const BODY = 0.7;
/** How much wider than tall a burst ring is drawn: the surface seen at a slant. */
const FLAT = 1.8;
/** Seconds the cauldron takes to settle after stop(). */
const RELEASE = 0.6;

/** Both versions share one builder; `calm` is the reduced-motion one: half the bubbles, hardly any wobble, no sparkle. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const half = fx.p.width / 2;
  const depthZ = Math.min(half * 0.65, 1.05);
  const depth = fx.p.depth;
  const amount = fx.p.glow;
  const wob = fx.p.wobble * (calm ? 0.25 : 1);
  const pop = fx.p.pop;
  const hi = fx.p.highlight;
  const cur = fx.p.current;
  const tough = 0.8 + 0.2 * pop;
  const hot: Role = fx.look.backdrop === 'light' ? 'gold' : 'core';

  // Colours. Unrecoloured the broth is green and the firelight on the bubbles gold, as the meaning asks; given colours
  // of their own, the whole play or a part, the film takes the main colour, the rings and the surface the second, and
  // the lit rims and sparkles the third, so every colour of a game's list shows.
  const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);
  const filmPaint = own('bubbles', 'primary', 'good');
  const rimPaint = own('bubbles', 'accent', 'gold');
  const surfacePaint = own('surface', 'secondary', 'good');
  const brothPaint = own('broth', 'secondary', 'good');
  const foamPaint: readonly Role[] = fx.recoloured('foam') ? ['primary', 'secondary', 'core'] : ['good', hot, 'gold'];
  const steamPaint = own('steam', 'secondary', 'good');
  const glintPaint: readonly Role[] = fx.recoloured('glints') ? ['accent', 'core', 'primary'] : [hot, 'gold'];
  const shrink = { size: keys([0, 1], [0.4, 0]) };

  // How long one bubble takes to rise and burst: deeper liquid takes longer, riseSpeed accelerates the climb, and when
  // a full rise+pop fits more than once in PERIOD we run an integer number of cycles so the loop stays seamless.
  const popDur = POP * (0.55 + 0.45 * pop);
  const riseTime = Math.min(PERIOD - popDur - 0.08, Math.max(0.28, (0.5 + 0.6 * depth) / fx.p.riseSpeed));
  const reps = Math.max(1, Math.floor(PERIOD / (riseTime + popDur + 0.06)));
  const slotDur = PERIOD / reps;
  const heroCount = Math.min(MOST, Math.max(1, Math.round(fx.p.count * Math.min(1.5, n) * (calm ? 0.5 : 1))));
  const drift = cur * 0.55;
  const bubbleGlow = Math.min(1, 0.45 + 0.25 * hi);

  // ---- broth: the glow of the liquid under the surface, breathing slowly (soft themes only: flat ones have no soft paint)
  if (soft) {
    const breathe = pulse(1);
    fx.shape(glow, {
      name: 'broth', pos: [0, -0.5 * depth, -0.18 * depthZ], size: [half + 0.3, 0.5 * depth + 0.25], color: brothPaint, color2: 'core', glow: 1,
      alpha: (u) => Math.min(1, (0.16 + 0.08 * breathe(u)) * amount), p: { power: 1.6 },
    });
  }

  // ---- surface: the line of the liquid, with a slow 3D ripple along it. A ribbon, so it stays level in any wind.
  const wave = pulse(1);
  fx.ribbon({
    name: 'surface',
    path: (s, u) => [
      -half + 2 * half * s,
      0.035 * Math.sin(TAU * (2 * s + u)) * (0.5 + 0.5 * wave(u)) + cur * 0.025 * Math.sin(TAU * (s - u)),
      0.1 * depthZ * Math.sin(TAU * (s + u)),
    ],
    head: 1, tail: 0, width: 0.07 * Math.max(1, 0.7 * chunk), taper: (s) => Math.sin(Math.PI * s) ** 0.5,
    color: [surfacePaint, hot, surfacePaint], glow: 0.8, alpha: soft ? 0.55 : 1, segments: 20,
  });

  // ---- bubbles and their bursts: hero shape layers arranged across a 3D cylindrical volume, swelling as they climb,
  // drifting with the liquid current, wobbling in x and z, then popping into a wide ring at the surface.
  for (let i = 0; i < heroCount; i++) {
    const shift = (i + fx.rand.range(0.05, 0.95)) / heroCount;
    const x0 = fx.rand.range(-0.8, 0.8) * half;
    const z0 = fx.rand.range(-0.82, 0.82) * depthZ;
    const sway = fx.rand.range(0, 1);
    const zSway = fx.rand.range(0, 1);
    const swing = fx.rand.range(0.8, 1.3);
    const rank = heroCount > 1 ? (i / (heroCount - 1)) * 2 - 1 : 0;
    const sBias = Math.max(-1, Math.min(1, rank + fx.rand.range(-0.22, 0.22)));
    const sizeScale = Math.max(0.38, 1 + fx.p.sizeRange * 0.32 * sBias);
    const clock = (u: number): number => ((u * reps + shift) % 1) * slotDur;
    const near = (c: number): number => Math.min(1, c / riseTime);
    const across = (c: number): number => x0 + drift * (near(c) - 0.35) + 0.1 * wob * swing * Math.sin(TAU * (1.1 * c + sway));
    const zAcross = (c: number): number => z0 + 0.08 * wob * swing * Math.cos(TAU * (1.1 * c + zSway));
    // Half-size of the bubble in units: it swells from half its size at the bottom to full at the surface.
    const radius = (p: number): number => 0.31 * fx.p.size * sizeScale * tough * (0.5 + 0.8 * p);
    const reach = radius(1);

    // The burst: from the moment it breaks, the same layer draws the ring alone, opening flat across the surface.
    const spread = reach * (0.85 + 0.7 * pop);
    const burst = (u: number): number => (clock(u) - riseTime) / popDur;
    const popping = (u: number): boolean => burst(u) >= 0 && burst(u) < 1;
    const popAlpha = Math.min(1, 0.4 + 0.55 * pop);
    fx.shape(bubble, {
      name: 'bubbles',
      pos: (u) => {
        const c = clock(u);
        const isPop = popping(u);
        const at = isPop ? riseTime : c;
        return [across(at), isPop ? 0 : -depth * 0.95 * (1 - near(c) ** 1.5), zAcross(at)];
      },
      size: (u) => {
        const c = clock(u);
        if (popping(u)) return spread;
        return c < riseTime ? (radius(c / riseTime) / BODY) * ease.smooth(Math.min(1, c / riseTime / 0.12)) : 0;
      },
      color: filmPaint, color2: hot, color3: rimPaint, glow: bubbleGlow,
      alpha: (u) => (popping(u) ? popAlpha * (1 - 0.6 * burst(u)) : 0.92),
      p: {
        radius: (u) => (popping(u) ? Math.min(0.92, reach / spread + (0.92 - reach / spread) * ease.outCubic(burst(u))) / FLAT : BODY),
        width: (u) => {
          const base = (flat ? 0.2 : 0.16) * Math.max(1, 0.5 * chunk);
          return popping(u) ? base * (1 - 0.7 * burst(u)) * (flat ? 1.1 : 0.7) : base;
        },
        film: soft ? 0.12 : 0,
        squash: (u) => (popping(u) ? FLAT : 1 + 0.12 * wob * Math.sin(TAU * (2.2 * clock(u) + sway))),
        spot: hi,
        burst: (u) => (popping(u) ? 1 : 0),
      },
      close: shrink,
    });
  }

  // ---- companion rising micro-bubbles: spatial fizz rising through the liquid column, responding to gravity and wind
  const beadScale = flat ? 0.62 : 0.86;
  const microMin = 0.05 * beadScale * fx.p.size * Math.max(0.45, 1 - 0.32 * fx.p.sizeRange);
  const microMax = 0.105 * beadScale * fx.p.size * (1 + 0.35 * fx.p.sizeRange);
  fx.sprites({
    name: 'bubbles', sprite: 'mote', rate: (0.7 * fx.p.count + 1.5 * fx.p.riseSpeed) * n * (calm ? 0.4 : 1),
    life: [0.35, 0.75],
    from: { shape: 'box', w: half * 1.4, h: depth * 0.45, at: [-drift * 0.25, -depth * 0.65] },
    dir: Math.PI / 2 - cur * 0.45, spread: 0.45,
    speed: [0.2 * fx.p.riseSpeed, 0.5 * fx.p.riseSpeed],
    gravity: -0.25 * fx.p.riseSpeed, drag: 0.8,
    wobble: { amp: 0.07 * wob, freq: 1 },
    size: [microMin, microMax], sizeOver: keys([0, 0], [0.2, 1], [0.85, 0.85], [1, 0]),
    alpha: soft ? 0.72 : 1, color: [filmPaint, rimPaint, hot], glow: bubbleGlow,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.65 * depthZ,
    close: shrink,
  });

  // ---- pop-burst droplets: tiny droplets snapping off the surface when bubbles burst, falling back with real gravity
  if (!calm && pop > 0.35) {
    fx.sprites({
      name: 'bubbles', sprite: 'mote', rate: (1.2 + 4.5 * (pop - 0.35)) * (fx.p.count / 8) * n,
      life: [0.2, 0.5],
      from: { shape: 'line', from: [-half * 0.8 + drift * 0.3, 0.02], to: [half * 0.8 + drift * 0.3, 0.02] },
      dir: Math.PI / 2 - cur * 0.25, spread: 1.15,
      speed: [0.35 * pop, 0.9 * pop], gravity: 3.1, drag: 0.3,
      size: [0.036 * beadScale * fx.p.size, 0.075 * beadScale * fx.p.size * (0.65 + 0.35 * pop)],
      sizeOver: keys([0, 0.65], [0.25, 1], [1, 0]),
      alpha: soft ? 0.85 : 1, color: [rimPaint, hot, filmPaint], glow: bubbleGlow,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.55 * depthZ,
      close: shrink,
    });
  }

  // ---- foam: clusters of buoyant froth beads and rafts gathering across the 3D liquid surface
  if (fx.p.foamDensity > 0) {
    const foamMin = 0.068 * beadScale * fx.p.size * Math.max(0.45, 1 - 0.3 * fx.p.sizeRange);
    const foamMax = 0.145 * beadScale * fx.p.size * (1 + 0.35 * fx.p.sizeRange);
    fx.sprites({
      name: 'foam', sprite: 'mote', rate: 14 * fx.p.foamDensity * n * (calm ? 0.5 : 1),
      life: [0.6, 1.5],
      from: { shape: 'box', w: half * 1.8, h: 0.08, at: [0, 0.01] },
      dir: Math.PI / 2 - cur * 0.75, spread: 1.25,
      speed: [0.04 + Math.abs(cur) * 0.22, 0.12 + Math.abs(cur) * 0.48],
      gravity: -0.05, drag: 2.2,
      wobble: { amp: 0.035 * wob, freq: 1 / PERIOD },
      size: [foamMin, foamMax], sizeOver: keys([0, 0], [0.18, 1], [0.78, 0.9], [1, 0]),
      alpha: soft ? 0.68 : 1, color: foamPaint, glow: Math.min(1, 0.3 + 0.25 * hi),
      depthOffset: (p) => (p.r[3] - 0.5) * 1.75 * depthZ,
      close: shrink,
    });
  }

  // ---- glints: specular firelight winking across the 3D liquid surface
  if (!calm && hi > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare', rate: 3 * hi * n, life: [0.25, 0.5],
      from: { shape: 'line', from: [-half, 0.02], to: [half, 0.02] }, dir: Math.PI / 2, spread: 0.6, speed: [0.05, 0.25], drag: 1,
      size: [0.065 * fx.p.size * (0.6 + 0.4 * hi), 0.125 * fx.p.size * (0.6 + 0.4 * hi)],
      sizeOver: keys([0, 0], [0.3, 1], [1, 0]), rot: [0, 1], spin: [-1.5, 1.5],
      color: glintPaint, glow: 1,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * depthZ,
      close: shrink,
    });
  }

  // ---- steam: faint wisps lifting off the 3D surface, in the air above the broth
  if (fx.p.steam > 0) {
    fx.sprites({
      name: 'steam', sprite: 'puff', rate: fx.p.steam * n, life: [1.2, PERIOD],
      from: { shape: 'line', from: [-half * 0.9, 0.05], to: [half * 0.9, 0.05] }, dir: Math.PI / 2, spread: 0.5, speed: [0.15, 0.4], gravity: -0.25, drag: 0.4,
      wobble: { amp: 0.1, freq: 1 / PERIOD },
      size: [0.18 * fx.p.size, 0.3 * fx.p.size], sizeOver: keys([0, 0.4], [0.5, 1], [1, 0.9]), alpha: 0.28, alphaOver: fade(0.25, 0.5),
      color: steamPaint, glow: 0.5,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * depthZ,
      close: shrink,
    });
  }

  fx.light({ name: 'broth', pos: [0, -0.3 * depth], color: filmPaint, radius: 1.5 + half + depth * 0.5, intensity: (u) => (0.3 + 0.1 * wave(u)) * amount });

  fx.sound('rise', { loop: true, volume: 0.15, pitch: 0.55 });
}

export default defineEffect({
  id: 'ambient.potions',
  title: 'Simmering cauldron',
  category: 'ambient',
  kind: 'bubbles',
  objects: [],
  use: 'A pot, cauldron, vent or pool of rising bubbles and foam. Play it with the origin at the liquid\'s surface, in the middle of the area, and stop it when the bubbling subsides.',
  find: {
    en: ['cauldron', 'potion', 'bubbling', 'simmer', 'brew', 'boiling pot', 'witch brew', 'bubbles', 'broth', 'alchemy', 'foam', 'bubble column'],
    zh: ['坩埚', '药水', '冒泡', '炖煮', '魔药', '沸腾', '气泡', '炼金', '泡沫', '气泡柱'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 1.8,
  center: [0, -0.25],
  // A wide, deep bubbling volume with strong current, large popping rings and thick foam/steam.
  extentMax: 4.8,
  params: {
    count: { default: 8, min: 2, max: 12, about: 'Hero bubbles rising per cycle: 2 a slow simmer, 12 a rolling boil.' },
    sizeRange: { default: 0.6, min: 0, max: 1.4, about: 'Spread between tiny and large bubbles: 0 uniform size, 1.4 wide mix of fine fizz and big globes.' },
    riseSpeed: { default: 1, min: 0.4, max: 2.5, about: 'How fast bubbles climb toward the surface: 0.4 lazy drift, 2.5 rapid rising stream.' },
    wobble: { default: 1, min: 0.1, max: 2, about: 'How much each bubble wanders side to side, weaves in depth and squashes as it rises.' },
    pop: { default: 1, min: 0.2, max: 2, about: 'How vigorously bubbles burst at the surface: 0.2 tiny quiet rings, 2 wide pop rings with flying spray.' },
    foamDensity: { default: 0.35, min: 0, max: 2, about: 'Density of foam beads and rafts clustering on the liquid surface; 0 for none.' },
    current: { default: 0, min: -1.5, max: 1.5, about: 'Lateral liquid current pushing rising bubbles and surface foam sideways: negative flows left, positive flows right.' },
    highlight: { default: 1, min: 0, max: 2, about: 'Brightness of specular bubble highlights and winking surface glints; 0 for matte bubbles and no glints.' },
    depth: { default: 1.4, min: 0.6, max: 3, about: 'How deep the broth or bubble column is, in units.' },
    glow: { default: 1, min: 0.4, max: 2, about: 'How brightly the liquid glows from below and lights the scene.' },
    size: { default: 1, min: 0.55, max: 1.5, about: 'Overall scale of bubbles, burst rings, foam, glints and steam.' },
    width: { default: 2.4, min: 0.7, max: 3.8, about: 'Width of the liquid surface the bubbles rise through, in units.' },
    steam: { default: 2, min: 0, max: 6, about: 'Wisps of steam rising off the surface per second; 0 for none.' },
  },
  variants: {
    boil: {
      about: 'A rolling boil: many quick bubbles bursting in small rings under thick steam.',
      params: { count: 12, pop: 0.5, riseSpeed: 1.4, wobble: 1.6, foamDensity: 0.7, steam: 6, depth: 1 },
    },
    witchBrew: {
      about: 'A purple witch\'s brew: big slow bubbles with green-gold sparkle and little steam.',
      colors: ['#a24dff', '#5a2aa8', '#7dff8a', '#fff0a0'],
      params: { count: 4, pop: 1.7, riseSpeed: 0.75, size: 1.25, highlight: 1.6, foamDensity: 0.2, steam: 1 },
    },
    elixir: {
      about: 'A golden elixir: a bright glow and many sparkles over fine bubbles.',
      colors: ['#ffc83c', '#d9801a', '#fff2b0', '#ffe27a'],
      params: { glow: 1.8, highlight: 2, size: 0.72, count: 10, foamDensity: 0.15, steam: 0 },
    },
    simmer: {
      about: 'A lazy simmer: a few slow bubbles in a calm pot, with no foam, steam or sparkle.',
      params: { count: 3, riseSpeed: 0.65, wobble: 0.5, foamDensity: 0, steam: 0, highlight: 0, glow: 0.6 },
    },
    inkBubbles: {
      about: 'Glowing cyan-violet bubbles rising from dark indigo ink with luminous surface glints.',
      colors: ['#18d8f0', '#161233', '#8f3dff', '#b8f4ff'],
      glow: 1.7,
      params: { count: 9, pop: 1.35, depth: 1.7, glow: 1.8, size: 1.1, wobble: 0.85, foamDensity: 0.25, steam: 1.5, highlight: 1.7 },
      parts: {
        broth: { colors: ['#181238', '#332470'], blend: 'normal', glow: 0.25 },
        surface: { colors: ['#1b183d', '#5e70d4'], glow: 0.5 },
        bubbles: { glow: 1.6, saturation: 1.2 },
        steam: { colors: ['#2b225e'], blend: 'normal', glow: 0.25 },
      },
    },
    copperBoil: {
      about: 'Glowing molten copper boiling with brisk luminous bubbles, warm vapour and bright embers.',
      colors: ['#ff6e20', '#cc3f0a', '#ffa44a', '#ffe2bd'],
      glow: 1.8,
      speed: 1.15,
      params: { count: 12, pop: 0.65, riseSpeed: 1.35, depth: 1.1, glow: 2, size: 0.92, wobble: 1.5, foamDensity: 0.5, steam: 4.5, highlight: 1.7 },
      parts: {
        bubbles: { glow: 1.8, saturation: 1.2 },
        steam: { colors: ['#ff7d30'], glow: 1.2 },
      },
    },
    column: {
      about: 'A tall narrow underwater column of brisk rising bubbles in varied sizes with gentle drift and no steam.',
      colors: ['#38d6ff', '#166ca8', '#9ef0ff', '#e8fcff'],
      params: { count: 11, sizeRange: 1.1, riseSpeed: 1.9, wobble: 0.45, pop: 0.5, foamDensity: 0.25, current: 0.25, highlight: 1.4, depth: 2.6, width: 0.8, size: 0.82, steam: 0, glow: 0.7 },
    },
    boilCrown: {
      about: 'A vigorous thermal boil crown: rapid bubbles surging across a wide frothy rim under thick steam.',
      colors: ['#32d4b0', '#16756a', '#98ffea', '#ecfffb'],
      params: { count: 12, sizeRange: 0.8, riseSpeed: 2.1, wobble: 1.5, pop: 1.5, foamDensity: 1.5, current: 0, highlight: 1.3, depth: 0.9, width: 3.4, size: 0.95, steam: 5, glow: 1.3 },
    },
    foamRaft: {
      about: 'A wide drifting raft of thick seafoam carried by a steady current over slow shallow bubbles.',
      colors: ['#28b5a6', '#156666', '#84ebe0', '#ebfffd'],
      params: { count: 5, sizeRange: 1.2, riseSpeed: 0.55, wobble: 0.4, pop: 0.35, foamDensity: 2, current: 1.1, highlight: 0.8, depth: 0.8, width: 3.8, size: 0.75, steam: 0, glow: 0.5 },
    },
    popBurst: {
      about: 'Taut glossy bubbles swelling and snapping open in wide burst rings with lively surface spray.',
      colors: ['#ff5ca8', '#9c2276', '#ffd166', '#fff2f8'],
      params: { count: 7, sizeRange: 1.3, riseSpeed: 1.3, wobble: 0.7, pop: 2, foamDensity: 0.2, current: -0.4, highlight: 1.8, depth: 1.2, width: 2.6, size: 1.35, steam: 0.5, glow: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
