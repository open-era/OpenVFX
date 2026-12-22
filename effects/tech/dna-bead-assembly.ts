import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';

const round = (t: number) => Math.sqrt(Math.max(0, 4 * t * (1 - t)));

type Controls = 'pairs' | 'radius' | 'length' | 'turns' | 'bead' | 'spread' | 'assemble' | 'bond';

const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'tech.dna-bead-assembly',
  title: 'DNA helix assembling from beads',
  category: 'tech',
  use: 'Centre on a newly unlocked trait as loose beads join in pairs to form a twisting DNA ladder.',
  find: {
    en: ['dna helix assembling from beads', 'double helix forming', 'beads gather into DNA strands', 'gene synthesis', 'genetic upgrade'],
    zh: ['珠子聚成DNA双螺旋', '基因合成', '双链组装', '粒子汇聚成螺旋'],
  },
  events: ['pickup.powerup', 'achievement'],
  timing: 'once', duration: 2.6, extent: 2.5, extentMax: 3,
  kind: 'motes', objects: [], elemental: true,
  params: {
    pairs: { default: 16, min: 12, max: 20, about: 'Number of opposed pairs of beads.' },
    radius: { default: 0.69, min: 0.46, max: 0.95, about: 'Radius of the finished spiral.' },
    length: { default: 4.1, min: 3.4, max: 4.9, about: 'Height of the assembled strands.' },
    turns: { default: 1.55, min: 1.05, max: 2, about: 'Turns in each strand from bottom to top.' },
    bead: { default: 0.135, min: 0.095, max: 0.17, about: 'Half-size of a glass bead before depth shading.' },
    spread: { default: 1.88, min: 1.1, max: 2.5, about: 'Reach of the cloud before the beads come together.' },
    assemble: { default: 1.53, min: 1.05, max: 1.85, about: 'Seconds until the top pair locks into place.' },
    bond: { default: 0.056, min: 0.036, max: 0.084, about: 'Width of the bridges between paired beads.' },
  },
  variants: {
    quickSplice: { about: 'A short, quick ladder of chunky beads for a minor upgrade.', speed: 1.32, params: { pairs: 12, length: 3.4, turns: 1.1, bead: 0.165, spread: 1.25 } },
    longChain: { about: 'A tall fine double coil for a detailed research reveal.', params: { turns: 2, pairs: 20, length: 4.9, radius: 0.53, bead: 0.11, bond: 0.04 } },
    wideOrbit: { about: 'Widely scattered beads sweep into a broad slow spiral for a major unlock.', params: { spread: 2.48, radius: 0.94, turns: 1.22, assemble: 1.84, bond: 0.078 }, hue: 95 },
  },
  build(fx) {
    const { pairs, radius, length, turns, bead, spread, assemble, bond } = fx.p as Record<Controls, number>;
    const n = Math.round(pairs);
    const k = Math.sqrt(fx.intensity);
    const beadSize = bead * k * (fx.look.theme.pixel > 0 ? 1.17 : 1);
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.48, 0.48);
    const angle = (s: number, u: number) => TAU * turns * s + phase + (calm ? 0 : 1.5 * (u - 0.64));
    const height = (s: number) => length * (s - 0.5);
    const leave = (u: number) => 1 - smooth((u - 0.8) / 0.17);
    const fade = (u: number) => 1 - smooth((u - 0.85) / 0.12);
    const lock = (s: number) => assemble * (0.29 + 0.71 * s);
    const front = (u: number) => clamp01((u * fx.duration / assemble - 0.29) / 0.71);
    const rail = (s: number, u: number, side: number): [number, number, number] => {
      const a = angle(s, u);
      const rz = Math.min(0.84, radius);
      return [side * radius * Math.cos(a), height(s) + side * 0.085 * Math.sin(a), side * rz * Math.sin(a)];
    };

    // Short bridges grow out of the centre only once both beads have caught.
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      const join = (u: number) => smooth((u * fx.duration - lock(s) + 0.035) / 0.135);
      fx.ribbon({ name: 'bridges', segments: 2, color: ['secondary', 'core', 'secondary'], glow: 0.35,
        path: (t, u) => rail(s, u, (2 * t - 1) * join(u)), taper: () => 1,
        width: u => bond * k * join(u) * leave(u), alpha: u => join(u) * fade(u),
      });
    }
    for (const side of [-1, 1]) {
      const color = side < 0 ? 'primary' : 'accent';
      fx.ribbon({ name: 'strands', segments: 48, path: (s, u) => rail(s, u, side), head: front,
        color, taper: () => 1, glow: 0.38, width: u => 1.65 * bond * k * leave(u), alpha: fade,
      });
    }

    // Each bead starts at a separate point in the cloud, curves in and then rides its strand.
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      for (const side of [-1, 1]) {
        const x0 = side * spread * fx.rand.range(0.32, 1);
        const y0 = 0.69 * height(s) + length * fx.rand.range(-0.155, 0.155);
        const drift = fx.rand.angle();
        const arc = fx.rand.range(-0.36, 0.36);
        const wait = fx.rand.range(0, 0.075);
        const flight = assemble * fx.rand.range(0.24, 0.29);
        const progress = (u: number) => smooth(1 + (u * fx.duration - lock(s)) / flight);
        const catchLight = (u: number) => calm ? 0 : 1 - smooth(Math.abs(u * fx.duration - lock(s)) / 0.17);
        const size = (u: number) => {
          const depth = side * Math.sin(angle(s, u));
          const appear = smooth((u - wait) / 0.07);
          return 0.85 * beadSize * appear * leave(u) * (0.86 + progress(u) * (0.14 + 0.2 * depth) + 0.28 * catchLight(u));
        };
        const centre = (u: number): [number, number, number] => {
          const [x, y, z] = rail(s, u, side);
          const t = progress(u);
          const loose = (1 - t) * (calm ? 0.12 : 1);
          const orbit = drift + 7 * u;
          const cloudX = x0 * (1 - 0.38 * u) + 0.13 * Math.cos(orbit);
          const cloudZ = Math.max(-0.75, Math.min(0.75, side * spread * 0.36 * Math.sin(drift))) * (1 - 0.35 * u) + 0.12 * Math.sin(orbit + 0.8);
          return [
            x + loose * (cloudX - x + 3 * arc * t),
            y + loose * (y0 - y + 0.15 * Math.sin(orbit)),
            z + loose * (cloudZ - z),
          ];
        };
        // A round cross-section on a short vertical path keeps every bead in one ribbon batch.
        const name = side < 0 ? 'leftBeads' : 'rightBeads';
        const color = side < 0 ? 'primary' : 'accent';
        fx.ribbon({ name, segments: 5, taper: round, color: ['secondary', color, color, color], glow: 0.24,
          width: u => 2 * size(u), alpha: fade,
          path: (t, u) => {
            const [x, y, z] = centre(u);
            return [x, y + (2 * t - 1) * size(u), z];
          },
        });
        fx.ribbon({ name, segments: 2, taper: round, color: 'core', glow: 0.55,
          width: u => size(u) * (0.52 + catchLight(u) * 0.54), alpha: fade,
          path: (t, u) => {
            const [x, y, z] = centre(u);
            const r = size(u);
            return [x - 0.24 * r, y + (0.31 + (t - 0.5) * (0.52 + catchLight(u) * 0.54)) * r, z + 0.03];
          },
        });
      }
    }
    fx.sound('sweep', { at: 0.1, pitch: 1.35, volume: 0.38 });
    fx.sound('sparkle', { at: assemble, pitch: 1.2, volume: 0.55 });
  },
});
