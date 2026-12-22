import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'count' | 'span' | 'sag' | 'cordWidth' | 'length' | 'fullness' | 'cascade' | 'pull' | 'flutter';

function build(fx: Fx<Param>) {
  const { count, span, sag, cordWidth, length, fullness, cascade, pull, flutter } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
  const opening = 0.12;
  const first = 0.32;
  const bare = first + cascade;
  const end = bare + 0.54;
  const height = (s: number) => sag * (s * s - 1);
  const bow = (s: number) => 0.36 * (1 - s * s);
  const thread = keys([0, 0], [opening / end, 1], [bare / end, 1], [1, 0]);
  // As each pennant slips off, the empty string draws taut between the two pins.
  const recoil = (t: number) => 1 - (calm ? 0.15 : 0.68) * ease.out(clamp01((t - bare) / (end - bare)));
  fx.ribbon({
    name: 'cord', dur: end, color: 'secondary', width: u => cordWidth * thread(u), taper: () => 1,
    path: (s, u) => {
      const u2 = 2 * s - 1;
      const r = recoil(u * end);
      return [span * u2, height(u2) * r, bow(u2) * r];
    },
  });
  fx.ribbon({
    name: 'cord', dur: end, color: 'core', width: u => 0.35 * cordWidth * thread(u), taper: () => 1,
    path: (s, u) => {
      const u2 = 2 * s - 1;
      const r = recoil(u * end);
      return [span * u2, height(u2) * r + 0.19 * cordWidth * thread(u), bow(u2) * r + 0.01];
    },
  });

  const flags = Array.from({ length: n }, (_, i) => {
    const s = (2 * i + 1) / n - 1;
    const at = first + cascade * i / (n - 1);
    const tilt = Math.atan(2 * sag * s / span);
    const wide = span / n * fullness;
    const long = length * fx.rand.range(0.92, 1.05) * 0.5;
    const phase = fx.rand.angle();
    const turn = fx.rand.sign() * fx.rand.range(1.5, 3.9) * flutter * (calm ? 0.1 : 1);
    const drift = fx.rand.range(-0.36, 0.36) * (calm ? 0.1 : 1);
    const color = (['primary', 'accent', 'secondary'] as const)[i % 3]!;
    const x = span * s, y = height(s), z = bow(s);
    if (i % 2 === 0) fx.sound('pop', { at, volume: 0.18, pitch: 0.9 + 0.38 * (1 + s) });
    if (!calm) fx.sprites({
      name: 'threads', sprite: 'spark', at, from: { shape: 'point', at: [x, y] },
      count: 3 * fx.intensity, life: [0.15, 0.29], size: [0.032, 0.052], aspect: 2.2,
      speed: [0.52, 1.18], gravity: pull * 0.45, color: ['core', color], sizeOver: u => 1 - u * u,
      depthOffset: (p) => z + (p.r[3] - 0.5) * 0.48 * p.u,
    });
    return { x, y, z, at, tilt, wide, long, phase, turn, drift, color };
  });

  // Keep the cloth and its sewn trim in a single local frame, including on a floor bounce.
  const cloth = 1.58 / fx.look.chunk;
  const life = 0.86;
  fx.sim({
    name: 'pennants',
    facing: 'upright',
    init: () => flags.map(f => ({
      ...f, dx: 0, dy: 0, dz: 0, vx: f.drift, vy: 0,
      vz: Math.sin(f.phase * 1.7 + 0.6) * 0.36 * (calm ? 0.1 : 1), spin: f.turn, angle: 0,
    })),
    step(state, dt, t, _rng, io) {
      for (const f of state) {
        const age = t - f.at;
        if (age >= 0 && age <= life) {
          const breeze = Math.sin(9 * age + f.phase) * flutter * (calm ? 0.15 : 2.1);
          const breezeZ = Math.cos(7.5 * age + f.phase * 1.3) * flutter * (calm ? 0.1 : 1.5);
          f.vx += (breeze + io.wind - 1.3 * f.vx) * dt;
          f.vy -= (pull * io.gravity * (calm ? 0.32 : 1) + 0.85 * f.vy) * dt;
          f.vz += (breezeZ - 1.3 * f.vz) * dt;
          f.dx += f.vx * dt;
          f.dy += f.vy * dt;
          f.dz += f.vz * dt;
          f.angle += f.spin * dt;
          const floor = io.floor;
          const start = f.y - f.long * Math.cos(f.tilt);
          if (floor && start >= floor.y && start + f.dy < floor.y && f.vy < 0) {
            f.dy = floor.y - start;
            f.vy *= -floor.bounce;
            f.vx *= 1 - floor.friction;
            f.spin *= -floor.bounce;
          }
        }
      }
    },
    draw(state, pen, t, io) {
      const visible = Math.min(n, Math.ceil(n * io.density));
      for (let j = 0; j < visible; j++) {
        const i = visible === 1 ? Math.floor(n / 2) : Math.round(j * (n - 1) / (visible - 1));
        const f = state[i]!;
        const age = t - f.at;
        const scale = ease.out(clamp01(t / opening)) * (1 - ease.inOut(clamp01((age / life - 0.64) / 0.36)));
        const wave = Math.sin(f.phase + 10 * t) * flutter * (calm ? 0.02 : 0.1);
        const tilt = f.tilt + f.angle + wave * clamp01(age * 6);
        const fold = clamp01(age * 7);
        const long = f.long * scale * (1 - 0.19 * Math.abs(Math.sin(f.angle)) * fold);
        const wide = f.wide * scale * (1 - Math.abs(wave) * (0.6 + 2.1 * fold));
        const x = f.x + f.dx + long * Math.sin(f.tilt);
        const y = f.y + f.dy - long * Math.cos(f.tilt);
        const z = f.z + f.dz;
        const rot = tilt - Math.PI / 2;
        if (wide > 0) {
          pen.mark({ x, y, z, size: wide * cloth, aspect: long / wide, rot, sprite: 'triangle', color: f.color, glow: 0 });
          pen.mark({ x: x - 0.92 * long * Math.sin(tilt), y: y + 0.92 * long * Math.cos(tilt), z,
            size: long * 0.125 * cloth, aspect: wide * 0.85 / (long * 0.125), rot: tilt, sprite: 'square', color: 'core', glow: 0 });
          pen.mark({ x: x - 0.22 * long * Math.sin(tilt), y: y + 0.22 * long * Math.cos(tilt), z,
            size: 0.23 * Math.min(wide, long) * cloth, rot: tilt, sprite: 'diamond', color: 'core', glow: 0 });
        }
      }
    },
  });
}

