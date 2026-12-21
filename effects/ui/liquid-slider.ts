import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { liquidSliderThumb, liquidSliderTrack, liquidSliderWave } from '../../shapes/liquid-slider.ts';

type Param = 'travel' | 'radius' | 'thumb' | 'fillTime' | 'level' | 'wave' | 'bubbles' | 'ticks';

export default defineEffect({
  id: 'ui.liquid-slider',
  title: 'Liquid slider bar',
  category: 'ui',
  use: 'Centre on a HUD control to show a refill pushing the slider thumb to a new setting.',
  find: {
    en: ['slider bar filling with liquid', 'water slider with moving knob', 'bubbly liquid refill gauge', 'wave filled slider control'],
    zh: ['液体填充滑动条', '水波滑块', '带气泡的补水进度条', '注水滑杆'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: 2.4, extent: 2.95, extentMax: 3.85,
  kind: 'hud', objects: ['track', 'thumb'],
  params: {
    travel: { default: 4.2, min: 3, max: 5.2, about: 'Distance between the two end stops.' },
    radius: { default: 0.45, min: 0.32, max: 0.55, about: 'Outside radius of the glass channel.' },
    thumb: { default: 1.44, min: 1.15, max: 1.78, about: 'Radius of the control knob in track radii.' },
    fillTime: { default: 1.46, min: 0.85, max: 1.72, about: 'Seconds the thumb takes to reach its setting.' },
    level: { default: 1, min: 0.33, max: 1, about: 'Fraction of the track to fill before the thumb locks.' },
    wave: { default: 0.22, min: 0.06, max: 0.31, about: 'Height of the rolling crests in track radii.' },
    bubbles: { default: 8, min: 3, max: 11, about: 'Number of air pockets along a full track.' },
    ticks: { default: 10, min: 4, max: 16, about: 'Number of intervals etched into the empty channel.' },
  },
  variants: {
    tide: { about: 'A wide blue slider rolls to three quarters with tall foamy waves.',
      colors: ['#29cdff', '#1646b5', '#76ffde', '#efffff'], params: { travel: 5.2, wave: 0.31, fillTime: 1.7, level: 0.75 } },
    honey: { about: 'A short thick amber gauge fills slowly with just a few trapped bubbles.',
      colors: ['#ffb820', '#9e3612', '#ffdc66', '#fff2bc'], params: { travel: 3.2, radius: 0.55, wave: 0.07, bubbles: 3, fillTime: 1.72 } },
    fizz: { about: 'A slim lime soda slider snaps to halfway under a large thumb.',
      colors: ['#a7ff45', '#15664f', '#46ffbb', '#fffde2'], params: { radius: 0.34, thumb: 1.78, bubbles: 11, fillTime: 0.87, level: 0.5 } },
  },
  build(fx) {
    const { travel, radius, thumb, fillTime, level, wave, bubbles, ticks } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const half = travel * 0.5 * k;
    const h = radius * k;
    const span = travel / (2 * radius);
    const phase = fx.rand.range(0, 6.28);
    const dur = fx.duration;
    const start = 0.16;
    const ready = start + fillTime;
    const open = (u: number) => ease.outCubic(clamp01(u * dur / start));
    const close = (u: number) => ease.smooth(clamp01((0.965 - u) / 0.16));
    const scale = (u: number) => open(u) * close(u);
    const size = [(u: number) => (half + 1.5 * h) * scale(u), (u: number) => 1.5 * h * scale(u)] as const;
    const progress = (u: number) => {
      const t = clamp01((u * dur - start) / fillTime);
      return level * (0.34 * t + 0.66 * ease.smooth(t));
    };
    const click = (u: number) => Math.sin(Math.PI * clamp01((u * dur - ready) / 0.24));
    fx.shape(liquidSliderTrack, {
      name: 'track', dur, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { span, ticks: Math.round(ticks) },
    });
    fx.shape(liquidSliderWave, {
      name: 'liquid', dur, size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.08,
      p: { span, phase, wave: wave * (fx.reduced ? 0.38 : 1), cells: Math.round(bubbles),
        front: u => (2 * span + 0.7) * progress(u) - span - 0.7,
        flow: u => fx.reduced ? 0 : u * 9 + 5 * progress(u) },
    });
    fx.shape(liquidSliderThumb, {
      name: 'thumb', dur, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      pos: u => [half * (2 * progress(u) - 1) * scale(u), 0],
      size: u => h * thumb * scale(u) * (fx.reduced ? 1 : 1 + 0.12 * click(u)), p: { gleam: click },
    });
    fx.sound('charge', { at: start, volume: 0.22 });
    fx.sound('pop', { at: ready, volume: 0.34, pitch: 1.2 });
    fx.signal('ready', ready);
  },
});
