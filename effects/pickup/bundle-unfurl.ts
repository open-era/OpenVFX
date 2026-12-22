import { defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { bundleJewel, bundleWrap } from '../../shapes/bundle-unfurl.ts';

const phase = (u: number, start: number, span: number) => ease.smooth(Math.max(0, Math.min(1, (u - start) / span)));

function wrapMotion(motion: number) {
  return function build(fx: Fx) {
    const { radius, wobble, turns, release, reach, curl, bow, gem, sparks } = fx.p as
      Record<'radius' | 'wobble' | 'turns' | 'release' | 'reach' | 'curl' | 'bow' | 'gem' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity);
    const lean = fx.rand.range(-0.10, 0.10);
    const twist = fx.rand.range(-0.5, 0.5);
    const r = k * radius;
    const open = (u: number) => phase(u, release, 0.34);
    const loose = (u: number) => phase(u, release - 0.055, 0.27);
    const rock = (u: number) => (1 - phase(u, release - 0.06, 0.20)) * motion *
      (lean + wobble * Math.sin(turns * 6.283 * u / release + twist) * (0.55 + 0.45 * phase(u, 0, 0.24)));
    const scale = (u: number) => r * (0.66 + 0.34 * phase(u, 0, 0.095)) * (1 - phase(u, 0.73, 0.225));
    // Pivot around the bottom of the parcel, rather than around its centre of mass.
    const local = (x: number, y: number, u: number): Vec2 => {
      const a = rock(u), c = Math.cos(a), s = Math.sin(a), b = scale(u);
      return [b * (x*c - (y+0.64)*s), b * ((y+0.64)*c + x*s - 0.64)];
    };
    const reveal = (u: number) => phase(u, release + 0.09, 0.23);
    const lift = (u: number) => reveal(u) * (0.67 + motion * 0.14 * Math.sin(phase(u, release + 0.16, 0.31) * Math.PI));
    fx.shape(bundleJewel, {
      name: 'jewel', color: 'accent', color2: 'secondary', color3: 'core', glow: 0.18,
      pos: u => [0, r * (lift(u) - 0.12) * (1 - phase(u, 0.81, 0.155))],
      size: u => r * gem * reveal(u) * (1 - phase(u, 0.81, 0.155)),
      rot: u => motion * (twist - 0.25) * (1 - reveal(u)),
      p: { glint: u => -1.3 + 2.6 * phase(u, release + 0.27, 0.23) },
    });
    fx.shape(bundleWrap, {
      name: 'cloth', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      pos: u => local(0, 0, u), rot: rock,
      size: [u => scale(u) * (1 + (reach - 1)*open(u)), u => scale(u) * (1 + 0.14 * motion * Math.sin(Math.PI*open(u)))],
      p: { open, bias: u => 0.18*Math.sin(Math.PI*open(u)), weave: fx.rand.range(5.4, 6.8),
        curl: u => curl * motion * Math.sin(Math.PI*open(u)) },
    });

    // The free end of each loop runs out first; the knot then separates into two waving ties.
    for (const side of [-1, 1]) {
      const path = (s: number, u: number): Vec2 => {
        const t = loose(u), f = phase(u, release - 0.06 + 0.10*(1-s), 0.235);
        const angle = 6.283 * s;
        const loopX = bow * (0.25 - 0.245 * Math.cos(angle));
        const loopY = 0.53 + 0.53 * loopX + bow * 0.112 * Math.sin(angle);
        const freeX = 0.05 + (0.16 + 0.78*s) * reach * (s + (1-s)*open(u));
        const freeY = 0.54 - (0.88 + 0.12*s) * open(u) + motion * 0.34*s * Math.sin(7*s - 6*t + side*0.55);
        return local(side * ((1-f)*loopX + f*freeX), loopY*(1-f) + freeY*f, u);
      };
      const tieEnd = release + 0.335, tailEnd = release + 0.19;
      fx.ribbon({ name: 'ties', dur: tieEnd * fx.duration, path: (s, u) => path(s, u * tieEnd),
        segments: 30, color: ['secondary', 'accent', 'core', 'accent'],
        width: u => scale(u * tieEnd) * 0.125 * bow * (1 - phase(u * tieEnd, release + 0.20, 0.135)),
        taper: s => 0.79 + 0.25*Math.sin(Math.PI*s), glow: 0.08 });
      fx.ribbon({ name: 'tails', dur: tailEnd * fx.duration, segments: 14, color: ['accent', 'secondary', 'accent'],
        width: u => scale(u * tailEnd) * 0.14 * bow * (1 - phase(u * tailEnd, release, 0.19)), taper: s => 0.82 + 0.28*s,
        path: (s, u) => {
          const t = u * tailEnd;
          return local(side * s * (bow * 0.30 + loose(t)*0.48),
            0.52 - s * bow * (0.63 + side * 0.10) + 0.15 * s * loose(t), t);
        }, glow: 0 });
    }
    fx.shape(disc, { name: 'ties', pos: u => local(0, 0.53, u),
      size: u => scale(u) * 0.19 * bow * (1 - phase(u, release - 0.04, 0.13)),
      color: 'accent', color2: 'core', p: { hole: -0.15, bloom: 0 }, glow: 0.08 });
    const at = (release + 0.185) * fx.duration;
    fx.sprites({ name: 'glints', sprite: 'spark', at, count: sparks * fx.intensity, emit: 0.09,
      from: { shape: 'ring', r: 0.47*r, at: [0, 0.43*r] }, speed: [1.1*r*motion, 2.9*r*motion], drag: 2.7,
      gravity: 2.1*r*motion, life: [0.28, 0.52], size: [0.04*r, 0.085*r], aspect: [1.3, 2.2],
      sizeOver: u => 1 - u*u, color: ['core', 'accent', 'primary'], glow: 0.65 });
    fx.sound('hit', { at: release * fx.duration, pitch: 1.6, volume: 0.18 });
    fx.sound('pop', { at, pitch: 1.24, volume: 0.52 });
    fx.signal('reveal', at);
  };
}

