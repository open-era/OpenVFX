import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { wedgeLetters, wedgeStrip } from '../../shapes/energy-wedge.ts';

/** Seconds the whole play lasts. */
const DURATION = 2.6;
/** Seconds before the wedge enters, and the moment the letters start to leave. */
const START = 0.1;
const LEAVE = 2.2;
/** The letters have closed to nothing by then, a little before the end, so no sliver is held in a stepped style. */
const GONE = 2.48;
/** Half-height of the quad that holds the headline, in units at a size of 1; letters are 0.55 of it. */
const QH = 1.1;
/** Width of a letter's cell in units at a size of 1, and the margin round the row. */
const PITCH = 0.95;
const MARGIN = 0.8;

export default defineEffect({
  id: 'energy.typography',
  title: 'Wedge-wipe lettering',
  category: 'energy',
  kind: 'sweep',
  objects: [],
  use: 'A headline, level title or announcement slides into view behind a slanted wedge that sweeps across the line, each letter sharpening into focus as the wedge passes. Play it at the middle of the screen or the spot the title belongs.',
  find: {
    en: ['wedge wipe', 'title reveal', 'headline reveal', 'kinetic typography', 'lettering', 'level title', 'wipe reveal', 'text reveal', 'banner'],
    zh: ['楔形擦除', '标题显现', '动态字体', '文字揭示', '关卡标题', '横幅'],
  },
  events: ['level.start', 'level.complete', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 3.5,
  // Nine letters at 1.5 times the size, with the wedge at its widest.
  extentMax: 7.6,
  params: {
    slant: { default: 25, min: -55, max: 55, about: 'Angle of the wipe in degrees: 0 sweeps straight across, positive leans the wedge forward at the top, negative back.' },
    softness: { default: 1, min: 0.2, max: 2, about: 'Edge softness: how blurred a letter is before it focuses, how soft the wedge is, and how broad its hot edge.' },
    wipeTime: { default: 0.8, min: 0.45, max: 1.3, about: 'Seconds the wedge takes to cross the line; the headline then holds until it leaves, so a slower wipe holds for less.' },
    letters: { default: 6, min: 3, max: 9, about: 'Letters in the headline. Rounded to a whole number.' },
    weight: { default: 1, min: 0.7, max: 1.4, about: 'Boldness of the strokes, as a share of the usual weight.' },
    wedge: { default: 0.9, min: 0.4, max: 1.8, about: 'Length of the wedge along the wipe, in units.' },
    drop: { default: 0.3, min: 0, max: 0.6, about: 'How far each letter rises into place as it focuses, as a share of the letter height; 0 for none.' },
    size: { default: 1, min: 0.7, max: 1.5, about: 'Size of the headline, as a share of the usual size.' },
    sparks: { default: 5, min: 2, max: 10, about: 'Sparks that snap off each letter as it focuses.' },
  },
  variants: {
    stencil: {
      about: 'A hard, fast stencil: a steep narrow wedge, razor edges, heavy letters and a sharp wipe.',
      params: { slant: 40, softness: 0.2, wipeTime: 0.5, weight: 1.35, wedge: 0.5, drop: 0 },
    },
    lazy: {
      about: 'A slow, soft sunrise of lettering: a broad blurry wedge, a long wipe and letters that float up.',
      params: { softness: 1.9, wipeTime: 1.25, wedge: 1.7, drop: 0.55, slant: 8 }, colors: ['#ffb36b', '#ff6a3d', '#fff0d0', '#ffd9a0'],
    },
    arcade: {
      about: 'A loud arcade title: a steep wedge, lots of sparks and a jolt on every reveal.',
      params: { slant: -40, sparks: 10, weight: 1.2, wedge: 1.2 }, colors: ['#ffe14a', '#ff3d7a', '#3df0ff', '#ffffff'], shake: 1.5,
    },
    quiet: {
      about: 'A calm lower-third: a short, light headline with no sparks or glow, wiped across gently.',
      params: { letters: 4, weight: 0.8, sparks: 2, size: 0.8, slant: 12 }, parts: { sparks: { off: true }, glow: { off: true } },
    },
    gilded: {
      about: 'A broad warm beam sweeps straight across the line and picks out gilded gold lettering that sits still, like a flashlight finding an inscription in the dark.',
      params: { slant: 0, softness: 2, wipeTime: 1.2, wedge: 1.8, drop: 0, weight: 1.15, sparks: 2 },
      colors: ['#ffc125', '#b9781a', '#ffd97a', '#fff6d8'],
      glow: 1.8,
      parts: { wedge: { brightness: 0.72 } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const N = Math.round(fx.p.letters);
    const size = fx.p.size;
    const slant = (fx.p.slant * Math.PI) / 180;
    const W = fx.p.wedge / (QH * size);              // the wedge's length in the quad's own units (p)
    const focus = 0.7;
    // The quad is as wide as the headline; ASPECT is its width over its height.
    const hh = QH * size;
    const hw = ((N * PITCH + MARGIN) * size) / 2;
    const aspect = hw / hh;
    const ax = 0.9 * aspect;
    const cw = (2 * ax) / N;
    // How far the wedge's leading edge travels: from clear of the quad on one side to clear of it on the other.
    const reach = aspect * Math.abs(Math.cos(slant)) + 0.97 * Math.abs(Math.sin(slant));
    const sMin = -reach - 0.02;
    const sMax = reach + W + focus + 0.05;
    const T = fx.p.wipeTime;
    const frontAtTime = (t: number): number => {
      const e = ease.smooth(Math.min(1, Math.max(0, (t - START) / T)));
      return sMin + (sMax - sMin) * e;
    };
    const front = (u: number): number => frontAtTime(u * DURATION);
    // The letters leave by closing up to a line, solid, so a flat style shows no ghost.
    const squash = (u: number): number => {
      const t = u * DURATION;
      return t < LEAVE ? 1 : Math.max(0, 1 - ease.in(Math.min(1, (t - LEAVE) / (GONE - LEAVE))));
    };
    const quad = [hw, (u: number): number => hh * squash(u)] as const;
    const frame = { front, width: W, slant };
    const sx = 0.07 * (flat ? chunk : 1);
    const sy = -0.09 * (flat ? chunk : 1);

    // The drop shadow under the lettering, then the lettering, then the wedge over its first edge.
    const lettering = {
      ...frame, focus, cols: N, weight: fx.p.weight * Math.sqrt(chunk), drop: fx.p.drop, soft: fx.p.softness, flat: flat ? 1 : 0, sx, sy,
    };
    fx.shape(wedgeLetters, {
      name: 'shadow', size: quad, color: 'primary', color2: 'core', color3: 'accent', glow: 0, p: { ...lettering, mode: 0 },
    });
    fx.shape(wedgeLetters, {
      name: 'letters', size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.15, p: { ...lettering, mode: 1 },
    });
    fx.shape(wedgeStrip, {
      name: 'wedge', size: quad, color: 'accent', color2: 'core', color3: 'primary', glow: 0.6,
      p: { ...frame, taper: 0.22, edge: 0.12 * fx.p.softness * chunk, soft: fx.p.softness },
    });

    // A soft light behind the headline while it stands, in soft styles only.
    if (soft) {
      fx.shape(glow, {
        name: 'glow', size: [hw * 0.95, (u: number) => hh * 1.2 * squash(u)], color: 'accent', color2: 'core', glow: 1,
        alpha: (u) => 0.3 * ease.smooth(Math.min(1, Math.max(0, (u * DURATION - START - T * 0.5) / 0.4))) * squash(u), p: { radius: 1, power: 1.8 },
      });
    }
    fx.light({
      name: 'light', pos: [0, 0], color: 'accent', radius: hw * 0.9 + 1,
      intensity: (u) => 0.9 * bump(0.45)(Math.min(1, Math.max(0, (u * DURATION - START) / (T + 0.6)))) * squash(u),
    });

    // Sparks snap off each letter at the moment the wedge has passed it and it begins to focus.
    const dirX = Math.cos(slant);
    const timeOf = (s: number): number => {
      // First moment the leading edge is far enough past point s for it to be half focused.
      let lo = START;
      let hi = START + T;
      const need = s + W + 0.5 * focus;
      for (let i = 0; i < 20; i += 1) {
        const mid = (lo + hi) / 2;
        if (frontAtTime(mid) >= need) hi = mid; else lo = mid;
      }
      return hi;
    };
    for (let i = 0; i < N; i += 1) {
      const cx = -ax + (i + 0.5) * cw;
      const t = timeOf(cx * dirX);
      fx.sprites({
        name: 'sparks', sprite: 'spark', count: fx.p.sparks * n, at: Math.min(t, DURATION - 0.6), emit: 0.06, life: [0.25, 0.5],
        from: { shape: 'box', w: 0.3 * hh, h: 0.8 * hh, at: [cx * hh, 0] }, spread: 3.2, speed: [1.5 * size, 4.5 * size], drag: 3.5,
        size: [0.05, 0.1], aspect: [1.5, 3.5], sizeOver: keys([0, 0], [0.12, 1], [1, 0]), alphaOver: flat ? undefined : fade(0.05, 0.5),
        color: ['core', 'accent', 'primary'], glow: 1,
      });
    }

    fx.feel({ at: START + T * 0.5, shake: 0.06 });
    fx.sound('whoosh', { at: START, volume: 0.7 });
    fx.sound('sparkle', { at: START + T, volume: 0.5 });
  },
});
