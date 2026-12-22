import { defineEffect, ease, keys, type Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.blind-sector-tracks',
  title: 'Particle tracks with a dark wedge',
  category: 'light',
  use: 'Place at a collision in a particle detector to reveal curling tracks around a blind sector.',
  find: {
    en: ['particle tracks with dark wedge', 'blind sector', 'particle detector dead zone', 'curving collision trails', 'missing energy cone'],
    zh: ['带暗色扇区的粒子轨迹', '探测器盲区', '粒子碰撞轨迹', '暗楔形缺口'],
  },
  events: ['bullet.impact', 'hit.light'],
  timing: 'once', duration: 1.2, extent: 2.25, extentMax: 3,
  kind: 'trail', objects: [], elemental: true,
  params: {
    count: { default: 17, min: 8, max: 26, about: 'Number of tracks leaving the collision.' },
    radius: { default: 2, min: 1.35, max: 2.7, about: 'Distance from the collision to the detector rim.' },
    aperture: { default: 0.91, min: 0.46, max: 1.46, about: 'Full angle of the dark wedge in radians.' },
    curl: { default: 0.85, min: 0.18, max: 1.55, about: 'Bend of low momentum tracks in radians.' },
    width: { default: 0.064, min: 0.04, max: 0.092, about: 'Thickness of an ion trail in units.' },
    bead: { default: 0.068, min: 0.045, max: 0.104, about: 'Radius of the bright particle at each leading end.' },
    transit: { default: 0.42, min: 0.25, max: 0.6, about: 'Time in seconds for the longest flight.' },
  },
  variants: {
    wideGap: { about: 'A large blind sector separates a few heavy tracks.', params: { aperture: 1.46, count: 10, width: 0.061, bead: 0.096 } },
    highEnergy: { about: 'A fast shower of fine, almost straight rays surrounds a narrow gap.', params: { aperture: 0.49, count: 25, width: 0.042, curl: 0.22, transit: 0.26 } },
    magnetic: { about: 'Slow tight curls leave bright beads hanging close to the collision.', params: { radius: 1.47, curl: 1.55, transit: 0.59, bead: 0.09, count: 13 } },
  },
  build(fx) {
    const { count, radius, aperture, curl, width, bead, transit } = fx.p as Record<
      'count' | 'radius' | 'aperture' | 'curl' | 'width' | 'bead' | 'transit', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const w = width * k * (fx.look.solid > 0 ? 1.18 : 1);
    const n = Math.max(4, Math.round(count * k * (calm ? 0.64 : 1)));
    const axis = fx.rand.range(0.13, 0.42);
    const half = aperture / 2;
    const span = 2 * Math.PI - aperture;
    const polar = (a: number, d: number): [number, number] => [d * Math.cos(a), d * Math.sin(a)];
    const polar3 = (a: number, d: number, z = 0): Vec3 => [d * Math.cos(a), d * Math.sin(a), z];
    const open = keys([0, calm ? 0.78 : 0], [0.2, 1], [0.57, 1], [0.78, 0.37], [0.86, 0.1], [0.94, 0]);

    // The shadow and its two rails share the same moving outer corners.
    fx.ribbon({
      name: 'wedge', dur: 1.13, segments: 4,
      path: (s, u) => polar3(axis, r * Math.cos(half) * s * open(u)),
      width: u => 2 * r * Math.sin(half) * open(u), taper: s => s,
      color: fx.recoloured('wedge') ? 'secondary' : 'dark', glow: 0,
    });
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'rim', dur: 1.13, segments: 8,
        path: (s, u) => polar3(axis + side * half, r * s * open(u)),
        width: u => w * 1.12 * open(u), taper: s => 0.24 + s,
        color: ['secondary', 'primary', 'accent'], glow: 0.45,
      });
    }
    fx.ribbon({
      name: 'rim', dur: 1.13, segments: 10,
      path: (s, u) => polar3(axis + Math.atan((2 * s - 1) * Math.tan(half)),
        r * Math.hypot(Math.cos(half), (2 * s - 1) * Math.sin(half)) * open(u)),
      width: u => w * 0.66 * open(u), taper: () => 1, color: 'secondary', glow: 0.24,
    });

    // Opposite charges curve in opposite directions. Limit the turn before the blind sector.
    for (let i = 0; i < n; i++) {
      const angle = (i + fx.rand.range(0.26, 0.74)) * span / n;
      const turn = fx.rand.sign() * curl * fx.rand.range(0.22, 1.08);
      const bend = Math.max(-angle * 0.8, Math.min(turn, (span - angle) * 0.8));
      const reach = r * fx.rand.range(0.74, 1.03) / (1 + 0.35 * Math.abs(bend));
      const tiltZ = (i % 2 === 0 ? 1 : -1) * (0.18 + 0.36 * ((i * 0.61803398875) % 1));
      const swirlZ = Math.sign(turn || 1) * Math.min(0.42, Math.abs(bend) * 0.38);
      const path = (s: number): Vec3 => {
        const [px, py] = polar(axis + half + angle + bend * s, reach * s);
        return [px, py, reach * s * (tiltZ + swirlZ * s * 0.5)];
      };
      const at = fx.rand.range(0.025, 0.13);
      const dur = fx.rand.range(0.9, 1.04);
      const flight = transit * fx.rand.range(0.72, 1.24) / dur;
      const head = (u: number) => calm ? 0.92 : 1 - Math.max(0, 1 - u / flight) ** 2;
      const tail = keys([0, 0], [Math.max(flight, 0.49), 0], [1, calm ? 0 : 1]);
      const thick = w * fx.rand.range(0.76, 1.24);
      const size = bead * k * fx.rand.range(0.75, 1.24);
      const strength = keys([0, 0.22], [0.15, 1], [0.62, 0.92], [1, 0]);
      const tone = i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'primary' : 'secondary';
      fx.ribbon({
        name: 'tracks', at, dur, path, head, tail, segments: 10,
        width: u => thick * strength(u), taper: s => 0.75 + 0.54 * s,
        color: [tone, tone, 'primary'], glow: 0.45,
      });
      if (!calm && i % Math.ceil(n / 4) === 0) {
        const hit = 0.58 + 0.24 * (i % 5) / 4;
        const arrival = flight * dur * (1 - Math.sqrt(1 - hit));
        const [x, y, z] = path(hit);
        fx.ribbon({
          name: 'hits', at: at + arrival, dur: 0.32, segments: 12,
          path: (s, u): Vec3 => {
            const [dx, dy] = polar(2 * Math.PI * s, size * (0.9 + ease.out(u)));
            return [x + dx, y + dy, z];
          },
          width: u => size * 0.72 * (1 - u), taper: () => 1, color: [tone, 'core', tone], glow: 0.54,
        });
      }
      fx.ribbon({
        name: 'particles', at, dur, segments: 5,
        path: (s, u) => path(head(u) + (s - 0.5) * 2 * size * strength(u) / reach),
        width: u => 2 * size * strength(u), taper: s => Math.sqrt(Math.max(0, 4 * s * (1 - s))),
        color: [tone, 'core', tone], glow: 0.86,
      });
    }
    fx.shape(ring, {
      name: 'vertex', dur: 0.48, facing: [0, 0, 1], pos: [0, 0, 0.02], size: r * 0.23, color: 'core', color2: 'primary', glow: 0.7,
      p: { radius: u => 0.1 + (calm ? 0.33 : 0.76 * ease.outCubic(u)), width: u => 0.21 * (1 - u) },
      alpha: u => 1 - u * u,
    });
    fx.sound('hit', { volume: 0.26, pitch: 1.67 });
  },
});
