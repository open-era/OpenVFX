import { defineEffect, ease } from '../../core/index.ts';

const tau = Math.PI * 2;
const clamp = (x: number) => Math.max(0, Math.min(x, 1));
const close = {
  size: (u: number) => Math.max(0, 1 - (u * 1.6) ** 1.5),
  alpha: (u: number) => 1 - ease.smooth(clamp((u - 0.36) * 3.5)),
};

export default defineEffect({
  id: 'ambient.straw-plait-loop',
  title: 'Straw braiding and unravelling',
  category: 'ambient',
  use: 'Centre this repeating plait on a weaving station while a crafting action is in progress.',
  find: {
    en: ['straw braids and unravels repeatedly', 'straw weaving loop', 'plait and unplait', 'self braiding straw', 'hay strands untwist', 'reversible three strand braid'],
    zh: ['稻草反复编辫又散开', '草绳循环编织', '麦秆编辫', '三股草绳解开'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: 4, release: 0.4, attack: 0,
  extent: 2.35, extentMax: 3.15,
  kind: 'cord', objects: [], elemental: true,
  params: {
    length: { default: 3.85, min: 3.2, max: 4.9, about: 'Length from the gathered butt to the split tips.' },
    gauge: { default: 0.245, min: 0.18, max: 0.32, about: 'Thickness of each bundle of stalks.' },
    crossings: { default: 7, min: 4, max: 9, about: 'Number of alternating overpasses in the finished plait.' },
    fan: { default: 1.05, min: 0.55, max: 1.45, about: 'Extra spread of the loose ends before weaving.' },
    dwell: { default: 0.12, min: 0.04, max: 0.3, about: 'Share of each cycle spent holding the tight braid.' },
    fray: { default: 0.18, min: 0.07, max: 0.32, about: 'How far the broken straw fibres flare at each tip.' },
    chaff: { default: 9, min: 3, max: 18, about: 'Flakes shaken loose on each pass of the weave.' },
  },
  variants: {
    harvest: { about: 'A broad sheaf of ripe golden straw sheds a shower of chaff.', colors: ['#e8af42', '#ae6221', '#ffd974', '#fff5bd'], params: { gauge: 0.31, fan: 1.35, chaff: 17, crossings: 5 } },
    rushes: { about: 'Long green rushes fold into a narrow, close braid.', colors: ['#8db645', '#46713c', '#c3d767', '#fff3ae'], params: { length: 4.7, gauge: 0.19, crossings: 9, fray: 0.08, fan: 0.65 }, speed: 0.8 },
    tassel: { about: 'Short coarse bundles snap together and spring back into a brush.', params: { length: 3.2, gauge: 0.29, crossings: 4, dwell: 0.06, fray: 0.32, fan: 1.42 }, speed: 1.4 },
  },
  build(fx) {
    const { length, gauge, crossings, fan, dwell, fray, chaff } = fx.p as Record<'length' | 'gauge' | 'crossings' | 'fan' | 'dwell' | 'fray' | 'chaff', number>;
    const n = Math.round(crossings);
    const width = gauge * Math.pow(fx.intensity, 0.25);
    const tilt = fx.rand.range(0.60, 0.78);
    const dx = Math.cos(tilt), dy = Math.sin(tilt);
    const bow = fx.rand.range(-0.12, 0.12);
    const calm = fx.reduced;
    const names = ['middleStraw', 'outerStraw', 'innerStraw'] as const;
    const tones = ['primary', 'secondary', 'accent'] as const;
    const offsets = names.map(() => fx.rand.range(-0.06, 0.06));

    // Three stalks run round the same figure eight, one third of a turn apart.
    // The advancing hand stops the twist; beyond it the stalks fan out freely.
    const point = (i: number, s: number, u: number, rib: number, split: number): [number, number] => {
      const phase = clamp((1 - Math.abs(2 * u - 1)) / (1 - dwell));
      const travel = phase * (1.24 - 0.24 * phase);
      const hand = calm ? 0.72 + 0.14 * travel : travel;
      const t = clamp((s - 0.055) / 0.805);
      const loose = Math.max(0, s - (0.055 + 0.805 * hand));
      // Ease the last fraction of a crossing into the straight, loose stalk.
      const bend = Math.max(0, 0.055 - Math.abs(t - hand)) * Math.min(1, hand / 0.055, (1 - hand) / 0.055);
      const twist = Math.min(t, hand) - bend * bend / 0.22;
      const angle = (2 * i + n * twist) * Math.PI / 3;
      const radius = width * 0.93 + fan * loose ** 1.35 * (calm ? 0.45 : 1);
      const z = Math.sin(2 * angle) * (0.63 * width + loose * 0.34);
      const along = length * (s - 0.5) + offsets[i]! * s - 0.19 * z;
      const across = Math.sin(angle) * radius + bow * Math.sin(Math.PI * s)
        + rib * width + split * fray * ease.in(clamp((s - 0.78) / 0.22)) + 0.14 * z;
      return [dx * along + dy * across, -dy * along + dx * across];
    };

    // The ribbon API takes the projection. Redraw just the near arches after
    // the continuous bundles so the front fibre alternates at every crossing.
    const bundle = (i: number, start: number, end: number, segments: number) => {
      const name = names[i]!;
      const tone = tones[i]!;
      const path = (s: number, u: number) => point(i, start + s * (end - start), u, 0, 0);
      const taper = (s: number) => 1 - 0.72 * ease.smooth(clamp((start + s * (end - start) - 0.85) / 0.15));
      const common = { name, path, taper, segments, close, glow: 0 };
      fx.ribbon({ ...common, width: width * 1.1, color: 'ink' });
      fx.ribbon({ ...common, width: width * 0.94, color: tone });
      fx.ribbon({ ...common, width: width * 0.35, color: ['gold', 'gold', 'core'],
        path: (s, u) => point(i, start + s * (end - start), u, 0.19 * taper(s), 0) });
    };
    for (let i = 0; i < 3; i++) bundle(i, 0, 1, 6 + 3 * n);
    for (let step = 0; step < n; step++) {
      bundle(step % 3, 0.055 + 0.805 * step / n, 0.055 + 0.805 * (step + 1) / n, 4);
    }
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, -0.45, 0.48, 1]) {
        const split = side * fx.rand.range(0.85, 1.35);
        const end = fx.rand.range(0.965, 1.055);
        fx.ribbon({ name: 'splitTips', segments: 5, width: width * 0.21, close, glow: 0,
          path: (s, u) => point(i, 0.82 + s * (end - 0.82), u, side * 0.26, split),
          taper: s => 1 - s ** 5, color: [tones[i]!, 'gold', 'core'] });
      }
    }
    for (const pass of [0, 1]) {
      const at = fx.duration * (pass ? 0.75 + dwell * 0.25 : 0.25 - dwell * 0.25);
      fx.sprites({ name: 'chaff', at, dur: fx.duration, count: chaff * fx.intensity, emit: 0.22,
        sprite: 'shard', from: { shape: 'disc', r: width },
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: width }, tilt: 0.38, dragZ: 1.2 },
        life: [0.36, 0.65], size: [0.024, 0.045], aspect: [1.7, 3.3], speed: calm ? 0.28 : [0.65, 1.95],
        spin: [-5, 5], gravity: 2.1, drag: 1.1, sizeOver: u => 1 - u * u, color: ['core', 'gold', 'secondary'],
        close: { size: u => Math.max(0, 1 - u * 3) }, glow: 0 });
      fx.sound('whoosh', { at, volume: 0.1, pitch: pass ? 1.12 : 1.45 });
    }
  },
});
