import { defineEffect } from '../../core/index.ts';
import { collarBand, collarBolt, collarPole } from '../../shapes/metal-pole-collar.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ambient.metal-pole-collar',
  title: 'Tightening metal pole collar',
  category: 'ambient',
  use: 'Play at the fastening point when a split clamp locks a telescoping pole in place.',
  find: {
    en: ['tightening metal pole collar', 'shaft collar cinching shut', 'tighten a pipe clamp', 'threaded bolt draws jaws together', 'telescoping post lock'],
    zh: ['拧紧金属杆套环', '收紧管夹', '锁紧轴环', '伸缩杆锁扣', '螺栓紧固'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once', duration: 1.6,
  extent: 1.58, extentMax: 1.88,
  kind: 'rings', objects: ['pole'],
  params: {
    radius: { default: 0.44, min: 0.35, max: 0.53, about: 'Radius of the metal post inside the sleeve.' },
    length: { default: 1.13, min: 0.91, max: 1.39, about: 'Distance from the clamp to each end of the post.' },
    band: { default: 0.58, min: 0.43, max: 0.75, about: 'Height of the split clamping band.' },
    opening: { default: 0.31, min: 0.16, max: 0.42, about: 'Initial clearance on either side of the split.' },
    gauge: { default: 0.16, min: 0.115, max: 0.2, about: 'Radius of the fluted screw head.' },
    lock: { default: 0.59, min: 0.44, max: 0.67, about: 'Fraction of the play when the second turn locks the collar.' },
    count: { default: 9, min: 4, max: 18, about: 'Number of flecks kicked out at the final click.' },
  },
  variants: {
    scaffold: { about: 'A broad slow safety clamp for heavy scaffold tubes.', colors: ['#ffc355', '#643824', '#ff751f'], params: { radius: 0.53, band: 0.74, gauge: 0.2, lock: 0.67, opening: 0.4 } },
    tripod: { about: 'A slim quick silver collar for a tripod leg.', colors: ['#a4bccb', '#324464', '#dfedf5'], params: { radius: 0.35, band: 0.43, opening: 0.17, gauge: 0.12, lock: 0.45, count: 4 } },
    copper: { about: 'A short copper coupling with a wide starting gap and a shower of filings.', colors: ['#e78254', '#532e3a', '#ffce7b'], params: { length: 0.92, opening: 0.42, count: 18, band: 0.68 } },
  },
  build(fx) {
    const { radius, length, band, opening, gauge, lock, count } = fx.p as Record<
      'radius' | 'length' | 'band' | 'opening' | 'gauge' | 'lock' | 'count', number>;
    const shine = fx.rand.range(-0.62, -0.29);
    const initial = fx.rand.angle();
    const clearance = fx.reduced ? opening * 0.44 : opening;
    const close = (u: number) => fx.reduced ? smooth((u / lock - 0.17) / 0.83)
      : 0.59 * smooth((u / lock - 0.14) / 0.37) + 0.41 * smooth((u / lock - 0.64) / 0.36);
    const scale = (u: number) => smooth(u / 0.105) * smooth((0.975 - u) / 0.19);
    const shell = (u: number) => radius + 0.19 + clearance * (1 - close(u)) * 0.77;
    const gap = (u: number) => 0.032 + clearance * (1 - close(u));
    const lockAt = fx.duration * lock;

    // The loaded hoop squeezes in the plane normal to the shaft. Its front
    // half lies under the split shell; its return passes behind the post.
    fx.mesh({ name: 'hoop', geometry: 'ring3', size: u => 1.08 * shell(u) * scale(u),
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.58, emissive: 0, fallback: 'none' });
    const postBox = length + radius * 0.5 + 0.07;
    fx.shape(collarPole, { name: 'pole', size: u => postBox * scale(u), color: 'primary', color2: 'secondary', color3: 'core',
      p: { radius: radius / postBox, length: length / postBox, shine } });
    const sleeveBox = 1.15;
    fx.shape(collarBand, { name: 'sleeve', size: u => sleeveBox * scale(u), color: 'accent', color2: 'secondary', color3: 'core',
      p: { radius: u => shell(u) / sleeveBox, gap: u => gap(u) / sleeveBox, half: band * 0.5 / sleeveBox,
        shaft: radius / sleeveBox, shine: u => shine + 0.32 * close(u) } });
    fx.shape(collarBolt, { name: 'bolt', pos: u => [0, -0.5 * shell(u) * scale(u)],
      size: u => 1.12 * scale(u), color: 'primary', color2: 'secondary', color3: 'core',
      p: { gap: u => gap(u) / 1.12, travel: u => Math.min(clearance * 2 / 1.12, 0.55) * close(u), gauge: gauge / 1.12,
        turn: u => initial + close(u) * (fx.reduced ? 0.36 : 3.14) } });
    fx.field({ name: 'filings', at: lockAt, sprite: 'spark', count: count * fx.intensity,
      from3d: { shape: 'sphere', r: 0.07, at: [0.55, -0.5 * shell(lock), shell(lock)] },
      dir: 0.28, tilt: 0.18, spread: 2.6, speed: [2.3, 4.6], drag: 3.3, gravity: 4.5,
      life: [0.17, 0.34], size: [0.032, 0.054],
      aspect: [1.8, 3.2], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.65 });
    fx.sound('hit', { at: lockAt * 0.51, pitch: 1.75, volume: 0.23 });
    fx.sound('hit', { at: lockAt, pitch: 1.28, volume: 0.5 });
    fx.feel({ at: lockAt, shake: 0.055, hitstop: 18 });
    fx.signal('locked', lockAt);
  },
});
