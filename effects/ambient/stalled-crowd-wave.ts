import { defineEffect } from '../../core/index.ts';
import { crowdSection } from '../../shapes/ambient-stalled-crowd-wave.ts';

const duration = 2.4;

function smooth(t: number) {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
}

function stands(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { seats, reach, widthBand, lift, pause, spacing, lamps, span } = fx.p as Record<'seats' | 'reach' | 'widthBand' | 'lift' | 'pause' | 'spacing' | 'lamps' | 'span', number>;
  const stop = 0.44;
  const sit = stop + pause;
  const front = (u: number) => {
    const t = Math.min(1, Math.max(0, (u - 0.065) / (stop - 0.065)));
    // Brake at the last cheering section. The next section never gets up.
    return -0.16 + (reach + 0.22) * (t < 0.75 ? t : t - 2 * (t - 0.75) ** 2) / 0.875;
  };
  const drop = (u: number) => 1 - smooth((u - sit) / 0.145);
  const open = (u: number) => smooth(u / 0.095) * (1 - smooth((u - 0.79) / 0.16));
  const seatWidth = 2 * span / (Math.round(seats) + 0.4);
  const tierDepth = seatWidth * spacing * fx.rand.range(0.76, 0.92);
  for (const row of [1, 0]) {
    const z = (0.5 - row) * tierDepth;
    const p = {
      seats: Math.round(seats), row, front, reach, widthBand, lift: lift * Math.min(1.2, Math.sqrt(fx.intensity)),
      drop, spacing, lamps, calm: calm ? 0.39 : 1, open,
    };
    fx.shape(crowdSection, {
      name: row ? 'backRow' : 'frontRow', dur: duration, size: span, facing: 'upright', pos: [0, 0, z],
      color: row ? 'secondary' : 'primary', color2: row ? 'primary' : 'secondary', color3: 'accent',
      p, alpha: u => u >= 0.95 ? 0 : 1, glow: 0,
    });
    fx.shape(crowdSection, {
      name: 'cheers', dur: duration, size: span, color: 'core', color2: 'accent',
      facing: 'upright', pos: [0, 0, z + 0.04 * seatWidth],
      p: { ...p, marks: 1 }, alpha: u => u >= sit + 0.145 ? 0 : 1, glow: 0.6,
    });
  }
  fx.sound('rise', { at: 0.16, volume: 0.35 });
  fx.sound('whoosh', { at: sit * duration, volume: 0.4, pitch: 0.65 });
}

export default defineEffect({
  id: 'ambient.stalled-crowd-wave',
  title: 'Stalled crowd wave',
  category: 'ambient',
  use: 'Place over the middle of a spectator section when a cheer stalls halfway through the stands and the last fans sit back down together.',
  find: {
    en: ['stalled crowd wave dropping', 'stadium wave dies out', 'cheer fizzles halfway', 'fans lower their arms', 'spectators sit down together'],
    zh: ['观众人浪中断回落', '看台人浪半途停住', '球迷放下手臂', '欢呼声戛然而止'],
  },
  events: ['ui.error'],
  timing: 'once', duration, extent: 4.2, extentMax: 5.4,
  kind: 'sweep', objects: ['frontRow', 'backRow'],
  params: {
    seats: { default: 9, min: 7, max: 12, about: 'Fans in the front row, rounded to a whole number; the back row has one fewer.' },
    span: { default: 4.2, min: 3, max: 5.4, about: 'Half the width of the seating section in world units.' },
    reach: { default: 0.61, min: 0.33, max: 1, about: 'Fraction of the crowd that joins in before the wave stops.' },
    widthBand: { default: 0.48, min: 0.26, max: 0.68, about: 'Fraction of the row moving together in the crest.' },
    lift: { default: 0.68, min: 0.3, max: 0.89, about: 'Distance the fans stand up in seat widths.' },
    pause: { default: 0.15, min: 0.055, max: 0.21, about: 'Fraction of the play spent waiting for the next section to join.' },
    spacing: { default: 0.96, min: 0.8, max: 1.28, about: 'Vertical separation of the two tiers in seat widths.' },
    lamps: { default: 0, min: 0, max: 1, about: 'Size of the lanterns that light above raised hands; 0 for none.' },
  },
  variants: {
    lanternWave: {
      about: 'Warm lanterns light up in a wave all the way across the audience for an evening festival.',
      colors: ['#b13e55', '#512f78', '#ffcb53', '#fffbd1'],
      params: { reach: 1, lamps: 1, widthBand: 0.64, seats: 8, lift: 0.42, spacing: 1.23 }, speed: 0.81,
    },
    falseStart: {
      about: 'A few eager fans in a small section start a cheer and quickly give up.',
      params: { reach: 0.34, seats: 7, widthBand: 0.28, pause: 0.065, span: 3.25 }, speed: 1.25,
    },
    lastStand: {
      about: 'A packed home crowd holds a wide crest high for a last desperate rally.',
      colors: ['#1ac1a4', '#1366aa', '#ffe4a0'],
      params: { seats: 12, reach: 0.78, pause: 0.21, widthBand: 0.65, lift: 0.89, span: 5.2 },
    },
  },
  build(fx) { stands(fx, false); },
  reduced(fx) { stands(fx, true); },
});
