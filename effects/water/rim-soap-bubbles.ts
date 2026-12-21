import { defineEffect, TAU } from '../../core/index.ts';
import { rimFilm, wetLip } from '../../shapes/rim-soap-bubbles.ts';

export default defineEffect({
  id: 'water.rim-soap-bubbles',
  title: 'Soap bubbles on a rim',
  category: 'water',
  kind: 'bubbles', objects: ['rim'], elemental: true,
  use: 'Place at the middle of a wet rim for a stationary patch of soap bubbles, hiding the rim over existing artwork.',
  find: {
    en: ['stationary soap bubbles on rim', 'still suds clinging to an edge', 'soap foam resting on a ledge', 'bubbles stuck to a lip'],
    zh: ['边沿上静止的肥皂泡', '附着在边缘的泡沫', '沿口的肥皂泡', '静止的泡泡'],
  },
  events: ['ambient.dust'], timing: 'sustained', duration: 4, release: 0.64,
  extent: 2.06, extentMax: 2.75, center: [0, 0.48],
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of main bubbles sharing the wet edge.' },
    span: { default: 1.88, min: 1.25, max: 2.5, about: 'Half the length of the rim in units.' },
    packing: { default: 0.96, min: 0.7, max: 1.08, about: 'Bubble radius relative to the space available along the rim.' },
    bead: { default: 0.38, min: 0.2, max: 0.62, about: 'Size of small suds at the joins relative to their neighbours.' },
    skin: { default: 0.079, min: 0.045, max: 0.14, about: 'Thickness of the coloured soap film around each cap.' },
    shine: { default: 1, min: 0.55, max: 1.37, about: 'Size of the curved window reflections.' },
    shimmer: { default: 0.82, min: 0, max: 1.5, about: 'Travel of the interference bands; 0 freezes the reflections.' },
    lip: { default: 0.096, min: 0.055, max: 0.18, about: 'Half-depth of the removable wet rim.' },
  },
  variants: {
    pearls: { about: 'Three big clear bubbles sit apart on a narrow lip.', params: { count: 3, packing: 0.78, bead: 0.23, skin: 0.052, lip: 0.085 } },
    lather: { about: 'A dense row of fine suds fills the gaps with plump beads.', params: { count: 8, packing: 1.06, bead: 0.61, skin: 0.12 }, hue: 45 },
    stillLife: { about: 'A compact motionless patch of foam fits over a painted rim.', parts: { rim: { off: true } }, params: { span: 1.32, shimmer: 0, count: 4, shine: 1.34 } },
  },
  build(fx) {
    const { count, span, packing, bead, skin, shine, shimmer, lip } = fx.p as Record<
      'count' | 'span' | 'packing' | 'bead' | 'skin' | 'shine' | 'shimmer' | 'lip', number>;
    const half = span * Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const drift = fx.reduced ? 0 : shimmer;
    const flat = fx.look.solid > 0;
    const close = (t: number) => Math.max(0, 1 - (t / 0.86) ** 3) ** 2;
    fx.shape(wetLip, {
      name: 'rim', space: 'ground', size: [half, lip], color: 'secondary', color2: 'primary', color3: 'core',
      p: { round: Math.min(0.32, lip / half) }, close: { size: close },
    });

    // Pack spherical caps on one line of contact. Their centres never follow the moving reflections.
    const weights: number[] = [];
    const peak = Math.floor(fx.rand.range(1, n - 1));
    for (let i = 0; i < n; i++) {
      weights.push(i === peak ? 1.52 : fx.rand.range(0.62, 1.17) * (i === 0 || i === n - 1 ? 0.76 : 1));
    }
    const unit = half * 0.91 / weights.reduce((sum, w) => sum + w, 0);
    let left = -half * 0.91;
    const caps: [number, number, boolean][] = [];
    for (let i = 0; i < n; i++) {
      const cell = weights[i]! * unit;
      const x = left + cell;
      const r = cell * packing;
      left += 2 * cell;
      caps.push([x, r, false]);
      if (i < n - 1) {
        const next = weights[i + 1]! * unit;
        caps.push([left + (next - cell) * 0.15, bead * Math.sqrt(cell * next) * packing, true]);
      }
    }
    // Project the soap film on view-facing discs above the shared wet ground strip.
    for (const [x, r, small] of caps.sort((a, b) => b[1] - a[1])) {
      const phase = fx.rand.range(0, TAU);
      const end = fx.rand.range(0.32, 0.62);
      fx.shape(rimFilm, {
        name: small ? 'beads' : 'bubbles', pos: [x, r * 0.91], size: r / 0.88,
        color: small ? 'accent' : 'primary', color2: small ? 'primary' : 'accent', color3: 'core',
        glow: 0.12,
        p: {
          skin: Math.min(0.31, skin * (flat ? 1.95 : 1.38) + 0.065 * Math.max(0, 1 - r / 0.36)), shine,
          phase: u => phase + 2.3 * drift * Math.sin(TAU * u + phase),
          shift: u => 0.18 * drift * Math.cos(TAU * u + phase),
        },
        close: { size: t => Math.max(0, 1 - (t / end) ** 4) },
      });
    }
    fx.sound('bubble', { volume: 0.12, pitch: 1.15 });
  },
});
