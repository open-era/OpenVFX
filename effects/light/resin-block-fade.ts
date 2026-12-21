import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { castResin, resinHeart, resinSpill } from '../../shapes/resin-block-fade.ts';

export default defineEffect({
  id: 'light.resin-block-fade',
  title: 'Cloudy resin block dimming glow',
  category: 'light',
  use: 'Place at the centre of a spent power cell to show the light draining out of a cloudy resin block.',
  find: {
    en: ['cloudy resin block dimming glow', 'milky translucent cube losing light', 'fading cast resin power cell'],
    zh: ['浑浊树脂块光芒变暗', '半透明方块熄灭', '树脂能量块余辉'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: 1.6,
  extent: 1.72,
  extentMax: 3.4,
  kind: 'glow',
  objects: ['block'],
  elemental: true,
  params: {
    size: { default: 1.3, min: 0.9, max: 1.65, about: 'Half-size of the casting before its bevels are cut.' },
    height: { default: 1, min: 0.65, max: 1.24, about: 'Height relative to the width of the block.' },
    haze: { default: 0.62, min: 0.18, max: 0.95, about: 'Amount of milky pigment suspended inside the resin.' },
    grain: { default: 4, min: 1.8, max: 8, about: 'Number of swirls across the cloudy interior.' },
    bubbles: { default: 5, min: 1, max: 8, about: 'Number of small air pockets trapped in the casting.' },
    polish: { default: 0.043, min: 0.018, max: 0.085, about: 'Width of the polished bevel on each edge.' },
    radius: { default: 0.55, min: 0.32, max: 0.68, about: 'Radius of the luminous centre before it fades.' },
    spread: { default: 0.56, min: 0.26, max: 0.76, about: 'Distance the escaping light reaches beyond the block.' },
    dimTime: { default: 0.74, min: 0.43, max: 0.94, about: 'Fraction of the play before the trapped light goes out.' },
  },
  variants: {
    amberSlab: {
      about: 'A low honey-coloured casting with large wisps and a slow sunset fade.',
      colors: ['#ffac37', '#a13417', '#ffde84'], params: { height: 0.68, grain: 2, dimTime: 0.92, bubbles: 8 },
    },
    frostCell: {
      about: 'A tall icy cell with dense frost and a broad white-blue centre.',
      colors: ['#61eaff', '#2952ae', '#d2fff6'], params: { height: 1.21, haze: 0.9, grain: 7.4, radius: 0.67 },
    },
    spentGem: {
      about: 'A small violet cell whose last pinpoint of light quickly dies out.',
      colors: ['#bf73ff', '#45328f', '#ff7bd5'], params: { size: 0.92, radius: 0.35, dimTime: 0.46, spread: 0.3, polish: 0.08 },
    },
    amberBead: {
      about: 'A small glossy amber bead with a clear molten core whose bright glow slowly fades.',
      colors: ['#ffbf00', '#a84800', '#ffd27a'],
      params: { size: 0.9, height: 0.7, haze: 0.18, grain: 1.8, bubbles: 2, polish: 0.085, radius: 0.68, spread: 0.56, dimTime: 0.94 },
      speed: 0.8, glow: 1.45,
    },
  },
  build(fx) {
    const p = fx.p;
    const size = p.size * Math.sqrt(fx.intensity);
    const grain = p.grain * fx.rand.range(0.92, 1.08);
    const charge = (u: number) => 1 - ease.smooth(clamp01(u / p.dimTime));
    const scale = (u: number) => size * (1 - ease.smooth(clamp01((u - 0.74) / 0.22)));
    const height = (u: number) => scale(u) * p.height;
    const soft = fx.look.edge > 0.2;
    fx.shape(resinSpill, {
      name: 'spill', dur: 1.6, size: [u => scale(u) * 1.65, u => height(u) * 1.65],
      color: 'primary', color2: 'secondary', glow: soft ? 0.68 : 0,
      p: { power: u => charge(u * 1.18), spread: p.spread },
    });
    fx.shape(castResin, {
      name: 'block', dur: 1.6, size: [scale, height],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { charge, haze: p.haze, grain, bubbles: Math.round(p.bubbles), polish: p.polish },
    });
    fx.shape(resinHeart, {
      name: 'heart', dur: 1.6, size: [scale, height],
      color: 'primary', color2: 'accent',
      color3: fx.look.backdrop === 'light' || fx.recoloured('heart', true) ? 'primary' : 'core',
      glow: soft ? 0.72 : 0, p: { power: charge, radius: p.radius, grain },
    });
    fx.sound('sparkle', { pitch: 0.66, volume: 0.32 });
  },
});
