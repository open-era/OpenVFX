import { defineEffect, ease, TAU } from '../../core/index.ts';
import { spotFalloff } from '../../shapes/spotlight-blackout.ts';

export default defineEffect({
  id: 'transition.spotlight-blackout',
  title: 'Spotlight blackout',
  category: 'transition',
  use: 'Centre a shrinking green stage light on the subject, switch scenes on covered, then fade off the black without reopening the spot.',
  find: {
    en: ['green spotlight shrinks to black', 'shrinking spotlight', 'stage light closes to a dot', 'round pool of light contracts', 'spotlight blackout'],
    zh: ['绿色聚光灯收缩至黑屏', '舞台追光缩小', '圆形光斑收拢', '聚光灯熄灭转场'],
  },
  events: ['scene.change', 'level.complete', 'player.death'],
  timing: 'transition',
  duration: 1.8,
  extent: 4,
  kind: 'transition',
  objects: [],
  params: {
    radius: { default: 0.82, min: 0.45, max: 1, about: 'Initial spot radius in half screen heights at preview scale.' },
    feather: { default: 0.19, min: 0.06, max: 0.36, about: 'Fraction of the radius diffused across the edge of the beam.' },
    focus: { default: 0.71, min: 0.32, max: 1.1, about: 'Width of the bright central patch relative to the pool.' },
    closing: { default: 0.69, min: 0.5, max: 0.76, about: 'Fraction of the transition elapsed when the pin of light goes out.' },
    brightness: { default: 0.85, min: 0.4, max: 1, about: 'Strength of the light projected over the subject.' },
    spill: { default: 0.45, min: 0.1, max: 0.9, about: 'Strength of the scattered light just beyond the edge.' },
  },
  variants: {
    pinspot: { about: 'A tight, sharply focused light for a quick exit.', speed: 1.35, params: { radius: 0.49, feather: 0.07, focus: 0.41, spill: 0.17 } },
    footlights: { about: 'A warm wash for a slow curtain call.', parts: { pool: { colors: ['#ffb452', '#be4f14', '#ffedaf'] }, spill: { colors: '#ff982e' } }, speed: 0.75, params: { radius: 0.98, focus: 1, feather: 0.32 } },
    moonlit: { about: 'A cool blue spot with broad spill that darkens early.', parts: { pool: { colors: ['#429eff', '#143572', '#c9ffff'] }, spill: { colors: '#579fff' } }, params: { closing: 0.51, spill: 0.82, brightness: 0.56 } },
    blueHaze: {
      about: 'A blue spot that shrinks into lingering blue haze rather than black, for a cold, misty scene change.',
      parts: { shade: { colors: ['#1f6bd0', '#0b3f80', '#051c38'] }, pool: { colors: ['#56aaff', '#0b5fbf', '#d8efff'] }, spill: { colors: '#4a9cff' } },
      speed: 0.9,
      params: { closing: 0.62, feather: 0.32, focus: 0.6, spill: 0.9, brightness: 0.72, radius: 0.86 },
    },
  },
  build(fx) {
    const { radius, feather, focus, closing, brightness, spill } = fx.p as Record<'radius' | 'feather' | 'focus' | 'closing' | 'brightness' | 'spill', number>;
    const phase = TAU * fx.rand.next();
    const calm = fx.reduced;
    const strength = Math.sqrt(fx.intensity) * (calm ? 0.28 : 1);
    const progress = (u: number) => Math.min(1, Math.max(0, (u - 0.13) / (closing - 0.13)));
    const aperture = (u: number) => radius * (calm ? 1 : 1 - ease.smooth(progress(u)));
    const open = (u: number) => 1 - ease.smooth(Math.max(0, (progress(u) - (calm ? 0 : 0.86)) / (calm ? 1 : 0.14)));
    // Keep the first and last held drawing clear in stepped styles.
    const pad = fx.look.theme.fps > 0 ? 0.5 / fx.look.theme.fps / fx.duration : 0;
    const fade = (u: number) => ease.smooth(Math.min(1, Math.max(0, (u - pad) / 0.11)))
      * ease.smooth(Math.min(1, Math.max(0, (1 - u - pad) / (0.16 - pad))));
    const optics = { radius: aperture, open, feather, focus, phase, flat: fx.look.solid };
    // A supplied palette replaces black with a projection of its own. The
    // light-only variants dye the lamp and leave the house lights out.
    const dyed = fx.recoloured('shade') ? 1 : 0;
    fx.post(spotFalloff, {
      name: 'shade', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent', alpha: fade,
      p: { ...optics, pass: 0, dyed },
    });
    const custom = fx.recoloured('pool');
    fx.post(spotFalloff, {
      name: 'pool', anchored: true, color: custom ? 'primary' : 'good', color2: custom ? 'secondary' : 'good', color3: custom ? 'accent' : 'light',
      alpha: u => fade(u) * Math.min(1, strength * brightness), p: { ...optics, pass: 1 },
    });
    fx.post(spotFalloff, {
      name: 'spill', anchored: true, color: fx.recoloured('spill') ? 'primary' : 'good', color2: fx.recoloured('spill') ? 'secondary' : 'good',
      alpha: u => fade(u) * Math.min(1, strength * spill), p: { ...optics, pass: 2 },
    });
    fx.signal('covered', fx.duration * (closing + 0.84) * 0.5);
    fx.sound('sweep', { at: fx.duration * (closing - 0.24), pitch: 0.72, volume: 0.55 });
  },
});
