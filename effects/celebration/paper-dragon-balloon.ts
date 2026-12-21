import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { paperDragon, paperDragonShine, paperDragonTether } from '../../shapes/paper-dragon.ts';

type Param = 'size' | 'inflate' | 'segments' | 'girth' | 'length' | 'wave' | 'head' | 'sway' | 'tether' | 'puffs'
  | 'confetti' | 'scatter';

const DURATION = 2.4;
// When the inflated dragon starts drifting up and away, leaving the frame empty by the end.
const EXIT_START = 1.78;

/** Shared builder for the full and reduced-motion versions: calm motion takes the rock and sway out of the balloon. */
function make(calm: boolean): (fx: Fx<Param>) => void {
  return function build(fx: Fx<Param>): void {
    const p = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const R = 1.6 * p.size * k;
    const ps = p.size * k;
    const motion = calm ? 0.3 : 1;
    const sway = p.sway * motion;
    const phase = fx.rand.range(0, TAU);
    const tilt = fx.rand.range(-0.025, 0.025);
    const swellStart = 0.08;
    const swellTime = Math.max(0.3, p.inflate);
    const fillEnd = swellStart + swellTime;
    const secT = (u: number): number => u * DURATION;

    const fillAt = (u: number): number => clamp01((secT(u) - swellStart) / swellTime);
    // Folded bundle first, fast cubic swell, then a small paper bounce before it settles taut.
    const inflateAt = (u: number): number => {
      const t = fillAt(u);
      const pop = t > 0.58 ? 0.05 * Math.sin(Math.PI * clamp01((t - 0.58) / 0.42)) : 0;
      return 0.18 + 0.82 * ease.outCubic(t) + pop;
    };
    const exitAt = (u: number): number => ease.smooth(clamp01((secT(u) - EXIT_START) / (DURATION - EXIT_START)));
    const alphaAt = keys([0, 1], [0.78, 1], [0.985, 0]);
    const sizeAt = (u: number): number => R * (1 - 0.30 * exitAt(u));
    const posAt = (u: number): Vec2 => {
      const t = secT(u);
      const bob = 0.028 * sway * Math.sin(phase * 1.4 + 2.3 * t);
      const dx = 0.015 * sway * Math.sin(phase + 1.7 * t);
      return [dx, 0.02 + bob + 0.66 * p.size * exitAt(u)];
    };
    const rockAt = (u: number): number => {
      const t = secT(u);
      const grow = 0.25 + 0.75 * fillAt(u);
      return tilt + sway * grow * (0.085 * Math.sin(phase + 2.6 * t) + 0.015 * Math.sin(phase * 2.1 + 5.2 * t));
    };

    const shared = {
      inflate: inflateAt,
      segments: Math.round(p.segments),
      girth: p.girth,
      length: p.length,
      wave: p.wave,
      head: p.head,
      rock: rockAt,
      sway,
      phase: (u: number): number => phase + 2.6 * secT(u),
      string: p.tether,
    };
    const common = { dur: DURATION, pos: posAt, size: sizeAt, alpha: alphaAt };

    // Tether hangs behind the balloon, the paper dragon and its paper-white shine ride together, and confetti lands
    // in front of both.
    fx.shape(paperDragonTether, {
      ...common, name: 'tether', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.02, p: shared,
    });

    fx.sprites({
      name: 'puffs', sprite: 'puff', at: 0.03, emit: Math.min(0.55 * swellTime, 0.75),
      count: Math.round(p.puffs * k),
      from: { shape: 'disc', r: 0.22 * R, at: [0.10 * R, 0.02 + 0.10 * R] },
      speed: [0.45 * ps * p.scatter, 1.45 * ps * p.scatter],
      drag: 2.6,
      gravity: -1.1 * ps,
      life: [0.35, 0.7],
      size: [0.065 * ps, 0.135 * ps],
      sizeOver: keys([0, 0.55], [0.3, 1], [1, 0]),
      alphaOver: keys([0, 0.9], [0.55, 1], [1, 0]),
      spin: [-1.2, 1.2],
      color: ['core', 'primary', 'secondary'],
      glow: 0.3,
    });

    fx.shape(paperDragon, {
      ...common, name: 'dragon', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04, p: shared,
    });
    fx.shape(paperDragonShine, {
      ...common, name: 'dragon', color: 'core', color2: 'primary', color3: 'accent', glow: 0.1, p: shared,
    });

    const burstAt = Math.min(fillEnd, DURATION - 1.05);
    fx.sprites({
      name: 'confetti', sprite: 'shard', at: burstAt,
      count: Math.round(p.confetti * k),
      from: { shape: 'ring', r: 0.55 * R * p.scatter, at: [0.05 * R, 0.02 + 0.22 * R] },
      speed: [0.7 * ps * p.scatter, 1.7 * ps * p.scatter],
      drag: 2.2,
      gravity: 2.6 * ps,
      life: [0.55, 0.95],
      size: [0.045 * ps, 0.085 * ps],
      aspect: [1.2, 2.2],
      spin: [2.5, 7.5],
      sizeOver: u => 1 - 0.25 * u,
      alphaOver: keys([0, 1], [0.62, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.3,
    });

    fx.sound('whoosh', { at: 0.03, volume: 0.35, pitch: 1.25 });
    fx.sound('pop', { at: Math.min(fillEnd, DURATION - 0.7), volume: 0.42, pitch: 1.2 });
    fx.feel({ at: fillEnd, shake: 0.05, zoom: 0.02 });
  };
}

export default defineEffect({
  id: 'celebration.paper-dragon-balloon',
  title: 'Paper dragon balloon',
  category: 'celebration',
  use: 'Place at a party or reveal where a folded paper dragon swells on its tether into an inflated balloon prop and drifts away.',
  find: {
    en: ['inflating paper dragon balloon', 'paper dragon balloon', 'unfolding paper dragon', 'tethered paper dragon inflating', 'balloon dragon swelling'],
    zh: ['充气纸龙气球', '纸龙气球膨胀', '折叠纸龙展开', '充气纸龙'],
  },
  events: ['spawn', 'victory', 'level.complete'],
  timing: 'once', duration: DURATION, extent: 1.8, extentMax: 2.5,
  kind: 'deform', objects: ['dragon', 'tether'],
  params: {
    size: { default: 1, min: 0.85, max: 1.22, about: 'Overall size of the dragon balloon and its tether.' },
    inflate: { default: 0.85, min: 0.5, max: 1.3, about: 'Seconds the balloon takes to swell from its folded bundle.' },
    segments: { default: 7, min: 5, max: 9, about: 'Paper pleats along the dragon body.' },
    girth: { default: 1, min: 0.8, max: 1.2, about: 'Thickness of the inflated paper body.' },
    length: { default: 1, min: 0.86, max: 1.1, about: 'Length of the dragon body from neck to tail.' },
    wave: { default: 1, min: 0.2, max: 1.35, about: 'Depth of the S-curve along the dragon body.' },
    head: { default: 1, min: 0.85, max: 1.12, about: 'Size of the horned head, whiskers and frill.' },
    sway: { default: 0.55, min: 0, max: 1, about: 'How much the balloon rocks and the whiskers and string wave; 0 holds it still.' },
    tether: { default: 0.9, min: 0.55, max: 1, about: 'Length of the hanging tether string.' },
    puffs: { default: 16, min: 6, max: 32, about: 'Count of air puffs bursting around the knot while it fills.' },
    confetti: { default: 14, min: 6, max: 30, about: 'Count of paper bits thrown out when the balloon finishes inflating.' },
    scatter: { default: 1, min: 0.75, max: 1.15, about: 'How widely the puffs and paper bits scatter.' },
  },
  variants: {
    mini: {
      about: 'A pocket-sized balloon that fills in a wink with only a few puffs and paper bits.',
      colors: ['#8be9fd', '#3d6bff', '#ffd6f5'],
      params: { size: 0.87, inflate: 0.52, segments: 5, girth: 0.84, puffs: 8, confetti: 8, tether: 0.7 },
    },
    festival: {
      about: 'A long crimson and gold parade dragon with nine pleats, deep sway and a wide burst of paper bits.',
      colors: ['#e2362f', '#7d1326', '#ffcf4a'],
      params: { size: 1.16, inflate: 1.05, segments: 9, girth: 1.12, length: 1.08, wave: 1.25, head: 1.1, sway: 0.95, puffs: 26, confetti: 28, scatter: 1.12 },
    },
    quiet: {
      about: 'A slow pastel balloon that swells gently with deep sway and no paper confetti.',
      colors: ['#b8a8ff', '#5d4a9c', '#fff2b8'],
      params: { inflate: 1.28, sway: 0.35, puffs: 8, scatter: 0.8 },
      parts: { confetti: { off: true } },
    },
  },
  build: make(false),
  reduced: make(true),
});
