import { defineEffect } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Controls = 'reach' | 'arch' | 'width' | 'pause' | 'count' | 'spread' | 'ripple';
const saturate = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => saturate(x) ** 2 * (3 - 2 * saturate(x));

function build(fx: Fx<Controls>) {
  const { reach, arch, width, pause, count, spread, ripple } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const phase = fx.rand.angle();
  const radius = width * Math.pow(fx.intensity, 0.22);
  const span = reach * (calm ? 0.83 : 1);
  const height = arch * (calm ? 0.74 : 1);
  const hold = pause + (calm ? 0.16 : 0);
  const lock = (fx.duration - hold) * 0.43;
  const release = lock + hold;
  // Time in flight, not wall time, drives every parcel and surface reflection.
  // Brake over the last tenth of the approach and restart from zero velocity.
  const clock = (t: number) => {
    if (t < lock) {
      const u = t / lock;
      return 0.76 * (u - 5 * Math.max(0, u - 0.9) ** 2) / 0.95;
    }
    const u = saturate((t - release) / (fx.duration - release));
    return 0.76 + 1.06 * (u < 0.1 ? 5 * u * u : u - 0.05) / 0.95;
  };
  const bend = fx.rand.range(0.24, 0.48) * fx.rand.sign();
  const g = fx.look.gravity;
  const wind = 0.5 * fx.look.wind * 0.52 ** 2;
  const flow = (s: number, time: number, face: number): Vec2 => {
    const wave = phase + (time - s) * 24;
    const twist = ripple * Math.sin(wave) * Math.sin(7 * s + phase);
    const rot = Math.atan2(4 * height * (1 - 2 * g * s), span + 2 * wind * s);
    const offset = radius * (face + twist * 0.27 + Math.cos(1.6 * wave) * face * 0.24);
    return [span * s + wind * s * s - Math.sin(rot) * offset,
      4 * height * s * (1 - g * s) + Math.cos(rot) * offset];
  };
  const envelope = (time: number) => smooth(time / 0.12) * smooth((1.71 - time) / 0.5);
  // Project the continuous skin of the jet between its first and last parcels.
  // Short lenses of reflected light travel with the water, never past its ends.
  const band = (name: string, face: number, weight: number, color: 'primary' | 'secondary' | 'accent' | 'core',
    start = 0, end = 0.74) => {
    const path = (p: number, u: number): Vec2 => {
      const time = clock(u * fx.duration);
      const a = saturate(time - end);
      const b = saturate(time - start);
      return flow(a + (b - a) * p, time, face);
    };
    fx.ribbon({ name, path, color, segments: end - start > 0.5 ? 52 : 14,
      width: u => {
        const time = clock(u * fx.duration);
        return radius * weight * envelope(time) * smooth((time - start) / 0.08) * smooth((1 + end - time) / 0.12);
      },
      taper: p => Math.pow(Math.max(0, Math.sin(Math.PI * p)), end - start > 0.5 ? 0.26 : 0.56)
        * (1 - 0.25 * p + 0.13 * ripple * Math.sin(23 * p + phase) + 0.4 * Math.exp(-(((p - 0.946) / 0.055) ** 2))),
      alpha: u => smooth((1.71 - clock(u * fx.duration)) / 0.19),
      glow: color === 'core' ? 0.26 : 0.04 });
  };
  band('undertow', 0, 2.18, 'secondary');
  band('current', 0.15, 1.54, 'primary');
  band('current', -0.31, 0.55, 'accent');
  for (let i = 0; i < 6; ++i) {
    const start = i * 0.124 + fx.rand.range(0, 0.025);
    band('glints', fx.rand.range(0.25, 0.49), fx.rand.range(0.22, 0.38), 'core', start, start + fx.rand.range(0.055, 0.1));
  }

  // Surface tension gathers the front into a lens, followed by smaller lobes
  // carried on the crests. Each breaks loose on its own launch tangent.
  for (let i = 0; i < 10; ++i) {
    const birth = i === 0 ? 0 : i * 0.061 + fx.rand.range(-0.02, 0.02);
    const drift = i === 0 ? 0 : fx.rand.range(0.6, 1.5) * spread * (i % 2 ? 1 : -1);
    const lead = i === 0 ? 0 : fx.rand.range(-0.09, 0.15);
    const size = radius * (i === 0 ? 1.38 : fx.rand.range(0.36, 0.8));
    const at = (u: number) => saturate(clock(u * fx.duration) - birth);
    const bulb = (u: number) => size * smooth(at(u) / 0.13) * smooth((1 - at(u)) / 0.15);
    fx.shape(disc, { name: i === 0 ? 'current' : 'pearls',
      pos: u => {
        const s = at(u);
        const [x, y] = flow(s, clock(u * fx.duration), 0);
        return [x + span * lead * s, y + drift * s];
      },
      rot: u => Math.atan2(4 * height * (1 - 2 * g * at(u)) + drift, span * (1 + lead) + 2 * wind * at(u)),
      size: [u => bulb(u) * 1.45, bulb], color: 'primary', color2: 'core', glow: 0.14,
      p: { radius: 0.64, hole: -0.1, bloom: 0.15 } });
  }

  // Beads break away in a cone about the curved axis. Sample their flight at
  // the same stopped clock so even the nearest and farthest drops hang still.
  const beads = Array.from({ length: Math.round(count * fx.intensity) }, (_, i) => {
    const a = fx.rand.angle();
    const fan = spread * fx.rand.range(0.42, 1) * (calm ? 0.58 : 1);
    return { birth: (i + fx.rand.next()) * 0.67 / (count * fx.intensity),
      dx: fx.rand.range(-0.12, 0.18), dy: fan * Math.sin(a), dz: fan * Math.cos(a),
      size: radius * fx.rand.range(0.2, 0.58) };
  });
  fx.sim({ name: 'beads', init: () => ({}), step() {},
    draw(_state, pen, t, io) {
      const time = clock(t);
      const n = Math.round(io.density * beads.length);
      for (let j = 0; j < n; j++) {
        const b = beads[Math.floor(j * beads.length / n)]!;
        const s = time - b.birth;
        if (s > 0 && s < 1) {
          const x = span * s * (1 + b.dx) + io.wind * 0.5 * (0.52 * s) ** 2;
          let y = 4 * height * s * (1 - io.gravity * s) + 1.75 * s * b.dy;
          if (io.floor && io.floor.y <= 0 && y < io.floor.y) y = io.floor.y + (io.floor.y - y) * io.floor.bounce;
          const z = bend * Math.sin(Math.PI * s) + s * 1.75 * b.dz;
          const size = b.size * smooth(s / 0.17) * smooth((1 - s) / 0.23);
          const rot = Math.atan2(4 * height * (1 - 2 * io.gravity * s) + 1.75 * b.dy, span * (1 + b.dx) + 2 * wind * s);
          pen.mark({ x, y, z, size, aspect: 1.55, rot, sprite: 'disc', color: j % 3 ? 'primary' : 'accent' });
          pen.mark({ x: x - size * 0.22, y: y + size * 0.34, z: z + size * 0.4, size: size * 0.44,
            rot, aspect: 1.42, sprite: 'disc', color: 'core', glow: 0.2 });
        }
      }
    },
  });
  // The pressure returns at the nozzle as the suspended water starts moving.
  fx.field({ name: 'spray', at: release, sprite: 'mote', count: Math.round(count * fx.intensity),
    from3d: { shape: 'sphere', r: radius * 0.65 }, emit: 0.075, life: [0.16, 0.36],
    dir: Math.atan2(4 * height, span), tilt: 0.08, spread: spread * 1.5,
    speed: calm ? [0.4, 1.4] : [1.3, 4.4], gravity: 8, drag: 1.1,
    size: [radius * 0.21, radius * 0.42], sizeOver: u => 1 - u * u,
    color: ['core', 'primary', 'accent'], glow: 0.13 });
  fx.sound('splash', { volume: 0.43, pitch: 1.12 });
  fx.sound('drip', { at: release, volume: 0.54, pitch: 0.91 });
}

