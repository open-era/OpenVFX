import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { sheepFace, shornBody, woolLock } from '../../shapes/sheep-shearing.ts';

export default defineEffect({
  id: 'pickup.sheep-shearing',
  title: 'Sheep shearing',
  category: 'pickup',
  use: 'Play at the centre of a sheep as a shearing pass rolls its fleece off for collection.',
  find: {
    en: ['curly fleece peeling off sheep', 'sheep shearing', 'clip lamb wool', 'harvest wool', 'rolled fleece', 'farm animal haircut'],
    zh: ['剪羊毛', '绵羊脱毛', '卷曲的羊毛从羊身上剥离', '收获羊毛'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 1.8, extent: 1.53, extentMax: 1.95, center: [-0.13, 0.22],
  kind: 'sweep', objects: ['sheep'],
  params: {
    locks: { default: 5, min: 4, max: 6, about: 'Number of overlapping wool locks across the back in each row.' },
    loft: { default: 1, min: 0.82, max: 1.24, about: 'Fullness of the coat before and after clipping.' },
    curl: { default: 1.65, min: 1.05, max: 2.25, about: 'Spiral turns per lock of wool.' },
    pass: { default: 0.44, min: 0.32, max: 0.53, about: 'Fraction of the play taken by the shearing pass.' },
    roll: { default: 0.44, min: 0.34, max: 0.53, about: 'Bending radius of the fleece as it rolls back.' },
    lift: { default: 0.47, min: 0.24, max: 0.72, about: 'Distance the finished bundle lifts free of the rump.' },
    clippings: { default: 14, min: 5, max: 30, about: 'Loose wisps released along the cut.' },
  },
  variants: {
    lamb: { about: 'A small lamb sheds a fine coat in one quick pass.', scale: 0.76, speed: 1.25, params: { loft: 0.84, locks: 6, pass: 0.33, clippings: 6 } },
    winterCoat: { about: 'A thick winter fleece lifts away in a broad, slow roll.', speed: 0.82, params: { locks: 4, loft: 1.22, roll: 0.51, lift: 0.61, pass: 0.51 } },
    merino: { about: 'A dense cream fleece with close curls unrolls from a brown sheep.', colors: ['#b47a53', '#573536', '#e1b687', '#fff4d6'], params: { locks: 6, curl: 2.05, clippings: 24 } },
  },
  build(fx) {
    const { locks, loft, curl, pass, roll, lift, clippings } = fx.p as Record<'locks' | 'loft' | 'curl' | 'pass' | 'roll' | 'lift' | 'clippings', number>;
    const count = Math.round(locks);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const enter = (u: number) => ease.outCubic(clamp01(u / 0.14));
    const scale = (u: number) => k * enter(u) * ease.smooth(clamp01((0.97 - u) / 0.19));
    const progress = (u: number) => ease.smooth(clamp01((u - 0.14) / pass));
    const free = (u: number) => ease.out(clamp01((u - 0.14 - pass) / 0.21));
    const bundle = (u: number) => ease.smooth(clamp01((0.92 - u) / 0.16));
    const turn = (u: number) => free(u) * (calm ? 0.32 : 1.26);
    const blink = fx.rand.range(0.54, 0.71);
    const liftZ = (0.08 + lift * 0.30) * (calm ? 0.5 : 1);
    const coatLoft = 0.82 + 0.18 * loft;
    fx.shape(shornBody, {
      name: 'sheep', dur: 1.8, size: u => 1.28 * scale(u), facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'core',
    });

    // Bend a sheet around a moving tangent. Locks ahead of the cut stay on the animal;
    // the two rows follow different radii around the very same centre of curvature, and wrap
    // over the barrel of the back in depth: the top row near the spine, the lower row on the near flank.
    for (const row of [1, -1]) {
      for (let i = 0; i < count; i++) {
        const x = 1.08 * (i / (count - 1) - 0.5) + 0.03 * row + fx.rand.range(-0.026, 0.026);
        const y = row * (0.192 - 0.2 * x * x) + fx.rand.range(-0.023, 0.023);
        const phase = fx.rand.angle();
        const radius = (0.277 + 0.42 / count) * loft * fx.rand.range(0.92, 1.08);
        const wrap = Math.sqrt(Math.max(0.16, 1 - (x / 0.72) ** 2));
        const zCoat = (row < 0 ? 0.25 : 0.07) * coatLoft * wrap + 0.03 * Math.cos(phase);
        const bend = (u: number) => Math.max(0, x - 0.6 + 1.22 * progress(u)) / roll;
        fx.shape(woolLock, {
          name: 'fleece', dur: 1.8, color: row < 0 ? 'accent' : 'core', color2: 'accent', color3: 'secondary',
          facing: 'upright',
          size: u => radius * scale(u) * bundle(u),
          pos: u => {
            const angle = bend(u);
            const pulled = free(u);
            const r = (roll - y) * (1 - 0.36 * pulled) * bundle(u);
            const arc = angle * (1 + 0.58 * pulled) + turn(u);
            const s = scale(u);
            return [s * (x - roll * angle + r * Math.sin(arc) - 0.25 * pulled),
              s * (0.04 + roll - r * Math.cos(arc) + (0.13 + lift * 0.9) * pulled * (calm ? 0.52 : 1)),
              s * (zCoat + liftZ * pulled)];
          },
          rot: u => phase + (bend(u) + turn(u)) * (calm ? 0.16 : 1), p: { curl },
        });
      }
    }
    fx.shape(sheepFace, {
      name: 'sheep', dur: 1.8, size: u => 0.52 * scale(u),
      facing: 'upright',
      pos: u => [0.69 * scale(u), (0.23 + 0.05 * progress(u)) * scale(u), 0.31 * scale(u)],
      rot: u => -0.15 + 0.18 * progress(u), color: 'secondary', color2: 'accent', color3: 'core',
      p: { blink: u => ease.smooth(clamp01(1 - Math.abs(u - blink) / 0.046)) },
    });
    for (let step = 0; step < 4; step++) {
      const t = (step + 0.5) / 4;
      fx.sprites({
        name: 'clippings', sprite: 'puff', at: (0.14 + pass * t) * 1.8, count: clippings * fx.intensity / 4,
        from: { shape: 'point', at: [k * (0.69 - 1.22 * ease.smooth(t)), 0.42 * k] },
        life: [0.31, 0.54], size: [0.055 * k, 0.1 * k], sizeOver: u => 1 - u * u,
        dir: 0.92, spread: 2.3, speed: [0.7 * k, (calm ? 1 : 1.95) * k], gravity: 5 * k,
        spin: [-5, 5], color: ['core', 'accent', 'primary'],
        depthOffset: p => (0.06 + 0.24 * p.r[3] + 0.05 * p.u) * k,
      });
    }
    fx.sound('hit', { at: 0.14 * 1.8, pitch: 1.65, volume: 0.16 });
    fx.sound('hit', { at: (0.14 + pass) * 1.8, pitch: 1.22, volume: 0.22 });
  },
});