export default defineEffect({
  id: 'celebration.falling-pennants',
  title: 'Falling pennant flags',
  category: 'celebration',
  use: 'Place midway between the two ends of a festival string when its triangular flags come loose one after another.',
  find: {
    en: ['hanging triangle flags dropping', 'bunting falling off a string', 'festival pennants coming loose', 'party flags fluttering down'],
    zh: ['悬挂的三角旗掉落', '彩旗从绳子上脱落', '节庆旗串飘落', '三角彩旗依次落下'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.1,
  center: [0, -1.55], extent: 2.65, extentMax: 3.45,
  kind: 'strips', objects: ['cord'],
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of triangular flags along the cord.' },
    span: { default: 2.3, min: 1.65, max: 2.95, about: 'Distance from the centre to either fastening.' },
    sag: { default: 0.62, min: 0.15, max: 1.05, about: 'Depth of the curve between the fastenings.' },
    cordWidth: { default: 0.065, min: 0.035, max: 0.12, about: 'Thickness of the overhead string.' },
    length: { default: 0.88, min: 0.55, max: 1.18, about: 'Length from the hem to the pointed tip.' },
    fullness: { default: 0.84, min: 0.55, max: 0.97, about: 'Fraction of each space covered by cloth.' },
    cascade: { default: 0.7, min: 0.22, max: 0.86, about: 'Seconds between the first and last flags breaking loose.' },
    pull: { default: 11, min: 6, max: 13, about: 'Downward acceleration of the loose flags.' },
    flutter: { default: 0.88, min: 0.12, max: 1.45, about: 'How strongly the cloth folds and tumbles in flight.' },
  },
  variants: {
    parade: { about: 'A long line of small bright pennants comes down in a quick ripple.',
      colors: ['#ed365c', '#2666c9', '#ffbf32', '#fff2be'], params: { count: 9, span: 2.9, length: 0.64, sag: 0.34, cascade: 0.48 } },
    standards: { about: 'Three large ceremonial banners drop almost together from a low arc.',
      colors: ['#b51e4c', '#502f79', '#cb8235', '#ffde89'], params: { count: 3, sag: 1, length: 1.18, cascade: 0.23, flutter: 0.28 } },
    paper: { about: 'Light paper triangles turn slowly down from a nearly straight thread.',
      params: { count: 5, sag: 0.16, cordWidth: 0.038, flutter: 1.4, pull: 6.5, cascade: 0.85 }, speed: 0.8 },
  },
  build, reduced: build,
});
