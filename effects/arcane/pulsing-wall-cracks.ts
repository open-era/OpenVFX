import { defineEffect, keys } from '../../core/index.ts';
import { wallSplit } from '../../shapes/wall-split.ts';

export default defineEffect({
  id: 'arcane.pulsing-wall-cracks',
  title: 'Dark pulsing wall cracks',
  category: 'arcane',
  use: 'Place at the centre of a cursed wall to send repeated pulses of darkness down its fractures.',
  find: {
    en: ['dark pulsing cracks down wall', 'throbbing wall fissures', 'creeping shadow fractures', 'cursed masonry', 'black veins running down plaster'],
    zh: ['墙面向下脉动的黑色裂缝', '墙体裂纹', '暗影蔓延', '诅咒墙壁', '跳动的黑色裂隙'],
  },
  events: ['debuff.curse'],
  timing: 'loop', duration: 2, release: 0.55,
  extent: 2.75, extentMax: 3.6, kind: 'branch', objects: [],
  params: {
    height: { default: 4.6, min: 3.4, max: 5.8, about: 'Height of the central split in wall units.' },
    width: { default: 0.13, min: 0.08, max: 0.17, about: 'Half-width of the central opening between beats.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of side cracks running out of the main split.' },
    reach: { default: 1.65, min: 0.95, max: 2, about: 'Length of the largest side cracks.' },
    jaggedness: { default: 0.74, min: 0.32, max: 1, about: 'How sharply the crack changes course between joints.' },
    beats: { default: 2, min: 1, max: 4, about: 'Number of downward pulses per cycle, rounded to a whole beat.' },
    force: { default: 1, min: 0.4, max: 1.4, about: 'Extra opening of a fissure as each pulse passes.' },
  },
  variants: {
    hairline: { about: 'A slow fine split with three short forks for an early warning.', params: { width: 0.08, count: 3, reach: 1, force: 0.5, beats: 1 } },
    blight: { about: 'A dense, crooked web of sickly green veins across infected stone.', colors: ['#799e53', '#091420', '#c4e176'], params: { count: 9, reach: 2, jaggedness: 1, height: 3.6 } },
    rupture: { about: 'A broad violet rift that beats rapidly before the wall gives way.', colors: ['#7b418b', '#1a0a28', '#ef7ec7'], params: { width: 0.17, force: 1.4, beats: 4, height: 5.6, count: 4 } },
    moss: { about: 'Thick slow-breathing cushions of luminous moss glowing along wide soft seams.', colors: ['#7cb34f', '#143018', '#e4ff96'], glow: 1.2, saturation: 1.15, brightness: 1.05, speed: 0.6, params: { width: 0.17, height: 3.8, count: 4, reach: 1.1, jaggedness: 0.42, beats: 1, force: 0.5 } },
    greyVeins: { about: 'Ashen grey veins whose slow pulse creeps upward through the stone.', colors: ['#8c8c8c', '#171717', '#c9c9c9'], speed: 0.75, reverse: true, params: { height: 4.8, width: 0.105, count: 8, reach: 1.8, jaggedness: 0.8, beats: 1, force: 0.95 } },
  },
  build(fx) {
    const { height, width, count, reach, jaggedness, beats, force } = fx.p as Record<
      'height' | 'width' | 'count' | 'reach' | 'jaggedness' | 'beats' | 'force', number>;
    const { rand } = fx;
    const beat = fx.reduced ? 1 : Math.round(beats);
    const calm = fx.reduced ? 1 : 0;
    const weight = width * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.7, 1], [0.9, 0]), p: { open: keys([0, 1], [0.35, 0.42], [0.7, 0]) } };

    // 3D: the fracture sits in an upright wall plane fixed in the scene (the game places the effect at
    // the wall's centre); z runs toward the viewer. The main rift is cut into the wall face, each fork
    // lies on a plaster plate whose tip peels out into the room, and its splinters dive back into the
    // stone. A pulse travelling down a crack also heaves its plate in depth: the rift sinks as it opens
    // and the forks lift toward the viewer. 2D hosts ignore z and facing and keep the same x/y drawing.
    const swellAt = (t: number, u: number, depth: number, travel: number) => {
      const phase = u * beat - (depth + t * travel) * (1 - calm);
      const wave = 0.5 + 0.5 * Math.cos(Math.PI * 2 * phase);
      return wave * wave * wave * force * (1 - 0.88 * calm);
    };

    // In the local frame, x follows the seam and y measures distance across it.
    // Record the joints in wall coordinates so forks stay embedded when restyled.
    function split(x: number, y: number, angle: number, length: number, depth: number, tier: number, rootZ: number, tilt: number) {
      const name = tier === 0 ? 'rift' : tier === 1 ? 'branches' : 'splinters';
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const thickness = weight * (tier === 0 ? 1 : tier === 1 ? 0.52 : 0.23);
      const span = length * 0.145 + thickness * 5.8;
      const bend = length * 0.22 / span;
      const travel = length * 0.76 / height;
      const side = rand.sign();
      const knots = Array.from({ length: 5 }, (_, i) =>
        side * (i % 2 === 0 ? 1 : -1) * jaggedness * bend * rand.range(0.11, 0.55));
      const [a, b, c, d, e] = knots as [number, number, number, number, number];
      // Tilt the crack's plate by `tilt` radians about the in-wall axis across its root, so the
      // tip rises (+z) or sinks (-z) while the root stays at `rootZ`. The facing normal follows.
      const rise = Math.sin(tilt), slope = Math.tan(tilt);
      const zCentre = rootZ + 0.5 * length * rise;
      const normal: [number, number, number] = [-dx * slope, -dy * slope, 1];
      const heave = tier === 0 ? -0.06 : tier === 1 ? 0.05 : -0.04;
      const centreZ = (u: number) => zCentre + heave * swellAt(0.5, u, depth, travel);
      const cx = x + dx * length / 2, cy = y + dy * length / 2;
      fx.shape(wallSplit, {
        name, close, rot: angle, size: [length * 0.68, span], pos: (u) => [cx, cy, centreZ(u)],
        facing: tier === 0 ? 'upright' : normal,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { a, b, c, d, e, width: thickness / span, seed: rand.range(1, 90), depth, travel, force, beat,
          root: tier ? 1 : 0, rough: jaggedness * bend * 0.32, calm, tone: fx.recoloured(name) ? 0 : 1 },
      });
      return knots.map((v, i) => {
        const t = (i + 1) / 6;
        return [x + dx * t * length - dy * v * span, y + dy * t * length + dx * v * span, depth + travel * t,
          zCentre + (t - 0.5) * length * rise] as const;
      });
    }

    const spine = split(0, height / 2, -Math.PI / 2, height, 0, 0, -0.05, 0);
    const first = rand.sign();
    for (let i = 0; i < Math.round(count); i++) {
      const k = (i * 3 + 1) % 5;
      const [x, y, delay, knotZ] = spine[k]!;
      const side = first * (i % 2 === 0 ? 1 : -1);
      const limit = k === 4 ? Math.min(reach * 0.65, height * 0.15) : reach;
      const length = limit * rand.range(0.7, 1);
      const angle = -Math.PI / 2 + side * rand.range(k === 4 ? 0.92 : 0.63, 1.37);
      const joints = split(x, y, angle, length, delay, 1, knotZ, 0.16 + 0.16 * ((i % 3) / 2));
      if (i % 3 !== 2) {
        const [sx, sy, start, jointZ] = joints[1 + rand.int(3)]!;
        split(sx, sy, angle - side * rand.range(0.62, 1.1), length * rand.range(0.34, 0.6), start, 2, jointZ, -(0.26 + 0.16 * (i % 2)));
      }
    }
    fx.sound('hit', { volume: 0.28, pitch: 0.54 });
  },
});
