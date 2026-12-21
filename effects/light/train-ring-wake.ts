import { defineEffect, ease } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.train-ring-wake', title: 'Stacking train light rings', category: 'light',
  use: 'Place at the end of a train boost, facing along the track, to leave standing hoops of light behind the last car.',
  find: {
    en: ['train leaves stacking light rings', 'train light ring wake', 'maglev slipstream hoops', 'rail speed boost trail', 'successive luminous rings'],
    zh: ['列车驶过留下层叠光环', '磁悬浮列车尾迹', '列车加速光圈', '连续光环轨迹'],
  },
  kind: 'rings', objects: [], events: ['dash'], elemental: true,
  timing: 'once', duration: 1.65, center: [-1.65, 0.22], extent: 2.95, extentMax: 4.2,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of standing hoops in the wake.' },
    radius: { default: 1.26, min: 0.85, max: 1.5, about: 'Outside radius of the nearest hoop.' },
    length: { default: 3.6, min: 2.6, max: 4.5, about: 'Track length between the first and last light rings.' },
    angle: { default: 0.48, min: 0.28, max: 0.65, about: 'Angle of the rail line into the distance in radians.' },
    passage: { default: 0.53, min: 0.32, max: 0.72, about: 'Seconds between the first and last hoop lighting up.' },
    streaks: { default: 9, min: 4, max: 17, about: 'Light fragments streaming from each passing rim.' },
    gauge: { default: 0.48, min: 0.25, max: 0.68, about: 'Separation of the two guide lights as a fraction of hoop diameter.' },
  },
  variants: {
    express: { about: 'A fast, tightly spaced stack for an express train.', params: { count: 5, length: 3.1, radius: 1, passage: 0.32, streaks: 16 }, speed: 1.22 },
    freight: { about: 'Three broad amber hoops mark a heavy train passing slowly.', params: { count: 3, length: 4.4, radius: 1.48, passage: 0.71 }, colors: ['#ff9931', '#ee3842', '#ffe391'], speed: 0.82 },
    ghostRail: { about: 'A quiet violet wake with narrow guide lights and no flying fragments.', colors: ['#9964ff', '#523fc7', '#87efff'], parts: { sparks: { off: true } }, params: { angle: 0.64, gauge: 0.26, radius: 1.41 } },
  },
  build(fx) {
    const { count, radius, length, angle, passage, streaks, gauge } = fx.p as Record<
      'count' | 'radius' | 'length' | 'angle' | 'passage' | 'streaks' | 'gauge', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const r = radius * Math.pow(fx.intensity, 0.25);
    const depth = Math.tan(angle) * length;
    const phase = fx.rand.angle();
    const transit = calm ? 0.2 : passage;
    const end = 1.55;
    // The double trace follows the receding track through the open centres of the hoops.
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'guides', dur: end, segments: 8,
        path: s => [-length * (1 - s), depth * 0.5 * (1 - s) + side * gauge * r * (0.64 + 0.36 * s)],
        head: u => calm ? 1 : Math.min(1, u * end / transit),
        tail: u => calm ? 0 : Math.max(0, (u - 0.52) / 0.48),
        width: u => 0.106 * r * Math.min(1, u * 10, (1 - u) * 4),
        taper: s => 0.7 + 0.3 * s, color: ['secondary', 'accent', 'core'], glow: 0.55,
      });
    }
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const at = f * transit;
      const dur = end - at - (1 - f) * 0.36;
      const x = -length * (1 - f), away = depth * (1 - f);
      const R = r * (0.64 + 0.36 * f) * fx.rand.range(0.97, 1.03);
      const crest = (u: number) => {
        const bloom = ease.outCubic(Math.min(1, u / 0.23));
        const close = Math.min(1, (1 - u) / 0.32);
        return R * ((calm ? 0.8 : 0.24) * (1 - bloom) + bloom) * close * (2 - close);
      };
      const tint = i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'secondary' : 'accent';
      const shade = tint === 'secondary' ? 'primary' : 'secondary';
      fx.mesh({ name: 'hoops', geometry: 'ring3', pos: [x, away, 0], rot: angle, tilt: Math.PI / 2,
        at, dur, size: crest, color: tint, color2: shade, color3: 'core', rim: 0.85, emissive: 0.9,
        fallback: { shape: ring, spec: { at, dur, pos: [x, away * 0.5], size: [u => crest(u) * Math.sin(angle) * 1.2, u => crest(u) * 1.2],
          color: tint, color2: shade, glow: 0.8, p: { radius: 0.78, width: 0.13 } } },
      });
      const a = phase + i * 2.4;
      const cross = R * Math.cos(a) * Math.cos(angle);
      fx.field({ name: 'sparks', at: at + 0.13, count: Math.round(streaks * fx.intensity), emit: 0.18,
        from3d: { shape: 'sphere', at: [x + R * Math.sin(angle) * Math.cos(a), (away - cross) * 0.5 + R * Math.sin(a) * 0.866, cross - away], r: R * 0.21 },
        sprite: 'spark', dir: Math.PI - angle * 0.5, tilt: -angle, spread: 0.75, speed: calm ? 0.24 : [1.7, 3.4], drag: 2.4,
        life: [0.26, 0.5], size: [0.046 * r, 0.081 * r], aspect: [2.2, 4.1], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.85,
      });
    }
    fx.sound('whoosh', { volume: 0.45, pitch: 0.85 });
    fx.sound('shimmer', { at: transit, volume: 0.28 });
  },
});
