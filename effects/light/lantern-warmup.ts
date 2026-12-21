import { defineEffect } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { lanternCase, lanternCast, lanternFire, lanternGlass } from '../../shapes/lantern-warmup.ts';

const smooth = (n: number) => {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'light.lantern-warmup',
  title: 'Lantern Warm-Up',
  category: 'light',
  use: 'Place the wick at a checkpoint or campsite as a lantern heats up and spreads a golden glow.',
  find: {
    en: ['lantern heats up gold glow', 'light oil lantern', 'lantern wick ignition', 'warm lantern light', 'hurricane lamp'],
    zh: ['提灯渐亮', '煤油灯点燃', '灯笼金色光晕', '营地暖光'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.4,
  extent: 2.34,
  extentMax: 3.12,
  center: [0, 0.24],
  kind: 'glow',
  objects: ['frame', 'glass'],
  params: {
    warmup: { default: 1.12, min: 0.36, max: 1.66, about: 'Seconds for the wick to heat the glass to full gold.' },
    lampSize: { default: 1.42, min: 1, max: 1.82, about: 'Size of the lantern, including its handle and burner.' },
    radius: { default: 2.18, min: 1.48, max: 2.96, about: 'Reach of the light spreading out from the glass.' },
    flame: { default: 0.49, min: 0.29, max: 0.59, about: 'Height of the flame relative to the lantern.' },
    rays: { default: 14, min: 6, max: 24, about: 'Number of rays along the edge of the glow.' },
    rim: { default: 0.018, min: 0.008, max: 0.14, about: 'Thickness of the circular light cast around the lantern.' },
    flicker: { default: 0.06, min: 0.01, max: 0.14, about: 'How far the tip of the wick flame bends in the draft.' },
  },
  variants: {
    goldCircle: {
      about: 'A small glowing lantern casts a wide circle of gold to mark a safe area.',
      params: { lampSize: 1.08, radius: 2.57, rim: 0.137, warmup: 0.46, rays: 20 },
      colors: ['#ffcd42', '#b45717', '#ff9226', '#fff8cb'],
    },
    watchLight: {
      about: 'A blue night watch lamp catches quickly with a tall, restless flame.',
      colors: ['#65eaff', '#26417d', '#8899ff', '#f0fcff'],
      params: { warmup: 0.42, flame: 0.58, flicker: 0.135, rays: 8, radius: 1.8 },
    },
    banked: {
      about: 'A low red wick slowly warms the glass of a shelter lamp.',
      colors: ['#ff7c39', '#7f2334', '#f35329', '#ffeac0'],
      params: { radius: 1.5, warmup: 1.62, flame: 0.3, flicker: 0.012, lampSize: 1.65 },
    },
  },
  build(fx) {
    const { warmup, lampSize, radius, flame, rays, rim, flicker } = fx.p as Record<
      'warmup' | 'lampSize' | 'radius' | 'flame' | 'rays' | 'rim' | 'flicker', number
    >;
    const dur = 2.4;
    const phase = fx.rand.range(0, Math.PI * 2);
    const k = Math.sqrt(fx.intensity);
    const heat = (u: number) => smooth((dur*u - 0.12) / warmup);
    const closing = (u: number) => 1 - smooth((u - 0.79) / 0.185);
    const lamp = (u: number) => lampSize * k * smooth(u / 0.115) * closing(u);
    // The case ends at -0.761 in lamp coordinates. Keep its foot on the cast as it grows.
    const pos = (u: number): [number, number] => [0, 0.761 * lamp(u)];
    const draft = (u: number) => Math.sin(phase + 28*u) * 0.67 + Math.sin(phase + 46*u) * 0.33;
    const cast = (u: number) => smooth((u*dur - 0.16) / (warmup + 0.18)) * closing(u);
    const solid = fx.look.solid > 0;
    fx.shape(lanternCast, {
      name: 'aura', space: 'ground', dur, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.24,
      alpha: solid ? 1 : u => 0.72 + 0.12*heat(u),
      size: u => radius*k*cast(u)*(1 + flicker*0.36*draft(u)),
      p: {
        heat, border: rim, rays: Math.round(rays), turn: u => phase + u*0.23,
        tint: fx.recoloured('aura') ? 1 : 0.13,
      },
    });
    const brightness = (u: number) => heat(u)*closing(u)*(1 + flicker*draft(u));
    fx.light({
      name: 'aura', dur, pos: [0, lampSize*k*0.62], color: 'gold', radius: radius*k,
      intensity: u => brightness(u)*fx.intensity,
    });
    if (solid) {
      fx.shape(disc, {
        name: 'aura', dur, pos, color: 'gold', color2: 'core', glow: 0,
        size: u => lamp(u)*0.85*heat(u), p: { bloom: 0 },
      });
    } else {
      fx.shape(glow, {
        name: 'aura', dur, pos, color: 'gold', color2: 'core', glow: 0.45,
        size: u => lamp(u)*(0.54 + 0.46*heat(u)), alpha: brightness, p: { power: 1.45 },
      });
    }
    fx.shape(lanternGlass, {
      name: 'glass', dur, pos, size: lamp, color: 'gold',
      color2: 'secondary', color3: 'core', glow: 0, alpha: solid ? 1 : u => 1 - 0.27*heat(u),
      p: { heat },
    });
    fx.shape(lanternFire, {
      name: 'flame', dur, pos, size: lamp, color: 'core', color2: 'gold', color3: 'secondary', glow: 0.16,
      p: {
        height: u => flame * (0.17 + heat(u)*0.83) * (1 + flicker*draft(u)),
        bend: u => flicker*draft(u),
      },
    });
    fx.shape(lanternCase, {
      name: 'frame', dur, pos, size: lamp, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
      p: { heat },
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.12 + warmup*0.73, volume: 0.32 });
  },
});