export default defineEffect({
  id: 'pickup.bundle-unfurl', title: 'Wrapped bundle wobbling and unfurling', category: 'pickup',
  use: 'Play at the centre of a mystery pickup to rock a tied parcel, loosen its bow and unfold the cloth around a jewel.',
  find: {
    en: ['wrapped bundle wobbling and unfurling', 'untie cloth parcel', 'shaking gift unwrap', 'loosen bow', 'unfold bundle to reveal gem'],
    zh: ['包袱摇晃后展开', '解开布包', '拆开礼物', '蝴蝶结松开', '包裹展开露出宝石'],
  },
  events: ['pickup.item', 'pickup.gem'], timing: 'once', duration: 2.2, extent: 1.84, extentMax: 2.62,
  kind: 'peel', objects: ['jewel', 'cloth', 'ties', 'tails'],
  params: {
    radius: { default: 1, min: 0.75, max: 1.22, about: 'Half size of the closed parcel including its knot.' },
    wobble: { default: 0.30, min: 0.08, max: 0.48, about: 'Angle in radians of the rocking motion before the knot slips.' },
    turns: { default: 2.2, min: 1, max: 3, about: 'Number of side to side swings before opening.' },
    release: { default: 0.36, min: 0.25, max: 0.43, about: 'Fraction of the play spent rocking before the cloth opens.' },
    reach: { default: 1.72, min: 1.3, max: 2.05, about: 'Spread of the two hems relative to the tied bundle.' },
    curl: { default: 0.96, min: 0.24, max: 1.38, about: 'Height of the travelling fold thrown up by the hems.' },
    bow: { default: 1, min: 0.74, max: 1.25, about: 'Scale of the loops, ties and knot.' },
    gem: { default: 0.53, min: 0.34, max: 0.7, about: 'Radius of the stone that emerges from the cloth.' },
    sparks: { default: 14, min: 6, max: 26, about: 'Number of glints released as the jewel appears.' },
  },
  variants: {
    velvet: { about: 'A heavy plum wrap with a wide gold bow opens slowly for a rare reward.',
      colors: ['#b04582', '#482559', '#ffc452', '#fff4d2'], speed: 0.82, params: { bow: 1.24, wobble: 0.16, gem: 0.68, turns: 1.25 } },
    pocket: { about: 'A tiny green pouch shakes loose in a hurry for a common drop.',
      colors: ['#64d497', '#116065', '#ffe4a1'], scale: 0.76, speed: 1.3, params: { reach: 1.36, release: 0.26, sparks: 7, bow: 0.79 } },
    festival: { about: 'A lively red parcel shakes hard and flings its hems wide in a shower of glints.',
      colors: ['#f84950', '#8b193b', '#ffce4a', '#fffbd5'], params: { wobble: 0.45, turns: 2.8, reach: 2.02, curl: 1.32, sparks: 25 } },
    starSpray: { about: 'A deep indigo parcel slips its knot loose and throws a dense spray of tiny golden stars from the opening cloth.',
      colors: ['#3d55c9', '#161d55', '#ffd75e', '#fffbe0'], speed: 1.06, density: 1.7, particleSize: 1.9, glow: 1.8,
      shapes: { spark: 'star' },
      parts: { jewel: { off: true }, glints: { colors: ['#fffbe0', '#ffd75e', '#ffb43c'] } },
      params: { gem: 0.34, sparks: 26, release: 0.30, bow: 0.95, wobble: 0.24, turns: 1.9, reach: 1.55, curl: 0.72 } },
    hairBow: { about: 'A standalone bright red satin hair bow rocks gently and unties itself, its loops slipping loose into two drifting tails.',
      colors: ['#ff3030', '#9e0d20', '#ff3d30', '#ff8a78'], speed: 0.86, scale: 1.38,
      parts: { cloth: { off: true }, jewel: { off: true }, glints: { off: true },
        ties: { speed: 0.695 }, tails: { speed: 0.55 } },
      params: { bow: 1.24, wobble: 0.28, turns: 1.4, reach: 1.3, curl: 0.5 } },
  },
  build: wrapMotion(1), reduced: wrapMotion(0.16),
});
