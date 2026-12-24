import { bump, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { inkDrop, inkFigure, inkPool } from '../../shapes/spawn-spawn-and-death.ts';

const UP = Math.PI / 2;
/** Seconds the whole arrival takes. */
const TOTAL = 2.1;
/** The moment the figure is whole and the ink starts to pull back (seconds after the drop lands, so it holds with any fall). */
const SETTLE = 1.1;
/** A ring of ink spreads over this long after the drop lands. */
const SPREAD = 0.35;
/** The pool is this share of its quad's half-size at full size, leaving room outside it for the ripples. */
const POOL = 1 / 1.3;
/** The share of the pool's radius left as the dot it pulls back into. */
const DOT = 0.16;

export default defineEffect({
  id: 'spawn.spawn-and-death',
  title: 'Ink drop arrival',
  category: 'spawn',
  kind: 'rings',
  objects: ['figure'],
  source: 'spawn-and-death/ink-drop-arrival',
  use: 'A character, boss or pickup arrives through a dark pool: a drop of ink lands, rings of ink spread and a figure rises out of the centre. Play it where the arrival stands; show the character on the arrived signal.',
  find: {
    en: ['ink drop arrival', 'ink drop', 'ink pool', 'dark pool', 'rise from pool', 'ripples spawn', 'liquid spawn', 'puddle arrival', 'appear from ink', 'respawn pool', 'shadow pool'],
    zh: ['墨滴降临', '墨滴', '墨池', '水面涟漪出场', '从池中升起', '出场', '登场', '涟漪'],
  },
  events: ['spawn', 'spawn.enemy'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.6,
  center: [0, 1],
  extentMax: 5.6,
  params: {
    dropSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the falling drop of ink and of the splash it makes.' },
    fallTime: { default: 0.22, min: 0.14, max: 0.34, about: 'Seconds the drop takes to fall; a smaller number lands harder and faster.' },
    fallHeight: { default: 1.6, min: 1.2, max: 3.5, about: 'Units above the pool the drop starts from.' },
    radius: { default: 1.2, min: 0.8, max: 2, about: 'Radius of the pool of ink on the ground, in units.' },
    ripples: { default: 3, min: 1, max: 6, about: 'Rings of ripple that follow the drop out across the pool. Rounded to a whole number.' },
    figureHeight: { default: 1, min: 0.6, max: 1.6, about: 'Height of the figure that rises out of the pool; 1 suits a character about two units tall.' },
    splash: { default: 12, min: 4, max: 28, about: 'Droplets thrown up where the drop lands.' },
    lobes: { default: 5, min: 0, max: 8, about: 'Bulges round the pool edge, a whole number; 0 for a plain round pool.' },
    rim: { default: 1, min: 0.5, max: 2.5, about: 'Width of the bright rim inside the pool edge, as a share of the usual width.' },
  },
  variants: {
    crimson: {
      about: 'Blood-red ink with more ripples, for a dark arrival or a boss.',
      colors: ['#b5122d', '#ff4a63', '#ff9db0', '#ffe5ea'], params: { ripples: 5, splash: 18, lobes: 7 },
    },
    toxic: {
      about: 'Acid-green slime with a bubbling, lumpy edge and a big splash.',
      colors: ['#6bd100', '#c8ff3a', '#2e8a00', '#f4ffb0'], params: { lobes: 8, splash: 26, rim: 1.6, dropSize: 1.3 },
    },
    mini: {
      about: 'A small quick drop and a small pool, for a minor enemy or a pickup.',
      params: { dropSize: 0.7, radius: 0.85, figureHeight: 0.65, ripples: 2, splash: 6, fallHeight: 1.2 },
    },
    slow: {
      about: 'A slow, heavy arrival: the drop hangs, then ink and figure take their time.',
      speed: 0.6, params: { dropSize: 1.5, ripples: 4 },
    },
    still: {
      about: 'Calm water with no figure: only the drop, the ripples and the pool, for a marker or an omen.',
      parts: { figure: { off: true }, motes: { off: true }, glow: { off: true } }, params: { ripples: 6, lobes: 0, splash: 5 },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const T0 = fx.p.fallTime;
    const R = fx.p.radius;
    const nRipples = Math.round(fx.p.ripples);
    const lobes = Math.round(fx.p.lobes);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const chunk = fx.look.chunk;

    // ---- the drop falls from above and lands in 'fallTime'
    // The quad is S units tall each way: the drop is about 0.27 S wide. It speeds up as it falls, so its tail stretches.
    const S = 1.1 * fx.p.dropSize;
    fx.shape(inkDrop, {
      name: 'drop', dur: T0, size: S, pos: (u) => [0, 0.85 * S + fx.p.fallHeight * (1 - u * u)],
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.5,
      p: { tail: (u) => 0.3 + 0.7 * ease.in(u) },
    });

    // ---- the landing: a flash of light, a crown of droplets, a shake
    if (soft) {
      fx.shape(glow, {
        name: 'glow', at: T0, dur: 0.3, pos: [0, 0.25], size: 1.4 * R, color: 'accent', color2: 'core', glow: 1,
        alpha: (u) => 0.5 * bump(0.15)(u), p: { power: 1.6 },
      });
    }
    fx.sprites({
      name: 'splash', sprite: 'mote', at: T0, count: fx.p.splash * k, emit: 0.04, life: [0.45, 0.7],
      from: { shape: 'disc', r: 0.25 * fx.p.dropSize, at: [0, 0.05] }, dir: UP, spread: 1.1, speed: [2.4, 5.4], gravity: 13, drag: 0.3,
      size: [0.08 * fx.p.dropSize, 0.15 * fx.p.dropSize], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]),
      color: ['accent', 'primary', 'core', 'secondary'], glow: 0.8,
    });
    fx.light({ name: 'glow', at: T0, dur: 0.5, pos: [0, 0.4], color: 'accent', intensity: keys([0, 0], [0.12, 1.1], [1, 0]), radius: 2.5 * R });
    fx.feel({ at: T0, shake: 0.14 });

    // ---- the pool: it opens from the landing spot to its full size, holds, pulls back into a dot and is gone
    const poolEnd = TOTAL - 0.05;
    const poolLen = poolEnd - T0;
    fx.shape(inkPool, {
      name: 'pool', at: T0, dur: poolLen, space: 'ground', size: 1.3 * R,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.3,
      p: {
        radius: (u) => {
          const t = T0 + u * poolLen;
          const open = 0.04 + 0.96 * ease.outCubic(clamp01((t - T0) / SPREAD));
          const pull = ease.inOut(clamp01((t - (T0 + SETTLE)) / 0.55));
          const gone = 1 - ease.in(clamp01((t - (poolEnd - 0.12)) / 0.12));
          return POOL * open * (1 - pull * (1 - DOT)) * gone;
        },
        lobes,
        wobble: 0.07,
        rim: 0.1 * fx.p.rim,
        sheen: flat ? 0.6 : 1,
      },
    });

    // ---- ripples: rings of ink leave the middle one after another and thin away past the pool's edge
    for (let i = 0; i < nRipples; i += 1) {
      const role = i % 2 === 0 ? 'primary' : 'accent';
      const start = T0 + 0.06 + i * 0.13;
      if (flat) {
        fx.shape(solidRing, {
          name: 'ripples', at: start, dur: 0.8, space: 'ground', size: 1.3 * R, color: role, color2: 'core', color3: 'secondary', glow: 0,
          p: {
            radius: (u) => 0.1 + 0.88 * ease.outCubic(u),
            width: (u) => 0.075 * chunk * (1 - ease.in(u)),
          },
        });
      } else {
        fx.shape(ring, {
          name: 'ripples', at: start, dur: 0.8, space: 'ground', size: 1.3 * R, color: role, color2: 'core', color3: 'secondary', glow: 0.7,
          alpha: keys([0, 0], [0.12, 0.75], [1, 0]),
          p: { radius: (u) => 0.1 + 0.88 * ease.outCubic(u), width: (u) => 0.07 - 0.05 * u, bloom: 0.6 },
        });
      }
    }

    // ---- the figure: it rises out of the pool as the ripples spread, stands whole, then lifts away as light
    const figStart = T0 + 0.3;
    const figEnd = T0 + SETTLE + 0.33;
    const figLen = figEnd - figStart;
    const H = 1.4 * fx.p.figureHeight;
    const holdUntil = figEnd - 0.3;
    fx.shape(inkFigure, {
      name: 'figure', at: figStart, dur: figLen, pos: [0, 0.8 * H], size: [0.9 * H, H],
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.4,
      alpha: (u) => 1 - ease.in(clamp01((figStart + u * figLen - holdUntil) / 0.3)),
      p: {
        sink: (u) => 1.75 * (1 - ease.outCubic(clamp01((u * figLen) / 0.65))),
        build: 1,
      },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'glow', at: figStart + 0.1, dur: figLen - 0.1, pos: [0, 0.55 * H], size: [0.9 * H, 1.1 * H], color: 'primary', color2: 'core', glow: 1,
        alpha: keys([0, 0], [0.3, 0.3], [0.7, 0.3], [1, 0]), p: { power: 1.7 },
      });
    }
    fx.sprites({
      name: 'motes', sprite: 'mote', at: holdUntil, count: 12 * k * fx.p.figureHeight, emit: 0.2, life: [0.3, 0.5],
      from: { shape: 'box', w: 0.7 * H, h: 1.4 * H, at: [0, 0.8 * H] }, dir: UP, spread: 0.6, speed: [0.4, 1.3], gravity: -1.4, drag: 0.8,
      size: [0.06, 0.11], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['core', 'accent', 'primary', 'secondary'], glow: 1,
    });
    fx.signal('arrived', holdUntil);

    fx.sound('whoosh', { volume: 0.35 });
    fx.sound('pop', { at: T0, volume: 0.8 });
    fx.sound('rise', { at: figStart, volume: 0.5 });
    fx.sound('sparkle', { at: holdUntil, volume: 0.45 });
  },
});
