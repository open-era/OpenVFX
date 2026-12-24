import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { torchGlint, torchMetal, torchPool } from '../../shapes/torch-beam-glint.ts';

type Params = 'reach' | 'height' | 'spread' | 'search' | 'scan' | 'focus' | 'haze' | 'flare' | 'metalSize' | 'dust';

const DURATION = 2.6;

const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Shared builder for the normal and reduced-motion plays. The torch stands on the floor at the effect origin, its
 * lamp head at `height`; the beam sweeps the floor around the far plate, locks on it, and the plate's glint answers.
 * The pool, plate, lock ring and torch foot lie on the ground plane; the beam cone and dust fill the space above it.
 */
function paint(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const { reach, height, spread, search, scan, focus, haze, flare, metalSize, dust } = p;
  const head: [number, number] = [0.06, height];
  const target: [number, number] = [reach, 0.02];
  const A = 0.4 * k;
  const lockTime = search * DURATION;
  const grain = fx.rand.range(0, 1);
  const turn = fx.rand.range(-0.18, 0.18);
  const slopes = [fx.rand.range(0.78, 0.94), fx.rand.range(0.78, 0.94)];

  // The pool of light on the floor: a searching sweep along the floor, then a steady lock on the plate.
  const aimAt = (u: number): [number, number] => {
    const t = Math.min(1, Math.max(0, u / search));
    const amp = calm ? 0.2 : 1;
    const sx = amp * (-0.72 + 1.26 * smooth(t / 0.5) - 0.92 * smooth((t - 0.42) / 0.34) + 0.38 * smooth((t - 0.70) / 0.3));
    const sy = amp * (calm ? 0.07 : 0.26) * Math.sin(t * Math.PI * 3) * (1 - t);
    return [target[0] + scan * sx, target[1] + scan * sy];
  };
  const lock = (u: number): number => smooth((u - search + 0.02) / 0.11);
  const lit = (u: number): number => smooth(u / 0.06) * (1 - smooth((u - 0.84) / 0.075));
  const radius = (u: number): number => k * spread * (1 - (1 - focus) * lock(u)) * lit(u);
  const endAt = (u: number): [number, number] => {
    return aimAt(u);
  };
  const angleAt = (u: number): number => {
    const [ex, ey] = endAt(u);
    return Math.atan2(ey - head[1], ex - head[0]);
  };
  const beamPath = (s: number, u: number): [number, number] => {
    const [ex, ey] = endAt(u);
    return [mix(head[0], ex, s), mix(head[1], ey, s)];
  };
  const torchOn = (u: number): number => smooth(u / 0.05) * (1 - smooth((u - 0.84) / 0.075));

  // 1. The torch foot: a small oval base lying on the floor at the origin.
  fx.shape(disc, {
    name: 'torch', space: 'ground', dur: DURATION, pos: [0, 0],
    size: [u => 0.95 * A * torchOn(u), u => 0.52 * A * torchOn(u)],
    color: 'secondary', color2: 'primary', p: { radius: 0.74, hole: -0.1, bloom: 0.12 }, glow: 0.05,
  });

  // 2. Dust floating in the air where the beam sweeps: a real cone of motes from the lamp head along the lock ray.
  const beamAngle = Math.atan2(target[1] - head[1], target[0] - head[0]);
  const coneH = Math.hypot(target[0] - head[0], target[1] - head[1]);
  const coneR = Math.max(scan * 0.95, spread * 1.35) + 0.18;
  fx.field({
    name: 'beamDust', sprite: 'mote', count: Math.round(dust * 2.4 * fx.intensity),
    at: 0.04, emit: 1.3, life: [0.45, 0.85], size: [0.03 * k, 0.065 * k],
    from3d: { shape: 'cone', r: coneR * k, h: coneH * 0.94, at: [head[0], head[1], 0] },
    dir: beamAngle, tilt: 0,
    speed: [0.25 * k, 0.75 * k], drag: 1.3, gravity: -0.35, gravityZ: -0.12,
    flow: { strength: 0.14, scale: 0.55, scroll: 0.6, z: 0.08 },
    sizeOver: keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 1], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.7,
  });

  // 3. The beam cone, hot shaft and two grazing rays from the lamp lens to the aim point on the floor.
  if (!flat) {
    fx.ribbon({
      name: 'beam', dur: DURATION, segments: 12, path: beamPath,
      width: u => 2 * radius(u) * (0.62 + 0.6 * haze),
      taper: s => 0.08 + 0.92 * s,
      color: ['primary', 'secondary', 'secondary'],
      alpha: u => (0.14 + 0.55 * haze) * lit(u),
      glow: 0.35,
    });
  }
  fx.ribbon({
    name: 'beam', dur: DURATION, segments: 12, path: beamPath,
    width: u => radius(u) * (0.95 + 0.85 * lock(u)),
    taper: s => 0.12 + 0.88 * s,
    color: ['core', 'primary', 'accent'],
    alpha: u => (flat ? 1 : 0.55 + 0.3 * haze) * lit(u),
    glow: 0.65,
  });
  for (const sign of [-1, 1]) {
    const slope = slopes[sign < 0 ? 0 : 1]! * sign;
    fx.ribbon({
      name: 'beam', dur: DURATION, segments: 8,
      path: (s, u) => {
        const [ex, ey] = endAt(u);
        const dx = ex - head[0], dy = ey - head[1];
        const L = Math.hypot(dx, dy) || 1;
        const off = slope * radius(u) * (0.14 + 0.86 * s);
        return [head[0] + dx * s - (dy / L) * off, head[1] + dy * s + (dx / L) * off];
      },
      width: u => 0.07 * k * lit(u) * (1 - 0.15 * lock(u)),
      taper: s => 0.4 + s,
      color: ['core', 'primary', 'accent'],
      alpha: u => (flat ? 1 : 0.55 + 0.25 * haze) * lit(u),
      glow: 0.7,
    });
  }

  // 4. The pool of light on the floor under the beam, sliding across the floor and tightening on the plate.
  const poolR = (u: number): number => k * spread * (1 - (1 - Math.max(focus, 0.8)) * lock(u)) * lit(u);
  fx.shape(torchPool, {
    name: 'pool', space: 'ground', dur: DURATION, pos: aimAt,
    size: [u => 1.7 * poolR(u), u => 1.25 * poolR(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.6 : 0.25,
    p: { radius: 0.84, hot: u => 0.72 + 0.28 * lock(u), streak: 0.42, grain },
  });

  // 5. A ripple of light on the floor around the plate when the beam locks on.
  const ringMax = k * (0.7 + 0.9 * flare);
  fx.shape(ring, {
    name: 'lockRing', space: 'ground', at: lockTime - 0.05, dur: 0.62,
    pos: target, size: ringMax, color: 'accent', color2: 'core', glow: 0.7,
    p: { radius: u => 0.14 + 0.52 * ease.outCubic(u), width: u => 0.1 * (1 - u) ** 1.1, bloom: 0.4 },
  });

  // 6. The metal plate on the floor: a sheen follows the passing pool, and it floods when the beam locks on it.
  const cover = (u: number): number => {
    const [ax, ay] = aimAt(u);
    const dx = (ax - reach) / Math.max(0.25, spread * 1.05 * k);
    const dy = (ay - target[1]) / Math.max(0.2, spread * 0.62 * k);
    return Math.exp(-1.7 * (dx * dx + dy * dy)) * lit(u);
  };
  const sheenAt = (u: number): number => {
    const [ax] = aimAt(u);
    return Math.max(-1.5, Math.min(1.5, ((ax - reach) / Math.max(0.25, spread * 1.05 * k)) * 0.85));
  };
  const metalOn = (u: number): number => smooth(u / 0.07) * (1 - smooth((u - 0.84) / 0.075));
  fx.shape(torchMetal, {
    name: 'metal', space: 'ground', dur: DURATION, pos: target,
    size: u => 1.15 * k * metalSize * metalOn(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.35,
    p: {
      radius: 0.82,
      sheen: sheenAt,
      hot: u => Math.min(1, lock(u) * lit(u) + 0.55 * cover(u)),
      grain,
    },
  });

  // 7. The torch itself: post, lamp hood and lens, turning with the beam.
  fx.ribbon({
    name: 'torch', dur: DURATION, segments: 4, color: ['secondary', 'primary', 'secondary'], glow: 0,
    path: (s, u) => [head[0] * 0.7 * s, (head[1] - 0.1 * A) * s * torchOn(u)],
    width: u => 0.3 * A * torchOn(u), taper: s => 0.72 + 0.28 * s,
    alpha: u => torchOn(u),
  });
  const lensPos = (u: number): [number, number] => {
    const ang = angleAt(u);
    return [head[0] + Math.cos(ang) * 0.03 * A, head[1] + Math.sin(ang) * 0.03 * A];
  };
  const hoodPos = (u: number): [number, number] => {
    const ang = angleAt(u);
    const back = 0.24 * A * torchOn(u);
    return [head[0] - Math.cos(ang) * back, head[1] - Math.sin(ang) * back];
  };
  if (soft) {
    fx.shape(glow, {
      name: 'torch', dur: DURATION, pos: lensPos, size: u => 1.35 * A * torchOn(u),
      color: 'primary', color2: 'accent', alpha: 0.82, glow: 1,
    });
  }
  fx.shape(disc, {
    name: 'torch', dur: DURATION, pos: hoodPos, rot: angleAt,
    size: [u => 0.72 * A * torchOn(u), u => 0.5 * A * torchOn(u)],
    color: 'secondary', color2: 'primary', p: { radius: 0.74, hole: -0.1, bloom: 0.12 }, glow: 0.05,
  });
  fx.shape(disc, {
    name: 'torch', dur: DURATION, pos: lensPos, rot: angleAt,
    size: [u => 0.34 * A * torchOn(u), u => 0.3 * A * torchOn(u)],
    color: 'accent', color2: 'core', p: { radius: 0.74, hole: -0.1, bloom: 0.18 }, glow: 0.85,
  });

  // 8. The glint: a star flare over the plate, with sparkles flying off it.
  const glintAt = lockTime + 0.045;
  const glintSize = keys([0, 0], [0.12, 1], [0.45, 0.9], [0.72, 0.5], [1, 0]);
  const glintPos: [number, number] = [reach, target[1] + 0.28 * k];
  fx.shape(torchGlint, {
    name: 'glint', at: glintAt, dur: 0.62, pos: glintPos,
    size: u => 1.85 * k * flare * glintSize(u),
    rot: u => 0.2 * ease.outCubic(u) + 0.05 * Math.sin(u * 7),
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.9,
    p: {
      radius: 0.86, spikes: 8, sharp: 1.1, inner: 0.16,
      core: u => 0.24 + 0.06 * Math.sin(u * Math.PI), turn,
    },
  });
  fx.sprites({
    name: 'glint', sprite: 'spark', at: glintAt, dur: 0.65,
    count: Math.round(16 * fx.intensity), from: { shape: 'disc', r: 0.24 * k, at: glintPos },
    dir: 0, spread: Math.PI * 2, speed: [0.8 * k, 2.3 * k], drag: 2.6, gravity: 2.4,
    life: [0.3, 0.6], size: [0.04 * k, 0.085 * k], aspect: [1.2, 2.2], rot: 'velocity',
    sizeOver: keys([0, 0], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.6, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  fx.sound('sweep', { at: 0.02, volume: 0.22, pitch: 1.15 });
  fx.sound('chime', { at: lockTime, volume: 0.26, pitch: 1.72 });
  fx.sound('sparkle', { at: lockTime + 0.05, volume: 0.16, pitch: 1.35 });
}

export default defineEffect({
  id: 'light.torch-beam-finds-glint',
  title: 'Torch beam finds metal glint',
  category: 'light',
  use: 'Place at a standing torch when its searching beam should sweep the floor and land on a glint from a metal plate.',
  find: {
    en: ['torch beam finds metal glint', 'searching torch beam catches a metal reflection', 'torch sweep finds shiny plate', 'beam scans floor and glints on metal'],
    zh: ['火把光束找到金属反光', '搜索光束扫到金属亮斑', '手电光束寻找金属闪光', '光束扫过金属高光'],
  },
  events: ['level.start', 'pickup.item'],
  timing: 'once', duration: DURATION,
  center: [2.15, 0.05], extent: 2.7, extentMax: 3.7,
  kind: 'lightcast', objects: ['torch', 'metal'],
  params: {
    reach: { default: 3, min: 2.4, max: 3.7, about: 'Distance along the floor from the torch foot to the metal plate.' },
    height: { default: 1, min: 0.78, max: 1.3, about: 'Height of the lamp head above the floor.' },
    spread: { default: 0.52, min: 0.36, max: 0.72, about: 'Half-width of the beam cone where it meets the floor.' },
    search: { default: 0.52, min: 0.4, max: 0.68, about: 'Fraction of the play spent sweeping before the beam locks on.' },
    scan: { default: 1.65, min: 0.95, max: 2.05, about: 'How far the searching pool travels to each side of the plate.' },
    focus: { default: 0.5, min: 0.34, max: 0.78, about: 'Share of the cone width left once the beam locks on.' },
    haze: { default: 0.6, min: 0.3, max: 0.9, about: 'How wide and bright the beam cone catches the air.' },
    flare: { default: 0.58, min: 0.38, max: 0.8, about: 'Reach of the glint star rays and the lock ring.' },
    metalSize: { default: 0.34, min: 0.22, max: 0.4, about: 'Radius of the riveted metal plate on the floor.' },
    dust: { default: 36, min: 12, max: 64, about: 'Number of dust motes floating in the beam air.' },
  },
  variants: {
    brass: {
      about: 'A warm brass torch with a broad hazy beam sweeps slowly and lights a large golden glint.',
      colors: ['#ffb648', '#8a3d17', '#ffeaa0', '#fff7dc'],
      speed: 0.9,
      params: { spread: 0.68, haze: 0.85, flare: 0.72, scan: 1.85, metalSize: 0.4 },
    },
    quickFind: {
      about: 'A narrow beam snaps across and finds a small sharp glint fast, with no dust in the air.',
      speed: 1.45,
      parts: { beamDust: { off: true } },
      params: { search: 0.42, scan: 1.0, spread: 0.42, focus: 0.4, flare: 0.46, dust: 12 },
    },
    deepScan: {
      about: 'A big cold-blue beam searches a wide arc slowly and floods a large plate with a long glint.',
      colors: ['#79e7ff', '#2b4b96', '#d8fbff', '#ffffff'],
      speed: 0.82,
      params: { search: 0.68, scan: 2.05, spread: 0.72, focus: 0.34, flare: 0.8, metalSize: 0.4, dust: 56, haze: 0.75 },
    },
    sequin: {
      about: 'A tight iridescent spotlight snaps onto a sequin patch and swims with a dense shimmer of pearly sparkles.',
      colors: ['#ffb8e0', '#7a5cff', '#ffe9a8', '#ffffff'],
      intensity: 2.4,
      particleSize: 1.1,
      glow: 1.2,
      speed: 1.05,
      parts: { glint: { density: 2, glow: 1.5 }, beamDust: { density: 1.5, size: 0.9 } },
      params: { search: 0.42, scan: 1.0, spread: 0.36, focus: 0.7, haze: 0.4, flare: 0.72, metalSize: 0.4, dust: 24 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
