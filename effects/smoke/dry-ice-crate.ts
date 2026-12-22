import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle, Vec3 } from '../../core/index.ts';
import { coldCrate, rimMist, crateShell, crateRim } from '../../shapes/dry-ice-crate.ts';

type Knob = 'width' | 'height' | 'depth' | 'rate' | 'radius' | 'reach' | 'curl' | 'fall';

// 3D-first: the case is a solid open-topped crate standing on the floor, and the painted drawing is its upright
// front face riding just in front of the solid. Everything is lifted by LIFT and the play centre moves with it, so
// 2D hosts cancel the lift exactly and keep the original drawing.
const LIFT = 0.82 * 1.06;
const CARD_GAP = 0.035;
const DEPTH_SHIFT = 0.08;

function build(fx: Fx<Knob>) {
  const { width, height, depth, rate, radius, reach, curl, fall } = fx.p as Record<Knob, number>;
  const flat = fx.look.solid > 0;
  const calm = fx.reduced;
  const volume = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.15, 0.78], [0.32, 0]) };
  const phase = fx.rand.angle();
  const rim = 0.74 * height;
  const base = -0.82 * height;
  const roll = (u: number) => phase + (calm ? 0.18 * Math.sin(u * TAU) : u * TAU);

  // Solid crate: the shell carries the walls, posts and battens, the rim carries the raised lip; both sit on the
  // floor in 3D and stay behind the painted face. Their depth comes from the effect's width.
  const k = width / height;
  const g = LIFT / height;
  const cardZ = 0.46 * width - DEPTH_SHIFT + CARD_GAP;
  fx.mesh({
    name: 'crate', geometry: crateShell(k, g), size: height, pos: [0, DEPTH_SHIFT, 0], rot: 0, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.05,
    fallback: 'none', close,
  });
  fx.mesh({
    name: 'crate', geometry: crateRim(k, g), size: height, pos: [0, DEPTH_SHIFT, 0], rot: 0, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.1,
    fallback: 'none', close,
  });
  fx.shape(coldCrate, {
    name: 'crate', pos: [0, LIFT, cardZ], facing: 'upright', size: [width, height],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { brace: 0.086 * height / width }, close: { size: keys([0, 1], [0.29, 1], [0.68, 0]) },
  });

  for (const side of [-1, 1]) {
    const offset = fx.rand.angle();
    const seed = fx.rand.range(2, 27);
    // The broad, flattened banks spread away from each corner at the foot of the case, lying on the floor.
    const poolX = side * (0.92 * width + 0.19 * reach);
    const poolY = LIFT + base + 0.035;
    fx.shape(rimMist, {
      name: 'pool', space: 'ground',
      pos: (u: number): Vec3 => [poolX, poolY, 0.035 + 0.012 * Math.sin(roll(u) + offset)],
      size: [u => reach * (1 + 0.08 * Math.sin(roll(u) + offset)), u => radius * volume * (1.04 + 0.19 * Math.cos(roll(u) + offset))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.02, alpha: flat ? 1 : 0.8,
      p: { seed, curl, lobes: 4.7, phase: u => side * roll(u) + offset }, close,
    });
    // The first bank clears the corner. A narrower stream spills over the front, leaving the brace visible.
    for (const front of [false, true]) {
      const x = side * width * (front ? 0.63 : 0.95);
      const r = radius * volume * (front ? 0.62 : 1) * (flat ? 0.69 : 1);
      const life = calm ? 2 : 1;
      const acceleration = fall * (front ? 0.82 : 1);
      const gravity = height * acceleration / (life * life);
      // Retire each cloud as its centre enters the bank instead of trailing below the case.
      const settle = Math.min(1, Math.sqrt(3.12 / acceleration) + 0.055);
      const drift = (front ? 0.09 : 0.34) * reach / life;
      if (!flat && !front) {
        // Diffuse condensation between the curls, moving under the same forces as their edges.
        fx.sprites({
          name: 'cascade', sprite: 'mote', rate: rate * fx.intensity, life,
          from: { shape: 'point', at: [x, LIFT + rim] }, dir: side < 0 ? Math.PI : 0, spread: 0.1,
          speed: [0.52 * drift, drift], gravity, size: [r, 1.55 * r],
          sizeOver: keys([0, 0], [0.18, 0.87], [settle * 0.81, 1.13], [settle, 0]),
          alphaOver: keys([0, 0], [0.24, 0.36], [settle * 0.76, 0.52], [settle, 0]),
          color: ['accent', 'core', 'primary'], glow: 0, close: { size: keys([0, 1], [0.34, 0]) },
        });
      }
      fx.sprites({
        name: front ? 'trickles' : 'cascade', sprite: 'puff', rate: rate * fx.intensity * (front ? 0.49 : 1),
        from: { shape: 'line', from: [x - 0.09 * width, LIFT + rim], to: [x + 0.09 * width, LIFT + rim] },
        life, dir: side < 0 ? Math.PI : 0, spread: 0.22, speed: [0.48 * drift, drift], gravity,
        size: [0.63 * r, r], sizeOver: keys([0, 0], [0.13, 0.88], [0.56, 1.08], [settle * 0.86, 1.38], [settle, 0]),
        wobble: { amp: curl * (calm ? 0.025 : 0.11), freq: 1.2 }, spin: [-curl, curl],
        depthOffset: (p: Particle) => (p.r[3] - 0.5) * (front ? 0.26 : 0.34) * width * p.u,
        color: front ? ['core', 'accent', 'primary'] : ['core', 'primary', 'accent', 'primary'],
        alpha: flat ? 1 : 0.58, alphaOver: keys([0, 0], [0.12, 1], [0.65, 0.94], [1, 0]), glow: 0.04,
        close: { size: keys([0, 1], [0.34, 0]) },
      });
    }
    fx.shape(rimMist, {
      name: 'crown',
      pos: (u: number): Vec3 => [side * 0.45 * width, LIFT + rim + depth * 0.16, side * 0.12 * width + 0.03 * Math.sin(roll(u) + offset)],
      facing: [Math.sin(side * 0.42), 0.42, Math.cos(side * 0.42)],
      size: [0.9 * width, u => depth * volume * (flat ? 1 : 1.36) * (0.93 + 0.13 * Math.cos(roll(u) + offset))],
      color: 'accent', color2: 'primary', color3: 'core', alpha: flat ? 1 : 0.96, glow: 0.04,
      p: { seed: seed + 1.2, curl, lobes: 3.4, phase: u => side * roll(u) + offset }, close,
    });
  }
  fx.sound('whoosh', { loop: true, pitch: 0.68, volume: 0.14 });
}

