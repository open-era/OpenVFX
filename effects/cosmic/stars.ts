import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Particle } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { gasPillar, hazeCloud } from '../../shapes/cosmic-stars.ts';

/** Half the side of the square the haze and the pillar are drawn in, in units. */
const S = 2.3;
/** The whole play, in seconds. The pillar is gone at END, the last sparks and the star's glow a little after. */
const DURATION = 3.2;
const END = 2.7;
const BUILD = 0.5;

/** A curve written in the effect's own seconds, for a layer that starts at `at` and runs for `dur`. */
/** A curve through points given in seconds, read at a time in seconds. */
const track = (...pts: readonly (readonly [number, number])[]) => {
  const k = keys(...pts.map(([x, y]) => [x / DURATION, y] as const));
  return (s: number): number => k(s / DURATION);
};

const secs = (at: number, dur: number, f: (s: number) => number) => (u: number): number => f(at + u * dur);

export default defineEffect({
  id: 'cosmic.stars',
  title: 'Dust pillar glow',
  category: 'cosmic',
  kind: 'fog',
  objects: ['pillar'],
  use: 'A young star switches on inside a dark pillar of gas, carves a bright rim into it and the column crumbles away: play it where the pillar stands, for a space scene or a creation moment.',
  find: {
    en: ['star birth', 'pillar of gas', 'nebula pillar', 'dust pillar', 'stellar nursery', 'star ignition', 'young star', 'space cloud', 'cosmic dust', 'new star'],
    zh: ['恒星诞生', '尘埃柱', '星云', '气体柱', '新星点亮', '宇宙尘埃', '恒星育婴室'],
  },
  events: ['spawn', 'level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 3.4,
  // The tallest column with the widest light; its dust and winds fly a little past the haze.
  extentMax: 4.4,
  elemental: true,
  params: {
    height: { default: 1.2, min: 0.6, max: 1.7, about: 'How high the pillar\'s tip stands above the centre, in units: a stub or a tall finger.' },
    width: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the pillar, as a share of the usual width.' },
    ignition: { default: 1.2, min: 0.5, max: 2.2, about: 'Reach of the new star\'s light, in units: how big its glow and rays are and how far down the column its light carves and eats.' },
    rim: { default: 1, min: 0.4, max: 2, about: 'Strength and width of the bright rim the star\'s light cuts into the pillar\'s edge.' },
    haze: { default: 0.65, min: 0.3, max: 1.2, about: 'Density of the glowing gas cloud behind the pillar: thin and patchy to thick and bright.' },
    dust: { default: 20, min: 6, max: 44, about: 'How many crumbs of dust break off the column as it comes apart.' },
    ragged: { default: 0.2, min: 0.05, max: 0.5, about: 'How ragged the column\'s edge is: a smooth pillar or one gnawed into knots and fingers.' },
    ignite: { default: 0.7, min: 0.4, max: 1.0, about: 'Seconds the pillar hangs in the haze before the star switches on.' },
    wind: { default: 14, min: 4, max: 30, about: 'How many bright specks the star\'s wind blows off the rim.' },
    drift: { default: 1, min: 0.4, max: 2, about: 'How fast and how far the crumbs of dust drift away.' },
  },
  variants: {
    ember: {
      about: 'A red hydrogen nursery: a deep crimson haze and a pillar lit orange and gold.',
      colors: ['#ff6a3d', '#7a1d2e', '#ffb347', '#fff1d6'],
    },
    oxygen: {
      about: 'A teal oxygen cloud lit by a cold white star, with a thin rim and a clear haze.',
      colors: ['#33e6d0', '#0d4a66', '#9af5ff', '#f2ffff'], params: { haze: 0.5, rim: 0.7 },
    },
    spire: {
      about: 'A tall, thin spire of gas that a strong star scours down fast, with a heavy rim and many specks.',
      params: { height: 1.65, width: 0.65, ignition: 1.8, rim: 1.6, wind: 26, ignite: 0.45 },
    },
    stub: {
      about: 'A short, thick stump in a dense haze, crumbling into a big cloud of dust.',
      params: { height: 0.7, width: 1.4, haze: 1.1, dust: 40, ragged: 0.45, drift: 0.6 },
    },
    slow: {
      about: 'A slow, calm birth for a quiet moment: the same pillar in half speed.',
      speed: 0.55,
    },
  },
  build(fx) {
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const n = fx.intensity;
    const ig = fx.p.ignite;
    const H = fx.p.height;
    const tip = H / S;
    // The star sits just inside the pillar's tip.
    const starY = (tip - 0.1) * S;
    const reach = (fx.p.ignition * 0.9) / S;
    const starR = fx.p.ignition;

    // ---- timeline, in seconds ---------------------------------------------------------------
    // The pillar builds out of dust, hangs, and from the moment the star is lit crumbles faster and faster.
    const erode = (s: number): number => {
      const build = 1 - ease.outCubic(clamp01(s / BUILD));
      const t0 = ig + 0.1;
      const crumble = ease.smooth(clamp01((s - t0) / (END - t0)));
      return Math.max(build, crumble);
    };
    // The star's light: a faint flicker before it ignites, a flare at the moment, then steady, then dimmer.
    const light = (s: number): number => track([0, 0], [ig - 0.3, 0], [ig, 0.35], [ig + 0.12, 1.7], [ig + 0.5, 1], [END - 0.5, 0.7], [DURATION - 0.2, 0], [DURATION, 0])(s);
    // The star's own glow swells earlier than the rim and stays to the end.
    const swell = (s: number): number => track([0, 0], [ig - 0.4, 0], [ig - 0.1, 0.25], [ig + 0.1, 1.35], [ig + 0.5, 1], [END - 0.5, 0.8], [DURATION - 0.15, 0], [DURATION, 0])(s);

    // ---- the haze behind everything: a gas cloud that brightens when the star lights it -----
    const hazeLevel = keys([0, 0], [0.12, 0.7], [(ig + 0.2) / DURATION, 1], [END / DURATION, 0.95], [1, 0]);
    fx.shape(hazeCloud, {
      name: 'haze', dur: DURATION, size: 1.45 * S, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.8,
      alpha: keys([0, 1], [0.97, 1], [1, 0]), p: { cover: (u) => fx.p.haze * (flat ? 0.8 : 0.9) * hazeLevel(u), grain: 2.2, drift: 0.08 },
    });

    // ---- the dark pillar -------------------------------------------------------------------
    const pillar = {
      tip, girth: 0.36 * fx.p.width, rough: fx.p.ragged, reach,
    };
    fx.shape(gasPillar, {
      name: 'pillar', dur: END, size: S, color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      alpha: keys([0, 1], [0.97, 1], [1, 0]),
      p: { ...pillar, mode: 0, erode: secs(0, END, erode), lit: secs(0, END, light) },
    });
    fx.shape(gasPillar, {
      name: 'rim', dur: END, size: S, color: 'secondary', color2: 'primary', color3: 'core', glow: 1,
      alpha: keys([0, 1], [0.97, 1], [1, 0]),
      p: {
        ...pillar, mode: 1, erode: secs(0, END, erode), lit: secs(0, END, light), rimw: 0.09 * fx.p.rim * (flat ? chunk * 0.8 : 1), rim: fx.p.rim, back: soft ? 0.4 : 0.12,
      },
    });

    // ---- the star ------------------------------------------------------------------------
    const starAt = Math.max(0, ig - 0.4);
    const starDur = DURATION - starAt;
    const sw = (k: number) => secs(starAt, starDur, (s) => k * swell(s));
    if (soft) {
      fx.shape(glow, {
        name: 'star', at: starAt, dur: starDur, pos: [0, starY], size: sw(1.1 * starR), color: 'primary', color2: 'core', glow: 1,
        alpha: (u) => 0.6 * clamp01(1 - Math.max(0, u - 0.9) * 10), p: { power: 1.7 },
      });
    }
    fx.shape(burst, {
      name: 'star', at: starAt, dur: starDur, pos: [0, starY], size: sw(0.8 * starR), rot: (u) => 0.25 * u * starDur, color: 'primary', color2: 'core',
      alpha: fall(0.9, ease.in), glow: 0.9, p: { spikes: 4, sharp: 2.2, inner: 0.1, jitter: 0.25, radius: 0.95 },
    });
    fx.shape(disc, {
      name: 'star', at: starAt, dur: starDur, pos: [0, starY], size: sw((0.12 + 0.07 * starR) * Math.sqrt(chunk)), color: 'core', color2: 'core', glow: 1,
      alpha: fall(0.85, ease.in), p: { radius: 0.6, hole: -1, bloom: 0.5 },
    });

    // ---- crumbs of dust breaking off the pillar, lit as they leave -----------------------------
    const crumbT = ig + 0.1;
    const crumbEmit = DURATION - 0.95 - crumbT;
    const darken = (p: Particle): void => {
      const k = 0.28 + 0.72 * Math.max(0, 1 - p.u * 2.2);
      p.rgb[0] *= k;
      p.rgb[1] *= k;
      p.rgb[2] *= k;
    };
    const d = fx.p.drift;
    const place = { shape: 'box' as const, w: 0.5 * fx.p.width, h: 0.5 * H, at: [0, 0.45 * H] as [number, number] };
    fx.sprites({
      name: 'dust', sprite: 'puff', at: crumbT, count: fx.p.dust * 0.7 * n, emit: crumbEmit, life: [0.5, 0.8], from: place,
      speed: [0.5 * d, 1.5 * d], drag: 0.9, size: [0.2, 0.36], sizeOver: keys([0, 0.6], [0.5, 1], [1, 0]), rot: [0, 6.28], spin: [-0.5, 0.5],
      color: ['secondary', 'secondary', 'accent'], alpha: 0.9, alphaOver: pix ? undefined : fall(0.55, ease.in), glow: 0.2, each: darken,
    });
    fx.sprites({
      name: 'dust', sprite: 'shard', at: crumbT, count: fx.p.dust * 0.3 * n, emit: crumbEmit, life: [0.4, 0.7], from: place,
      speed: [0.6 * d, 1.8 * d], drag: 1.2, size: [0.05, 0.1], sizeOver: fall(0.5), rot: [0, 6.28], spin: [-4, 4],
      color: ['accent', 'primary'], alphaOver: pix ? undefined : fall(0.5), glow: 0.8,
    });

    // ---- the star's wind: bright specks blown off the lit rim ------------------------------------
    fx.sprites({
      name: 'wind', sprite: 'spark', at: ig + 0.05, count: fx.p.wind * n, emit: DURATION - 0.95 - ig, life: [0.4, 0.7],
      from: { shape: 'ring', r: 0.25 * fx.p.ignition, at: [0, starY] }, speed: [1.6, 3.6], drag: 1.6, size: [0.05, 0.09], aspect: [2, 4],
      sizeOver: fall(0.4), alphaOver: pix ? undefined : fall(0.5), color: ['core', 'primary', 'accent'], glow: 1,
    });

    fx.light({
      name: 'light', dur: DURATION, pos: [0, starY], color: 'primary', radius: 3 + 1.5 * fx.p.ignition,
      intensity: secs(0, DURATION, (s) => 1.6 * light(s)),
    });

    fx.sound('rise', { volume: 0.5 });
    fx.sound('sparkle', { at: ig, volume: 0.8 });
  },
});
