import { defineEffect, fade, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { clockDial, clockEscapement, tickShadow } from '../../shapes/tech-clockwork.ts';

type Param = 'radius' | 'ticks' | 'teeth' | 'spokes' | 'swing' | 'recoil' | 'shadow' | 'marks' | 'filings';

/**
 * One period. 2 s is a whole number of drawings at both 12 fps (pixel) and 15 fps (toon), and every even number of
 * ticks in it is too up to 12, so the stepped themes tick on exact frames.
 */
const PERIOD = 2;
/** Seconds the ending takes after stop(): the wheel winds down as it shrinks away. */
const RELEASE = 0.5;

/**
 * The ticking escapement. `calm` is the reduced-motion version: the same wheel and anchor, but at one tick every
 * second, with no bounce and no falling filings, so it still ticks without jolting.
 */
function clockwork(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  // The ticks in a period are an even number, so the anchor is on the side it started from when the loop wraps.
  const ticks = calm ? 2 : 2 * Math.round(fx.p.ticks / 2);
  const teeth = Math.round(fx.p.teeth);
  const spokes = Math.round(fx.p.spokes);
  const recoil = calm ? 0 : fx.p.recoil;
  // The quad holds the dial, a little over its edge for the soft light.
  const S = 1.2 * fx.p.radius;
  const shut = { size: ramp(1, 0) };

  // A soft light behind the dial that pulses at each release.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'halo', size: S * 1.05, color: 'primary', color2: 'accent', glow: 1, p: { power: 1.8 },
      alpha: (u) => 0.06 + 0.14 * Math.exp(-8 * ((u * ticks) % 1)), close: { ...shut, alpha: ramp(1, 0) },
    });
  }

  fx.shape(clockDial, { name: 'dial', size: S, color: 'secondary', color2: 'primary', color3: 'accent', alpha: 0.92, close: shut, p: { marks: fx.p.marks, ticks, recoil } });
  // The shadow each release throws across the plate.
  fx.shape(tickShadow, { name: 'shadow', size: S, color: 'secondary', color2: 'secondary', alpha: 1, close: shut, p: { ticks, recoil, width: fx.p.shadow } });
  fx.shape(clockEscapement, {
    name: 'wheel', size: S, color: 'primary', color2: 'accent', color3: 'core', close: shut,
    p: { ticks, teeth, spokes, swing: calm ? 0.2 : fx.p.swing, recoil },
  });

  // Brass filings shaken loose and falling off the wheel's rim. Lives of 1 s divide the 2 s period.
  if (fx.p.filings >= 1 && !calm) {
    fx.sprites({
      name: 'filings', sprite: 'mote', rate: fx.p.filings * n, life: [0.5, 1], from: { shape: 'ring', r: 0.55 * S, at: [0, -0.2 * S] },
      speed: [0.05, 0.3], drag: 2, gravity: 1.2, size: [0.035, 0.06], alphaOver: fade(0.1, 0.5),
      color: ['core', 'primary', 'accent'], glow: 0.5, close: { size: ramp(1, 0) },
    });
  }

  fx.sound('hit', { loop: true, volume: 0.25 });
}

export default defineEffect({
  id: 'tech.clockpunk',
  title: 'Ticking escapement',
  category: 'tech',
  kind: 'orbit',
  objects: ['dial', 'wheel'],
  use: 'A clockwork mechanism is running: a countdown, a bomb timer, an ancient machine or a puzzle engine. Place it on the mechanism and stop it when the timer ends.',
  find: {
    en: ['clockwork', 'escapement', 'ticking clock', 'clockpunk', 'gear', 'countdown', 'timer', 'steampunk', 'pallet', 'crown wheel'],
    zh: ['发条', '擒纵机构', '齿轮', '滴答', '倒计时', '蒸汽朋克'],
  },
  events: ['charge.gather', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.6,
  extentMax: 3.4,
  elemental: true,
  params: {
    radius: { default: 1, min: 0.5, max: 2.2, about: 'Size of the dial in units at 1: 1 is a dial about two characters across.' },
    ticks: { default: 6, min: 2, max: 12, about: 'Ticks in each two seconds: 2 a slow grandfather beat, 12 a fast watch. Rounded to an even whole number, so the anchor always comes back to where it began.' },
    teeth: { default: 14, min: 8, max: 24, about: 'Teeth on the crown wheel; rounded to a whole number.' },
    spokes: { default: 5, min: 3, max: 8, about: 'Spokes in the wheel; rounded to a whole number.' },
    swing: { default: 0.3, min: 0.1, max: 0.6, about: 'How far the anchor rocks to each side of centre, in radians.' },
    recoil: { default: 0.5, min: 0, max: 1, about: 'How hard each snap bounces: 0 a smooth step, 1 a clattering rebound.' },
    shadow: { default: 1, min: 0.4, max: 2.5, about: 'Width of the shadow each release throws across the dial, as a multiple of the usual.' },
    marks: { default: 12, min: 4, max: 24, about: 'Marks round the edge of the dial; rounded to a whole number.' },
    filings: { default: 8, min: 0, max: 24, about: 'Brass filings shaken off the wheel each second; 0 for none.' },
  },
  variants: {
    grandfather: {
      about: 'A slow grandfather clock: a wide, heavy tick every second and a broad, long shadow.',
      colors: ['#c9953a', '#6b4a1e', '#ffe1a0'], params: { ticks: 2, swing: 0.5, teeth: 20, shadow: 2, recoil: 0.8 },
    },
    watch: {
      about: 'A fine pocket watch: a tiny, fast, many-toothed wheel with a hairline shadow and no filings.',
      scale: 0.6, params: { ticks: 12, teeth: 24, spokes: 6, marks: 24, shadow: 0.5, recoil: 0.2 }, parts: { filings: { off: true } },
    },
    verdigris: {
      about: 'An old green-copper machine: a rattling, loose-jointed beat that sheds filings.',
      colors: ['#4fbf9a', '#2a6b66', '#e8fff0'], params: { recoil: 1, filings: 22, spokes: 3, swing: 0.45 },
    },
    bomb: {
      about: 'A countdown bomb: a red, quick tick with a sharp, wide shadow and no dial marks.',
      colors: ['#ff3b30', '#7a0f0f', '#ffd9a0'], params: { ticks: 10, shadow: 2.2, marks: 4, swing: 0.2 }, parts: { filings: { off: true } },
    },
    ratchet: {
      about: 'A steel toothed wheel that clicks and rattles sharply: many teeth, a hard snap and filings jumping loose.',
      colors: ['#b9c7d6', '#465262', '#f4f9ff'], params: { ticks: 8, teeth: 24, spokes: 8, swing: 0.4, recoil: 1, shadow: 1.2, marks: 20, filings: 18 },
    },
  },
  source: 'clockpunk/pallet-heartbeat',
  build(fx) {
    clockwork(fx, false);
  },
  reduced(fx) {
    clockwork(fx, true);
  },
});
