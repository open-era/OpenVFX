import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Controls = 'radius' | 'thickness' | 'count' | 'tilt' | 'slip' | 'release' | 'shine' | 'scuff';

function draw(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const r = p.radius * Math.sqrt(fx.intensity);
  const n = Math.round(p.count);
  const phase = fx.rand.angle();
  const run = p.slip * (calm ? 0.22 : 1);
  const floor = -0.68 * r;
  const duration = fx.duration;
  // Leave a full stepped drawing clear after the metal contracts.
  const dur = duration - 0.12;
  function smooth(x: number) {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  }
  const travel = (u: number) => smooth((u - p.release) / 0.39);
  const slide = (u: number) => r * run * (travel(u) - 0.46);
  const life = (u: number) => smooth(u / 0.095) * (1 - smooth((u - 0.72) / 0.24));

  // The scuff starts at the point of contact and catches up with the sliding rim.
  for (let j = 0; j < 3; j++) {
    fx.ribbon({
      name: 'scuff', dur, segments: 10, color: j === 1 ? 'accent' : 'primary',
      path: (s, u) => {
        const hit = pose(u, 0, 0, 0, true);
        return [
          hit[0] - r * p.scuff * (1 - s) * (1 - 0.22 * j),
          floor + r * (j - 1) * (0.035 + 0.11 * (1 - s)) - r * (0.06 + 0.06 * (1 - s)),
          hit[2] + r * (j - 1) * 0.09 * (1 - s * 0.4),
        ];
      },
      width: u => {
        const t = smooth((u - p.release) / 0.53);
        return r * (j === 1 ? 0.09 : 0.05) * 4 * t * (1 - t);
      },
      taper: s => Math.sin(Math.PI * s), glow: 0.25,
    });
  }

  // Rotate a foreshortened circle, then solve for its lowest point. The hoop
  // rocks against that tangent instead of floating as its projected height changes.
  // Restore the matching z depth from ratio so the hoop genuinely tips in 3D; 2D ignores z.
  function pose(u: number, i: number, a: number, bevel = 0, contact = false): Vec3 {
    const t = (u - p.release) / 0.39;
    const lean = smooth(t + 0.62);
    const wobble = Math.sin(10 * t) * Math.exp(-3 * Math.max(0, t)) * smooth(t + 0.16);
    const base = (calm ? -0.18 : 0.13 - 0.7 * lean + 0.35 * travel(u) + 0.22 * wobble)
      + 0.04 * Math.sin(phase);
    const angle = base + i * (0.14 + (calm ? 0 : 0.18 * Math.sin(5 * u + i)));
    const tilt = 0.92 - p.tilt * (calm ? 0.52 + 0.18 * lean : 0.94 * lean - 0.12 * wobble);
    const ratio = tilt + 0.025 * i;
    const c = Math.cos(angle), s = Math.sin(angle);
    const radius = r * life(u);
    // Inner hoops turn about the outer hoop's centre, not separate tangents.
    const height = radius * Math.hypot(Math.sin(base), tilt * Math.cos(base));
    if (contact) a = Math.atan2(-ratio * c, -s);
    const ringR = radius * (1 - i * 0.265);
    const x = ringR * Math.cos(a);
    const y = ringR * ratio * Math.sin(a);
    const zScale = Math.sqrt(Math.max(0, 1 - Math.min(1, ratio * ratio)));
    const z = -ringR * zScale * Math.sin(a) + (i - (n - 1) * 0.5) * 0.08 * radius + bevel * 0.45 * radius;
    return [slide(u) + c * x - s * y, floor + height + s * x + c * y + bevel * radius, z];
  }

  for (let i = n - 1; i >= 0; i--) {
    const weight = p.thickness * (1 - 0.12 * (n - 1)) * (1 - 0.1 * i);
    const width = (u: number) => weight * r * life(u);
    const spin = (u: number) => (calm ? 0.1 : 0.65) * (u + travel(u)) * (i % 2 ? 1 : -1);
    fx.ribbon({
      name: 'rim', dur, segments: 56, taper: () => 1, width,
      path: (s, u) => pose(u, i, TAU * s + spin(u)),
      color: ['secondary', 'accent', 'secondary', 'primary', 'secondary'], glow: 0,
    });
    fx.ribbon({
      name: 'face', dur, segments: 56, taper: () => 1, width: u => width(u) * 0.64,
      path: (s, u) => pose(u, i, TAU * s + spin(u), weight * 0.18),
      color: ['primary', 'accent', 'primary', 'secondary', 'primary', 'accent', 'primary'], glow: 0.08,
    });
    const gleam = (u: number) => 2.24 + 0.23 * Math.cos(phase + i) + spin(u) * 0.72;
    for (let j = 0; j < 2; j++) {
      fx.ribbon({
        name: 'polish', dur, segments: 14, width: u => width(u) * (j ? 0.22 : 0.32),
        path: (s, u) => pose(u, i, gleam(u) + j * Math.PI + (s - 0.5) * p.shine, weight * 0.24),
        taper: s => Math.sin(Math.PI * s), color: ['primary', 'core', 'core', 'accent'], glow: 0.42,
      });
    }
    fx.shape(burst, {
      name: 'polish', dur, pos: u => pose(u, i, gleam(u), weight * 0.24),
      size: u => width(u) * (0.36 + p.shine * Math.sin(Math.PI * smooth((u - 0.08 - i * 0.1) / 0.51))),
      rot: u => 0.2 + spin(u), color: 'core', color2: 'primary', glow: 0.55,
      p: { spikes: 4, sharp: 1.8, inner: 0.24, jitter: 0 },
    });
  }
  fx.sound('coin', { at: p.release * dur, volume: 0.38, pitch: 0.78 });
  fx.sound('sweep', { at: (p.release + 0.08) * dur, volume: 0.22 });
}