export default defineEffect({
  id: 'water.suspended-stream', title: 'Water stream pausing in midair', category: 'water',
  use: 'Place at the spout when time stops a jet of water in midair and then releases it along its arc.',
  find: {
    en: ['water stream pausing in midair', 'suspended water jet', 'time stop fountain', 'water droplets frozen in time', 'pause and resume a splash'],
    zh: ['水流在半空中暂停', '水柱悬停', '时间静止的喷泉', '水珠定格', '水流恢复流动'],
  },
  events: ['spell.cast', 'water.splash'], elemental: true, timing: 'once', duration: 2,
  extent: 2.42, extentMax: 3.4, center: [1.94, 0.66], kind: 'spray', objects: [],
  params: {
    reach: { default: 3.94, min: 2.9, max: 4.6, about: 'Horizontal travel of the unbroken jet.' },
    arch: { default: 1.42, min: 0.75, max: 2.1, about: 'Height of the arc above the spout.' },
    width: { default: 0.18, min: 0.12, max: 0.26, about: 'Radius of the water at the nozzle.' },
    pause: { default: 0.72, min: 0.32, max: 1.02, about: 'Seconds the stream hangs still before flowing again.' },
    count: { default: 32, min: 12, max: 56, about: 'Number of loose droplets around the jet.' },
    spread: { default: 0.72, min: 0.35, max: 1.18, about: 'Fan of droplets above, below and behind the stream.' },
    ripple: { default: 0.84, min: 0.15, max: 1.45, about: 'Depth of the ripples twisting along the water.' },
  },
  variants: {
    trickle: { about: 'A low fine trickle pauses briefly and runs on.', params: { width: 0.12, arch: 0.83, count: 14, pause: 0.36 } },
    fountain: { about: 'A high fountain hangs in a wide fan of suspended spray.', params: { arch: 2.04, reach: 3.12, spread: 1.15, count: 52 } },
    timeLock: { about: 'A heavy slow pour stops for a long beat with barely a ripple.', speed: 0.75, params: { pause: 1, width: 0.25, ripple: 0.21, spread: 0.39 } },
  },
  build, reduced: build,
});