export default defineEffect({
  id: 'smoke.dry-ice-crate', title: 'Dry ice spilling over a crate', category: 'smoke',
  use: 'Place at the centre of an open supply crate for cold fog that curls over the rim and pools at its feet.',
  find: {
    en: ['dry ice fog overflows crate', 'cold vapour spilling down box sides', 'mist cascading over a cooler rim', 'cryogenic cargo leak', 'fog pouring out of a chest'],
    zh: ['干冰雾溢出木箱', '冷雾沿箱壁流下', '冷气从箱口涌出', '冷藏箱冒白雾', '箱底积雾'],
  },
  kind: 'vapour', objects: ['crate'], events: ['weather.fog'], elemental: true,
  timing: 'loop', duration: 2, release: 0.7, center: [0, LIFT], extent: 2.65, extentMax: 3.65,
  params: {
    width: { default: 1.25, min: 0.95, max: 1.65, about: 'Half width of the crate and spacing of the two falls.' },
    height: { default: 1.06, min: 0.78, max: 1.42, about: 'Half height of the case, also setting the drop to the floor.' },
    depth: { default: 0.53, min: 0.29, max: 0.85, about: 'Depth of the rolling fog above the lip.' },
    rate: { default: 23, min: 13, max: 37, about: 'Puffs pouring over each corner per second.' },
    radius: { default: 0.36, min: 0.24, max: 0.5, about: 'Width of the tumbling clouds and depth of the floor mist.' },
    reach: { default: 1.17, min: 0.76, max: 1.62, about: 'How far the banks fan out along the floor.' },
    curl: { default: 0.54, min: 0.2, max: 0.8, about: 'Strength of eddies on the surface and in the falls.' },
    fall: { default: 4.35, min: 3.55, max: 5.15, about: 'Downward acceleration in case half heights per second squared.' },
  },
  variants: {
    frostChest: { about: 'A wide low chest sheds a heavy blanket of silver mist.', colors: ['#94cceb', '#35507d', '#dcf4ff'], params: { width: 1.56, height: 0.8, radius: 0.46, reach: 1.58, rate: 33 } },
    leakingSample: { about: 'Thin green trails creep down a tall leaking specimen case.', colors: ['#5ecfaa', '#235964', '#caff99'], params: { width: 0.96, height: 1.38, rate: 14, radius: 0.25, depth: 0.34, reach: 0.79 } },
    rollingBoil: { about: 'Dense, restless violet clouds boil over the rim of a volatile shipment.', colors: ['#b88afe', '#493281', '#f4cfff'], speed: 1.27, params: { depth: 0.82, curl: 0.79, fall: 5, rate: 36, radius: 0.44 } },
  },
  build, reduced: build,
});
