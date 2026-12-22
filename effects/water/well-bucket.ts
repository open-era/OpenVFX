import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { wellMouth, wellPail } from '../../shapes/well-bucket.ts';

const duration = 3.2;

export default defineEffect({
  id: 'water.well-bucket',
  title: 'Dripping bucket pulled from a well',
  category: 'water',
  use: 'Place at the centre of the well mouth when a player draws a full bucket and water drips back into the shaft.',
  find: {
    en: ['dripping bucket pulled from well', 'haul up a wet pail on a rope', 'draw water from a stone well', 'water dripping off a rising bucket'],
    zh: ['从井里提起滴水的水桶', '水井打水', '绳子吊起木桶', '水滴落回井口'],
  },
  events: ['water.splash'], timing: 'once', duration,
  extent: 2.32, extentMax: 2.8, center: [0, 0.72],
  kind: 'drops', objects: ['well', 'rope', 'pail'],
  params: {
    rim: { default: 1.84, min: 1.6, max: 2.24, about: 'Half span of the stone well at the lip.' },
    bucket: { default: 0.77, min: 0.58, max: 0.9, about: 'Size of the hanging pail and its arched handle.' },
    height: { default: 1.58, min: 1.2, max: 1.94, about: 'Height of the raised waterline above the curb.' },
    haul: { default: 1.58, min: 1.15, max: 1.92, about: 'Seconds to pull the pail clear and bring it to rest.' },
    swing: { default: 0.18, min: 0.04, max: 0.32, about: 'Sideways travel of the suspended bucket.' },
    cord: { default: 0.078, min: 0.045, max: 0.135, about: 'Thickness of the rope above the handle.' },
    count: { default: 9, min: 4, max: 14, about: 'Number of drops shaken loose during the lift.' },
    radius: { default: 0.105, min: 0.065, max: 0.14, about: 'Radius of each bead as it separates from the base.' },
  },
  variants: {
    spring: { about: 'A small copper pail comes up quickly with a few clear drops.', speed: 1.18,
      colors: ['#38ccec', '#19417a', '#7beaff', '#edffff'], params: { bucket: 0.6, count: 5, haul: 1.2, height: 1.9 },
      parts: { pail: { colors: ['#e99249', '#77391e', '#fff4ab'] }, well: { colors: ['#9d9ca8', '#40384e', '#cddde1'] } } },
    overflowing: { about: 'A heavy bucket sheds fat drops in a wide swinging arc.',
      params: { bucket: 0.9, cord: 0.13, radius: 0.105, count: 14, swing: 0.31, rim: 2.15, haul: 1.9 },
      colors: ['#43bfce', '#203956', '#bcf5fa', '#ffffff'] },
    cavern: { about: 'A low, slow draw from a violet pool in a narrow shaft.', speed: 0.78,
      colors: ['#b293ff', '#442478', '#fa7fe0', '#fff4fa'], params: { height: 1.22, swing: 0.05, rim: 1.61, count: 4, radius: 0.1 } },
    pouringIn: { about: 'A pail held above the well catches a steady pour of fat drops from above, ringing its brimming water.',
      gravity: 1.5, intensity: 1.8,
      colors: ['#35c8e8', '#154a86', '#a2f3ff', '#f6ffff'],
      params: { bucket: 0.9, height: 1.6, haul: 1.15, swing: 0.04, count: 14, radius: 0.14, rim: 1.6 },
      parts: {
        beads: { off: true },
        drops: { offset: [0, 2.104], size: 1.6 },
        ripples: { offset: [0, 1.64], size: 0.26, colors: { accent: '#0a4f7a', core: '#1f9fd0' } },
        pail: { colors: ['#e0b06a', '#805326', '#fff2c8'] },
        well: { colors: ['#8fa3ae', '#384654', '#cfe4ea'] },
      } },
    splashDrip: { about: 'A fresh-pulled pail throws a wide splash of rings across the well mouth before fat drops begin to drip from its base.',
      colors: ['#2ec8e8', '#0d376b', '#b8f6ff', '#ffffff'],
      params: { haul: 1.85, height: 1.66, count: 10, radius: 0.12, swing: 0.11 },
      parts: {
        ripples: { delay: -0.8, speed: 1.35, size: 2.15, glow: 2.2, colors: { accent: '#6fe6ff', core: '#ffffff' } },
        drops: { delay: 0.55, speed: 1.3, size: 1.35 },
        beads: { delay: 0.55, speed: 1.3, size: 1.15 },
        pail: { colors: ['#d6a25c', '#6b4421', '#fff0c4'] },
        well: { colors: ['#8497a6', '#334155', '#c9e0e8'] },
      } },
  },
  build(fx) {
    const { rim, bucket, height, haul, swing, cord, count, radius } = fx.p as Record<
      'rim' | 'bucket' | 'height' | 'haul' | 'swing' | 'cord' | 'count' | 'radius', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.68, 0.68);
    const side = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    const show = (u: number) => ease.smooth(clamp01(u / 0.095)) * ease.smooth(clamp01((0.98 - u) / 0.19));
    const pull = (u: number) => clamp01((duration * u - 0.13) / haul);
    const sway = (u: number) => side * swing * (calm ? 0.15 : 1) * Math.sin(phase + u * 12.5) * (1 - 0.65 * u);
    const level = (u: number) => {
      const t = pull(u);
      const f = calm ? 0.37 + 0.63 * ease.smooth(t) : ease.smooth(t) + 0.045 * Math.sin(4 * Math.PI * t) * Math.sin(Math.PI * t);
      return height * f;
    };
    const rise = (u: number) => level(u) * show(u);
    const size = (u: number) => bucket * show(u);
    const span = (u: number) => rim * 1.16 * show(u);
    const x = (u: number) => sway(u) * show(u);
    const top = height + 0.74 * bucket + 0.74;
    const stones = { name: 'well', size: [span, (u: number) => 0.61 * span(u)] as const,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 } as const;
    fx.shape(wellMouth, stones);
    const knot = (u: number) => rise(u) + 0.72 * size(u);
    fx.ribbon({ name: 'rope', width: u => cord * 1.28 * show(u), taper: () => 1, alpha: show, color: ['accent', 'primary', 'secondary'],
      path: (s, u) => [(1 - s) * x(u), knot(u) * (1 - s) + top * show(u) * s] });
    fx.shape(wellPail, { name: 'pail', pos: u => [x(u), rise(u)], size,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { tilt: u => 0.24 * sway(u) } });
    fx.shape(disc, { name: 'rope', pos: u => [x(u), knot(u)], size: [u => 1.55 * cord * show(u), u => 1.87 * cord * show(u)],
      color: 'secondary', color2: 'primary', glow: 0, p: { hole: -0.12, bloom: 0 } });

    // A droplet stretches while attached. On release the sprite starts at that same point.
    const n = Math.max(3, Math.round(count * Math.min(1.3, Math.sqrt(fx.intensity))));
    const start = 0.13 + 0.57 * haul;
    const gravity = 13;
    for (let i = 0; i < n; i++) {
      const at = start + (2.35 - start) * (i + fx.rand.range(0, 0.42)) / n;
      const r = radius * fx.rand.range(0.78, 1.15) * Math.pow(fx.intensity, 0.15);
      const dx = bucket * fx.rand.range(0.08, 0.6) * (i % 2 ? -1 : 1);
      const grow = fx.rand.range(0.13, 0.23);
      const y = (u: number) => level(u) - 0.88 * bucket;
      const time = (u: number) => (at - grow + grow * u) / duration;
      fx.shape(disc, { name: 'beads', at: at - grow, dur: grow,
        size: [u => r * ease.out(u), u => r * ease.out(u) * (1 + 0.84 * u)],
        pos: u => [sway(time(u)) + dx, y(time(u)) - 0.75 * r * u],
        color: 'primary', color2: 'core', p: { hole: -0.1, bloom: 0 } });
      const px = sway(at / duration) + dx;
      const py = y(at / duration) - 0.75 * r;
      const life = Math.sqrt(2 * Math.max(0.1, py + 0.08) / gravity);
      fx.sprites({ name: 'drops', at, count: 1, sprite: 'disc', from: { shape: 'point', at: [px, py] },
        size: r / fx.look.chunk, aspect: 1.65, rot: Math.PI / 2, life, gravity, speed: 0,
        color: ['core', 'primary', 'accent'], sizeOver: keys([0, 1], [0.78, 0.96], [1, 0]), glow: 0.14 });
      if (i % 2 === 0 && py > 0.14 && fx.look.gravity > 0) {
        const acceleration = gravity * fx.look.gravity - fx.look.lift;
        const fall = Math.sqrt(2 * (py + 0.08) / Math.max(0.01, acceleration));
        const hit = px + 0.5 * fx.look.wind * fall * fall;
        if (fall <= life + 0.015 && Math.abs(hit) < 0.53 * rim && at + fall < 2.86) {
          const closing = (u: number) => show((at + fall + 0.28 * u) / duration);
          const spread = (u: number) => r * (1.7 + 3.9 * ease.out(u)) * closing(u);
          fx.shape(ring, { name: 'ripples', at: at + fall, dur: 0.28, pos: u => [hit * closing(u), -0.08 * closing(u)],
            size: [u => 1.75 * spread(u), u => 0.56 * spread(u)], color: 'accent', color2: 'core',
            p: { radius: 0.4, width: u => 0.24 * (1 - u * u), bloom: 0 }, alpha: u => 1 - u * u });
          fx.sound('pop', { at: at + fall, volume: 0.14, pitch: 1.23 + 0.14 * (i % 3) });
        }
      }
    }
    fx.shape(wellMouth, { ...stones, p: { front: 1 } });
    fx.sound('hit', { at: 0.13 + haul, volume: 0.14, pitch: 0.76 });
  },
});
