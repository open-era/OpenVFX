import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { jointBeam, jointGlint, jointPost } from '../../shapes/wood-joint-snap.ts';

type Knob = 'strain' | 'throw' | 'spin' | 'glint' | 'splinters' | 'sawdust' | 'chunks' | 'speed' | 'ring';
const duration = 1.42;
const jointY = 1.297;

function joint(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { strain, throw: toss, spin, glint, splinters, sawdust, chunks, speed, ring: ringReach } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const jam = Math.sin(fx.rand.angle()) * 0.3;
    const grainP = 0.5 + 0.5 * Math.sin(fx.rand.angle() * 1.7 + 0.6);
    const grainB = 0.5 + 0.5 * Math.cos(fx.rand.angle() * 1.3);
    const move = calm ? 0.42 : 1;
    const kick = calm ? 0.6 : 1;
    const snapAt = strain;
    const since = (u: number) => Math.max(0, u * duration - snapAt);
    const shiver = (u: number) => {
      const t = u * duration;
      if (t >= snapAt) return 0;
      const a = t / snapAt;
      return 0.016 * Math.sin(t * 68 + jam * 3) * a * a * (calm ? 0.35 : 1);
    };
    const recoil = (u: number) => {
      const t = since(u);
      if (t <= 0) return 0;
      return -0.05 * Math.exp(-t * 6) * Math.sin(t * 46) * move;
    };

    // The upright post stays planted on the ground; the crack creeps across its face and the mortise opens at the snap.
    const postHold = keys([0, 1], [0.76, 1], [0.91, 0.62], [0.985, 0]);
    fx.shape(jointPost, {
      name: 'post', dur: duration,
      size: [u => 0.55 * postHold(u), u => 1.38 * postHold(u)],
      pos: u => [0.045 - 0.495 * postHold(u) + recoil(u) - shiver(u), jointY * postHold(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { grain: grainP, split: u => clamp01(since(u) / 0.055), seam: u => clamp01((u * duration) / Math.max(0.01, snapAt)) },
    });

    // The rail wrenches free of the tenon at joint height, pitches nose-down to the right and tumbles away.
    const beamHold = keys([0, 1], [0.58, 1], [0.75, 0.72], [0.88, 0]);
    const flight = (u: number) => {
      const t = since(u);
      if (t <= 0) return [0, 0] as const;
      const v = toss * move;
      const adv = v * (1 - Math.exp(-0.9 * t)) / 0.9;
      const lift = 0.3 * v * t;
      const drop = 0.5 * 5.2 * fx.look.gravity * t * t;
      const drift = 0.5 * fx.look.wind * t * t;
      return [adv + drift, lift - drop] as const;
    };
    fx.shape(jointBeam, {
      name: 'beam', dur: duration,
      size: [u => 1 * beamHold(u), u => 0.36 * beamHold(u)],
      pos: u => {
        const [dx, dy] = flight(u);
        return [0.99 + shiver(u) + dx, jointY + dy];
      },
      rot: u => -spin * since(u) * move * (calm ? 0.7 : 1),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { grain: grainB, split: u => clamp01(u >= snapAt / duration ? since(u) / 0.055 : 0) },
    });

    // Glint: star flare on the peg, an echoing ring and a few bright flecks thrown off.
    const gleam = keys([0, 0.22], [0.13, 1], [0.4, 0.72], [0.82, 0.14], [1, 0]);
    const gRadius = glint * k * (calm ? 0.82 : 1);
    const roll = Math.sin(fx.rand.angle()) * 0.24;
    fx.shape(jointGlint, {
      name: 'glint', at: snapAt, dur: 0.36,
      size: [u => 1.32 * gRadius * gleam(u), u => 1.34 * gRadius * gleam(u)],
      pos: [-0.11, jointY],
      rot: u => roll + 0.4 * ease.out(u),
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.86,
      p: { sharp: 6.2 + jam * 0.9 },
    });
    fx.shape(ring, {
      name: 'glint', at: snapAt, dur: 0.24,
      pos: [-0.11, jointY], size: u => 1.12 * gRadius * (0.35 + 0.65 * ease.outCubic(u)),
      color: 'accent', color2: 'core', alpha: u => (1 - u) * (1 - u), glow: 0.5,
      p: { radius: 0.70, width: u => 0.10 * (1 - u) + 0.008, bloom: 0.45 },
    });
    fx.sprites({
      name: 'glint', at: snapAt, sprite: 'spark',
      count: Math.ceil((7 + glint * 5) * fx.intensity),
      from: { shape: 'disc', at: [-0.11, jointY], r: 0.09 * k },
      flight: { from3d: { shape: 'sphere', at: [-0.11, jointY, 0.02], r: 0.09 * k }, tilt: 0.16, dragZ: 1.4 },
      life: [0.2, 0.42], speed: [1.2 * k * kick, 3.2 * k * kick], drag: 2.8, gravity: 1.4,
      size: [0.045, 0.078], aspect: [1.4, 2.4], sizeOver: fall(0.28, ease.in),
      color: ['core', 'accent', 'primary'], glow: 0.85, spin: [-3, 3],
    });

    // Torn splinters spray out of the break in three dimensions.
    fx.sprites({
      name: 'splinters', at: snapAt, emit: 0.055, sprite: 'shard',
      count: Math.ceil(splinters * fx.intensity),
      from: { shape: 'disc', at: [0.02, jointY], r: 0.13 * k },
      flight: { from3d: { shape: 'sphere', at: [0.02, jointY, 0.03], r: 0.17 * k }, tilt: 0.22, dragZ: 1.5 },
      dir: 0.35 + jam * 0.4, spread: 2.9,
      speed: [speed * k * 0.45 * kick, speed * k * kick],
      life: [0.34, 0.62], gravity: 8.8, drag: 2.0, spin: [-9, 9],
      size: [0.06, 0.115], aspect: [1.8, 3.3], sizeOver: fall(0.4, ease.in),
      color: ['core', 'primary', 'secondary'], glow: 0.06,
    });

    // Fine sawdust fills a small volume around the joint and settles slowly.
    fx.field({
      name: 'sawdust', at: snapAt * 0.86, emit: 0.22, sprite: 'mote',
      count: Math.round(sawdust * fx.intensity),
      from3d: { shape: 'box', at: [0.06, jointY, 0.03], w: 0.46 * k, h: 0.34 * k, d: 0.32 * k },
      dir: 0.34, spread: 2.9,
      speed: [0.35 * speed * k * kick, 1.25 * speed * k * kick],
      gravity: 4.6, gravityZ: -0.5, drag: 3.0, dragZ: 2.4,
      life: [0.42, 0.86], size: [0.038, 0.072], sizeOver: u => 1 - u * u,
      color: ['core', 'primary', 'secondary'], glow: 0.12,
    });

    // Chunky wedges tumble off the torn tenon and drop to the ground.
    const chunkR = 0.115 * k;
    fx.mesh({
      name: 'chunks', at: snapAt, dur: 0.86, geometry: 'shards',
      count: Math.ceil(chunks * fx.intensity),
      pos: [0.08 * k, 0, jointY + 0.05 * k], radius: 0.11 * k, variation: 0.62, rot: jam * 2.1,
      size: u => chunkR * (1 - u * u * u),
      speed: 0.52 * speed * k * kick, lift: (calm ? 0.9 : 2.1) * k * kick,
      gravity: 8.6, drag: 1.35, spin: (calm ? 2.5 : 7.5) * k * kick,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.18,
      fallback: 'none',
    });

    // Dust rings spread on the ground at the foot of the post.
    const reach = ringReach * k * (calm ? 0.85 : 1);
    fx.shape(ring, {
      name: 'floorDust', space: 'ground', at: snapAt, dur: 0.64,
      pos: [0, 0], size: u => reach * (0.35 + 0.85 * ease.outCubic(u)),
      color: 'secondary', color2: 'primary', alpha: u => 1 - u * u, glow: 0.14,
      p: { radius: 0.74, width: u => 0.13 * (1 - u) + 0.012, bloom: 0.42 },
    });
    fx.shape(ring, {
      name: 'floorDust', space: 'ground', at: snapAt + 0.09, dur: 0.54,
      pos: [0, 0], size: u => reach * 0.66 * (0.35 + 0.75 * ease.outCubic(u)),
      color: 'primary', color2: 'secondary', alpha: u => (1 - u) * 0.85, glow: 0.1,
      p: { radius: 0.70, width: u => 0.09 * (1 - u) + 0.01, bloom: 0.34 },
    });

    fx.signal('snap', snapAt);
    fx.sound('pop', { at: snapAt * 0.5, pitch: 1.3, volume: 0.32 });
    fx.sound('hit', { at: snapAt, pitch: 0.86, volume: 0.9 });
    fx.sound('sparkle', { at: snapAt, pitch: 1.5, volume: 0.38 });
    fx.feel({ at: snapAt, shake: 0.12, hitstop: 22 });
  };
}

export default defineEffect({
  id: 'destruction.wood-joint-snap',
  title: 'Wood joint snap glint',
  category: 'destruction',
  use: 'Place on the foot of a timber post at a pegged corner joint when the mortise-and-tenon strains, snaps open and flashes a bright glint at the peg.',
  find: {
    en: ['wood joint snap glint', 'wooden joint snapping with a glint', 'mortise and tenon joint breaking', 'timber joint cracks and snaps', 'pegged wood joint snaps apart', 'wooden frame corner breaking with a flash'],
    zh: ['木榫接头断裂闪光', '榫卯接头崩裂', '木梁接头折断', '木工接头裂开闪光', '木钉折断'],
  },
  events: ['hit.heavy', 'break.wood'],
  timing: 'once',
  duration,
  extent: 2.35,
  extentMax: 2.75,
  center: [0.9, 0.45],
  kind: 'debris',
  objects: ['post', 'beam'],
  params: {
    strain: { default: 0.28, min: 0.17, max: 0.4, about: 'Seconds the crack creeps across the joint before the snap.' },
    throw: { default: 2.1, min: 1.4, max: 2.9, about: 'Horizontal launch speed of the freed beam in units per second.' },
    spin: { default: 1.55, min: 0.8, max: 2.3, about: 'Tumble rate of the freed beam in radians per second.' },
    glint: { default: 0.95, min: 0.6, max: 1.3, about: 'Reach of the four-pointed glint at the peg.' },
    splinters: { default: 22, min: 8, max: 44, about: 'Number of torn wood splinters thrown from the break.' },
    sawdust: { default: 46, min: 16, max: 92, about: 'Number of fine sawdust motes shaken out of the joint.' },
    chunks: { default: 6, min: 3, max: 12, about: 'Number of chunky wedges tumbling off the break.' },
    speed: { default: 5.4, min: 3.2, max: 7.4, about: 'Launch speed of splinters and wedges in units per second.' },
    ring: { default: 1.0, min: 0.65, max: 1.45, about: 'Outward reach of the dust rings at the foot of the post.' },
  },
  variants: {
    oak: {
      about: 'A heavy old-oak joint strains longer, reels more slowly and drops thick dark wedges with a warm amber glint.',
      colors: ['#b06a35', '#4a2618', '#ffc470', '#fff1cf'],
      params: { strain: 0.38, throw: 1.65, spin: 1.1, chunks: 10, speed: 4.6, glint: 0.85 },
    },
    pine: {
      about: 'A pale dry pine cracks fast and bursts into fine bright splinters and plenty of sawdust.',
      colors: ['#e8cf9a', '#8a5f38', '#fff0bd', '#fffdf0'],
      params: { strain: 0.18, splinters: 40, sawdust: 86, chunks: 4, speed: 6.6, glint: 0.78 },
    },
    glintSnap: {
      about: 'The break flashes a wide cool glint with only a few chips flying off.',
      colors: ['#9aa6b4', '#3b4652', '#cfe9ff', '#f6fcff'],
      params: { glint: 1.28, splinters: 10, sawdust: 18, chunks: 3, speed: 4.0, spin: 1.9 },
    },
  },
  build: joint(false),
  reduced: joint(true),
});
