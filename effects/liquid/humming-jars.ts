import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { humPulse, hummingJar } from '../../shapes/humming-jars.ts';

type Param = 'count' | 'spacing' | 'size' | 'level' | 'settle' | 'strata' | 'hum' | 'freq' | 'specks';

const DURATION = 3.2;

function paint(fx: Fx<Param>, calm: boolean) {
  const p = fx.p as Record<Param, number>;
  const n = Math.max(1, Math.round(p.count));
  const s = p.size;
  const hum = p.hum * (calm ? 0.35 : 1);
  const progress = (u: number) => ease.inOut(clamp01((u - 0.08) / 0.72));
  const env = (u: number) => ease.smooth(clamp01(u / 0.1)) * (1 - ease.smooth(clamp01((u - 0.86) / 0.13)));
  const speckCount = Math.max(1, Math.round(p.specks * fx.intensity));

  for (let i = 0; i < n; i++) {
    const index = i - (n - 1) / 2;
    const h = s * (0.96 + 0.08 * fx.rand.next());
    const x = index * p.spacing * s;
    const y0 = 0;
    const phase = fx.rand.range(0, TAU);
    const pulseAt = (u: number) => TAU * p.freq * (u * DURATION) + phase;
    const wobbleAmp = (calm ? 0 : 1) * 0.015 * s * hum;
    const wobbleAt = (u: number) => wobbleAmp * (Math.sin(pulseAt(u)) + 0.35 * Math.sin(pulseAt(u) * 2 + 0.7));
    const posAt = (u: number): [number, number] => [x + wobbleAt(u), y0];
    const sizeAt = (u: number) => h * env(u);
    const agAt = (u: number) => 1 - p.settle * progress(u);
    const settleAt = (u: number) => p.settle * progress(u);
    const humAt = (u: number) => hum * (0.35 + 0.65 * agAt(u));

    fx.shape(humPulse, {
      name: 'hum',
      pos: posAt,
      size: (u: number) => h * 1.34 * env(u),
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: 0.45,
      p: { phase, pulse: pulseAt, strength: hum },
    });

    fx.shape(hummingJar, {
      name: 'liquid',
      pos: posAt,
      size: sizeAt,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.1,
      p: { layer: 1, level: p.level, agitate: agAt, settle: settleAt, strata: p.strata, hum: humAt, phase, pulse: pulseAt },
    });

    const liqH = p.level + 0.69;
    fx.sprites({
      name: 'specks',
      at: 0,
      emit: 1.9,
      sprite: 'mote',
      count: speckCount,
      life: [0.6, 0.9],
      from: { shape: 'box', w: 0.70 * h, h: 0.30 * liqH * h, at: [x, y0 + (p.level - 0.32 * liqH) * h] },
      speed: [0, 0.16 * h],
      gravity: 1.1 * h,
      drag: 0.35,
      size: [0.036 * h, 0.062 * h],
      aspect: [1, 1.3],
      rot: [0, TAU],
      spin: [-0.8, 0.8],
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.16, 1], [0.66, 0.85], [0.9, 0], [1, 0]),
      glow: 0.5,
    });

    fx.shape(hummingJar, {
      name: 'jars',
      pos: posAt,
      size: sizeAt,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.05,
      p: { layer: 0 },
    });
  }

  fx.sound('hum', { volume: 0.16, pitch: 0.9 });
}

export default defineEffect({
  id: 'liquid.humming-jars',
  title: 'Liquid settling in humming jars',
  category: 'liquid',
  use: 'Place along a shelf or workbench to show a row of glass jars humming while the cloudy liquid inside each settles into pale bands.',
  find: {
    en: ['liquid settling in humming jars', 'vibrating jars with settling liquid', 'row of glass jars humming and clearing', 'sediment settling in jars', 'humming shelf jars settling bands'],
    zh: ['罐中液体在嗡鸣中沉淀', '振动玻璃罐里液体分层', '一排嗡嗡作响的玻璃罐', '液体沉淀分层'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 4.3,
  kind: 'grains',
  objects: ['jars'],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of jars across the shelf.' },
    spacing: { default: 1.5, min: 1.15, max: 1.65, about: 'Distance between the centres of neighbouring jars.' },
    size: { default: 1, min: 0.78, max: 1.1, about: 'Height of each glass jar.' },
    level: { default: 0.1, min: -0.18, max: 0.34, about: 'Height of the liquid surface inside each jar.' },
    settle: { default: 0.85, min: 0.35, max: 1, about: 'How much of the liquid settles into layers by the end.' },
    strata: { default: 4, min: 2, max: 7, about: 'Number of settled layers at the bottom of each jar.' },
    hum: { default: 0.8, min: 0.15, max: 1.2, about: 'Strength of the jars vibration and hum waves.' },
    freq: { default: 2.2, min: 1, max: 4, about: 'Hum vibration cycles per second.' },
    specks: { default: 14, min: 4, max: 28, about: 'Number of settling sediment specks in each jar.' },
  },
  variants: {
    rapid: {
      about: 'Fast high vibration that settles into many thin layers in a hurry.',
      params: { freq: 3.8, hum: 0.6, settle: 1, strata: 7, specks: 22 },
      speed: 1.25,
    },
    calm: {
      about: 'A slow gentle hum with wide soft amber bands and fewer settling specks.',
      colors: ['#ffc46b', '#a9541c', '#ffe9b0'],
      params: { freq: 1.1, hum: 0.45, settle: 0.7, strata: 2, specks: 8, level: 0.04 },
      speed: 0.9,
    },
    lone: {
      about: 'One tall jar humming low with a deep bed of fine sediment layers.',
      params: { count: 1, size: 1.1, level: 0.3, strata: 7, hum: 0.65, specks: 24, settle: 1 },
      scale: 1.2,
    },
    clear: {
      about: 'Jars whose liquid settles to glassy clarity with pale bands and no specks.',
      colors: ['#7be6c9', '#1d7e78', '#e8fff2'],
      params: { settle: 0.5, strata: 3, level: 0.28, hum: 0.55, specks: 4 },
      parts: { specks: { off: true } },
    },
    paintSwirl: {
      about: 'Two jars of cloudy paint that keep churning in bright milky swirls without settling.',
      colors: ['#ff5d73', '#4b3cff', '#fff6ee'],
      params: { count: 2, size: 1.05, level: 0.26, settle: 0.35, strata: 2, hum: 1.2, freq: 3.6, specks: 10 },
      glow: 1.15,
      speed: 1.2,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
