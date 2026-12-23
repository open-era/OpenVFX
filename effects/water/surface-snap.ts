import { defineEffect, ease, keys } from '../../core/index.ts';
import { liquidBridge, tensionPool } from '../../shapes/surface-snap.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => unit(x) ** 2 * (3 - 2 * unit(x));

function pull(fx: Builder, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const snap = p.pullTime!;
  const height = p.height! * (calm ? 0.6 : 1);
  const lean = (fx.rand.range(0, 1) - 0.5) * 0.36 * height;
  const span = (height * 1.1 + p.bead! + 0.12) / 1.8;
  const bridgeTime = snap + 0.33;
  const rise = (u: number) => smooth(u * bridgeTime / snap);
  const release = (u: number) => unit((u * bridgeTime - snap) / 0.33);
  const recoil = (u: number) => ease.out(unit(release(u) * 1.34));
  const poolTime = snap + 0.63;
  const phase = fx.rand.range(0, 1) * Math.PI * 2;

  fx.shape(tensionPool, {
    name: 'surface', dur: poolTime, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    size: u => k * p.radius! * (0.55 + 0.45 * ease.outCubic(unit(u * 5))) * (1 - smooth((u - 0.69) / 0.31)),
    p: { radius: 0.92, depth: u => 0.21 + 0.035 * Math.sin(u * 12),
      phase: u => phase + u * (calm ? 3 : 9), ripple: u => 0.4 + 0.6 * smooth((u * poolTime - snap) / 0.12) },
  });
  fx.shape(liquidBridge, {
    name: 'neck', dur: bridgeTime, size: span * k, pos: [0, 0.8 * span * k],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
    p: {
      span, height: u => 0.08 + (height - 0.08) * rise(u) + height * 0.09 * recoil(u),
      lean: u => lean * rise(u), radius: p.bead!, gap: recoil,
      bead: u => (0.68 + 0.32 * rise(u)) * (1 - smooth((release(u) - 0.32) / 0.65)),
      foot: u => p.radius! * (0.46 - 0.18 * rise(u)) * (1 - smooth(release(u) * 1.35)),
      waist: u => p.thickness! * (1 - 0.88 * rise(u)) * (1 - smooth(release(u) * 1.3)),
    },
  });
  // The first returning wave starts at the foot when the ligament retracts.
  for (let i = 0; i < 2; i++) {
    const wave = (u: number) => p.radius! * k * (0.15 + (0.94 - 0.14 * i) * ease.outCubic(u));
    fx.ribbon({
      name: 'ripples', at: snap + 0.06 + i * 0.12, dur: 0.49, color: ['accent', 'core', 'primary', 'accent'],
      width: u => k * p.rim! * (1 - smooth(u)), glow: 0.18,
      path: (s, u) => [Math.cos(2 * Math.PI * s) * wave(u), Math.sin(2 * Math.PI * s) * wave(u) * 0.24],
    });
  }
  fx.sprites({
    name: 'spray', at: snap + 0.11, sprite: 'mote', count: p.count! * fx.intensity, life: [0.2, 0.49],
    dir: Math.PI / 2, spread: 2.85,
    speed: [1.7, calm ? 1.95 : 4.3], drag: 2, gravity: 9, size: [0.055, 0.105],
    sizeOver: keys([0, 0.48], [0.2, 1], [0.65, 0.7], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.28,
  });
  fx.signal('snap', snap);
  fx.sound('splash' as Parameters<typeof fx.sound>[0], { at: snap });
}

export default defineEffect({
  id: 'water.surface-snap', title: 'Water surface stretches and snaps', category: 'water',
  use: 'Place at the waterline as a bead pulls free, leaving a strand that snaps back into ripples.',
  find: {
    en: ['water surface stretches and snaps', 'surface tension breaking', 'liquid bridge pinch off', 'water thread snaps', 'meniscus recoil'],
    zh: ['水面拉伸断裂', '表面张力破裂', '水滴脱离水面', '液桥断裂', '水丝回弹'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.45, extent: 1.95, extentMax: 2.55, center: [0, 0.77],
  kind: 'deform', objects: [], elemental: true,
  params: {
    radius: { default: 1.48, min: 1.05, max: 1.99, about: 'Half width of the disturbed water and its spreading rings.' },
    height: { default: 1.86, min: 1.25, max: 2.47, about: 'Height of the bead when the neck breaks.' },
    pullTime: { default: 0.57, min: 0.38, max: 0.72, about: 'Seconds of tension before the snap.' },
    thickness: { default: 0.24, min: 0.14, max: 0.36, about: 'Initial half width of the narrowing thread.' },
    bead: { default: 0.245, min: 0.16, max: 0.34, about: 'Radius of the bead lifting off the surface.' },
    count: { default: 11, min: 3, max: 22, about: 'Number of droplets thrown up by the recoiling surface.' },
    rim: { default: 0.065, min: 0.04, max: 0.12, about: 'Thickness of each returning wave crest.' },
  },
  variants: {
    moltenGlass: { about: 'Hot amber glass draws out slowly into a fine filament before it parts.',
      colors: ['#ff8218', '#a32510', '#ffda44', '#fff6c7'], speed: 0.74,
      params: { height: 2.36, thickness: 0.15, pullTime: 0.71, count: 3, bead: 0.31, radius: 1.12 }, parts: { ripples: { off: true } } },
    quickPluck: { about: 'A short sharp tug lifts a tiny bead over a broad fan of spray.',
      speed: 1.24, params: { height: 1.32, pullTime: 0.39, bead: 0.17, count: 21, radius: 1.81 } },
    syrup: { about: 'A heavy violet drop hangs on a thick elastic neck and recoils in broad rings.',
      colors: ['#be68ff', '#55299f', '#ff80ce', '#fff3fc'], params: { thickness: 0.35, bead: 0.33, rim: 0.115, count: 5, height: 1.55 } },
    nectar: { about: 'A thin golden nectar strand draws long and snaps into a scatter of small droplets.',
      colors: ['#ffc42e', '#a85b00', '#fff0a8', '#fffdf2'], speed: 0.94,
      params: { thickness: 0.15, height: 2.34, pullTime: 0.68, bead: 0.2, count: 22, radius: 1.16, rim: 0.05 },
      parts: { ripples: { size: 0.85 }, spray: { size: 1.55 } } },
    risingThread: { about: 'A tall thin stream draws slowly upward into a narrow thread and parts with a tiny bead and no spray.',
      colors: ['#39c8ff', '#0b4f9e', '#d6f6ff', '#ffffff'], speed: 0.76,
      params: { height: 2.47, thickness: 0.16, pullTime: 0.72, bead: 0.16, radius: 1.05, rim: 0.04, count: 3 },
      parts: { spray: { off: true } } },
    stickyRice: { about: 'A pale tacky clump pulls apart on a thick elastic strand that parts slowly between two sticky masses.',
      colors: ['#f6eedb', '#c7b48c', '#fffbf1', '#ffffff'], speed: 0.8, glow: 0.45,
      params: { height: 1.5, thickness: 0.36, pullTime: 0.72, bead: 0.34, radius: 1.14, count: 5, rim: 0.04 },
      parts: { ripples: { off: true }, spray: { size: 0.65 } } },
  },
  build(fx) { pull(fx, false); },
  reduced(fx) { pull(fx, true); },
});
