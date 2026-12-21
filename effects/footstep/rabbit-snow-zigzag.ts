import { defineEffect, ease } from '../../core/index.ts';
import { rabbitPress } from '../../shapes/rabbit-press.ts';

export default defineEffect({
  id: 'footstep.rabbit-snow-zigzag',
  title: 'Zigzag rabbit footprints in snow',
  category: 'footstep',
  use: 'Centre on a snowy stretch of ground to reveal a rabbit bounding from side to side along the trail.',
  find: {
    en: ['zigzag rabbit footprints in snow', 'bounding hare tracks', 'bunny hops in powder', 'long paired hind prints and staggered front paws'],
    zh: ['雪地里曲折的兔子脚印', '野兔跳跃足迹', '雪中兔爪印', '兔子前后脚印'],
  },
  events: ['footstep'], timing: 'once', duration: 2.6,
  extent: 3.35, extentMax: 4.9,
  kind: 'deform', objects: [], elemental: true,
  params: {
    hops: { default: 4, min: 3, max: 5, about: 'Number of groups of four prints.' },
    stride: { default: 1.58, min: 1.35, max: 1.95, about: 'Forward distance between landings.' },
    zigzag: { default: 0.78, min: 0.43, max: 1.28, about: 'Distance to each side of the trail centre.' },
    pawSize: { default: 1, min: 0.8, max: 1.18, about: 'Size of each four-print cluster.' },
    stance: { default: 0.26, min: 0.215, max: 0.36, about: 'How far each hind foot lands from the line of travel.' },
    lip: { default: 0.14, min: 0.065, max: 0.19, about: 'Width of the raised snow around each impression.' },
    crossing: { default: 1.21, min: 0.86, max: 1.58, about: 'Seconds from the first bound to the last.' },
    powder: { default: 14, min: 5, max: 30, about: 'Grains of snow kicked out by each pair of hind feet.' },
  },
  variants: {
    leveret: { about: 'A young hare makes five small, quick hops close together.', params: { hops: 5, pawSize: 0.8, stride: 1.35, zigzag: 0.46, crossing: 0.92 } },
    startled: { about: 'Three long bounds cut sharply across the trail as the rabbit bolts.', params: { hops: 3, stride: 1.95, zigzag: 1.28, stance: 0.33, crossing: 0.86 }, speed: 1.25 },
    deepSnow: { about: 'Slow, heavy landings push up thick rims and throw loose powder.', params: { pawSize: 1.16, lip: 0.19, powder: 30, crossing: 1.56 }, colors: ['#94c8ef', '#375791', '#f4feff'] },
  },
  build(fx) {
    const { hops, stride, zigzag, pawSize, stance, lip, crossing, powder } = fx.p as Record<
      'hops' | 'stride' | 'zigzag' | 'pawSize' | 'stance' | 'lip' | 'crossing' | 'powder', number>;
    const n = Math.round(hops);
    const first = fx.rand.next() < 0.5 ? -1 : 1;
    const size = pawSize * Math.min(1.15, Math.sqrt(fx.intensity));
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const side = i % 2 ? -first : first;
      const x = (i - (n - 1) / 2) * stride + fx.rand.range(-0.04, 0.04);
      const y = side * zigzag * fx.rand.range(0.88, 1.08);
      const angle = Math.atan2(2 * y, stride) + fx.rand.range(-0.09, 0.09);
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const land = t * crossing;
      // Keep the whole track readable for a beat even at the slowest crossing.
      const clear = 2.04 + 0.45 * t + Math.max(0, crossing - 1.25) * (1 - t);
      // The forefeet touch in succession. The hind feet sweep past them and plant together.
      for (const hind of [false, true]) {
        const along = size * ((hind ? 0.39 : -0.455) + fx.rand.range(-0.02, 0.02));
        const span = hind ? stance : 0.155;
        const stagger = hind ? 0 : 0.16;
        const rot = angle + fx.rand.range(-0.07, 0.07);
        const at = land + (hind ? 0.108 : 0);
        const dur = clear - at;
        const press = (u: number) => size * ease.outCubic(Math.min(1, u * dur / 0.105)) * ease.smooth(Math.min(1, (1 - u) * dur / 0.48));
        fx.shape(rabbitPress, {
          name: hind ? 'hindFeet' : 'frontPaws', at, dur, space: 'ground',
          pos: [x + along * dx, y + along * dy], rot,
          size: [u => (stagger + (hind ? 0.423 : 0.229)) * press(u), u => (span + (hind ? 0.3 : 0.272)) * press(u)],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          p: { lip, span, stagger, hind: hind ? 1 : 0, sunX: Math.cos(2.1 - rot), sunY: Math.sin(2.1 - rot),
            second: hind ? 1 : u => ease.outCubic(Math.max(0, Math.min(1, (u * dur - 0.045) / 0.085))) },
        });
      }
      fx.field({
        name: 'powder', at: land + 0.11, space: 'ground', sprite: 'mote', count: powder * fx.intensity,
        from3d: { shape: 'sphere', at: [x + 0.22 * dx * size, y + 0.22 * dy * size, 0.04], r: 0.18 * size },
        dir: angle + Math.PI, spread: 4.8, tilt: 0.65, speed: [1.1, 2.7], drag: 3, gravityZ: -6,
        life: [0.18, 0.38], size: [0.034 * size, 0.076 * size], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.12,
      });
      fx.sound('step', { at: land + 0.01, pitch: 1.48, volume: 0.085 });
      fx.sound('step', { at: land + 0.108, pitch: fx.rand.range(1.05, 1.2), volume: 0.19 });
    }
  },
});
