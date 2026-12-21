import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dampFloor, nightFog, pillbug } from '../../shapes/pillbug-mist-glow.ts';

type Params = 'count' | 'bugSize' | 'roam' | 'glow' | 'pulse' | 'fog' | 'fogDrift' | 'fogHeight';

/** Four seconds: a whole number of drawings in both stepped themes (60 at 15 fps toon, 48 at 12 fps pixel). */
const PERIOD = 4;
/** Seconds after stop() for the fog to thin away and the bugs to shrink out of sight. */
const RELEASE = 1.1;

/** Shared builder for the normal and calm (reduced-motion) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, bugSize, roam, glow, pulse, fog, fogDrift, fogHeight } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const flatFlag = flat ? 1 : 0;

  // Bugs crawling in a loose spiral across the damp patch, at least two even at the lowest count.
  const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
  const scatter = fx.rand.angle();

  // ---- 1. Damp mossy forest floor (`ground`, object, `space: 'ground'`).
  fx.shape(dampFloor, {
    name: 'ground',
    space: 'ground',
    size: [2.95 * k, 1.75 * k],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: { flat: flatFlag, grow: 1 },
    close: {
      alpha: keys([0, 1], [0.50, 1], [0.86, 0], [1, 0]),
      p: { grow: keys([0, 1], [0.35, 1], [0.64, 0], [1, 0]) },
    },
  });

  // ---- 2. Night fog bank (`nightFog`) drifting over the upper floor behind the bugs.
  const bgScroll = calm ? 0 : Math.round(fogDrift);
  const veilScroll = calm ? 0 : bgScroll === 0 ? 0 : bgScroll + 1;
  const closeFog = {
    alpha: keys([0, 1], [0.55, 1], [0.92, 0], [1, 0]),
    p: { thin: keys([0, 1], [0.45, 1], [0.85, 0], [1, 0]) },
  };
  const hMul = 0.62 + 0.38 * fogHeight;
  const hBg = 0.75 * hMul * k;
  fx.shape(nightFog, {
    name: 'nightFog',
    size: [3.0 * k, hBg],
    pos: [0, 0.95 * k + hBg],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0,
    p: {
      scroll: bgScroll,
      scale: 1.0,
      density: fog,
      open: 0.34,
      phase: 0.13,
      seed: 0.27,
      thin: 1,
      flat: flatFlag,
    },
    close: closeFog,
  });

  // ---- 3. Glowing pillbugs crawling over the floor (`pillbugs`, object, `space: 'ground'`).
  for (let i = 0; i < n; i += 1) {
    // Golden-angle spiral placement keeps the bugs spread over the patch, seeded per play.
    const g = i * 2.39996323 + scatter;
    const rr = Math.sqrt((i + 0.6) / n);
    const hx = Math.cos(g) * rr * 1.50 * k;
    const hy = Math.sin(g) * rr * 0.68 * k;
    const rx = (0.12 + 0.10 * fx.rand.next()) * roam * k * (calm ? 0.20 : 1);
    const ry = rx * (0.38 + 0.22 * fx.rand.next());
    const ph = fx.rand.range(0, TAU);
    const ph2 = fx.rand.range(0, TAU);
    const sz = 0.70 * (0.84 + 0.30 * fx.rand.next()) * bugSize * k;
    const gph = fx.rand.range(0, TAU);
    const wph = fx.rand.range(0, TAU);
    const sd = fx.rand.next();
    const walkCycles = calm ? 2 : 6;
    const theta = (u: number) => TAU * u + ph;
    const px = (u: number) => hx + rx * Math.cos(theta(u)) + 0.22 * rx * Math.cos(2 * theta(u) + ph2);
    const py = (u: number) => hy + ry * Math.sin(theta(u)) + 0.18 * ry * Math.sin(2 * theta(u) + ph2 * 0.7);
    const vx = (u: number) => -rx * Math.sin(theta(u)) - 0.44 * rx * Math.sin(2 * theta(u) + ph2);
    const vy = (u: number) => ry * Math.cos(theta(u)) + 0.36 * ry * Math.cos(2 * theta(u) + ph2 * 0.7);
    const rot = (u: number) => Math.atan2(vy(u), vx(u));
    const walk = (u: number) => TAU * walkCycles * u + wph;
    const bright = (u: number) => glow * (1 + 0.45 * pulse * Math.sin(TAU * u + gph));
    const off = 0.10 + 0.05 * (i % 4);
    fx.shape(pillbug, {
      name: 'pillbugs',
      space: 'ground',
      pos: (u) => [px(u), py(u)],
      rot,
      size: sz,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.55 : 0,
      p: { walk, bright, seed: sd, flat: flatFlag, grow: 1 },
      close: {
        alpha: keys([0, 1], [0.45, 1], [0.85, 0], [1, 0]),
        p: { grow: keys([0, 1], [off, 1], [off + 0.44, 0], [1, 0]) },
      },
    });
  }

  // ---- 4. Low drifting veil of fog in front of the bugs (`mistVeil`): patches of mist pass across the floor so
  //         the bugs slip in and out of sight, glowing through wherever the mist is thin.
  const hVeil = 1.0 * hMul * k;
  fx.shape(nightFog, {
    name: 'mistVeil',
    size: [3.0 * k, hVeil],
    pos: [0, -1.45 * k + hVeil],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0,
    p: {
      scroll: veilScroll,
      scale: 1.5,
      density: fog * (flat ? 0.9 : 1),
      open: 0.50,
      phase: 0.63,
      seed: 0.71,
      thin: 1,
      flat: flatFlag,
    },
    close: closeFog,
  });

  // Soft night wind and a faint warm hum of the glowing colony.
  fx.sound('wind', { loop: true, volume: 0.26, pitch: 0.62 });
  fx.sound('hum', { loop: true, volume: 0.10, pitch: 0.48 });
}

export default defineEffect({
  id: 'ambient.pillbug-mist-glow',
  title: 'Pillbugs glowing through night fog',
  category: 'ambient',
  use: 'Play over a damp patch of forest floor at night for slow-crawling pillbugs whose glowing shells show through drifting low fog; stop it when the night clears.',
  find: {
    en: [
      'pillbugs glowing through night fog',
      'glowing pillbugs in fog',
      'bioluminescent pillbugs',
      'glowing woodlice in night mist',
      'bugs crawling through fog',
      'night fog crawling glow',
      'glowing roly-poly bugs',
    ],
    zh: ['雾中发光的西瓜虫', '夜雾里发光的潮虫', '发光鼠妇', '萤光鼠妇', '夜雾中爬行的发光小虫', '雾气里的发光潮虫'],
  },
  events: ['ambient.fireflies', 'weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 3.05,
  extentMax: 3.05,
  elemental: true,
  kind: 'flock',
  objects: ['ground', 'pillbugs'],
  params: {
    count: { default: 8, min: 4, max: 11, about: 'Number of pillbugs crawling over the damp floor.' },
    bugSize: { default: 1, min: 0.65, max: 1.6, about: 'Size of each pillbug and its glowing seams, as a share of the default.' },
    roam: { default: 1, min: 0.35, max: 1.6, about: 'How far each pillbug wanders around its patch of floor over one loop.' },
    glow: { default: 1, min: 0.4, max: 1.8, about: 'Brightness and reach of the bioluminescent seams, halo and ground light.' },
    pulse: { default: 0.6, min: 0, max: 1, about: 'Depth of the slow breathing pulse in each bug glow; 0 for a steady glow.' },
    fog: { default: 1, min: 0.35, max: 1.8, about: 'Thickness of the night fog banks that partly hide the bugs.' },
    fogDrift: { default: 1, min: 0, max: 3, about: 'How many whole passes the fog drifts across per loop, rounded to a whole number; 0 for fog that rolls in place.' },
    fogHeight: { default: 1, min: 0.7, max: 1.5, about: 'Height of the night fog banks relative to the ground.' },
  },
  variants: {
    denseMist: {
      about: 'Thick cold fog swallows most of the clearing so only the brightest seams peek through.',
      colors: ['#a9cbdf', '#2c485c', '#dcf4ff', '#f4fdff'],
      speed: 0.86,
      params: { fog: 1.75, fogHeight: 1.34, glow: 1.45, pulse: 0.4, roam: 0.75 },
    },
    emberSwarm: {
      about: 'A busy swarm of many small amber-glowing bugs bustles beneath a thin golden haze.',
      colors: ['#ffb347', '#5a2a1a', '#ffe08a', '#fff7d6'],
      speed: 1.2,
      params: { count: 11, bugSize: 0.74, roam: 1.45, glow: 1.15, fog: 0.55, fogHeight: 0.8, pulse: 1 },
    },
    moonlitBog: {
      about: 'Large pale-green glowing bugs drift slowly under heavy low marsh mist.',
      colors: ['#7dffb0', '#154d44', '#c8ffe0', '#eafff4'],
      speed: 0.72,
      params: { count: 6, bugSize: 1.5, roam: 0.62, glow: 1.55, fog: 1.4, fogHeight: 1.12, pulse: 0.9 },
    },
    loneScout: {
      about: 'A few big bright gold bugs crawl across nearly clear ground with only a wisp of fog.',
      colors: ['#ffd76a', '#5c3b16', '#fff2b0', '#fffbe8'],
      params: { count: 4, bugSize: 1.6, roam: 1.35, glow: 1.75, fog: 0.4, fogHeight: 0.72, pulse: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
