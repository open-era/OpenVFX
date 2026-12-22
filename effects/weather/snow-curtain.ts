import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { snowCurtain } from '../../shapes/snow-curtain.ts';

type Controls = 'gap' | 'bow' | 'pause' | 'density' | 'crystalSize' | 'fallSpeed' | 'width';

const curtain = (calm: boolean) => function build(fx: Fx<Controls>) {
  const { gap, bow, pause, density, crystalSize, fallSpeed, width } = fx.p as Record<Controls, number>;
  const phase = fx.rand.range(1, 19);
  const meet = 0.5 - pause * 0.5;
  const fadeTime = calm ? 0.24 : 0.13;
  const show = (u: number) => ease.smooth(clamp01(Math.min(u, 0.97 - u) / fadeTime));
  const opacity = (u: number) => show(u) * (calm && fx.look.solid === 0 ? 0.38 : 1);
  const opening = (u: number) => gap * (calm ? 0.42 : 1) * ease.smooth(clamp01((Math.min(u, 1 - u) - 0.15) / (meet - 0.15)));
  const power = Math.sqrt(fx.intensity);
  const rate = fallSpeed * (calm ? 0.18 : 1) * fx.look.gravity;
  const breeze = fx.look.wind * 0.012;
  const spacing = Math.sqrt(density) * Math.sqrt(power);
  const common = { gap: opening, bend: bow, show, phase };
  const size = [width, 3.6] as const;

  // Three upright depths share the opening but have independent streams of snow.
  const zStep = width * 0.048;
  fx.shape(snowCurtain, {
    name: 'veil', facing: 'upright', pos: [0, 0, -zStep], size, color: 'secondary', color2: 'primary', color3: 'core',
    p: { ...common, depth: 0, fall: u => u * rate * 0.35 },
    alpha: opacity,
  });
  fx.shape(snowCurtain, {
    name: 'powder', facing: 'upright', pos: [0, 0, 0], size, color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...common, depth: 1, grain: 13 * spacing, radius: 0.34 * Math.sqrt(power),
      fall: u => u * rate * 0.82, drift: u => breeze * u * u },
    alpha: opacity,
  });
  fx.shape(snowCurtain, {
    name: 'crystals', facing: 'upright', pos: [0, 0, zStep], size, color: 'core', color2: 'core', color3: 'primary',
    p: { ...common, depth: 2, grain: 2.55 * spacing, radius: crystalSize,
      fall: u => u * rate * 1.28, drift: u => 1.4 * breeze * u * u },
    alpha: opacity,
  });
  fx.sound('sweep', { at: 0.15 * fx.duration, volume: 0.42 });
  fx.sound('sweep', { at: (1 - meet) * fx.duration, volume: 0.32 });
};

export default defineEffect({
  id: 'weather.snow-curtain',
  title: 'Snow curtain',
  category: 'weather',
  use: 'Center this curtain of snow over a winter stage to reveal a surprise between two banks of flakes, then hide it again.',
  find: {
    en: ['snow curtain opening and closing', 'parting snowfall', 'winter stage reveal', 'snowflakes draw apart and close', 'snowy drapes'],
    zh: ['雪幕开合', '雪花帷幕', '飘雪向两侧拉开', '冰雪舞台揭幕', '雪帘合拢'],
  },
  events: ['level.start'],
  timing: 'once', duration: 3.2, extent: 3.8, extentMax: 4.8,
  elemental: true, kind: 'motes', objects: [],
  params: {
    gap: { default: 0.57, min: 0.29, max: 0.72, about: 'How far the two snowy hems part from the middle.' },
    bow: { default: 0.38, min: 0.08, max: 0.72, about: 'How much the gathered hems curve back in at the top and bottom.' },
    pause: { default: 0.17, min: 0.05, max: 0.31, about: 'Fraction of the play held fully open.' },
    density: { default: 1, min: 0.52, max: 1.65, about: 'Number of drifting powder grains and ice stars per area.' },
    crystalSize: { default: 0.32, min: 0.19, max: 0.41, about: 'Length of each branch relative to the space between stars.' },
    fallSpeed: { default: 0.94, min: 0.32, max: 1.8, about: 'How fast the snow falls through the curtain.' },
    width: { default: 3.8, min: 2.8, max: 4.8, about: 'Half width of the snow curtain in game units.' },
  },
  variants: {
    blizzard: { about: 'Fast fine snow closes quickly over a narrow glimpse of the stage.', speed: 1.3, params: { density: 1.65, gap: 0.38, pause: 0.06, fallSpeed: 1.8, crystalSize: 0.24 } },
    icePalace: { about: 'Large blue crystals part in a high arch for a grand entrance.', colors: ['#92dbff', '#3956ad', '#efffff'], params: { bow: 0.7, gap: 0.7, density: 0.64, crystalSize: 0.4, pause: 0.3 } },
    hush: { about: 'Slow scattered flakes drift across a quiet reveal without the powder veil.', speed: 0.8, parts: { veil: { off: true } }, params: { density: 0.56, fallSpeed: 0.36, bow: 0.14 } },
  },
  build: curtain(false),
  reduced: curtain(true),
});
