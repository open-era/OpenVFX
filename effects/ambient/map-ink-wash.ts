import { defineEffect, ease, keys } from '../../core/index.ts';
import { chartInk, chartPaper, chartWater } from '../../shapes/map-ink-wash.ts';

const clamp = (t: number) => Math.min(1, Math.max(0, t));

export default defineEffect({
  id: 'ambient.map-ink-wash',
  title: 'Map ink washing away',
  category: 'ambient',
  use: 'Play at the centre of a soaked treasure map when water carries away its route and leaves blank paper.',
  find: {
    en: ['map ink washing away', 'treasure chart rinsed blank', 'wet parchment bleeding ink', 'water erasing a map route', 'running ink on paper'],
    zh: ['地图墨迹被水冲走', '藏宝图褪色', '羊皮纸墨水晕开', '水冲掉地图路线'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3, extent: 2.2, extentMax: 2.85,
  kind: 'creep', objects: ['parchment'],
  params: {
    radius: { default: 2.1, min: 1.5, max: 2.7, about: 'Half-size of the chart and its wash in world units.' },
    streams: { default: 12, min: 5, max: 22, about: 'Number of rivulets across each half of the chart.' },
    nib: { default: 0.016, min: 0.01, max: 0.026, about: 'Pen weight of the contours and the dashed course.' },
    bleed: { default: 0.26, min: 0.12, max: 0.39, about: 'Length of the wet brush tails pulled out of the ink.' },
    ripple: { default: 0.88, min: 0.2, max: 1.32, about: 'Depth of the scallops on the leading edge of the water.' },
    soak: { default: 0.15, min: 0.04, max: 0.29, about: 'Fraction of the play before the rinse starts.' },
    fold: { default: 0.14, min: 0.04, max: 0.3, about: 'Depth of the shadows along the paper creases.' },
  },
  variants: {
    shipwreck: { about: 'A broad rush of sea water strips a heavy chart in a hurry.', speed: 1.3, params: { bleed: 0.39, streams: 6, nib: 0.023, soak: 0.06, ripple: 1.25 } },
    oldAtlas: { about: 'A slow sepia wash reveals the deep folds of an old atlas.', colors: ['#409099', '#523221', '#dfa453', '#ffeab9'], speed: 0.84, params: { fold: 0.29, nib: 0.012, streams: 19, ripple: 0.45 } },
    tracing: { about: 'A narrow rinse erases ink directly over an existing map surface.', parts: { parchment: { off: true } }, params: { bleed: 0.16, nib: 0.024, streams: 16 } },
  },
  build(fx) {
    const { radius, streams, nib, bleed, ripple, soak, fold } = fx.p as Record<
      'radius' | 'streams' | 'nib' | 'bleed' | 'ripple' | 'soak' | 'fold', number>;
    const seed = fx.rand.range(0.1, 5.9);
    const quiet = fx.reduced;
    const size = (u: number) => radius * (1 - ease.smooth(clamp((u - 0.8) / 0.17)));
    const front = (u: number) => {
      const t = clamp((u - soak) / (0.78 - soak));
      return 0.85 - (1.7 + bleed) * (0.62 * t + 0.38 * ease.smooth(t));
    };
    const wash = { seed, streams, front, bleed: quiet ? bleed * 0.65 : bleed, ripple: quiet ? ripple * 0.3 : ripple };
    const bright = fx.look.backdrop === 'light';
    // The soaked chart lies flat on the receiving surface (the floor of the scene), so the paper, the wash and
    // the ink are laid in ground space: the 3D host sees the wet map in perspective on the world floor, while the
    // 2D projection (squash 1) keeps the exact chart it had. The lifted water and ink below travel through the
    // volume above the paper.
    fx.shape(chartPaper, {
      name: 'parchment', space: 'ground', size, color: bright ? 'primary' : 'core', color2: 'accent', color3: 'secondary', glow: 0,
      p: { fold },
    });
    fx.shape(chartWater, {
      name: 'wash', space: 'ground', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: wash,
    });
    fx.shape(chartInk, {
      name: 'ink', space: 'ground', size, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
      p: { ...wash, nib },
    });

    // ---- Lifted beads and pigment over the chart ----
    // The wash front is monotonic, so its crossing time for a share of the chart's half-height is found by bisection.
    const frontAt = (y: number) => {
      let lo = soak, hi = 0.78;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        if (front(mid) > y) lo = mid; else hi = mid;
      }
      return (lo + hi) / 2;
    };
    const span = fx.duration;
    const live = quiet ? 0.6 : 1;
    // Water beads thrown up off the scalloped wet edge as the front passes each band of the chart: each band is a
    // shallow box just above the paper, launched down-page and upward with a real fall along the ground normal, so
    // they arc through the air above the map, drift with the scene wind and come back down onto the chart.
    for (const yUv of [0.5, 0.16, -0.18, -0.48]) {
      const u = frontAt(yUv);
      fx.field({
        name: 'wash', space: 'ground', sprite: 'mote',
        at: Math.max(0, u * span - 0.05), emit: 0.16,
        count: Math.max(2, Math.round(30 * fx.intensity)),
        from3d: { shape: 'box', at: [0, yUv * radius, 0.03], w: 1.1 * radius, h: 0.5, d: 0.05 },
        dir: -Math.PI / 2, spread: 1.2, tilt: 0.92,
        speed: [0.42 * radius * live, 0.98 * radius * live],
        drag: 1.3, dragZ: 0.9, gravityZ: -1.75 * radius,
        life: [0.4, 0.72],
        size: [0.032 * radius, 0.072 * radius],
        sizeOver: keys([0, 0.55], [0.22, 1], [1, 0]),
        alphaOver: keys([0, 0], [0.12, 0.95], [0.68, 0.8], [1, 0]),
        color: ['core', 'primary', 'secondary'], glow: 0.32,
      });
    }
    // Ink pigment torn loose and dragged up off the chart as the water reaches it: smaller, darker drops that
    // lift out of the route and the island contours, hang above the paper and settle back with the fall.
    for (const yUv of [0.38, 0.02, -0.32]) {
      const u = frontAt(yUv);
      fx.field({
        name: 'ink', space: 'ground', sprite: 'mote',
        at: Math.max(0, u * span - 0.04), emit: 0.14,
        count: Math.max(2, Math.round(18 * fx.intensity)),
        from3d: { shape: 'box', at: [0, yUv * radius, 0.025], w: 1.05 * radius, h: 0.5, d: 0.04 },
        dir: -Math.PI / 2, spread: 1.1, tilt: 0.78,
        speed: [0.34 * radius * live, 0.92 * radius * live],
        drag: 1.35, dragZ: 0.95, gravityZ: -1.9 * radius,
        life: [0.34, 0.62],
        size: [0.024 * radius, 0.05 * radius],
        sizeOver: keys([0, 0.6], [0.25, 1], [1, 0]),
        alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.85], [1, 0]),
        color: ['secondary', 'accent', 'primary'], glow: 0.12,
      });
    }
    fx.sound('rain', { at: soak * 3, volume: 0.32 });
  },
});
