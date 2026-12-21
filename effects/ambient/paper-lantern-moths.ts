import { defineEffect, keys, TAU } from '../../core/index.ts';
import { paperSpill, pleatedLantern, silkMoth } from '../../shapes/paper-lantern-moths.ts';

export default defineEffect({
  id: 'ambient.paper-lantern-moths',
  title: 'Moths flickering around a paper lantern',
  category: 'ambient',
  use: 'Place at the centre of a hanging paper lantern for a night market or a garden path at dusk.',
  find: {
    en: ['insects flickering around paper lantern', 'moths fluttering in lantern light', 'bugs drawn to a hanging paper lamp', 'night market lantern swarm'],
    zh: ['飞虫在纸灯笼旁闪动', '飞蛾绕灯笼', '夜市灯火', '灯下扑扇的飞虫'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 5, release: 0.6,
  extent: 1.82, extentMax: 2.42,
  kind: 'orbit', objects: ['lantern'],
  params: {
    count: { default: 9, min: 3, max: 14, about: 'Number of insects drawn to the paper shade.' },
    span: { default: 0.235, min: 0.13, max: 0.3, about: 'Half span of the moths with wings spread.' },
    radius: { default: 1.34, min: 1.02, max: 1.81, about: 'Reach of the flight paths from the light.' },
    dart: { default: 0.16, min: 0.04, max: 0.26, about: 'Distance of quick sideways darts and dives.' },
    beats: { default: 17, min: 9, max: 24, about: 'Typical number of wingbeats per five-second circuit.' },
    shade: { default: 1.23, min: 0.91, max: 1.52, about: 'Scale of the paper globe, hanging loop and tassel.' },
    folds: { default: 9, min: 5, max: 13, about: 'Number of visible ribs across the paper globe.' },
    flicker: { default: 0.74, min: 0, max: 1, about: 'Depth of light fluctuations across the paper and wings, 0 for steady light.' },
  },
  variants: {
    festival: { about: 'A broad vermilion lantern with bright gold folds and a close crowd of moths.',
      colors: ['#ff5029', '#811832', '#ffc348', '#fff4b8'], params: { count: 14, shade: 1.46, folds: 12, radius: 1.23 } },
    moonGarden: { about: 'Three large pale moths drift lazily through cool blue light.',
      colors: ['#79baff', '#3f3b99', '#91fff1', '#fffbe7'], speed: 0.67, params: { count: 3, span: 0.25, dart: 0.07, flicker: 0.2 } },
    midges: { about: 'A cloud of tiny restless flies darts far beyond a small tightly pleated shade.',
      params: { count: 14, span: 0.13, shade: 0.94, radius: 1.64, dart: 0.24, beats: 22, folds: 11 } },
  },
  build(fx) {
    const { count, span, radius, dart, beats, shade, folds, flicker } = fx.p as Record<
      'count' | 'span' | 'radius' | 'dart' | 'beats' | 'shade' | 'folds' | 'flicker', number>;
    const calm = fx.reduced;
    const seed = fx.rand.angle();
    const ripple = (u: number) => Math.sin(TAU * u * 3 + seed) * 0.5 + 0.5 * Math.cos(TAU * u * 7);
    const flame = (u: number) => 0.94 - flicker * (calm ? 0.035 : 0.27) * (1 + ripple(u));
    const close = { size: keys([0, 1], [0.14, 0.96], [0.54, 0.44], [0.76, 0]) };
    const reach = shade * 1.32;
    const dim = keys([0, 1], [0.32, 0.6], [0.48, 0]);
    fx.shape(paperSpill, {
      name: 'lamplight', size: reach, color: 'accent', color2: 'primary', glow: 0.65,
      p: { strength: flame }, close: { size: dim },
    });
    fx.light({ name: 'lamplight', radius: reach, color: 'primary', intensity: u => fx.intensity * flame(u),
      close: { alpha: dim } });

    // The far flight paths disappear behind the paper; a few closer ones cross its face.
    const n = Math.max(2, Math.min(14, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.62 : 1))));
    for (let i = 0; i < n; i++) {
      if (i === Math.floor(n * 0.44)) {
        fx.shape(pleatedLantern, {
          name: 'lantern', size: shade, color: 'primary', color2: 'secondary', color3: 'core', close,
          p: { folds, flame, swing: u => (calm ? 0.018 : 0.125) * Math.sin(TAU * u * 2 + seed) },
        });
      }
      const a = seed + (i + fx.rand.range(-0.19, 0.19)) * TAU / n;
      const phase = fx.rand.angle();
      const turns = (i % 3 === 1 ? -1 : 1) * (i % 4 === 0 ? 2 : 1);
      const wingRate = calm ? 2 : Math.round(beats * fx.rand.range(0.79, 1.2));
      const size = span * fx.rand.range(0.77, 1.16);
      const lane = fx.rand.range(0.75, 0.97);
      const pitch = i % 4 === 2 ? 0.43 : fx.rand.range(0.74, 0.97);
      const drift = dart * (calm ? 0.13 : 1);
      const bearing = (u: number) => a + (calm ? 0.08 * Math.cos(TAU * u + phase)
        : TAU * turns * u + 0.26 * Math.sin(TAU * u * 4 + phase));
      const flap = (u: number) => 0.5 + 0.5 * Math.sin(TAU * wingRate * u + phase);
      fx.shape(silkMoth, {
        name: 'moths', color: 'accent', color2: 'secondary', color3: i % 3 === 0 ? 'primary' : 'core',
        pos(u) {
          const t = TAU * u;
          const angle = bearing(u);
          const r = radius * (lane + (calm ? 0.018 : 0.105) * Math.sin(3 * t + phase));
          return [r * Math.cos(angle) + drift * Math.sin(t * 7 + phase),
            r * pitch * Math.sin(angle) + drift * Math.cos(t * 6 + phase)];
        },
        rot: u => bearing(u) + (turns < 0 ? Math.PI : 0) + drift * 2.2 * Math.sin(TAU * u * 5 + phase),
        size: u => size * (0.93 + (calm ? 0.02 : 0.12) * Math.cos(TAU * u * 3 + phase)),
        p: {
          open: u => 1 - (calm ? 0.13 : 0.64) * flap(u),
          glint: u => 1 - flicker * (calm ? 0.085 : 1) * flap(u),
        },
        close: { size: keys([0, 1], [0.21 + 0.18 * fx.rand.next(), 0]) },
      });
    }
    fx.sound('whoosh', { loop: true, pitch: 1.68, volume: 0.055 });
  },
});
