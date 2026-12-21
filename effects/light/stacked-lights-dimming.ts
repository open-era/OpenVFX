import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

const duration = 1.6;

export default defineEffect({
  id: 'light.stacked-lights-dimming',
  title: 'Stacked lights dimming together',
  category: 'light',
  use: 'Centre on a vertical bank of charge lights as they lose power together.',
  find: {
    en: ['stacked glowing lights dimming together', 'vertical row of lights fading in unison', 'signal lights powering down', 'synchronized lamp fade'],
    zh: ['竖排光球同时变暗', '层叠灯光同步熄灭', '信号灯一起渐暗', '充能灯断电'],
  },
  events: ['charge.release'],
  timing: 'once', duration, elemental: true,
  extent: 1.92, extentMax: 3.2,
  kind: 'glow', objects: [],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of lights sharing the dimmer.' },
    radius: { default: 0.39, min: 0.28, max: 0.48, about: 'Radius of each luminous globe.' },
    gap: { default: 0.18, min: 0.09, max: 0.4, about: 'Clear space between adjacent globes.' },
    halo: { default: 2.45, min: 1.6, max: 2.95, about: 'Outer glow radius in globe radii.' },
    collar: { default: 1.32, min: 1.06, max: 1.65, about: 'Radius of each equatorial light band relative to its globe.' },
    filament: { default: 0.58, min: 0.32, max: 0.8, about: 'Width of the hot centre as a fraction of the globe.' },
    hold: { default: 0.12, min: 0.02, max: 0.38, about: 'Fraction of play at full power before the shared fade.' },
  },
  variants: {
    warning: {
      about: 'A pair of broad amber warning lights cuts out quickly.',
      colors: ['#ff8627', '#ac2739', '#ffcd48', '#fffacd'], speed: 1.4,
      params: { count: 2, radius: 0.47, collar: 1.6, hold: 0.04 },
    },
    reserve: {
      about: 'Four compact green reserve lights drain on a narrow gauge.',
      colors: ['#38ea96', '#14636d', '#d3ff66', '#f8ffdf'],
      params: { count: 4, radius: 0.29, gap: 0.12, halo: 1.75, filament: 0.42 },
    },
    twilight: {
      about: 'Widely spaced violet globes linger in a diffuse haze before going dark.',
      colors: ['#9268ff', '#412098', '#f98be8', '#fff4ff'], speed: 0.73,
      params: { gap: 0.38, hold: 0.32, halo: 2.9, collar: 1.08, filament: 0.74 },
    },
  },
  build(fx) {
    const { count, radius, gap, halo, collar, filament, hold } = fx.p as Record<
      'count' | 'radius' | 'gap' | 'halo' | 'collar' | 'filament' | 'hold', number>;
    const n = Math.round(count);
    const scale = Math.sqrt(fx.intensity);
    const r = radius * scale;
    const pitch = (2 * radius + gap) * scale;
    const flat = fx.look.solid > 0;
    const glint = fx.rand.range(-0.34, 0.34);
    const tilt = fx.rand.range(-0.24, -0.08);
    // All lamps share one electrical envelope. The high-temperature filament dies first.
    const power = (u: number) => 1 - ease.smooth(clamp01((u - hold) / (0.94 - hold)));
    const hot = (u: number) => power(u) ** 2;
    const body = (u: number) => r * (flat ? Math.sqrt(power(u)) : 1 - (1 - power(u)) ** 4);
    const alpha = (u: number) => flat ? 1 : power(u);
    const band = (u: number) => body(u) * collar * ease.smooth(clamp01(power(u) * 3.5));
    for (let i = 0; i < n; i++) {
      const height = (i - (n - 1) / 2) * pitch;
      // The flat mesh view looks down 30 degrees onto the stack.
      const y = height * Math.cos(Math.PI / 6);
      const pos = [0, y] as const;
      fx.shape(flat ? disc : glow, {
        name: 'halo', dur: duration, pos, color: 'secondary', color2: 'primary', glow: 0.8,
        size: u => flat ? r * (1 + 0.21 * halo) * power(u) : r * halo * (0.65 + 0.35 * power(u)),
        alpha: u => flat ? 1 : 0.84 * hot(u),
        p: flat ? { radius: 0.8, hole: -0.1 } : { radius: 1, power: 1.8 },
      });
      fx.mesh({
        name: 'bands', geometry: 'ring3', dur: duration, pos: [0, 0, height], tilt,
        size: band, alpha, color: 'accent', color2: 'secondary', color3: 'primary',
        emissive: 0.75, rim: 0.6, variation: 0,
        fallback: { shape: ring, spec: {
          dur: duration, pos, size: [band, u => 0.36 * band(u)], color: 'accent', color2: 'secondary',
          p: { radius: 0.86, width: 0.18 }, alpha, glow: 0.6,
        } },
      });
      fx.shape(disc, {
        name: 'globes', pos, dur: duration, size: u => 1.28 * body(u), alpha, glow: 0.32,
        color: 'primary', color2: 'accent', p: { radius: 0.68, hole: -0.1, bloom: 0.65 },
      });
      fx.shape(disc, {
        name: 'filaments', dur: duration, pos: u => [glint * body(u) * 0.35, y + 0.09 * body(u)],
        size: u => 1.27 * r * filament * power(u), alpha: u => flat ? 1 : 0.86 * hot(u), glow: 0.56,
        color: 'accent', color2: 'core', p: { radius: 0.68, hole: -0.1, bloom: 0.65 },
      });
      fx.light({ name: 'halo', pos, dur: duration, color: 'primary', radius: r * halo, intensity: u => 0.65 * hot(u) });
    }
    fx.sound('hit', { at: hold * duration, volume: 0.15, pitch: 0.62 });
  },
});
