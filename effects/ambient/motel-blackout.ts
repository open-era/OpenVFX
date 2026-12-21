import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { motelBulbs, motelCase, motelTube } from '../../shapes/motel-blackout.ts';

const duration = 3.2;
type Param = 'size' | 'pitch' | 'tubeRadius' | 'interval' | 'decay' | 'bulbs' | 'corner' | 'trim' | 'spill';

export default defineEffect({
  id: 'ambient.motel-blackout',
  title: 'Motel sign lights out',
  category: 'ambient',
  kind: 'lamprow',
  objects: ['casework', 'glass'],
  use: 'Centre this on a roadside motel sign at closing time to cut the power one letter at a time, leaving the cold glass visible.',
  find: {
    en: ['motel sign letters extinguish sequentially', 'motel lights out', 'neon letters go dark one by one', 'roadside sign blackout', 'neon marquee shutdown', 'motel sign switches off'],
    zh: ['汽车旅馆招牌逐字熄灭', '霓虹灯依次熄灭', '旅馆招牌断电', '路边灯牌关闭', '霓虹字逐个熄灭'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration,
  extent: 2.95,
  extentMax: 4.25,
  params: {
    size: { default: 1, min: 0.72, max: 1.25, about: 'Scale the sign and glass together about the centre of the T.' },
    pitch: { default: 1, min: 0.91, max: 1.22, about: 'Distance between neighbouring letters before scaling the sign.' },
    tubeRadius: { default: 0.079, min: 0.052, max: 0.102, about: 'Radius of the luminous glass strokes.' },
    interval: { default: 0.44, min: 0.24, max: 0.51, about: 'Seconds between adjacent relays opening, with the last cut kept in place.' },
    decay: { default: 0.14, min: 0.055, max: 0.22, about: 'Seconds of residual discharge in each tube after the relay opens.' },
    bulbs: { default: 3, min: 1, max: 5, about: 'Number of bulbs on each rail per letter, rounded to a whole number.' },
    corner: { default: 0.32, min: 0.17, max: 0.64, about: 'Rounding of the four enamel corners in sign units.' },
    trim: { default: 0.052, min: 0.025, max: 0.1, about: 'Thickness of the contrasting stripe inside the rolled edge.' },
    spill: { default: 0.17, min: 0.08, max: 0.3, about: 'Distance the light from a live letter spreads across the case.' },
  },
  variants: {
    desert: {
      about: 'Wide turquoise tubes and coral rails take their time going out on a long highway sign.',
      colors: ['#45ffe3', '#315fa7', '#ff664b', '#fff0bd'], params: { pitch: 1.2, interval: 0.51, corner: 0.6, bulbs: 2, decay: 0.21 },
    },
    brownout: {
      about: 'A tight amber marquee holds for a beat before its thin letters fail in quick succession.',
      colors: ['#ffad31', '#c73728', '#fff39a', '#fff8d2'], params: { interval: 0.24, pitch: 0.93, tubeRadius: 0.06, bulbs: 5, trim: 0.085 },
    },
    bareGlass: {
      about: 'Only the pink neon tubing and its violet afterglow remain, for mounting on an existing facade.',
      colors: ['#ff4094', '#7b45ea', '#ff97cf', '#ffe6fc'], params: { spill: 0.27, tubeRadius: 0.096 },
      parts: { casework: { off: true }, bulbs: { off: true } },
    },
  },
  build(fx) {
    const { size, pitch, tubeRadius, interval, decay, bulbs, corner, trim, spill } = fx.p as Record<Param, number>;
    const span = 2.5 * pitch + 0.12;
    const light = fx.look.backdrop === 'light';
    // Keep the sockets registered to the sign when the spent housing closes away.
    const fadeOnly = fx.reduced && fx.look.solid === 0;
    const fade = (u: number) => 1 - ease.smooth(clamp01((u - 0.86) / 0.115));
    const close = (u: number) => fadeOnly ? 1 : fade(u);
    const caseAlpha = fadeOnly ? fade : 1;
    const dim = (n: number) => (u: number) => n * size * close(u);
    fx.shape(motelCase, {
      name: 'casework', size: [dim(span + 0.1), dim(1.1)], color: 'secondary', color2: 'accent', color3: 'primary',
      glow: 0, alpha: caseAlpha, p: { span, corner, trim },
    });
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * pitch;
      const pos = (u: number): [number, number] => [x * size * close(u), 0];
      const cut = 2.4 - (4 - i) * interval + fx.rand.range(-0.016, 0.016);
      const strength = fx.rand.range(0.85, 1);
      const power = (u: number) => strength * (1 - ease.smooth(clamp01((u * duration - cut) / decay)));
      const radius = tubeRadius * fx.rand.range(0.95, 1.05);
      const shape = { letter: i, radius, spread: spill };
      fx.shape(motelTube, {
        name: 'glass', pos, size: [dim(0.65), dim(0.83)], color: 'secondary', color2: 'primary', glow: 0,
        alpha: caseAlpha, p: { ...shape, glass: 1 },
      });
      fx.shape(motelTube, {
        name: 'letters', pos, size: [dim(0.65), dim(0.83)], color: 'primary', color2: light ? 'accent' : 'core', color3: 'secondary',
        glow: 0.68, p: { ...shape, power }, alpha: (u) => power(u) > 0 ? 1 : 0,
      });
      // The filament bulbs run a little longer than the neon on the same circuit.
      const warmth = (u: number) => 1 - ease.smooth(clamp01((u * duration - cut - 0.04) / (decay + 0.06)));
      fx.shape(motelBulbs, {
        name: 'bulbs', pos, size: [dim(pitch * 0.5), dim(0.9)], color: 'accent', color2: light ? 'primary' : 'core', glow: 0.55,
        p: { pitch, count: Math.round(bulbs), radius: 0.074 * strength, power: warmth },
        alpha: (u) => warmth(u) > 0 ? 1 : 0,
      });
      fx.sound('zap', { at: cut, pitch: 1.18 - i * 0.11, volume: 0.17 * strength });
    }
  },
});
