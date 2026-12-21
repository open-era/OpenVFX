import { defineEffect, ease, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

/** One round of strain. A whole number of frames at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 1;
const RELEASE = 0.6;
const ATTACK = 0.25;
// Seconds the beam that loses takes to snap back into its caster's palm, and the winner's beam to push through.
const SNAP = 0.22;
const SHOVE = 0.4;
// The ball at the clash is a disc drawn at this share of its quad.
const BALL = 0.8;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const fract = (x: number): number => x - Math.floor(x);

export default defineEffect({
  id: 'arcane.spell-duels',
  title: 'Beam standoff',
  category: 'arcane',
  kind: 'pathpulse',
  use: 'Two casters hold beams against each other and neither gives way. Play it centred on the point where the beams meet, with the casters half the reach to either side, and stop it when one yields.',
  find: {
    en: ['beam clash', 'beam lock', 'standoff', 'spell duel', 'twin beams', 'struggle', 'power struggle', 'wizard duel', 'beam struggle', 'clash'],
    zh: ['光束对撞', '法术对决', '光束僵持', '魔法对决', '对峙', '能量对撞'],
  },
  events: ['charge.gather', 'buff.attack'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 4,
  extentMax: 6.6,
  source: 'spell-duels/twin-beam-standoff',
  params: {
    reach: { default: 3.2, min: 1.8, max: 5, about: 'Half the distance between the two casters, in units: how long each beam is.' },
    beamWidth: { default: 0.5, min: 0.15, max: 0.85, about: 'Width of each beam where it meets the other, in units.' },
    strain: { default: 1, min: 0.3, max: 2, about: 'How hard the clash strains: the glow round the meeting point and how fast it pulses.' },
    bow: { default: 0.45, min: 0, max: 1.2, about: 'How far the two beams bow away from the line between the casters as they push; 0 holds them straight.' },
    seams: { default: 3, min: 1, max: 5, about: 'Seams of light crawling along each beam. Rounded to a whole number.' },
    crawl: { default: 1, min: 1, max: 3, about: 'Trips a seam makes along its beam every second. Rounded to a whole number so the loop has no jump.' },
    clash: { default: 0.55, min: 0.3, max: 1.1, about: 'Radius of the ball of light where the beams meet, in units.' },
    sparks: { default: 16, min: 2, max: 40, about: 'Sparks thrown off the meeting point each second.' },
    tremble: { default: 1, min: 0, max: 2.5, about: 'How much the beams shiver under the strain; 0 holds them still.' },
  },
  variants: {
    infernal: {
      about: 'A fire and brimstone duel: red and orange beams, a wider ball and more sparks.',
      colors: ['#ff4a1f', '#ffa21f', '#ffe79a', '#ff2a6a'], params: { clash: 0.85, sparks: 32, strain: 1.6 },
    },
    frost: {
      about: 'A cold, steady standoff: icy blue beams that barely shiver and bow, with few sparks.',
      colors: ['#7ad8ff', '#3a7bff', '#e8fbff', '#9ad0ff'], params: { tremble: 0.2, bow: 0.15, sparks: 6, strain: 0.6 },
    },
    thin: {
      about: 'Two fine needle beams: narrow, long, with one seam each and a small point of light.',
      params: { beamWidth: 0.16, reach: 4.4, seams: 1, clash: 0.32, sparks: 8 },
    },
    huge: {
      about: 'A titan clash: thick beams, many seams crawling fast and a wide, violent meeting point.',
      params: { beamWidth: 0.8, seams: 5, crawl: 2, clash: 1, tremble: 2, sparks: 36 },
      scale: 1.1,
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const H = fx.p.reach;
    const W = fx.p.beamWidth;
    const strain = fx.p.strain;
    const bow = fx.p.bow;
    const shiver = fx.p.tremble;
    const seams = Math.round(fx.p.seams);
    const crawl = Math.round(fx.p.crawl);
    const ball = fx.p.clash;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const chunk = fx.look.chunk;
    const pix = fx.look.theme.pixel > 0;
    // Over a light backdrop every theme turns core deep; the hot highlight is then the beam's own colour.
    const hot: Role = 'core';

    // A beam from a caster's palm (s = 0) to the meeting point (s = 1). `dir` is -1 for the left caster, +1 for the right.
    // The beams bow opposite ways in both y and z, coiling in space before pinning to both palms and the clash point.
    const zPhase = fx.rand.range(0, 1);
    const beamPath = (dir: number, bowBy: number) => (s: number, u: number): [number, number, number] => {
      const shake = 1 + 0.18 * shiver * Math.sin(TAU * (2 * u + 1.3 * s * dir));
      const x = dir * H * (1 - s);
      const y = -dir * bowBy * Math.sin(Math.PI * s) * shake + 0.02 * shiver * Math.sin(TAU * (3 * u + 2 * s));
      const z = dir * bowBy * 0.9 * Math.sin(Math.PI * s) * Math.cos(TAU * (u + s * 0.35 + zPhase))
        + 0.04 * shiver * Math.cos(TAU * (3 * u + 1.7 * s));
      return [x, y, z];
    };
    // Wider toward the meeting point, where the strain piles up.
    const taper = (s: number): number => 0.4 + 0.6 * s ** 0.7;
    const pump = pulse(Math.max(2, Math.round(2 * strain)));
    const beamWidth = (u: number): number => W * (1 + 0.14 * shiver * pump(u) + 0.1 * strain * Math.sin(TAU * 3 * u));
    const edgeLine = flat ? 'secondary' : hot;

    // ---- the two beams
    fx.ribbon({
      name: 'beams', path: beamPath(-1, bow), head: 1, tail: 0, width: beamWidth, taper, segments: 36,
      color: ['accent', 'primary', 'primary', edgeLine], glow: 1, alpha: 1,
      close: { size: keys([0, 1], [0.12, 0]), alpha: keys([0, 1], [0.12, 0]) },
    });
    fx.ribbon({
      name: 'beams', path: beamPath(1, bow), head: 1, tail: 0, width: beamWidth, taper, segments: 36,
      color: ['accent', 'secondary', 'secondary', edgeLine], glow: 1, alpha: 1,
      close: { size: keys([0, 1], [0.3, 1.1], [0.7, 0]), alpha: keys([0, 1], [0.6, 1], [0.7, 0]) },
    });

    // ---- seams of light crawling along both shafts toward the meeting point, staggered by their number
    for (let i = 0; i < seams; i += 1) {
      for (const dir of [-1, 1]) {
        const at = (u: number): number => -0.25 + 1.5 * fract(u * crawl + i / seams + (dir > 0 ? 0.5 / seams : 0));
        fx.ribbon({
          name: 'seams', path: beamPath(dir, bow), head: (u) => Math.min(1, Math.max(0, at(u) + 0.09)),
          tail: (u) => Math.min(1, Math.max(0, at(u) - 0.09)), width: (u) => W * 0.5 * (1 + 0.1 * pump(u)) * (flat ? 1 : 0.9 + 0.1 * Math.sin(TAU * u)),
          taper: (s) => taper(s) * (0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.6), color: [hot, 'core'], glow: 1, alpha: 1, segments: 16,
          close: { size: keys([0, 1], [0.15, 0]), alpha: keys([0, 1], [0.15, 0]) },
        });
      }
    }

    // ---- the ball where they meet, the rings of strain going out from it, and the glow round it
    const pulseBall = (u: number): number => 1 + 0.1 * strain * Math.sin(TAU * 4 * u) + 0.08 * shiver * Math.sin(TAU * 7 * u + 1);
    const ballClose = { size: keys([0, 1], [0.1, 1.4], [0.5, 0]) };
    fx.shape(disc, {
      name: 'clash', size: (u) => (ball / BALL) * pulseBall(u), color: 'accent', color2: hot, glow: 1,
      alpha: 1, p: { radius: BALL, hole: 0, bloom: 0.8 }, close: ballClose,
    });
    const R2 = ball * 3.2;
    if (flat) {
      fx.shape(solidRing, {
        name: 'strain', dur: PERIOD / 2, pos: [0, 0, 0], facing: [1, 0, 0], size: R2, color: 'primary', color2: 'secondary', glow: 0,
        p: { radius: ramp(0.22, 0.95, ease.outCubic), width: (u) => Math.max(0, 0.12 * chunk * (0.5 + 0.5 * strain) * Math.min(1, u * 8) * (1 - u)) },
        close: { size: keys([0, 1], [0.1, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'strain', dur: PERIOD / 2, pos: [0, 0, 0], facing: [1, 0, 0], size: R2, color: 'primary', color2: hot, glow: 1, alpha: keys([0, 0], [0.12, 1], [1, 0]),
        p: { radius: ramp(0.2, 0.9, ease.outCubic), width: ramp(0.14, 0.03, ease.out), bloom: 0.8 },
      });
      fx.shape(glow, {
        name: 'strain', size: (u) => ball * 3.1 * (0.9 + 0.2 * Math.sin(TAU * 4 * u)) * (0.75 + 0.25 * strain), color: 'accent', color2: 'primary', glow: 1,
        alpha: (u) => Math.min(1, 0.3 + 0.25 * strain * (0.6 + 0.4 * pump(u))), p: { power: 1.7 },
        close: { alpha: fall(0, ease.out), size: keys([0, 1], [0.3, 1.3], [1, 0.4]) },
      });
    }

    // ---- palms: a small light where each beam leaves its caster's hand
    for (const dir of [-1, 1]) {
      const c: Role = dir < 0 ? 'primary' : 'secondary';
      fx.shape(disc, {
        name: 'palms', pos: [dir * H, 0, 0], size: (0.42 + 0.06 * W / 0.4) * (0.9 + 0.1 * Math.sin(TAU * 3 * 1)) , color: c, color2: hot, glow: 1,
        alpha: 1, p: { radius: BALL * 0.7, hole: 0, bloom: 0.6 }, close: { size: keys([0, 1], [0.15, 1.3], [0.5, 0]) },
      });
    }

    // ---- sparks thrown from the meeting point, falling: a game's gravity and wind reach them
    fx.sprites({
      name: 'sparks', sprite: 'spark', rate: fx.p.sparks * k, life: [0.25, 0.5], from: { shape: 'disc', r: ball * 0.6 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.45 * Math.max(0.4, ball) * (0.35 + p.u),
      speed: [2.2, 5.5], gravity: 5, drag: 2, size: [0.05, 0.1], aspect: [2, 4], sizeOver: fall(0.3), color: [hot, 'accent', 'primary', 'secondary'],
      glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
    });
    fx.sprites({
      name: 'sparks', sprite: 'mote', rate: fx.p.sparks * 0.4 * k, life: [0.3, 0.5], from: { shape: 'disc', r: ball * 0.5 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.3 * Math.max(0.4, ball) * (0.3 + p.u),
      speed: [0.6, 2], gravity: -1.5, drag: 1.5, size: [0.07, 0.14], sizeOver: keys([0, 0.5], [0.3, 1], [1, 0]), color: ['accent', 'secondary'], glow: 1,
      alpha: 1, close: { size: keys([0, 1], [0.35, 0]) },
    });
    fx.light({ name: 'clash', color: 'accent', intensity: (u) => 1.2 * strain * (0.8 + 0.2 * pump(u)), radius: 2.5 * ball + H });

    // ---- the ending: the left caster yields. Its beam snaps back into the palm and the right beam shoves through.
    fx.ribbon({
      name: 'beams', when: 'stop', dur: SNAP, loop: false, path: beamPath(-1, bow * 0.4), head: ramp(1, 0, ease.in), tail: 0, width: (u) => W * (1.1 - 0.7 * u),
      taper: (s) => 0.4 + 0.6 * s, color: ['accent', 'primary', 'primary', edgeLine], glow: 1, alpha: keys([0, 1], [0.8, 1], [1, 0]), segments: 24,
    });
    fx.ribbon({
      name: 'beams', when: 'stop', dur: SHOVE, loop: false, path: (s, u) => {
        const reach = lerp(0, -H * 0.8, ease.outCubic(Math.min(1, u * 2.2)));
        const x = lerp(H, reach, s);
        return [x, -bow * 0.5 * Math.sin(Math.PI * s) * (1 - u), bow * 0.55 * Math.sin(Math.PI * s) * (1 - u)];
      },
      head: 1, tail: 0, width: keys([0, 1.1 * W], [0.4, 1.3 * W], [1, 0]), taper: (s) => 0.4 + 0.6 * s ** 0.7, color: ['accent', 'secondary', 'secondary', edgeLine],
      glow: 1, alpha: keys([0, 1], [0.8, 1], [1, 0]), segments: 28,
    });
    // A burst of light and sparks where the yielding beam meets its caster's palm.
    if (soft) {
      fx.shape(glow, {
        name: 'palms', when: 'stop', dur: 0.35, loop: false, pos: [-H, 0, 0], size: 1.2, color: 'primary', color2: hot, glow: 1, alpha: keys([0, 0], [0.2, 0.9], [1, 0]), p: { power: 1.6 },
      });
    }
    fx.shape(disc, {
      name: 'palms', when: 'stop', dur: 0.3, loop: false, pos: [-H, 0, 0], size: keys([0, 0.2], [0.35, 0.8], [1, 0]), color: 'primary', color2: hot, glow: 1,
      p: { radius: BALL, hole: 0, bloom: 0.8 },
    });
    fx.sprites({
      name: 'sparks', when: 'stop', sprite: 'spark', count: 18 * k, emit: 0.06, life: [0.2, 0.4], from: { shape: 'disc', r: 0.15, at: [-H, 0] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * (0.3 + p.u),
      speed: [2, 6], gravity: 5, drag: 2, size: [0.06, 0.11], aspect: [2, 4], sizeOver: fall(0.3), color: [hot, 'primary', 'accent'], glow: 1,
    });
    fx.sprites({
      name: 'sparks', when: 'stop', sprite: 'spark', at: 0.05, count: 26 * k, emit: 0.1, life: [0.25, 0.5], from: { shape: 'disc', r: ball * 0.6 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * Math.max(0.4, ball) * (0.3 + p.u),
      speed: [3, 8], gravity: 5, drag: 2, size: [0.06, 0.11], aspect: [2, 4], sizeOver: fall(0.3), color: [hot, 'secondary', 'accent'], glow: 1,
    });
    if (flat) {
      fx.shape(solidRing, {
        name: 'strain', when: 'stop', dur: 0.4, loop: false, pos: [0, 0, 0], facing: [1, 0, 0], size: ball * 4, color: 'accent', color2: hot, glow: 0,
        p: { radius: ramp(0.15, 0.95, ease.outCubic), width: (u) => Math.max(0, 0.14 * chunk * (1 - u)) },
      });
    } else {
      fx.shape(ring, {
        name: 'strain', when: 'stop', dur: 0.4, loop: false, pos: [0, 0, 0], facing: [1, 0, 0], size: ball * 4, color: 'accent', color2: hot, glow: 1, alpha: fall(0.2, ease.out),
        p: { radius: ramp(0.15, 0.9, ease.outCubic), width: ramp(0.18, 0.03, ease.out) },
      });
    }

    fx.feel({ shake: 0.1 * strain });
    fx.feel({ when: 'stop', shake: 0.35, zoom: 0.02 });
    fx.sound('charge', { loop: true });
    fx.sound('zap', { when: 'stop', volume: 0.8 });
    void pix;
  },
});