export default defineEffect({
  id: 'impact.slipping-hoop', title: 'Slipping hoop', category: 'impact',
  use: 'Place at the centre of a skid when a loose hoop tips onto its rim and slips sideways.',
  find: {
    en: ['hoop tilting and slipping', 'wobbling metal hoop', 'ring tipping over', 'sliding hoop', 'hoop skidding on edge'],
    zh: ['圆环倾斜滑动', '金属环打滑', '圆环摇晃', '铁环侧滑'],
  },
  events: ['hit.light'], kind: 'rings', objects: [], timing: 'once', duration: 1.4,
  extent: 1.88, extentMax: 2.65,
  params: {
    radius: { default: 1.1, min: 0.75, max: 1.4, about: 'Outer hoop radius in character widths.' },
    thickness: { default: 0.17, min: 0.11, max: 0.23, about: 'Thickness of the metal relative to hoop radius.' },
    count: { default: 1, min: 1, max: 3, about: 'Number of hoops nested inside one another.' },
    tilt: { default: 0.68, min: 0.32, max: 0.78, about: 'How far the hoop tips away from a face-on circle.' },
    slip: { default: 1.02, min: 0.14, max: 1.36, about: 'Sideways skid distance in hoop radii.' },
    release: { default: 0.26, min: 0.17, max: 0.36, about: 'Fraction of the play before the rim loses its grip.' },
    shine: { default: 1.12, min: 0.52, max: 1.7, about: 'Length of the reflected streaks in radians and strength of their glints.' },
    scuff: { default: 0.8, min: 0.32, max: 1.05, about: 'Length of the contact streaks in hoop radii.' },
  },
  variants: {
    nestedBrass: {
      about: 'Three nested brass hoops tip in the light with a long travelling reflection.',
      colors: ['#dda03a', '#774019', '#ffdb75', '#fff6cb'], speed: 0.78,
      params: { count: 3, tilt: 0.48, slip: 0.18, shine: 1.6, thickness: 0.15 }, parts: { scuff: { off: true } },
    },
    looseWasher: {
      about: 'A thick steel washer tips sharply and skates across a slippery surface.',
      colors: ['#87afbd', '#34406d', '#d3fbff', '#ffffff'], speed: 1.32,
      params: { radius: 0.88, thickness: 0.23, slip: 1.35, tilt: 0.77, release: 0.18, scuff: 1 },
    },
    twinLoops: {
      about: 'A pair of thin rose hoops rocks gently apart before sliding together.',
      colors: ['#ff8f94', '#94325f', '#ffd7a6', '#fffdec'],
      params: { count: 2, thickness: 0.12, radius: 1.25, release: 0.35, tilt: 0.41, slip: 0.56 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
