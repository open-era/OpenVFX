import { defineEffect, ease, keys, pulse, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

/** One slow turn. 2 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 2;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.6;
/** Seconds the arms take to wind up from standing still. */
const ATTACK = 0.4;
const TAU = Math.PI * 2;

/**
 * The three arcs each arm leaves, from the fingertip in to the wrist. `at` is where on the arm (a share of the reach)
 * the arc rides, `hang` how long it hangs behind the arm (the wrist longest, the fingertip shortest, so the arcs fade
 * from the outer tips inward) and `shut` the share of the release it takes to close up: the fingertips go first and
 * only the wrists are still glowing at the end.
 */
const RINGS = [
  { part: 'fingertips', at: 1, hang: 0.55, shut: 0.55, wide: 0.125 },
  { part: 'hands', at: 0.7, hang: 0.8, shut: 0.78, wide: 0.14 },
  { part: 'wrists', at: 0.42, hang: 1, shut: 1, wide: 0.18 },
] as const;

export default defineEffect({
  id: 'light.dance',
  title: 'Dance',
  category: 'light',
  kind: 'trail',
  objects: [],
  use: 'A character spins or dances and the motion should stay visible. Play it on the dancer and stop it when the dance ends; each arm leaves glowing arcs that hang and fade from the fingertips inward.',
  find: {
    en: ['dance', 'pirouette', 'spin', 'ribbon trail', 'light trails', 'choreography', 'whirl', 'arm trails', 'twirl'],
    zh: ['舞蹈', '旋转', '光带', '飘带', '光轨', '转圈', '舞姿'],
  },
  events: ['buff.speed', 'invincible'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.9,
  // The sway pushes the arcs out past the reach, and a wide ribbon at the largest reach adds its own half width.
  extentMax: 3.4,
  source: 'dance/pivot-ribbon',
  params: {
    reach: { default: 1.4, min: 0.8, max: 2.2, about: 'How far the fingertips reach from the dancer, in units; the hands and wrists keep their share of it.' },
    arms: { default: 2, min: 1, max: 4, about: 'Arms that sweep, spread evenly round the turn. Rounded to a whole number.' },
    spin: {
      default: 1, min: -3, max: 3,
      about: 'Whole turns the dancer makes in each breath of two seconds; negative turns the other way, 0 holds the arms still. Rounded to a whole number so the loop has no jump.',
    },
    trail: { default: 1, min: 0.4, max: 1.6, about: 'How long the arcs hang behind each arm: 0.4 a short flick, 1.6 most of a turn.' },
    width: { default: 1, min: 0.5, max: 2, about: 'Thickness of the glowing arcs, as a share of the usual width.' },
    fade: { default: 1.2, min: 0.5, max: 3, about: 'How fast an arc thins toward its old end: 0.5 stays full for long, 3 is a sharp comet.' },
    grade: { default: 0.5, min: 0, max: 1, about: 'How much shorter the outer arcs hang than the inner ones: 0 all alike, 1 the fingertips barely trail and the wrists hang longest.' },
    sway: { default: 0.15, min: 0, max: 0.5, about: 'How much the old end of each arc ripples in and out like silk; 0 keeps every arc a clean circle.' },
    dust: { default: 10, min: 0, max: 30, about: 'Specks of light drifting round the fingertips each second; 0 for none.' },
  },
  variants: {
    silk: {
      about: 'Slow silk: long, thin arcs that ripple, hung from one pair of arms.',
      colors: ['#ff6fb5', '#8a5cff', '#ffe27a'], params: { trail: 1.6, width: 0.6, sway: 0.45, fade: 0.7, dust: 4 },
    },
    whirl: {
      about: 'A fast spin: four arms turning three times a breath, each with a short bright arc.',
      params: { arms: 4, spin: 3, trail: 0.5, grade: 0.2, reach: 1.6 },
    },
    ember: {
      about: 'A fire dance: orange arcs shedding plenty of sparks from a smaller circle.',
      colors: ['#ff7a1a', '#ff3b00', '#ffd23f'], params: { dust: 30, grade: 1, reach: 1, sway: 0.3 }, shapes: { mote: 'diamond' },
    },
    bracelets: {
      about: 'Only the wrists glow: thick bands trailing round a pair of quiet arms.',
      colors: ['#5ff2ff', '#2a7bff', '#d6fbff'], params: { width: 1.7, trail: 1.3, dust: 0 }, parts: { fingertips: { off: true }, hands: { off: true }, arms: { opacity: 0.4 } },
    },
    concentricTrails: {
      about: 'Three concentric light trails rotate around an open center, each with two bright tips and tapering tails.',
      speed: 0.8, colors: ['#22dcff', '#8754ff', '#8affda'],
      params: { arms: 2, reach: 1.6, spin: 1, trail: 1.3, width: 1.15, fade: 0.7, grade: 0.35, sway: 0, dust: 0 },
      parts: { arms: { off: true }, pivot: { off: true } },
    },
    cloakSwirl: {
      about: 'A swirling cloak leaves a broad violet light trail with a rippling turquoise hem.',
      colors: ['#9660ff', '#5138cb', '#56ffed'], scale: 1.55, speed: 1.2, glow: 0.75,
      params: { arms: 1, reach: 0.85, trail: 1.55, width: 2, fade: 0.5, grade: 0.3, sway: 0.23, dust: 0 },
      parts: { arms: { off: true }, pivot: { off: true }, fingertips: { size: 1.85 }, hands: { size: 2.5 }, wrists: { size: 1.2 } },
    },
    mini: {
      about: 'A small dancer: the whole turn at half size, half speed and with fewer specks.',
      scale: 0.7, speed: 0.6, colors: ['#ff4f9a', '#6a2bff', '#ff9d00'], params: { dust: 5 },
    },
    parachuteRim: {
      about: 'Two long hand trails chase each other around one broad, gently billowing rim.',
      colors: ['#ffd166', '#ff6b6b', '#4ecdc4'], stretch: [1.25, 0.82], glow: 1.15,
      params: { arms: 2, reach: 1.7, trail: 1.55, width: 2, fade: 0.5, grade: 0, sway: 0.1, dust: 12 },
      parts: {
        arms: { off: true }, pivot: { off: true }, hands: { off: true },
        fingertips: { size: 1.7 }, wrists: { size: 0.28, opacity: 0.22 },
      },
    },
  },
  build(fx) {
    const R = fx.p.reach;
    const arms = Math.max(1, Math.round(fx.p.arms));
    const turns = Math.round(fx.p.spin);
    const sign = turns < 0 ? -1 : 1;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // Angular speed of the arms, radians a second.
    const omega = (TAU * turns) / PERIOD;
    // The head of arm k, at the layer's own time u: the loop turns whole turns a period, so it joins up. The opening
    // is the same motion running into the loop's first instant, so the arc grows from nothing without a jump.
    const head = (k: number, u: number): number => (TAU * k) / arms + TAU * turns * u;
    const winding = (k: number, u: number): number => (TAU * k) / arms + omega * ATTACK * (u - 1);

    // A part given colours of its own shows its first colour wherever it would paint the hot core, which one colour
    // makes nearly white. The hot end of an arc is the core in soft light.
    const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');
    const hue: Record<string, Role> = { fingertips: 'accent', hands: 'primary', wrists: 'secondary' };
    const tint = (part: string): Role | readonly Role[] => {
      const r = hue[part] ?? 'primary';
      if (flat) return r;
      return [r === 'secondary' ? 'primary' : 'secondary', r, hot(part)];
    };

    // Arcs. The widths grow a little with the theme's chunk so a flat style keeps a solid band, and a pixel style never
    // goes under two art pixels.
    const body = 1 + 0.35 * (chunk - 1);
    const thick = (wide: number): number => Math.max(wide * fx.p.width * body, pix ? 0.12 : 0);
    // The reach one arc covers behind its head, in radians, kept inside one turn.
    const span = (hang: number): number => Math.min(5.6, 2.3 * fx.p.trail * (1 - fx.p.grade * (1 - hang)));
    const taper = (s: number): number => s ** fx.p.fade;

    RINGS.forEach((ring, i) => {
      const L = span(ring.hang);
      // About a quarter of a radian to a segment: a smooth arc, and a ribbon count that stays in the vertex budget.
      const segs = Math.min(24, Math.max(6, Math.ceil(L / 0.25)));
      const rad = R * ring.at;
      // Neighbouring arms ride a hair apart, so a ring of many arms reads as layers and not one smeared band.
      for (let k = 0; k < arms; k++) {
        const rk = rad * (1 - 0.05 * (k % 3));
        const path = (a0: (u: number) => number) => (s: number, u: number): [number, number] => {
          const back = 1 - s;
          const a = a0(u) - sign * L * back;
          const r = rk * (1 + fx.p.sway * back * Math.sin(6.5 * back + i * 1.7 + k));
          return [Math.cos(a) * r, Math.sin(a) * r];
        };
        const paint = tint(ring.part);
        const close = { size: keys([0, 1], [ring.shut, 0]), alpha: keys([0, 1], [ring.shut, 0]) };
        // Standing, then the opening that winds up to its first instant.
        fx.ribbon({
          name: ring.part, at: ATTACK, path: path((u) => head(k, u)), head: 1, tail: 0, width: thick(ring.wide), taper,
          color: paint, alpha: 0.95, glow: 0.9, segments: segs, close,
        });
        fx.ribbon({
          name: ring.part, loop: false, dur: ATTACK, path: path((u) => winding(k, u)), head: 1, tail: (u) => 1 - ease.out(u),
          width: thick(ring.wide), taper, color: paint, alpha: 0.95, glow: 0.9, segments: segs,
        });
      }
    });

    // The arms themselves: a thin spoke from the dancer to each fingertip, so the turn reads as a body turning.
    const spoke = (a0: (u: number) => number, k: number) => (s: number, u: number): [number, number] => {
      const a = a0(u);
      return [Math.cos(a) * R * s, Math.sin(a) * R * s];
    };
    const spokeWidth = Math.max(0.035 * fx.p.width * body, pix ? 0.12 : 0);
    const spokeTaper = (s: number): number => 0.35 + 0.65 * s;
    for (let k = 0; k < arms; k++) {
      fx.ribbon({
        name: 'arms', at: ATTACK, path: spoke((u) => head(k, u), k), head: 1, tail: 0, width: spokeWidth, taper: spokeTaper,
        color: soft ? ['accent', 'primary'] : 'accent', alpha: 0.6, glow: 0.6, segments: 3, close: { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 0]) },
      });
      fx.ribbon({
        name: 'arms', loop: false, dur: ATTACK, path: spoke((u) => winding(k, u), k), head: 1, tail: 0, width: (u) => spokeWidth * Math.min(1, u * 3),
        taper: spokeTaper, color: soft ? ['accent', 'primary'] : 'accent', alpha: 0.6, glow: 0.6, segments: 3,
      });
    }

    // The dancer: a small bright core where the arms meet, over a soft pool of light.
    if (soft) {
      fx.shape(glow, {
        name: 'pivot', size: 0.35 * R + 0.5, color: 'primary', color2: 'core', glow: 1, alpha: 0.35, p: { power: 1.8 }, close: { size: keys([0, 1], [0.6, 0]) },
      });
    }
    fx.shape(disc, {
      name: 'pivot', size: 0.3, color: 'secondary', color2: hot('pivot'), glow: 0.8, p: { radius: 0.75 }, close: { size: keys([0, 1], [0.8, 0]) },
    });

    // Specks of light drifting about the fingertips, turning with the arms, so the air keeps a little of every arc. A
    // stream repeats every longest life, which here is half a period.
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: fx.p.dust * n, life: [0.5, 1], from: { shape: 'ring', r: R * 0.95 }, spread: 0.6, speed: [0.1, 0.5],
      gravity: -0.2, drag: 1, orbit: [omega * 0.8, omega * 1.1], size: [0.05, 0.1], sizeOver: ramp(1, 0, ease.in),
      color: ['accent', 'primary', 'secondary', 'core'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
    });

    fx.light({ name: 'light', pos: [0, 0], color: 'primary', intensity: (u) => 0.55 + 0.25 * pulse(1)(u), radius: 2.4 * R + 1 });

    fx.sound('sweep', { volume: 0.7 });
    fx.sound('sparkle', { when: 'stop', volume: 0.4 });
  },
});
