import { defineEffect, keys } from '../../core/index.ts';
import { spiralPaving } from '../../shapes/spiral-paving.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 5.4;

function pave(fx: Builder, calm: boolean) {
  const p = fx.p;
  const radius = p.radius! * Math.sqrt(fx.intensity);
  const size = keys([0, 0], [0.055, radius * 0.88], [0.1, radius], [0.87, radius], [0.97, 0], [1, 0]);
  const travel = (u: number) => {
    const t = Math.min(1, Math.max(0, (u - 0.07) / 0.82));
    const s = t + p.linger! * Math.sin(2 * Math.PI * t) / (2 * Math.PI);
    return (2 * s - 1) * (calm ? 0.13 : 1.12);
  };
  const surface = {
    rows: Math.round(p.rows!), spokes: Math.round(p.arms!) * 4, twist: p.twist!,
    gap: p.grout!, slant: p.angle!, beam: p.band!, reach: p.stretch!,
    flat: fx.look.solid > 0 ? 1 : 0, travel,
  };
  const common = { space: 'ground' as const, dur: duration, size, glow: 0 };
  fx.shape(spiralPaving, {
    ...common, name: 'tiles', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...surface, pass: 0 },
  });
  fx.shape(spiralPaving, {
    ...common, name: 'sweep', color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...surface, pass: 1 },
  });
  fx.shape(spiralPaving, {
    ...common, name: 'glints', color: 'core', color2: 'primary', glow: 0.24,
    p: { ...surface, pass: 2 },
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { volume: 0.14 });
}

export default defineEffect({
  id: 'light.spiral-tile-sweep',
  title: 'Slow light across spiral tiles',
  category: 'light',
  use: 'Center on a mosaic floor as a shaft of light passes slowly from one rim to the other.',
  find: {
    en: ['slow light across spiral tiles', 'sunbeam on mosaic floor', 'glazed tile reflection', 'spiral paving shimmer'],
    zh: ['光缓缓扫过螺旋地砖', '马赛克地面光斑', '釉面砖反光', '螺旋拼花地板'],
  },
  events: ['level.start'],
  timing: 'once', duration, extent: 2.6, extentMax: 3.6,
  kind: 'sweep', objects: ['tiles'],
  params: {
    radius: { default: 2.6, min: 1.6, max: 3.6, about: 'Half the width of the mosaic and its reflection.' },
    rows: { default: 6, min: 3, max: 9, about: 'Courses of tiles around the round centre stone.' },
    arms: { default: 4, min: 2, max: 6, about: 'Number of repeating four-colour spiral groups.' },
    twist: { default: 1.6, min: -2.4, max: 2.4, about: 'Bend the joints in either direction, with zero for radial paving.' },
    grout: { default: 0.008, min: 0.004, max: 0.016, about: 'Half-width of the open seams between glazed faces.' },
    angle: { default: 0.32, min: -1.45, max: 1.45, about: 'Direction of travel across the floor in radians.' },
    band: { default: 0.36, min: 0.18, max: 0.57, about: 'Width of the reflected strip relative to the floor diameter.' },
    linger: { default: 0.28, min: -0.55, max: 0.78, about: 'How much the passing light slows over the middle tiles.' },
    stretch: { default: 0, min: 0, max: 0.83, about: 'Lengthen the trailing edge as it moves, with 0 for no extension.' },
  },
  variants: {
    poolShadow: {
      about: 'A long blue pool shadow stretches over pale aqua tiles as the sun sinks.',
      colors: ['#83e8e3', '#3da2bb', '#cef8ec'], params: { stretch: 0.8, twist: 0.18, band: 0.26, angle: -0.6, rows: 8 },
      parts: {
        tiles: { brightness: 1.65 },
        sweep: { colors: { primary: '#123e62', secondary: '#276285', core: '#0b294b' } },
        glints: { off: true },
      },
    },
    amberGlass: {
      about: 'A wide gold reflection drifts over large amber glass tiles in a sunlit hall.',
      colors: ['#df7337', '#892f29', '#ffca54', '#fff8c3'], params: { rows: 4, arms: 3, twist: -1.9, band: 0.52, angle: 1.12 },
    },
    moonSliver: {
      about: 'A narrow moonbeam grazes the fine blue tesserae of a night courtyard.',
      colors: ['#639ad8', '#352873', '#9f8bdd', '#d6faff'], speed: 0.75,
      params: { arms: 5, rows: 8, angle: -0.92, band: 0.19, twist: 2.2, grout: 0.005 },
    },
    prismTiles: {
      about: 'A bright rainbow band sweeps across straight square puzzle tiles with crisp seams.',
      colors: ['#ff3d6e', '#ffcc33', '#5cf06b', '#3ecbff'], speed: 0.9,
      params: { rows: 9, arms: 6, twist: 0, grout: 0.014, angle: 0.62, band: 0.24, linger: 0.1, stretch: 0.4, radius: 2.8 },
    },
  },
  build(fx) { pave(fx, false); },
  reduced(fx) { pave(fx, true); },
});
