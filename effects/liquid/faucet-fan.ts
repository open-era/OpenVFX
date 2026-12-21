import { defineEffect, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'liquid.faucet-fan', title: 'Faucet stream widening into a fan', category: 'liquid',
  kind: 'liquid', objects: [], elemental: true,
  use: 'Place at the landing point below an open tap to pour a narrow jet that spreads into a curved sheet of water.',
  find: {
    en: ['faucet stream widening into fan', 'running tap', 'water jet spreading into a sheet', 'fan shaped pour', 'continuous sink spray'],
    zh: ['水龙头水流展开成扇形', '水龙头放水', '扇形水幕', '细水流散开', '水槽喷水'],
  },
  events: ['water.splash'], timing: 'loop', duration: 2, release: 0.55,
  center: [0, 1.35], extent: 1.85, extentMax: 2.48,
  params: {
    height: { default: 2.9, min: 2.35, max: 3.55, about: 'Distance from the spout to the wet surface.' },
    neck: { default: 0.3, min: 0.17, max: 0.48, about: 'Fraction of the pour that stays narrow before opening.' },
    spread: { default: 1.15, min: 0.62, max: 1.64, about: 'Half-width of the sheet where it lands.' },
    thickness: { default: 0.1, min: 0.072, max: 0.14, about: 'Radius of the jet leaving the tap.' },
    bow: { default: 0.42, min: 0.14, max: 0.69, about: 'Distance the two wings of the sheet curve away from the centre.' },
    spray: { default: 58, min: 18, max: 112, about: 'Number of rebound droplets per second along the wet edge.' },
    lift: { default: 1.45, min: 0.8, max: 2.15, about: 'Upward speed of droplets kicked up at contact.' },
  },
  variants: {
    trickle: { about: 'A fine, slow pour stays together until just above the basin.', speed: 0.75,
      params: { neck: 0.47, spread: 0.62, thickness: 0.075, spray: 19, lift: 0.85 } },
    wideRinse: { about: 'A low, broad rinse sends a high fringe of spray across the sink.',
      params: { height: 2.38, spread: 1.62, bow: 0.64, neck: 0.19, spray: 108, lift: 2.05 } },
    copperPour: { about: 'A thick amber sheet pours from high above with hardly a splash.',
      colors: ['#ffa337', '#bd4222', '#ffe291'], params: { height: 3.5, thickness: 0.137, bow: 0.18, spray: 20 }, speed: 0.68 },
  },
  build(fx) {
    const { height, neck, spread, thickness, bow, spray, lift } = fx.p as Record<
      'height' | 'neck' | 'spread' | 'thickness' | 'bow' | 'spray' | 'lift', number>;
    const k = Math.sqrt(fx.intensity);
    const half = spread * k;
    const start = height * (1 - neck);
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const close = { size: keys([0, 1], [0.42, 0.45], [0.78, 0]) };
    const flat = fx.look.solid > 0;
    const width = thickness * k;
    const bend = (x: number) => bow * x * x * k;

    // Two ripples run away from the concave footprint, half a cycle apart.
    for (const offset of [0, 0.5]) {
      const wave = (u: number) => ((calm ? 1 : 2) * u + offset) % 1;
      fx.shape(ring, { name: 'ripples', space: 'ground', pos: [0, -bow * k * 0.26],
        size: [u => half * (0.78 + 0.62 * wave(u)), u => k * (0.12 + 0.44 * wave(u))],
        color: 'primary', color2: 'secondary', alpha: u => Math.sin(Math.PI * wave(u)) * 0.78,
        p: { radius: 0.84, width: u => 0.13 - 0.09 * wave(u), bloom: 0.15 }, close });
    }

    // Each streamlet lands in half a second. Solve the launch vector for its
    // own point on the arc, accounting for the drop due to gravity in flight.
    const pull = start * 1.6;
    const vy = 2 * start - pull * 0.25;
    for (let i = -4; i <= 4; i++) {
      const lane = i / 4;
      const vx = 2 * half * lane;
      const vz = 2 * bend(lane);
      const outer = Math.abs(i) === 4;
      const shift = fx.rand.range(0.94, 1.06);
      const spacing = half / 4;
      const weight = (flat ? 0.8 : 1.15) * shift;
      // The rolled edges are thicker than the interior film. Keep their depth
      // tied to travel along the sheet rather than random particle depth.
      if (outer || Math.abs(i) === 2) {
        fx.sprites({ name: outer ? 'lips' : 'sheet', sprite: 'disc', rate: 62 * fx.intensity,
          depthLayout: false, from: { shape: 'disc', at: [lane * width * 0.33, start], r: width * 0.14 },
          flight: { from3d: { shape: 'sphere', at: [lane * width * 0.33, start, 0], r: width * 0.14 },
            tilt: Math.atan2(vz, Math.hypot(vx, vy)) },
          dir: Math.atan2(-vy, vx), spread: 0.028, speed: Math.hypot(vx, vy), gravity: pull,
          life: 0.5, size: weight * (width * 0.37 + spacing * 0.5),
          sizeOver: u => (0.34 + 0.78 * u) * Math.min(1, (1 - u) * 18),
          each(p) { p.z = bend(lane) * p.u + (p.r[1] - 0.5) * width * 0.32; },
          rot: 'velocity', aspect: [1.35, 1.85], glow: 0.04,
          color: outer ? ['primary', 'core', 'primary'] : ['core', 'primary', 'secondary'], close });
      } else {
        fx.field({ name: 'sheet', sprite: 'disc', rate: (calm ? 88 : 68) * fx.intensity,
          depthLayout: false, from3d: { shape: 'sphere', at: [lane * width * 0.33, start, 0], r: width * 0.16 },
          tilt: Math.atan2(vz, Math.hypot(vx, vy)), dir: Math.atan2(-vy, vx), spread: 0.024,
          speed: Math.hypot(vx, vy, vz), gravity: pull, life: 0.5, size: weight * (width * 0.37 + spacing * 0.5),
          sizeOver: u => (0.35 + 0.78 * u) * Math.min(1, (1 - u) * 18),
          rot: 'velocity', aspect: [1.35, 1.85], glow: 0.04,
          color: i % 3 === 0 ? ['primary', 'accent', 'primary'] : ['core', 'primary', 'secondary'], close });
      }
    }

    // The round column ends slightly inside the spreading streamlets.
    const length = height * neck + width * 1.18;
    fx.field({ name: 'jet', sprite: 'disc', rate: 160 * fx.intensity, life: 0.25,
      from3d: { shape: 'sphere', at: [0, height, 0], r: width * 0.22 }, dir: -Math.PI / 2,
      spread: 0.035, speed: length * 3.5, gravity: length * 4, size: width * (flat ? 0.58 : 0.85),
      aspect: 1.65, rot: 'velocity', sizeOver: u => 1 - 0.28 * u, color: ['secondary', 'primary', 'primary'], close });

    for (let i = -1; i <= 1; i++) {
      const lane = i * 0.72;
      const kick = lift * (calm ? 0.52 : 1);
      fx.field({ name: 'splash', sprite: 'mote', from3d: { shape: 'box', w: 0.58 * half, h: 0.04, d: width,
        at: [lane * half, 0.04, bend(lane)] }, rate: spray * fx.intensity / 3, life: [0.25, 0.5],
        dir: Math.PI / 2 - lane * 0.72, spread: 1.15, tilt: 0.4 * Math.sin(phase + i * 2.4),
        speed: [kick * 0.58, kick], gravity: kick * 4, size: [0.035, 0.068], sizeOver: u => 1 - u * u,
        color: ['core', 'primary', 'accent'], close: { size: u => Math.max(0, 1 - 3 * u) } });
    }
    fx.sound('rain', { loop: true, volume: 0.29 });
  },
});
