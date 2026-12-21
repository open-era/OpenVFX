import { defineEffect } from '../../core/index.ts';
import { ostrich } from '../../shapes/ostrich-neck-fade.ts';

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.ostrich-neck-fade',
  title: 'Ostrich neck fading pale blue',
  category: 'ambient',
  use: 'Centre on the middle of an ostrich throat as its colour drains from the feather collar up to the jaw.',
  find: {
    en: ['ostrich neck fading pale blue', 'ostrich throat losing colour', 'long bird neck turning lighter', 'blue neck flush receding'],
    zh: ['鸵鸟脖子渐变淡蓝色', '鸵鸟颈部褪色', '长颈鸟喉部变浅'],
  },
  events: ['player.death'],
  timing: 'once', duration: 2, extent: 2, extentMax: 2.4,
  kind: 'wash', objects: ['head', 'ruff'],
  params: {
    radius: { default: 2, min: 1.5, max: 2.4, about: 'Half-size of the portrait around the throat.' },
    bend: { default: 0.12, min: 0.025, max: 0.28, about: 'Backward bow in the middle of the neck.' },
    girth: { default: 1, min: 0.75, max: 1.32, about: 'Thickness of the bare skin between collar and jaw.' },
    bill: { default: 1, min: 0.73, max: 1.42, about: 'Length of the flat tapered beak.' },
    plumage: { default: 1, min: 0.72, max: 1.28, about: 'Spread of the pale feather collar.' },
    travel: { default: 0.56, min: 0.32, max: 0.69, about: 'Fraction of the play for the wash to reach the chin.' },
    softness: { default: 0.22, min: 0.06, max: 0.4, about: 'How far the two tones blend across the moving boundary.' },
  },
  variants: {
    paleBlue: { about: 'A powder blue throat fades to ice under a dusky cap.', colors: ['#579bd4', '#21426d', '#9cccef', '#dbf6ff'], params: { softness: 0.35, travel: 0.64 } },
    chick: { about: 'A small round-necked chick pales at a sudden fright.', scale: 0.74, speed: 1.32, params: { girth: 1.28, bill: 0.74, plumage: 1.22, bend: 0.05 } },
    wilt: { about: 'A tired bird bends its neck as a slow wash creeps upward.', speed: 0.76, params: { bend: 0.27, girth: 0.8, travel: 0.69, plumage: 0.78 } },
  },
  build(fx) {
    const { radius, bend, girth, bill, plumage, travel, softness } = fx.p as Record<'radius' | 'bend' | 'girth' | 'bill' | 'plumage' | 'travel' | 'softness', number>;
    const phase = fx.rand.range(0, 6.28);
    const blink = fx.rand.range(0.42, 0.7);
    const reach = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const envelope = (u: number) => smooth((u - 0.025) / 0.09) * smooth((0.935 - u) / 0.17);
    const size = (u: number) => reach * (flat ? envelope(u) : 0.93 + 0.07 * envelope(u));
    const alpha = (u: number) => flat ? 1 : envelope(u);
    const curve = (u: number) => bend + (fx.reduced ? 0 : 0.028 * Math.sin(6.28 * u + phase));
    const front = (u: number) => -softness + (1 + 2 * softness) * smooth((u - 0.1) / travel);
    const lid = (u: number) => fx.reduced ? 1 : 0.13 + 0.87 * smooth(Math.abs(u - blink) / 0.049);
    const body = { size, alpha, dur: fx.duration, glow: 0 };
    const coolRole = flat && !fx.recoloured('wash') ? 'accent' : 'core';
    fx.shape(ostrich, { ...body, name: 'wash', color: 'primary', color2: 'secondary', color3: coolRole,
      p: { layer: 1, phase, bend: curve, girth, front, softness } });
    fx.shape(ostrich, { ...body, name: 'ruff', color: 'accent', color2: 'secondary', color3: 'core',
      p: { layer: 2, phase, plumage } });
    fx.shape(ostrich, { ...body, name: 'head', color: 'accent', color2: 'secondary', color3: 'core',
      p: { layer: 3, phase, bill, lid } });
    fx.sound('sweep', { at: 0.16, pitch: 0.74, volume: 0.19 });
  },
});
