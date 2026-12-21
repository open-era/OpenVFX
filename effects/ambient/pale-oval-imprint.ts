import { clamp01, defineEffect, fade } from '../../core/index.ts';
import { paleOval } from '../../shapes/pale-oval-imprint.ts';

type Param = 'radius' | 'depth' | 'edge' | 'grain' | 'rim' | 'powder' | 'hold' | 'flecks';

const DURATION = 2.6;

export default defineEffect({
  id: 'ambient.pale-oval-imprint',
  title: 'Pale oval imprint fading',
  category: 'ambient',
  kind: 'creep',
  objects: [],
  use: 'Place on a surface where something round pressed against it, leaving a pale oval contact mark that slowly fades in place.',
  find: {
    en: ['pale oval imprint fading', 'pale oval contact mark', 'fading oval impression', 'pale oval stain fading', 'faint oval press mark', 'pale oval mark fading away'],
    zh: ['浅色椭圆印记渐隐', '淡色椭圆压痕', '浅色椭圆接触印', '褪去的椭圆印记'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.22,
  extentMax: 1.58,
  elemental: true,
  params: {
    radius: { default: 1.25, min: 0.85, max: 1.6, about: 'Half-width of the oval imprint in units.' },
    depth: { default: 0.64, min: 0.36, max: 0.86, about: 'Depth of the oval relative to its width.' },
    edge: { default: 0.55, min: 0.1, max: 1.1, about: 'How wavy and irregular the pressed outline is.' },
    grain: { default: 0.6, min: 0.15, max: 1.05, about: 'Roughness of the mottled pale surface.' },
    rim: { default: 0.6, min: 0.2, max: 1, about: 'Thickness of the denser contact rim.' },
    powder: { default: 0.55, min: 0.15, max: 1, about: 'How many pale powder speckles cover the mark.' },
    hold: { default: 0.24, min: 0.04, max: 0.45, about: 'Share of the lifetime the mark holds before it starts to fade.' },
    flecks: { default: 8, min: 0, max: 22, about: 'Number of loose pale powder flecks that drift off as it fades; 0 for none.' },
  },
  variants: {
    chalk: {
      about: 'A wide chalk-white smudge with heavy powder speckles and a slow dry fade.',
      colors: ['#e9e3d3', '#b7ad98', '#8d8676', '#fffdf6'],
      params: { radius: 1.42, depth: 0.68, edge: 0.85, grain: 1, rim: 0.72, powder: 0.8, hold: 0.28, flecks: 16 },
      speed: 0.82,
    },
    deepPress: {
      about: 'A narrow deep-blue press with a strong contact rim that holds before fading.',
      colors: ['#d6e6ec', '#7fa3b8', '#5c7f97', '#f5fcff'],
      params: { radius: 1.05, depth: 0.42, edge: 0.35, grain: 0.35, rim: 0.95, powder: 0.35, hold: 0.36, flecks: 6 },
      speed: 0.8,
    },
    quick: {
      about: 'A small round pale mark that breaks up quickly with few speckles.',
      colors: ['#f3e2c7', '#c9a877', '#a68a5c', '#fff8ea'],
      params: { radius: 0.92, depth: 0.78, edge: 0.3, grain: 0.4, rim: 0.35, powder: 0.3, hold: 0.06, flecks: 4 },
      speed: 1.5,
    },
    powderBloom: {
      about: 'A wide powder-bloom oval with no rim, covered in coarse pale flecks.',
      colors: ['#eef0f2', '#c2c8cc', '#9aa3a8', '#ffffff'],
      params: { radius: 1.35, depth: 0.56, edge: 0.7, grain: 0.9, rim: 0.2, powder: 1, hold: 0.14, flecks: 20 },
      parts: { rim: { off: true } },
      speed: 0.92,
    },
  },
  build(fx) {
    const { radius, depth, edge, grain, rim, powder, hold, flecks } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const size = radius * k;
    const lossAt = (shift: number, span: number) => {
      const start = Math.min(0.7, Math.max(0, hold + shift));
      return (u: number) => clamp01((u - start) / (0.985 - start)) * span;
    };
    const common = { depth, edge, grain, rim, powder };
    const rot = fx.rand.range(-0.22, 0.22);
    fx.shape(paleOval, {
      name: 'wash', space: 'ground', dur: 2.52, size, rot,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.08,
      p: { ...common, band: 0, loss: lossAt(0, 1.16) },
    });
    fx.shape(paleOval, {
      name: 'rim', space: 'ground', dur: 2.44, size, rot,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.1,
      p: { ...common, band: 1, loss: lossAt(-0.04, 1.2) },
    });
    fx.shape(paleOval, {
      name: 'speckles', space: 'ground', at: 0.03, dur: 2.2, size, rot,
      color: 'secondary', color2: 'core', color3: 'primary', glow: 0.14,
      p: { ...common, band: 2, loss: lossAt(-0.08, 1.22) },
    });
    const n = Math.round(flecks * Math.min(1.8, Math.max(0.75, fx.intensity)));
    if (n > 0) {
      fx.sprites({
        name: 'motes', space: 'ground', sprite: 'mote', count: n, at: 0.18, emit: 0.95, life: [0.6, 1.25],
        from: { shape: 'disc', r: size * 0.58 },
        speed: [0.05, 0.24], drag: 3.2,
        size: [0.028, 0.05], alphaOver: fade(0.12, 0.62),
        color: ['primary', 'core', 'primary'], glow: 0.14,
      });
    }
    fx.sound('hit', { volume: 0.14, pitch: 0.82 });
  },
});
